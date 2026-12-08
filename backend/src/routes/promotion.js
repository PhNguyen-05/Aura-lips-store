const express = require('express');
const router = express.Router();
const { getPromotions } = require('../controllers/promotionController');
const Promotion = require('../models/Promotion');
const auth = require('../middleware/auth');
const { adminMiddleware } = require('../middleware/role');
const { body, param, matchedData } = require('express-validator');
const validate = require('../middleware/validate');

const getPromotionInput = (req) => {
    const input = matchedData(req, { locations: ['body'] });
    for (const field of ['startsAt', 'endsAt', 'product']) {
        if (Object.prototype.hasOwnProperty.call(req.body || {}, field)) input[field] = req.body[field] || null;
    }
    return input;
};

router.get('/', getPromotions);
const fields = [
    body('title').isString().trim().notEmpty().isLength({ max: 160 }),
    body('description').optional().isString().isLength({ max: 1000 }),
    body('image').optional().isString().isLength({ max: 2048 }),
    body('discountText').optional().isString().isLength({ max: 100 }),
    body('link').optional().isString().isLength({ max: 300 }),
    body('type').isIn(['voucher', 'freeship', 'product-sale', 'banner']),
    body('code').optional().isString().trim().isLength({ max: 40 }).customSanitizer((value) => value.toUpperCase()),
    body('discountType').optional().isIn(['amount', 'percent']),
    body('discountValue').optional().isFloat({ min: 0 }).toFloat().custom((value, { req }) => {
        if (req.body.discountType === 'percent' && value > 100) throw new Error('Mức giảm phần trăm không được vượt quá 100%.');
        return true;
    }),
    body('minimumOrder').optional().isFloat({ min: 0 }).toFloat(),
    body('maxDiscount').optional().isFloat({ min: 0 }).toFloat(),
    body('shippingDiscount').optional().isFloat({ min: 0 }).toFloat(),
    body('usageLimit').optional().isInt({ min: 0 }).toInt(),
    body('firstOrderOnly').optional().isBoolean().toBoolean(),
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
const ensureUniqueCode = async (req, res, next) => {
    const code = String(req.body?.code || '').trim().toUpperCase();
    try {
        if (!code) {
            if (!req.params.id && req.body?.type !== 'banner') return res.status(400).json({ message: 'Ưu đãi áp dụng tại checkout cần có mã nhập.' });
            const existing = await Promotion.findById(req.params.id).select('code');
            if (existing && existing.code) return res.status(400).json({ message: 'Không thể xóa mã đang được dùng cho ưu đãi checkout.' });
            return next();
        }
        const filter = { code };
        if (req.params.id) filter._id = { $ne: req.params.id };
        if (await Promotion.exists(filter)) return res.status(409).json({ message: 'Mã ưu đãi này đã được sử dụng.' });
        return next();
    } catch (error) { return next(error); }
};
router.post('/', fields, validate, ensureUniqueCode, async (req, res, next) => {
    try { res.status(201).json(await Promotion.create(getPromotionInput(req))); } catch (error) { next(error); }
});
router.put('/:id', [param('id').isMongoId(), ...fields], validate, ensureUniqueCode, async (req, res, next) => {
    try {
        const item = await Promotion.findByIdAndUpdate(req.params.id, { $set: getPromotionInput(req) }, { new: true, runValidators: true });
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
