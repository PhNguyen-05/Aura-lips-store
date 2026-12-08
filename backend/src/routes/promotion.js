const express = require('express');
const router = express.Router();
const { getPromotions } = require('../controllers/promotionController');
const Promotion = require('../models/Promotion');
const auth = require('../middleware/auth');
const { adminMiddleware } = require('../middleware/role');
const { body, param } = require('express-validator');
const validate = require('../middleware/validate');

router.get('/', getPromotions);
const fields = [
    body('title').isString().trim().notEmpty().isLength({ max: 160 }),
    body('description').optional().isString().isLength({ max: 1000 }),
    body('image').optional().isString().isLength({ max: 2048 }),
    body('discountText').optional().isString().isLength({ max: 100 }),
    body('link').optional().isString().isLength({ max: 300 }),
    body('type').isIn(['voucher', 'freeship', 'product-sale']),
    body('code').optional().isString().trim().isLength({ max: 40 }),
    body('discountType').optional().isIn(['amount', 'percent']),
    body('discountValue').optional().isFloat({ min: 0 }).toFloat(),
    body('minimumOrder').optional().isFloat({ min: 0 }).toFloat(),
    body('maxDiscount').optional().isFloat({ min: 0 }).toFloat(),
    body('shippingDiscount').optional().isFloat({ min: 0 }).toFloat(),
    body('usageLimit').optional().isInt({ min: 0 }).toInt(),
    body('usageCount').optional().isInt({ min: 0 }).toInt(),
    body('startsAt').optional({ checkFalsy: true }).isISO8601().toDate(),
    body('endsAt').optional({ checkFalsy: true }).isISO8601().toDate(),
    body('product').optional({ nullable: true, checkFalsy: true }).isMongoId(),
    body('isActive').optional().isBoolean().toBoolean(),
    body('order').optional().isInt().toInt(),
];
router.use(auth, adminMiddleware);
router.get('/admin/all', async (_req, res, next) => {
    try { res.json(await Promotion.find().populate('product', 'name lineName shadeName').sort({ createdAt: -1 }).limit(500)); } catch (error) { next(error); }
});
router.post('/', fields, validate, async (req, res, next) => {
    try { res.status(201).json(await Promotion.create(req.body)); } catch (error) { next(error); }
});
router.put('/:id', [param('id').isMongoId(), ...fields], validate, async (req, res, next) => {
    try {
        const item = await Promotion.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: true });
        if (!item) return res.status(404).json({ message: 'Không tìm thấy ưu đãi.' });
        res.json(item);
    } catch (error) { next(error); }
});
router.delete('/:id', param('id').isMongoId(), validate, async (req, res, next) => {
    try {
        const item = await Promotion.findByIdAndDelete(req.params.id);
        if (!item) return res.status(404).json({ message: 'Không tìm thấy ưu đãi.' });
        res.json({ message: 'Đã xóa ưu đãi.' });
    } catch (error) { next(error); }
});

module.exports = router;
