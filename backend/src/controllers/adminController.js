const mongoose = require('mongoose');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const ProductReview = require('../models/ProductReview');
const Cart = require('../models/Cart');
const { parsePagination } = require('../utils/pagination');
const { respondWithInternalError } = require('../middleware/errorHandler');

const safeUserFields = 'name email role phone address isVerified createdAt updatedAt';
const publicAdminUser = (user) => ({
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone || '',
    address: user.address || '',
    isVerified: user.isVerified !== false,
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
            Product.countDocuments({ stock: { $gt: 0, $lte: 5 } }),
            Order.aggregate([
                { $match: { status: 'delivered' } },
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

const createAdminUser = async (req, res) => {
    try {
        const { name, email, password, role = 'customer', phone = '', address = '' } = req.body || {};
        const user = await User.create({ name: name.trim(), email: email.trim().toLowerCase(), password, role, phone, address, isVerified: true });
        res.status(201).json({ message: 'Đã tạo tài khoản.', user: publicAdminUser(user) });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ message: 'Email này đã được sử dụng.' });
        if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: 'Thông tin tài khoản không hợp lệ.' });
        return respondWithInternalError(res, error);
    }
};

const updateAdminUser = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Mã tài khoản không hợp lệ.' });
        const target = await User.findById(req.params.id);
        if (!target) return res.status(404).json({ message: 'Không tìm thấy tài khoản.' });
        const { name, email, password, phone, address, role, isVerified } = req.body || {};
        if (target._id.toString() === req.user.id && ((role && role !== target.role) || isVerified === false)) {
            return res.status(409).json({ message: 'Không thể thay đổi quyền hoặc trạng thái xác minh của chính tài khoản đang đăng nhập.' });
        }
        if (target.role === 'admin' && target.isVerified !== false && (role === 'customer' || isVerified === false)) {
            const adminCount = await User.countDocuments({ role: 'admin', isVerified: true });
            if (adminCount <= 1) return res.status(409).json({ message: 'Hệ thống cần có ít nhất một quản trị viên đang hoạt động.' });
        }
        if (role === 'admin' && target.role !== 'admin' && !password) {
            return res.status(400).json({ message: 'Hãy đặt mật khẩu mới tối thiểu 12 ký tự khi nâng tài khoản thành admin.' });
        }
        if ((role === 'admin' || target.role === 'admin') && password && password.length < 12) {
            return res.status(400).json({ message: 'Mật khẩu admin phải có ít nhất 12 ký tự.' });
        }
        const shouldRevokeSessions = Boolean(password) || (role !== undefined && role !== target.role) || (isVerified === false && target.isVerified !== false);
        if (name !== undefined) target.name = name.trim();
        if (email !== undefined) target.email = email.trim().toLowerCase();
        if (password) target.password = password;
        if (phone !== undefined) target.phone = phone;
        if (address !== undefined) target.address = address;
        if (role !== undefined) target.role = role;
        if (isVerified !== undefined) target.isVerified = isVerified;
        if (shouldRevokeSessions) target.authVersion = (target.authVersion || 0) + 1;
        await target.save();
        res.json({ message: 'Đã cập nhật tài khoản.', user: publicAdminUser(target) });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ message: 'Email này đã được sử dụng.' });
        if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: 'Thông tin tài khoản không hợp lệ.' });
        return respondWithInternalError(res, error);
    }
};

const deleteAdminUser = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Mã tài khoản không hợp lệ.' });
        if (req.params.id === req.user.id) return res.status(409).json({ message: 'Không thể xóa tài khoản đang đăng nhập.' });
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'Không tìm thấy tài khoản.' });
        if (user.role === 'admin' && user.isVerified !== false && await User.countDocuments({ role: 'admin', isVerified: true }) <= 1) {
            return res.status(409).json({ message: 'Hệ thống cần có ít nhất một quản trị viên.' });
        }
        await Promise.all([
            User.findByIdAndDelete(user._id),
            Cart.deleteOne({ user: user._id }),
        ]);
        res.json({ message: 'Đã xóa tài khoản. Lịch sử đơn hàng được giữ lại.' });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

module.exports = { getDashboard, getAdminUsers, createAdminUser, updateAdminUser, deleteAdminUser };
