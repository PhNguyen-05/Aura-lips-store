const mongoose = require('mongoose');

const reviewModerationSchema = new mongoose.Schema({
    reviewId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    productName: { type: String, default: '' },
    customerName: { type: String, default: '' },
    comment: { type: String, default: '' },
    action: { type: String, enum: ['reply', 'delete'], required: true },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    reply: { type: String, default: '' },
    moderator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

module.exports = mongoose.model('ReviewModeration', reviewModerationSchema);
