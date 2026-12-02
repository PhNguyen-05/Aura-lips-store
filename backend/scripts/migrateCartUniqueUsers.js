require('dotenv').config();
const mongoose = require('mongoose');

// Run while the API is stopped. Duplicate user carts are merged transactionally
// before the unique user index is created.
mongoose.set('autoIndex', false);
const Cart = require('../src/models/Cart');

const run = async () => {
    if (!process.env.MONGO_DB_URL) throw new Error('MONGO_DB_URL is required.');
    await mongoose.connect(process.env.MONGO_DB_URL);

    const duplicates = await Cart.aggregate([
        { $group: { _id: '$user', cartIds: { $push: '$_id' }, count: { $sum: 1 } } },
        { $match: { count: { $gt: 1 } } },
    ]);

    const session = await mongoose.startSession();
    try {
        await session.withTransaction(async () => {
            for (const group of duplicates) {
                const carts = await Cart.find({ _id: { $in: group.cartIds } }).sort({ createdAt: 1 }).session(session);
                const mergedItems = new Map();
                for (const cart of carts) {
                    for (const item of cart.items) {
                        const key = `${item.product.toString()}:${item.variant?.toString() || 'default'}`;
                        const current = mergedItems.get(key);
                        const quantity = (current?.quantity || 0) + Number(item.quantity || 0);
                        if (!Number.isSafeInteger(quantity) || quantity > 99) {
                            throw new Error('A duplicate cart line exceeds the supported quantity. Resolve that user cart manually before rerunning.');
                        }
                        mergedItems.set(key, current
                            ? { ...current, quantity }
                            : { product: item.product, variant: item.variant || null, color: item.color, quantity });
                    }
                }

                await Cart.updateOne(
                    { _id: carts[0]._id },
                    { $set: { items: [...mergedItems.values()] } },
                    { session }
                );
                await Cart.deleteMany({ _id: { $in: carts.slice(1).map((cart) => cart._id) } }, { session });
            }
        });
        await Cart.collection.createIndex({ user: 1 }, { unique: true, name: 'user_unique' });
        console.log(`[Aura Lips] Cart migration completed. Merged ${duplicates.length} duplicate user cart(s).`);
    } finally {
        await session.endSession();
        await mongoose.disconnect();
    }
};

run().catch(async (error) => {
    console.error(`[Aura Lips] Cart migration failed (${error.name || 'Error'}).`);
    await mongoose.disconnect().catch(() => undefined);
    process.exitCode = 1;
});
