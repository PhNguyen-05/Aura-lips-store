const mongoose = require('mongoose');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const ProductReview = require('../models/ProductReview');
const { parsePagination } = require('../utils/pagination');
const { respondWithInternalError } = require('../middleware/errorHandler');

const safeUserFields = 'name email role phone address isVerified isLocked lockReason lockedAt accountStatusHistory createdAt updatedAt';
const publicAdminUser = (user) => ({
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone || '',
    address: user.address || '',
    isVerified: user.isVerified !== false,
    isLocked: user.isLocked === true,
    lockReason: user.lockReason || '',
    lockedAt: user.lockedAt || null,
    accountStatusHistory: user.accountStatusHistory || [],
    createdAt: user.createdAt,
});

const getDashboard = async (req, res) => {
    try {
        const [products, users, orders, reviews, openOrders, lowStock, revenue, latestOrders] = await Promise.all([
            Product.countDocuments(),
            User.countDocuments({ role: 'customer' }),
            Order.countDocuments(),
            ProductReview.countDocuments(),
            Order.countDocuments({ status: { $in: ['pending', 'confirmed', 'preparing', 'shipping', 'cancellation_requested'] } }),
            Product.countDocuments({
                $expr: {
                    $and: [
                        { $gt: ['$stock', 0] },
                        { $lte: ['$stock', { $ifNull: ['$lowStockThreshold', 5] }] },
                    ],
                },
            }),
            Order.aggregate([
                { $match: { status: 'delivered', paymentStatus: 'paid' } },
                { $group: { _id: null, total: { $sum: '$totalAmount' } } },
            ]),
            Order.find().populate('user', 'name email').sort({ createdAt: -1 }).limit(6),
        ]);
        res.json({
            stats: { products, users, orders, reviews, openOrders, lowStock, deliveredRevenue: revenue[0]?.total || 0 },
            latestOrders,
        });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const getAdminUsers = async (req, res) => {
    try {
        const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 50 });
        const filter = {};
        if (['customer', 'admin'].includes(req.query.role)) filter.role = req.query.role;
        if (req.query.search) {
            const safeSearch = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            filter.$or = [
                { name: { $regex: safeSearch, $options: 'i' } },
                { email: { $regex: safeSearch, $options: 'i' } },
                { phone: { $regex: safeSearch, $options: 'i' } },
            ];
        }
        const [users, total] = await Promise.all([
            User.find(filter).select(safeUserFields).sort({ createdAt: -1 }).skip(skip).limit(limit),
            User.countDocuments(filter),
        ]);
        res.json({ data: users.map(publicAdminUser), page, limit, total, totalPages: Math.ceil(total / limit) });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const setUserLock = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Mã tài khoản không hợp lệ.' });
        const target = await User.findById(req.params.id);
        if (!target) return res.status(404).json({ message: 'Không tìm thấy tài khoản.' });
        if (target.role === 'admin') return res.status(403).json({ message: 'Không thể khóa tài khoản admin tại mục quản lý người dùng.' });
        const { locked, reason } = req.body || {};
        target.isLocked = locked;
        target.lockReason = reason.trim();
        target.lockedAt = locked ? new Date() : undefined;
        target.lockedBy = locked ? req.user.id : undefined;
        target.accountStatusHistory.push({ locked, reason: reason.trim(), changedBy: req.user.id, changedAt: new Date() });
        target.authVersion = (target.authVersion || 0) + 1;
        await target.save();
        res.json({ message: locked ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.', user: publicAdminUser(target) });
    } catch (error) {
        if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: 'Thông tin khóa tài khoản không hợp lệ.' });
        return respondWithInternalError(res, error);
    }
};

module.exports = { getDashboard, getAdminUsers, setUserLock };
