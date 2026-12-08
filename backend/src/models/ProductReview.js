const mongoose = require('mongoose');

const productReviewSchema = new mongoose.Schema({
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, trim: true, maxlength: 120, default: '' },
    comment: { type: String, trim: true, required: true, maxlength: 3000 },
    isVisible: { type: Boolean, default: true },
}, { timestamps: true });

productReviewSchema.index({ product: 1, user: 1 }, { unique: true });

module.exports = mongoose.model('ProductReview', productReviewSchema);
