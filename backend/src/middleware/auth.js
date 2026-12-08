require('dotenv').config();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getAuthCookie } = require('../services/authCookie');

const auth = async (req, res, next) => {
    const token = getAuthCookie(req);

    if (!token) {
        return res.status(401).json({ message: 'Bạn chưa đăng nhập.' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select('role isVerified isLocked authVersion');
        if (user?.isLocked) return res.status(403).json({ message: 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.', reason: user.lockReason || '' });
        if (!user || user.isVerified === false || (decoded.ver || 0) !== (user.authVersion || 0)) {
            return res.status(401).json({ message: 'Phiên đăng nhập không còn hợp lệ.' });
        }
        req.user = {
            id: user._id.toString(),
            role: user.role,
        };
        next();
    } catch {
        return res.status(401).json({ message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
    }
};

module.exports = auth;
