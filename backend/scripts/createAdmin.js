require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../src/config/database');
const User = require('../src/models/User');

const main = async () => {
    const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
    if (!ADMIN_NAME?.trim()) throw new Error('ADMIN_NAME đang trống trong backend/.env.');
    if (!ADMIN_EMAIL?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ADMIN_EMAIL.trim())) {
        throw new Error('ADMIN_EMAIL trong backend/.env phải là email hợp lệ, ví dụ admin@example.com.');
    }
    if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
        throw new Error('ADMIN_PASSWORD trong backend/.env phải có ít nhất 12 ký tự.');
    }

    await connectDB();
    const email = ADMIN_EMAIL.trim().toLowerCase();
    const existing = await User.findOne({ email });
    if (existing) {
        if (existing.role === 'admin') throw new Error(`An admin account already exists for ${email}.`);
        throw new Error(`The email ${email} already belongs to a customer account. Use a different ADMIN_EMAIL.`);
    }

    await User.create({
        name: ADMIN_NAME.trim(),
        email,
        password: ADMIN_PASSWORD,
        role: 'admin',
        isVerified: true,
    });
    console.log(`Admin account created: ${email}`);
};

main()
    .catch((error) => {
        console.error(error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });
