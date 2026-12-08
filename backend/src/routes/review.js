const express = require('express');
const { body, param, query } = require('express-validator');
const auth = require('../middleware/auth');
const { adminMiddleware } = require('../middleware/role');
const validate = require('../middleware/validate');
const {
    getProductReviews, getMyProductReview, createReview, updateOwnReview, deleteOwnReview, addReviewReply,
    getAdminReviews, replyAdminReview, deleteAdminReview,
} = require('../controllers/reviewController');

const router = express.Router();
const reviewBodyRules = [
    body('productId').isMongoId(),
    body('rating').isInt({ min: 1, max: 5 }).toInt(),
    body('comment').isString().trim().notEmpty().isLength({ max: 3000 }),
];
const updateRules = [
    param('id').isMongoId(),
    body('rating').isInt({ min: 1, max: 5 }).toInt(),
    body('comment').isString().trim().notEmpty().isLength({ max: 3000 }),
];
router.get('/', [query('productId').isMongoId()], validate, getProductReviews);
router.get('/mine', auth, [query('productId').isMongoId()], validate, getMyProductReview);
router.get('/admin/all', auth, adminMiddleware, [query('page').optional().isInt({ min: 1 }), query('limit').optional().isInt({ min: 1, max: 50 }), query('rating').optional().isInt({ min: 1, max: 5 }), query('visible').optional().isIn(['true', 'false']), query('search').optional().isString().isLength({ max: 120 })], validate, getAdminReviews);
router.patch('/admin/:id/reply', auth, adminMiddleware, [param('id').isMongoId(), body('reply').isString().trim().notEmpty().isLength({ max: 2000 })], validate, replyAdminReview);
router.delete('/admin/:id', auth, adminMiddleware, [param('id').isMongoId(), body('reason').isString().trim().notEmpty().isLength({ max: 500 })], validate, deleteAdminReview);
router.post('/:id/replies', auth, [param('id').isMongoId(), body('comment').isString().trim().notEmpty().isLength({ max: 2000 })], validate, addReviewReply);
router.post('/', auth, reviewBodyRules, validate, createReview);
router.put('/:id', auth, updateRules, validate, updateOwnReview);
router.delete('/:id', auth, [param('id').isMongoId()], validate, deleteOwnReview);

module.exports = router;
