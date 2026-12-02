const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const Cart = require('../src/models/Cart');
const Order = require('../src/models/Order');
const Product = require('../src/models/Product');
const User = require('../src/models/User');
const { createOrder } = require('../src/controllers/orderController');
const { canTransitionOrderStatus } = require('../src/controllers/orderController');

const PRODUCT_ID = '507f1f77bcf86cd799439011';
const USER_IDS = ['507f1f77bcf86cd799439012', '507f1f77bcf86cd799439013'];

const originals = {
    startSession: mongoose.startSession,
    cartFindOne: Cart.findOne,
    cartDeleteOne: Cart.deleteOne,
    orderFindOne: Order.findOne,
    orderFindOneAndUpdate: Order.findOneAndUpdate,
    productUpdateOne: Product.updateOne,
    userFindByIdAndUpdate: User.findByIdAndUpdate,
    orderSave: Order.prototype.save,
};

const buildHarness = (initialStock, usersWithCart = 1, addOutOfStockSecondItem = false) => {
    const state = {
        product: { _id: new mongoose.Types.ObjectId(PRODUCT_ID), name: 'Son Aura', price: 100000, stock: initialStock, sold: 0, variants: [], images: [] },
        products: new Map(),
        carts: new Map(),
        users: new Map(),
        orders: [],
    };
    state.products.set(String(state.product._id), state.product);
    if (addOutOfStockSecondItem) {
        state.secondProduct = { _id: new mongoose.Types.ObjectId('507f1f77bcf86cd799439015'), name: 'Son Aura 2', price: 100000, stock: 0, sold: 0, variants: [], images: [] };
        state.products.set(String(state.secondProduct._id), state.secondProduct);
    }
    for (let index = 0; index < usersWithCart; index += 1) {
        const userId = USER_IDS[index];
        state.users.set(userId, { _id: new mongoose.Types.ObjectId(userId), name: `Customer ${index}`, email: `customer${index}@example.test`, role: 'customer' });
        const items = [{ product: state.product, quantity: 1 }];
        if (addOutOfStockSecondItem) items.push({ product: state.secondProduct, quantity: 1 });
        state.carts.set(userId, { user: userId, items });
    }

    let transactionQueue = Promise.resolve();
    mongoose.startSession = async () => ({
        withTransaction(callback) {
            const operation = transactionQueue.then(async () => {
                const snapshot = {
                    products: new Map([...state.products].map(([id, product]) => [id, { stock: product.stock, sold: product.sold }])),
                    carts: new Map([...state.carts].map(([id, cart]) => [id, structuredClone(cart)])),
                    users: new Map([...state.users].map(([id, user]) => [id, { ...user }])),
                    ordersLength: state.orders.length,
                };
                try {
                    return await callback();
                } catch (error) {
                    for (const [id, values] of snapshot.products) Object.assign(state.products.get(id), values);
                    state.carts = snapshot.carts;
                    state.users = snapshot.users;
                    state.orders.length = snapshot.ordersLength;
                    throw error;
                }
            });
            transactionQueue = operation.catch(() => undefined);
            return operation;
        },
        async endSession() {},
    });

    Cart.findOne = (filter) => ({
        populate() { return this; },
        session: async () => state.carts.get(String(filter.user)) || null,
    });
    Order.findOne = (filter) => ({
        session: async () => {
            const existing = state.orders.find((order) =>
                String(order.user) === String(filter.user) && order.idempotencyKey === filter.idempotencyKey
            );
            if (existing) return existing;
            const order = state.pendingOrder;
            return order && String(order._id) === String(filter._id) && String(order.user) === String(filter.user) ? order : null;
        },
    });
    Order.findOneAndUpdate = async (filter, update) => {
        const order = state.pendingOrder;
        if (!order || order.status !== filter.status) return null;
        Object.assign(order, update.$set || {});
        if (update.$push?.statusHistory) order.statusHistory.push(update.$push.statusHistory);
        return order;
    };
    Cart.deleteOne = async (filter) => { state.carts.delete(String(filter.user)); return { deletedCount: 1 }; };
    Product.updateOne = async (filter, update) => {
        const product = state.products.get(String(filter._id));
        const requiredStock = filter.stock?.$gte;
        if (!product || (requiredStock != null && product.stock < requiredStock)) {
            return { matchedCount: 0 };
        }
        if (update.$inc) {
            product.stock += update.$inc.stock || 0;
            product.sold += update.$inc.sold || 0;
        }
        if (update.$max) product.sold = Math.max(product.sold, update.$max.sold);
        return { matchedCount: 1 };
    };
    User.findByIdAndUpdate = async (id, update) => {
        const user = state.users.get(String(id));
        if (!user) return null;
        Object.assign(user, update);
        return user;
    };
    Order.prototype.save = async function save() {
        state.orders.push(this);
        return this;
    };

    return state;
};

const restoreModels = () => {
    mongoose.startSession = originals.startSession;
    Cart.findOne = originals.cartFindOne;
    Cart.deleteOne = originals.cartDeleteOne;
    Order.findOne = originals.orderFindOne;
    Order.findOneAndUpdate = originals.orderFindOneAndUpdate;
    Product.updateOne = originals.productUpdateOne;
    User.findByIdAndUpdate = originals.userFindByIdAndUpdate;
    Order.prototype.save = originals.orderSave;
};

