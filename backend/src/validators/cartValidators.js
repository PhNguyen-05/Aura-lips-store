const { body, param } = require('express-validator');

const productId = body('productId').isMongoId().withMessage('Mã sản phẩm không hợp lệ.');
const variantId = body('variantId').optional({ nullable: true, checkFalsy: true }).isMongoId().withMessage('Mã biến thể không hợp lệ.');
const addToCartRules = [
    productId,
    body('quantity').optional().isInt({ min: 1, max: 99 }).withMessage('Số lượng phải từ 1 đến 99.').toInt(),
    variantId,
    body('color').optional().isString().isLength({ max: 80 }).withMessage('Tên màu không hợp lệ.'),
];
const updateCartRules = [
    productId,
    body('quantity').isInt({ min: 0, max: 99 }).withMessage('Số lượng phải từ 0 đến 99.').toInt(),
    variantId,
];
const removeCartRules = [
    param('productId').isMongoId().withMessage('Mã sản phẩm không hợp lệ.'),
    param('variantId').optional().isMongoId().withMessage('Mã biến thể không hợp lệ.'),
];

module.exports = { addToCartRules, updateCartRules, removeCartRules };
