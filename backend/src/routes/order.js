const express = require('express');
const router = express.Router();
const {
    createOrder,
    quoteOrder,
    getMyOrders,
    getAllOrders,
    getOrderById,
    cancelOrder,
    updateOrderStatus,
} = require('../controllers/orderController');
const authMiddleware = require('../middleware/auth');
const { adminMiddleware } = require('../middleware/role');
const validate = require('../middleware/validate');
const { paginationRules, orderListRules, mongoIdParamRules } = require('../validators/listValidators');
const { createOrderRules, quoteOrderRules, cancelOrderRules } = require('../validators/orderValidators');

router.post('/quote', authMiddleware, quoteOrderRules, validate, quoteOrder);
router.post('/', authMiddleware, createOrderRules, validate, createOrder);
router.get('/my-orders', authMiddleware, paginationRules, validate, getMyOrders);
router.get('/admin/all', authMiddleware, adminMiddleware, orderListRules, validate, getAllOrders);
router.get('/:id', authMiddleware, mongoIdParamRules, validate, getOrderById);
router.patch('/:id/cancel', authMiddleware, mongoIdParamRules, cancelOrderRules, validate, cancelOrder);
router.patch('/:id/status', authMiddleware, adminMiddleware, mongoIdParamRules, validate, updateOrderStatus);

module.exports = router;
