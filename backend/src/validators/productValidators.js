const { body } = require('express-validator');

const isNonNegativeInteger = (value) => {
    if (typeof value === 'number') return Number.isSafeInteger(value) && value >= 0;
    return typeof value === 'string' && /^\d+$/.test(value) && Number.isSafeInteger(Number(value));
};

const integerField = (field, message, optional = false) => {
    const rule = body(field);
    if (optional) rule.optional({ nullable: true });
    return rule
        .custom(isNonNegativeInteger).withMessage(message)
        .customSanitizer(Number);
};

const createProductRules = [
    body('name')
        .isString().withMessage('Tên sản phẩm không hợp lệ')
        .trim().notEmpty().withMessage('Tên sản phẩm không được để trống')
        .isLength({ max: 160 }).withMessage('Tên sản phẩm tối đa 160 ký tự'),
    body('description').optional().isString().withMessage('Mô tả không hợp lệ').isLength({ max: 10000 }),
    body('saleNote').optional().isString().isLength({ max: 500 }),
    body('featuredNote').optional().isString().isLength({ max: 500 }),
    integerField('lowStockThreshold', 'Ngưỡng cảnh báo phải là số nguyên không âm', true),
    body('lineName').optional().isString().withMessage('Tên dòng son không hợp lệ').trim().isLength({ max: 160 }),
    body('lineSlug').optional().isString().withMessage('Mã dòng son không hợp lệ').trim().isLength({ max: 180 }),
    body('shadeCode').optional().isString().withMessage('Mã màu không hợp lệ').trim().isLength({ max: 40 }),
    body('shadeName').optional().isString().withMessage('Tên màu không hợp lệ').trim().isLength({ max: 120 }),
    body('sku').optional().isString().withMessage('SKU không hợp lệ').trim().isLength({ max: 100 }),
    integerField('price', 'Giá sản phẩm phải là số nguyên không âm'),
    integerField('originalPrice', 'Giá gốc phải là số nguyên không âm', true),
    body('images').optional().isArray({ max: 20 }).withMessage('Tối đa 20 ảnh sản phẩm'),
    body('images.*').isString().withMessage('Đường dẫn ảnh không hợp lệ').isLength({ max: 1500000 }),
    body('colors').optional().isArray({ max: 100 }).withMessage('Danh sách màu không hợp lệ'),
    body('colors.*').isString().withMessage('Tên màu không hợp lệ').trim().isLength({ min: 1, max: 80 }),
    body('variants').optional().isArray({ max: 100 }).withMessage('Danh sách biến thể không hợp lệ'),
    body('variants.*.color').isString().withMessage('Biến thể cần có màu hợp lệ').trim().notEmpty(),
    body('variants.*.colorName').optional().isString().withMessage('Tên biến thể không hợp lệ').trim().isLength({ max: 120 }),
    body('variants.*.sku').optional().isString().withMessage('SKU biến thể không hợp lệ').trim().isLength({ max: 100 }),
    integerField('variants.*.stock', 'Tồn kho biến thể phải là số nguyên không âm', true),
    body('variants.*.images').optional().isArray({ max: 20 }).withMessage('Tối đa 20 ảnh cho mỗi biến thể'),
    body('variants.*.images.*').isString().withMessage('Đường dẫn ảnh biến thể không hợp lệ').trim().isLength({ max: 2048 }),
    integerField('stock', 'Tồn kho phải là số nguyên không âm', true),
    body('category').optional({ nullable: true }).isMongoId().withMessage('Danh mục không hợp lệ'),
    body('isFeatured').optional()
        .custom((value) => [true, false, 1, 0, 'true', 'false', '1', '0'].includes(value))
        .withMessage('Trạng thái nổi bật không hợp lệ')
        .customSanitizer((value) => value === true || value === 1 || value === 'true' || value === '1'),
];

module.exports = { createProductRules };
