const crypto = require('crypto');
const User = require('../models/User');
const Order = require('../models/Order');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { sendOtpEmail, isEmailConfigured } = require('../services/emailService');
const { setAuthCookie, clearAuthCookie, getAuthCookie } = require('../services/authCookie');
const { respondWithInternalError } = require('../middleware/errorHandler');

const OTP_EXPIRES_MS = 15 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

const generateOtp = () => String(crypto.randomInt(100000, 1000000));

const hashOtp = (otp) => crypto.createHash('sha256').update(otp).digest('hex');

const sanitizeUser = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone || '',
    address: user.address || '',
    isVerified: user.isVerified !== false,
});

const getProfileUrl = (role) => (role === 'admin' ? '/admin/dashboard' : '/user/profile');

const signToken = (user) =>
    jwt.sign({ id: user._id, ver: user.authVersion || 0 }, process.env.JWT_SECRET, {
        expiresIn: '1h',
    });

const register = async (req, res) => {
    try {
        const { name, email, password } = req.body;
        if (!isEmailConfigured()) {
            return res.status(503).json({ message: 'Hệ thống email chưa được cấu hình. Không thể tạo tài khoản khi chưa gửi được OTP.' });
        }
        const existingUser = await User.findOne({ email });
        if (existingUser) return res.status(400).json({ message: 'Email đã tồn tại' });

        const otp = generateOtp();
        const user = await User.create({
            name,
            email,
            password,
            isVerified: false,
            otp: hashOtp(otp),
            otpExpires: Date.now() + OTP_EXPIRES_MS,
            otpAttempts: 0,
        });

        try {
            await sendOtpEmail(user.email, otp, 'verify');
        } catch (mailError) {
            await User.findByIdAndDelete(user._id);
            const mailErrorType = /^[A-Za-z][A-Za-z0-9]*$/.test(mailError.name || '') ? mailError.name : 'Error';
            console.error(`[Aura Lips] Registration email delivery failed (${mailErrorType}).`);
            return res.status(503).json({ message: 'Không thể gửi email OTP. Vui lòng thử lại sau.' });
        }

        res.status(201).json({
            message: 'Đăng ký thành công. Vui lòng kiểm tra email để nhập mã OTP kích hoạt.',
            email: user.email,
            requiresVerification: true,
        });
    } catch (error) {
        if (error.code === 11000 && error.keyPattern?.email) {
            return res.status(409).json({ message: 'Email đã tồn tại' });
        }
        return respondWithInternalError(res, error);
    }
};

