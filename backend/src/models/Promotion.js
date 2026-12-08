const mongoose = require('mongoose');

const promotionSchema = new mongoose.Schema({
    title: { type: String, required: true },
    description: { type: String },
    image: { type: String },
    discountText: { type: String },
    type: { type: String, enum: ['voucher', 'freeship', 'product-sale', 'banner'], default: 'voucher' },
    code: { type: String, trim: true, uppercase: true, maxlength: 40, default: '' },
    discountType: { type: String, enum: ['amount', 'percent'], default: 'amount' },
    discountValue: { type: Number, min: 0, default: 0 },
    minimumOrder: { type: Number, min: 0, default: 0 },
    maxDiscount: { type: Number, min: 0, default: 0 },
    startsAt: { type: Date },
    endsAt: { type: Date },
    usageLimit: { type: Number, min: 0, default: 0 },
    usageCount: { type: Number, min: 0, default: 0 },
    firstOrderOnly: { type: Boolean, default: false },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
    shippingDiscount: { type: Number, min: 0, default: 0 },
    link: { type: String, default: '/shop' },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
}, { timestamps: true });

module.exports = mongoose.model('Promotion', promotionSchema);
