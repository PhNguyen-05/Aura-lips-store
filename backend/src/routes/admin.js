const express = require('express');
const { body, query, param } = require('express-validator');
const auth = require('../middleware/auth');
const { adminMiddleware } = require('../middleware/role');
const validate = require('../middleware/validate');
const { getDashboard, getAdminUsers, createAdminUser, updateAdminUser, deleteAdminUser } = require('../controllers/adminController');

const router = express.Router();
const userRules = [
    body('name').isString().trim().notEmpty().isLength({ max: 80 }),
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 8, max: 128 }),
    body('role').optional().isIn(['customer', 'admin']),
    body('password').custom((value, { req }) => req.body.role !== 'admin' || (typeof value === 'string' && value.length >= 12)).withMessage('Mật khẩu admin phải có ít nhất 12 ký tự.'),
    body('phone').optional().isString().trim().isLength({ max: 30 }),
    body('address').optional().isString().trim().isLength({ max: 500 }),
];
const userUpdateRules = [
    param('id').isMongoId(),
    body('name').optional().isString().trim().notEmpty().isLength({ max: 80 }),
    body('email').optional().isEmail().normalizeEmail(),
    body('password').optional({ checkFalsy: true }).isLength({ min: 8, max: 128 }),
    body('password').optional({ checkFalsy: true }).custom((value, { req }) => req.body.role !== 'admin' || value.length >= 12).withMessage('Mật khẩu admin phải có ít nhất 12 ký tự.'),
    body('role').optional().isIn(['customer', 'admin']),
    body('phone').optional().isString().trim().isLength({ max: 30 }),
    body('address').optional().isString().trim().isLength({ max: 500 }),
    body('isVerified').optional().isBoolean().toBoolean(),
];

router.use(auth, adminMiddleware);
router.get('/dashboard', getDashboard);
router.get('/users', [query('page').optional().isInt({ min: 1 }), query('limit').optional().isInt({ min: 1, max: 50 }), query('search').optional().isString().isLength({ max: 120 }), query('role').optional().isIn(['customer', 'admin'])], validate, getAdminUsers);
router.post('/users', userRules, validate, createAdminUser);
router.put('/users/:id', userUpdateRules, validate, updateAdminUser);
router.delete('/users/:id', param('id').isMongoId(), validate, deleteAdminUser);

module.exports = router;
