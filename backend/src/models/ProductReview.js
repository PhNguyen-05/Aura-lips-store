const mongoose = require('mongoose');

const reviewReplySchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    comment: { type: String, trim: true, required: true, maxlength: 2000 },
}, { timestamps: true });

const productReviewSchema = new mongoose.Schema({
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, required: true, maxlength: 3000 },
    replies: [reviewReplySchema],
    isVisible: { type: Boolean, default: true },
    adminReply: { type: String, trim: true, maxlength: 2000, default: '' },
    repliedAt: Date,
    repliedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

productReviewSchema.index({ product: 1, user: 1 }, { unique: true });

module.exports = mongoose.model('ProductReview', productReviewSchema);
