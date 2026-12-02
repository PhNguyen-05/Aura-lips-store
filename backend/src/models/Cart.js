const mongoose = require('mongoose');

const cartSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: [{
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
        quantity: { type: Number, default: 1 },
        color: String,
        variant: { type: mongoose.Schema.Types.ObjectId }
    }]
}, { timestamps: true });

cartSchema.index({ user: 1 }, { unique: true, name: 'user_unique' });

module.exports = mongoose.model('Cart', cartSchema);