const verifyEmail = async (req, res) => {
    try {
        const { email, otp } = req.body;
        const user = await User.findOne({ email });
        if (!user) return res.status(400).json({ message: 'Email hoặc mã OTP không đúng' });
        if (user.isVerified) {
            return res.json({ message: 'Tài khoản đã được kích hoạt. Bạn có thể đăng nhập.' });
        }
        if (!user.otp || !user.otpExpires || user.otpExpires < Date.now()) {
            return res.status(400).json({ message: 'Mã OTP đã hết hạn. Vui lòng gửi lại mã.' });
        }
        if ((user.otpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
            return res.status(429).json({ message: 'Bạn đã nhập sai mã quá nhiều lần. Vui lòng gửi lại mã OTP.' });
        }
        if (user.otp !== hashOtp(otp)) {
            user.otpAttempts = (user.otpAttempts || 0) + 1;
            await user.save({ validateBeforeSave: false });
            return res.status(400).json({ message: 'Email hoặc mã OTP không đúng' });
        }

        user.isVerified = true;
        user.otp = undefined;
        user.otpExpires = undefined;
        user.otpAttempts = 0;
        await user.save({ validateBeforeSave: false });

        res.json({ message: 'Kích hoạt tài khoản thành công. Bạn có thể đăng nhập ngay.' });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const resendOtp = async (req, res) => {
    try {
        const { email } = req.body;
        const user = await User.findOne({ email });
        const genericMessage = 'Nếu email tồn tại và chưa kích hoạt, mã OTP mới đã được gửi.';

        if (!user || user.isVerified) {
            return res.json({ message: genericMessage });
        }

        if (!isEmailConfigured()) {
            return res.status(503).json({ message: 'Hệ thống email chưa được cấu hình.' });
        }

        const otp = generateOtp();
        user.otp = hashOtp(otp);
        user.otpExpires = Date.now() + OTP_EXPIRES_MS;
        user.otpAttempts = 0;
        await user.save({ validateBeforeSave: false });

        await sendOtpEmail(user.email, otp, 'verify');
        res.json({ message: genericMessage });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email });
        if (!user) return res.status(400).json({ message: 'Email hoặc mật khẩu không đúng' });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ message: 'Email hoặc mật khẩu không đúng' });

        if (user.isLocked) return res.status(403).json({ message: 'Tài khoản của bạn đã bị khóa.', reason: user.lockReason || '' });

        if (user.isVerified === false) {
            return res.status(403).json({
                message: 'Tài khoản chưa được kích hoạt. Vui lòng xác nhận OTP qua email.',
                requiresVerification: true,
                email: user.email,
            });
        }

        setAuthCookie(res, signToken(user));
        const userData = sanitizeUser(user);

        res.json({
            message: 'Đăng nhập thành công',
            user: userData,
            redirectUrl: getProfileUrl(user.role),
            profileUrl: getProfileUrl(user.role),
        });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;

        if (!isEmailConfigured()) {
            return res.status(503).json({
                message: 'Hệ thống email chưa được cấu hình. Vui lòng liên hệ quản trị viên.',
            });
        }

        const user = await User.findOne({
            email: new RegExp(`^${email.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
        });
        const genericMessage =
            'Nếu email đã đăng ký, mã OTP sẽ được gửi đến hộp thư của bạn. Vui lòng kiểm tra cả thư mục Spam.';

        if (!user) {
            return res.json({ message: genericMessage });
        }

        const otp = generateOtp();
        user.resetPasswordToken = hashOtp(otp);
        user.resetPasswordExpires = Date.now() + OTP_EXPIRES_MS;
        user.resetPasswordAttempts = 0;
        await user.save({ validateBeforeSave: false });

        try {
            await sendOtpEmail(user.email, otp, 'reset');
        } catch (mailError) {
            user.resetPasswordToken = undefined;
            user.resetPasswordExpires = undefined;
            await user.save({ validateBeforeSave: false });
            const mailErrorType = /^[A-Za-z][A-Za-z0-9]*$/.test(mailError.name || '') ? mailError.name : 'Error';
            const mailErrorCode = /^[A-Z0-9_]+$/.test(mailError.code || '') ? mailError.code : 'UNKNOWN';
            console.error(`[Aura Lips] Password reset email delivery failed (${mailErrorType}, ${mailErrorCode}).`);
            const mailMessage = mailError.code === 'EAUTH'
                ? 'Máy chủ email từ chối đăng nhập. Hãy kiểm tra SMTP_USER và App Password trong backend/.env.'
                : mailError.code === 'SMTP_RECIPIENT_REJECTED'
                    ? 'Máy chủ email từ chối địa chỉ nhận. Hãy kiểm tra email đăng ký và cấu hình SMTP_FROM.'
                : ['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'ECONNREFUSED'].includes(mailError.code)
                    ? 'Máy chủ không kết nối được SMTP. Hãy kiểm tra SMTP_SERVICE/SMTP_HOST và kết nối mạng.'
                    : 'Không gửi được email. Hãy kiểm tra SMTP_USER, App Password và cấu hình SMTP trong backend/.env.';
            return res.status(503).json({
                message: mailMessage,
            });
        }

        res.json({ message: genericMessage, email: user.email });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const resetPassword = async (req, res) => {
    try {
        const { email, otp, password } = req.body;
        const pendingUser = await User.findOne({ email });
        if (pendingUser && (pendingUser.resetPasswordAttempts || 0) >= MAX_OTP_ATTEMPTS) {
            return res.status(429).json({ message: 'Bạn đã nhập sai mã quá nhiều lần. Vui lòng yêu cầu mã OTP mới.' });
        }

        const user = await User.findOne({
            email,
            resetPasswordToken: hashOtp(otp),
            resetPasswordExpires: { $gt: Date.now() },
        });

        if (!user) {
            if (pendingUser?.resetPasswordToken && pendingUser.resetPasswordExpires > Date.now()) {
                pendingUser.resetPasswordAttempts = (pendingUser.resetPasswordAttempts || 0) + 1;
                await pendingUser.save({ validateBeforeSave: false });
            }
            return res.status(400).json({ message: 'Mã OTP không hợp lệ hoặc đã hết hạn' });
        }

        user.password = password;
        user.authVersion = (user.authVersion || 0) + 1;
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        user.resetPasswordAttempts = 0;
        await user.save();

        res.json({ message: 'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập ngay.' });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const getProfile = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('-password -otp -resetPasswordToken');
        if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng' });

        const orderCount = await Order.countDocuments({ user: user._id });

        res.json({
            user: {
                ...sanitizeUser(user),
                createdAt: user.createdAt,
            },
            stats: { orderCount },
        });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const updateProfile = async (req, res) => {
    try {
        const { name, phone, address } = req.body;
        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng' });

        if (name !== undefined) user.name = name;
        if (phone !== undefined) user.phone = phone;
        if (address !== undefined) user.address = address;
        await user.save();

        res.json({ message: 'Cập nhật hồ sơ thành công', user: sanitizeUser(user) });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng' });

        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Mật khẩu hiện tại không đúng' });
        }

        user.password = newPassword;
        user.authVersion = (user.authVersion || 0) + 1;
        await user.save();

        setAuthCookie(res, signToken(user));
        res.json({ message: 'Đổi mật khẩu thành công' });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const googleAuth = async (req, res) => {
    try {
        const { credential } = req.body;
        if (!credential) return res.status(400).json({ message: 'Thiếu thông tin xác thực Google.' });
        if (!process.env.GOOGLE_CLIENT_ID) {
            return res.status(503).json({ message: 'Đăng nhập Google chưa được cấu hình trên máy chủ.' });
        }

        const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
        if (!response.ok) return res.status(401).json({ message: 'Phiên xác thực Google không hợp lệ.' });
        const googleUser = await response.json();
        if (googleUser.aud !== process.env.GOOGLE_CLIENT_ID || googleUser.email_verified !== 'true' || !googleUser.email) {
            return res.status(401).json({ message: 'Không thể xác minh tài khoản Google này.' });
        }

        const email = googleUser.email.toLowerCase();
        let user = await User.findOne({ email });
        if (!user) {
            user = await User.create({
                name: googleUser.name || email.split('@')[0],
                email,
                password: crypto.randomBytes(32).toString('hex'),
                isVerified: true,
            });
        } else if (!user.isVerified) {
            user.isVerified = true;
            user.otp = undefined;
            user.otpExpires = undefined;
            await user.save({ validateBeforeSave: false });
        }

        setAuthCookie(res, signToken(user));
        res.json({
            user: sanitizeUser(user),
            redirectUrl: getProfileUrl(user.role),
        });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const logout = async (req, res) => {
    const token = getAuthCookie(req);
    if (token) {
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            await User.updateOne({ _id: decoded.id, authVersion: decoded.ver || 0 }, { $inc: { authVersion: 1 } });
        } catch {
            // Always clear an invalid or expired cookie as well.
        }
    }
    clearAuthCookie(res);
    res.json({ message: 'Đã đăng xuất.' });
};

module.exports = {
    register,
    verifyEmail,
    resendOtp,
    login,
    logout,
    forgotPassword,
    resetPassword,
    getProfile,
    updateProfile,
    changePassword,
    googleAuth,
};
