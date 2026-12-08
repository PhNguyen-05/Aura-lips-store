const express = require('express');
const router = express.Router();
const {
    getProducts,
    getProductById,
    getProductLine,
    getSimilarProducts,
    createProduct,
    getTopSellingProducts,
    getTopViewedProducts,
    getProductLines,
    updateProduct,
    deleteProduct,
} = require('../controllers/productController');
const authMiddleware = require('../middleware/auth');
const { adminMiddleware } = require('../middleware/role');
const validate = require('../middleware/validate');
const { createProductRules } = require('../validators/productValidators');
const { productListRules, productLinesRules, paginationRules, mongoIdParamRules } = require('../validators/listValidators');

router.get('/top-selling', paginationRules, validate, getTopSellingProducts);
router.get('/top-viewed', paginationRules, validate, getTopViewedProducts);
router.get('/lines', productLinesRules, validate, getProductLines);
router.get('/', productListRules, validate, getProducts);
router.get('/:id/similar', mongoIdParamRules, validate, getSimilarProducts);
router.get('/:id/line', mongoIdParamRules, validate, getProductLine);
router.get('/:id', mongoIdParamRules, validate, getProductById);
router.post('/', authMiddleware, adminMiddleware, createProductRules, validate, createProduct);
router.put('/:id', authMiddleware, adminMiddleware, createProductRules, validate, updateProduct);
router.delete('/:id', authMiddleware, adminMiddleware, deleteProduct);

module.exports = router;
