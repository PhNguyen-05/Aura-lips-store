const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const Cart = require('../src/models/Cart');
const Order = require('../src/models/Order');
const Product = require('../src/models/Product');
const User = require('../src/models/User');
const { createOrder } = require('../src/controllers/orderController');

const mongoUrl = process.env.MONGO_TEST_URL;
const runCheckout = async (userId, key) => {
    const response = {
        statusCode: 200,
        status(code) { this.statusCode = code; return this; },
        json(body) { this.body = body; return this; },
    };
    await createOrder({
        user: { id: userId.toString() },
        headers: { 'idempotency-key': key },
        body: { shippingAddress: { fullName: 'Integration Customer', phone: '0900000000', address: 'Test address' } },
    }, response);
    return response;
};

test('real MongoDB checkout transaction, rollback, and idempotency', { skip: !mongoUrl }, async (t) => {
    const databaseName = new URL(mongoUrl).pathname.replace(/^\//, '').split('/')[0];
    assert.match(databaseName, /(^|[-_])test($|[-_])/i, 'MONGO_TEST_URL must target a database whose name contains test');
    await mongoose.connect(mongoUrl, { serverSelectionTimeoutMS: 8000 });
    const createdUserIds = [];
    const createdProductIds = [];
    const createdOrderIds = [];
    t.after(async () => {
        try {
            await Promise.all([
                Cart.deleteMany({ user: { $in: createdUserIds } }),
                Order.deleteMany({ _id: { $in: createdOrderIds } }),
                Product.deleteMany({ _id: { $in: createdProductIds } }),
                User.deleteMany({ _id: { $in: createdUserIds } }),
            ]);
        } finally {
            await mongoose.disconnect();
        }
    });
    await Promise.all([Cart.init(), Order.init(), Product.init(), User.init()]);

    const makeUser = async () => {
        const user = await User.create({
            name: 'Integration Customer',
            email: `checkout-${crypto.randomUUID()}@example.test`,
            password: crypto.randomBytes(24).toString('hex'),
            isVerified: true,
        });
        createdUserIds.push(user._id);
        return user;
    };
    const makeProduct = (stock) => Product.create({
        name: `Test lipstick ${crypto.randomUUID()}`,
        price: 100000,
        stock,
        variants: [],
    }).then((product) => { createdProductIds.push(product._id); return product; });

    const user = await makeUser();
    const available = await makeProduct(2);
    await Cart.create({ user: user._id, items: [{ product: available._id, quantity: 1 }] });
    const key = crypto.randomUUID();
    const first = await runCheckout(user._id, key);
    assert.equal(first.statusCode, 201);
    createdOrderIds.push(first.body.order._id);
    assert.equal((await Product.findById(available._id)).stock, 1);

    const retry = await runCheckout(user._id, key);
    assert.equal(retry.statusCode, 200);
    assert.equal(String(retry.body.order._id), String(first.body.order._id));
    assert.equal((await Product.findById(available._id)).stock, 1);

    const rollbackUser = await makeUser();
    const shouldRemain = await makeProduct(3);
    const soldOut = await makeProduct(0);
    await Cart.create({
        user: rollbackUser._id,
        items: [
            { product: shouldRemain._id, quantity: 1 },
            { product: soldOut._id, quantity: 1 },
        ],
    });
    const failed = await runCheckout(rollbackUser._id, crypto.randomUUID());
    assert.equal(failed.statusCode, 409);
    assert.equal((await Product.findById(shouldRemain._id)).stock, 3);
    assert.equal(await Order.countDocuments({ user: rollbackUser._id }), 0);
});