const checkout = async (userId, idempotencyKey = `00000000-0000-4000-8000-${String(userId).slice(-12)}`) => {
    const response = {
        statusCode: 200,
        status(code) { this.statusCode = code; return this; },
        json(body) { this.body = body; return this; },
    };
    await createOrder({
        user: { id: userId },
        headers: { 'idempotency-key': idempotencyKey },
        body: { shippingAddress: { fullName: 'Aura Customer', phone: '0900000000', address: '123 Nguyễn Huệ' }, shippingFee: -900000 },
    }, response);
    return response;
};

const cancelOrder = async (userId) => {
    const response = {
        statusCode: 200,
        status(code) { this.statusCode = code; return this; },
        json(body) { this.body = body; return this; },
    };
    const { cancelOrder: handler } = require('../src/controllers/orderController');
    await handler({ user: { id: userId }, params: { id: '507f1f77bcf86cd799439014' }, body: { reason: 'Đổi ý' } }, response);
    return response;
};

test('checkout subtracts inventory and persists the server-calculated total', async (t) => {
    const state = buildHarness(3);
    t.after(restoreModels);

    const response = await checkout(USER_IDS[0]);

    assert.equal(response.statusCode, 201);
    assert.equal(state.product.stock, 2);
    assert.equal(state.orders.length, 1);
    assert.equal(state.orders[0].shippingFee, 25000);
    assert.equal(state.orders[0].totalAmount, 125000);
    assert.equal(state.carts.has(USER_IDS[0]), false);
});

test('checkout failure rolls back inventory, order creation, and cart changes', async (t) => {
    const state = buildHarness(0);
    t.after(restoreModels);

    const response = await checkout(USER_IDS[0]);

    assert.equal(response.statusCode, 409);
    assert.equal(state.product.stock, 0);
    assert.equal(state.orders.length, 0);
    assert.equal(state.carts.has(USER_IDS[0]), true);
});

test('checkout rolls back earlier stock deductions if a later cart item is unavailable', async (t) => {
    const state = buildHarness(3, 1, true);
    t.after(restoreModels);

    const response = await checkout(USER_IDS[0]);

    assert.equal(response.statusCode, 409);
    assert.equal(state.product.stock, 3);
    assert.equal(state.product.sold, 0);
    assert.equal(state.secondProduct.stock, 0);
    assert.equal(state.orders.length, 0);
    assert.equal(state.carts.has(USER_IDS[0]), true);
});

test('checkout waives shipping at the configured threshold despite a client fee', async (t) => {
    const state = buildHarness(2);
    state.product.price = 300000;
    t.after(restoreModels);

    const response = await checkout(USER_IDS[0]);

    assert.equal(response.statusCode, 201);
    assert.equal(state.orders[0].shippingFee, 0);
    assert.equal(state.orders[0].totalAmount, 300000);
});

test('retrying checkout with the same idempotency key returns the original order', async (t) => {
    const state = buildHarness(2);
    t.after(restoreModels);
    const key = '00000000-0000-4000-8000-000000000123';

    const first = await checkout(USER_IDS[0], key);
    const retry = await checkout(USER_IDS[0], key);

    assert.equal(first.statusCode, 201);
    assert.equal(retry.statusCode, 200);
    assert.equal(state.orders.length, 1);
    assert.equal(state.product.stock, 1);
});

test('checkout explains when MongoDB is running without transaction support', async (t) => {
    mongoose.startSession = async () => {
        throw new Error('Transaction numbers are only allowed on a replica set member or mongos');
    };
    t.after(restoreModels);

    const response = await checkout(USER_IDS[0]);

    assert.equal(response.statusCode, 503);
    assert.match(response.body.message, /replica set/i);
});

test('concurrent checkouts cannot oversell the last unit', async (t) => {
    const state = buildHarness(1, 2);
    t.after(restoreModels);

    const responses = await Promise.all(USER_IDS.map((userId) => checkout(userId)));

    assert.equal(responses.filter((response) => response.statusCode === 201).length, 1);
    assert.equal(state.product.stock, 0);
    assert.equal(state.orders.length, 1);
});

test('concurrent cancellation requests restock an order exactly once', async (t) => {
    const state = buildHarness(0, 0);
    const userId = USER_IDS[0];
    state.users.set(userId, { _id: new mongoose.Types.ObjectId(userId), name: 'Customer', email: 'customer@example.test', role: 'customer' });
    state.pendingOrder = {
        _id: new mongoose.Types.ObjectId('507f1f77bcf86cd799439014'),
        user: new mongoose.Types.ObjectId(userId),
        status: 'pending',
        paymentStatus: 'unpaid',
        createdAt: new Date(),
        items: [{ product: state.product._id, quantity: 1 }],
        statusHistory: [],
        toObject() { const { toObject, ...order } = this; return { ...order }; },
    };
    t.after(restoreModels);

    const responses = await Promise.all([cancelOrder(userId), cancelOrder(userId)]);

    assert.equal(responses.filter((response) => response.statusCode === 200).length, 1);
    assert.equal(state.pendingOrder.status, 'cancelled');
    assert.equal(state.product.stock, 1);
    assert.equal(state.product.sold, 0);
});

test('admin order state machine permits only adjacent business transitions', () => {
    assert.equal(canTransitionOrderStatus('pending', 'confirmed'), true);
    assert.equal(canTransitionOrderStatus('preparing', 'cancellation_requested'), true);
    assert.equal(canTransitionOrderStatus('pending', 'delivered'), false);
    assert.equal(canTransitionOrderStatus('shipping', 'cancelled'), false);
    assert.equal(canTransitionOrderStatus('delivered', 'cancelled'), false);
});
