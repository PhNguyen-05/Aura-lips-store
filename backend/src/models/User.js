const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { 
        type: String, 
        enum: ['customer', 'admin'], 
        default: 'customer' 
    },
    phone: String,
    address: String,
    isVerified: { type: Boolean, default: false },
    isLocked: { type: Boolean, default: false },
    lockReason: { type: String, trim: true, maxlength: 500, default: '' },
    lockedAt: Date,
    lockedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    accountStatusHistory: [{
        locked: { type: Boolean, required: true },
        reason: { type: String, required: true, trim: true, maxlength: 500 },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        changedAt: { type: Date, default: Date.now },
    }],
    otp: String,
    otpExpires: Date,
    otpAttempts: { type: Number, default: 0 },
    resetPasswordToken: String,
    resetPasswordExpires: Date,
    resetPasswordAttempts: { type: Number, default: 0 },
    authVersion: { type: Number, default: 0 },
}, { timestamps: true });

userSchema.pre('save', async function(next) {
    if (!this.isModified('password')) return next();
    this.password = await bcrypt.hash(this.password, 10);
    next();
});

module.exports = mongoose.model('User', userSchema);
