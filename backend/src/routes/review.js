const express = require('express');
const { body, param, query } = require('express-validator');
const auth = require('../middleware/auth');
const { adminMiddleware } = require('../middleware/role');
const validate = require('../middleware/validate');
const {
    getProductReviews, getMyProductReview, createReview, updateOwnReview, deleteOwnReview,
    getAdminReviews, createAdminReview, updateAdminReview, deleteAdminReview,
} = require('../controllers/reviewController');

const router = express.Router();
const reviewBodyRules = [
    body('productId').isMongoId(),
    body('rating').isInt({ min: 1, max: 5 }).toInt(),
    body('title').optional().isString().trim().isLength({ max: 120 }),
    body('comment').isString().trim().notEmpty().isLength({ max: 3000 }),
];
const adminReviewRules = [
    body('productId').isMongoId(),
    body('userId').isMongoId(),
    body('rating').isInt({ min: 1, max: 5 }).toInt(),
    body('title').optional().isString().trim().isLength({ max: 120 }),
    body('comment').isString().trim().notEmpty().isLength({ max: 3000 }),
    body('isVisible').optional().isBoolean().toBoolean(),
];
const updateRules = [
    param('id').isMongoId(),
    body('rating').isInt({ min: 1, max: 5 }).toInt(),
    body('title').optional().isString().trim().isLength({ max: 120 }),
    body('comment').isString().trim().notEmpty().isLength({ max: 3000 }),
];
const adminUpdateRules = [
    param('id').isMongoId(),
    body('rating').optional().isInt({ min: 1, max: 5 }).toInt(),
    body('title').optional().isString().trim().isLength({ max: 120 }),
    body('comment').optional().isString().trim().notEmpty().isLength({ max: 3000 }),
    body('isVisible').optional().isBoolean().toBoolean(),
];

router.get('/', [query('productId').isMongoId()], validate, getProductReviews);
router.get('/mine', auth, [query('productId').isMongoId()], validate, getMyProductReview);
router.get('/admin/all', auth, adminMiddleware, [query('page').optional().isInt({ min: 1 }), query('limit').optional().isInt({ min: 1, max: 50 }), query('rating').optional().isInt({ min: 1, max: 5 }), query('visible').optional().isIn(['true', 'false']), query('search').optional().isString().isLength({ max: 120 })], validate, getAdminReviews);
router.post('/admin', auth, adminMiddleware, adminReviewRules, validate, createAdminReview);
router.put('/admin/:id', auth, adminMiddleware, adminUpdateRules, validate, updateAdminReview);
router.delete('/admin/:id', auth, adminMiddleware, [param('id').isMongoId()], validate, deleteAdminReview);
router.post('/', auth, reviewBodyRules, validate, createReview);
router.put('/:id', auth, updateRules, validate, updateOwnReview);
router.delete('/:id', auth, [param('id').isMongoId()], validate, deleteOwnReview);

module.exports = router;
