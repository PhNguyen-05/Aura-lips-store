const mongoose = require('mongoose');
const ProductReview = require('../models/ProductReview');
const Product = require('../models/Product');
const ReviewModeration = require('../models/ReviewModeration');
const { parsePagination } = require('../utils/pagination');
const { respondWithInternalError } = require('../middleware/errorHandler');

const getProductReviews = async (req, res) => {
    try {
        const { productId } = req.query;
        if (!mongoose.isValidObjectId(productId)) return res.status(400).json({ message: 'Mã sản phẩm không hợp lệ.' });
        const [reviews, summary] = await Promise.all([
            ProductReview.find({ product: productId, isVisible: true })
                .populate('user', 'name')
                .populate('repliedBy', 'name')
                .populate('replies.user', 'name')
                .sort({ createdAt: -1 })
                .limit(100),
            ProductReview.aggregate([
                { $match: { product: new mongoose.Types.ObjectId(productId), isVisible: true } },
                { $group: { _id: '$product', averageRating: { $avg: '$rating' }, reviewCount: { $sum: 1 } } },
            ]),
        ]);
        res.json({
            data: reviews,
            averageRating: summary[0]?.averageRating || 0,
            reviewCount: summary[0]?.reviewCount || 0,
        });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const getMyProductReview = async (req, res) => {
    try {
        const { productId } = req.query;
        if (!mongoose.isValidObjectId(productId)) return res.status(400).json({ message: 'Mã sản phẩm không hợp lệ.' });
        const review = await ProductReview.findOne({ product: productId, user: req.user.id });
        res.json({ review: review || null });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const createReview = async (req, res) => {
    try {
        if (req.user.role === 'admin') return res.status(403).json({ message: 'Tài khoản admin không được tạo đánh giá.' });
        const { productId, rating, comment } = req.body || {};
        if (!mongoose.isValidObjectId(productId)) return res.status(400).json({ message: 'Mã sản phẩm không hợp lệ.' });
        const productExists = await Product.exists({ _id: productId });
        if (!productExists) return res.status(404).json({ message: 'Không tìm thấy sản phẩm.' });
        const review = await ProductReview.create({ product: productId, user: req.user.id, rating, comment });
        await review.populate('user', 'name');
        res.status(201).json({ message: 'Cảm ơn bạn đã đánh giá sản phẩm.', review });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ message: 'Bạn đã đánh giá sản phẩm này rồi.' });
        if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: 'Nội dung đánh giá không hợp lệ.' });
        return respondWithInternalError(res, error);
    }
};

const updateOwnReview = async (req, res) => {
    try {
        if (req.user.role === 'admin') return res.status(403).json({ message: 'Admin không được chỉnh sửa đánh giá của khách hàng.' });
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Mã đánh giá không hợp lệ.' });
        const { rating, comment } = req.body || {};
        const review = await ProductReview.findOneAndUpdate(
            { _id: req.params.id, user: req.user.id },
            { $set: { rating, comment } },
            { new: true, runValidators: true }
        ).populate('user', 'name');
        if (!review) return res.status(404).json({ message: 'Không tìm thấy đánh giá của bạn.' });
        res.json({ message: 'Đã cập nhật đánh giá.', review });
    } catch (error) {
        if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: 'Nội dung đánh giá không hợp lệ.' });
        return respondWithInternalError(res, error);
    }
};

const addReviewReply = async (req, res) => {
    try {
        if (req.user.role === 'admin') return res.status(403).json({ message: 'Admin vui lòng dùng chức năng phản hồi của quản trị viên.' });
        const review = await ProductReview.findOne({ _id: req.params.id, isVisible: true });
        if (!review) return res.status(404).json({ message: 'Không tìm thấy bình luận.' });
        review.replies.push({ user: req.user.id, comment: req.body.comment.trim() });
        await review.save();
        await review.populate('replies.user', 'name');
        res.status(201).json({ message: 'Đã gửi bình luận trả lời.', review });
    } catch (error) {
        if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: 'Nội dung trả lời không hợp lệ.' });
        return respondWithInternalError(res, error);
    }
};

const deleteOwnReview = async (req, res) => {
    try {
        if (req.user.role === 'admin') return res.status(403).json({ message: 'Admin chỉ được gỡ bình luận qua công cụ kiểm duyệt.' });
        const review = await ProductReview.findOneAndDelete({ _id: req.params.id, user: req.user.id });
        if (!review) return res.status(404).json({ message: 'Không tìm thấy đánh giá của bạn.' });
        res.json({ message: 'Đã xóa đánh giá.' });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const getAdminReviews = async (req, res) => {
    try {
        const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 50 });
        const filter = {};
        if (req.query.rating) filter.rating = Number(req.query.rating);
        if (req.query.visible === 'true') filter.isVisible = true;
        if (req.query.visible === 'false') filter.isVisible = false;
        if (req.query.search) {
            const safeSearch = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            filter.comment = { $regex: safeSearch, $options: 'i' };
        }
        const [data, total] = await Promise.all([
            ProductReview.find(filter).populate('user', 'name email').populate('product', 'name lineName images').populate('repliedBy', 'name').populate('replies.user', 'name').sort({ createdAt: -1 }).skip(skip).limit(limit),
            ProductReview.countDocuments(filter),
        ]);
        res.json({ data, page, limit, total, totalPages: Math.ceil(total / limit) });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const replyAdminReview = async (req, res) => {
    try {
        const review = await ProductReview.findById(req.params.id).populate('user', 'name email').populate('product', 'name lineName images');
        if (!review) return res.status(404).json({ message: 'Không tìm thấy bình luận.' });
        const reply = req.body.reply.trim();
        await ReviewModeration.create({ reviewId: review._id, productName: review.product?.name || '', customerName: review.user?.name || '', comment: review.comment, action: 'reply', reason: 'Phản hồi hỗ trợ khách hàng', reply, moderator: req.user.id });
        review.adminReply = reply;
        review.repliedAt = new Date();
        review.repliedBy = req.user.id;
        await review.save();
        await review.populate('repliedBy', 'name');
        res.json({ message: 'Đã gửi phản hồi.', review });
    } catch (error) {
        if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: 'Nội dung phản hồi không hợp lệ.' });
        return respondWithInternalError(res, error);
    }
};

const deleteAdminReview = async (req, res) => {
    try {
        const review = await ProductReview.findById(req.params.id).populate('user', 'name').populate('product', 'name');
        if (!review) return res.status(404).json({ message: 'Không tìm thấy đánh giá.' });
        await ReviewModeration.create({ reviewId: review._id, productName: review.product?.name || '', customerName: review.user?.name || '', comment: review.comment, action: 'delete', reason: req.body.reason.trim(), moderator: req.user.id });
        await review.deleteOne();
        res.json({ message: 'Đã xóa đánh giá.' });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

module.exports = { getProductReviews, getMyProductReview, createReview, updateOwnReview, deleteOwnReview, addReviewReply, getAdminReviews, replyAdminReview, deleteAdminReview };
