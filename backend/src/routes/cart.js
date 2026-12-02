const express = require('express');
const router = express.Router();
const { getCart, addToCart, updateCartItem, removeFromCart } = require('../controllers/cartController');
const authMiddleware = require('../middleware/auth');
const validate = require('../middleware/validate');
const { addToCartRules, updateCartRules, removeCartRules } = require('../validators/cartValidators');

router.get('/', authMiddleware, getCart);
router.post('/add', authMiddleware, addToCartRules, validate, addToCart);
router.put('/update', authMiddleware, updateCartRules, validate, updateCartItem);
router.delete('/remove/:productId/:variantId?', authMiddleware, removeCartRules, validate, removeFromCart);

module.exports = router;
