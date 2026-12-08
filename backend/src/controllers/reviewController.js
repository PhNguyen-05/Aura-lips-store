const mongoose = require('mongoose');
const ProductReview = require('../models/ProductReview');
const Product = require('../models/Product');
const User = require('../models/User');
const Order = require('../models/Order');
const { parsePagination } = require('../utils/pagination');
const { respondWithInternalError } = require('../middleware/errorHandler');

const getProductReviews = async (req, res) => {
    try {
        const { productId } = req.query;
        if (!mongoose.isValidObjectId(productId)) return res.status(400).json({ message: 'Mã sản phẩm không hợp lệ.' });
        const [reviews, summary] = await Promise.all([
            ProductReview.find({ product: productId, isVisible: true })
                .populate('user', 'name')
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
        const { productId, rating, title = '', comment } = req.body || {};
        if (!mongoose.isValidObjectId(productId)) return res.status(400).json({ message: 'Mã sản phẩm không hợp lệ.' });
        const productExists = await Product.exists({ _id: productId });
        if (!productExists) return res.status(404).json({ message: 'Không tìm thấy sản phẩm.' });
        const purchased = await Order.exists({
            user: req.user.id,
            status: 'delivered',
            'items.product': productId,
        });
        if (!purchased) return res.status(403).json({ message: 'Bạn chỉ có thể đánh giá sản phẩm đã nhận hàng.' });
        const review = await ProductReview.create({ product: productId, user: req.user.id, rating, title, comment });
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
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Mã đánh giá không hợp lệ.' });
        const { rating, title = '', comment } = req.body || {};
        const review = await ProductReview.findOneAndUpdate(
            { _id: req.params.id, user: req.user.id },
            { $set: { rating, title, comment } },
            { new: true, runValidators: true }
        ).populate('user', 'name');
        if (!review) return res.status(404).json({ message: 'Không tìm thấy đánh giá của bạn.' });
        res.json({ message: 'Đã cập nhật đánh giá.', review });
    } catch (error) {
        if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: 'Nội dung đánh giá không hợp lệ.' });
        return respondWithInternalError(res, error);
    }
};

const deleteOwnReview = async (req, res) => {
    try {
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
            filter.$or = [{ comment: { $regex: safeSearch, $options: 'i' } }, { title: { $regex: safeSearch, $options: 'i' } }];
        }
        const [data, total] = await Promise.all([
            ProductReview.find(filter).populate('user', 'name email').populate('product', 'name lineName images').sort({ createdAt: -1 }).skip(skip).limit(limit),
            ProductReview.countDocuments(filter),
        ]);
        res.json({ data, page, limit, total, totalPages: Math.ceil(total / limit) });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const createAdminReview = async (req, res) => {
    try {
        const { productId, userId, rating, title = '', comment, isVisible = true } = req.body || {};
        const [productExists, userExists] = await Promise.all([
            Product.exists({ _id: productId }),
            User.exists({ _id: userId }),
        ]);
        if (!productExists || !userExists) return res.status(404).json({ message: 'Không tìm thấy sản phẩm hoặc tài khoản.' });
        const review = await ProductReview.create({ product: productId, user: userId, rating, title, comment, isVisible });
        await review.populate([{ path: 'user', select: 'name email' }, { path: 'product', select: 'name lineName images' }]);
        res.status(201).json({ message: 'Đã tạo đánh giá.', review });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ message: 'Khách hàng này đã đánh giá sản phẩm.' });
        if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: 'Thông tin đánh giá không hợp lệ.' });
        return respondWithInternalError(res, error);
    }
};

const updateAdminReview = async (req, res) => {
    try {
        const { rating, title, comment, isVisible } = req.body || {};
        const update = Object.fromEntries(Object.entries({ rating, title, comment, isVisible }).filter(([, value]) => value !== undefined));
        const review = await ProductReview.findByIdAndUpdate(req.params.id, { $set: update }, { new: true, runValidators: true })
            .populate('user', 'name email').populate('product', 'name lineName images');
        if (!review) return res.status(404).json({ message: 'Không tìm thấy đánh giá.' });
        res.json({ message: 'Đã cập nhật đánh giá.', review });
    } catch (error) {
        if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: 'Thông tin đánh giá không hợp lệ.' });
        return respondWithInternalError(res, error);
    }
};

const deleteAdminReview = async (req, res) => {
    try {
        const review = await ProductReview.findByIdAndDelete(req.params.id);
        if (!review) return res.status(404).json({ message: 'Không tìm thấy đánh giá.' });
        res.json({ message: 'Đã xóa đánh giá.' });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

module.exports = { getProductReviews, getMyProductReview, createReview, updateOwnReview, deleteOwnReview, getAdminReviews, createAdminReview, updateAdminReview, deleteAdminReview };
