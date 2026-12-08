const { body, header } = require('express-validator');

const createOrderRules = [
    header('Idempotency-Key').isUUID().withMessage('Mã yêu cầu đặt hàng không hợp lệ.'),
    body('shippingAddress').isObject().withMessage('Thông tin giao hàng không hợp lệ.'),
    body('shippingAddress.fullName').isString().trim().notEmpty().isLength({ max: 120 }).withMessage('Họ tên người nhận không hợp lệ.'),
    body('shippingAddress.phone').isString().trim().notEmpty().isLength({ max: 30 }).withMessage('Số điện thoại không hợp lệ.'),
    body('shippingAddress.address').isString().trim().notEmpty().isLength({ max: 500 }).withMessage('Địa chỉ giao hàng không hợp lệ.'),
    body('paymentMethod').optional().isIn(['COD']).withMessage('Hiện tại cửa hàng chỉ hỗ trợ thanh toán khi nhận hàng.'),
    body('selectedItems').optional().isArray({ max: 50 }).withMessage('Chỉ được chọn tối đa 50 dòng sản phẩm.'),
    body('selectedItems.*.productId').isMongoId().withMessage('Mã sản phẩm không hợp lệ.'),
    body('selectedItems.*.variantId').optional({ nullable: true }).isMongoId().withMessage('Mã biến thể không hợp lệ.'),
    body('discountCode').optional().isString().trim().isLength({ max: 40 }).withMessage('Mã giảm giá không hợp lệ.'),
];

const quoteOrderRules = [
    body('selectedItems').optional().isArray({ max: 50 }).withMessage('Danh sách sản phẩm đã chọn không hợp lệ.'),
    body('selectedItems.*.productId').isMongoId().withMessage('Mã sản phẩm không hợp lệ.'),
    body('selectedItems.*.variantId').optional({ nullable: true }).isMongoId().withMessage('Mã biến thể không hợp lệ.'),
    body('discountCode').optional().isString().trim().isLength({ max: 40 }).withMessage('Mã giảm giá không hợp lệ.'),
];

const cancelOrderRules = [
    body('reason').optional().isString().isLength({ max: 500 }).withMessage('Lý do hủy tối đa 500 ký tự.'),
];

module.exports = { createOrderRules, quoteOrderRules, cancelOrderRules };
