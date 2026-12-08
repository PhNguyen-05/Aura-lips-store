const express = require('express');
const { body, query, param } = require('express-validator');
const auth = require('../middleware/auth');
const { adminMiddleware } = require('../middleware/role');
const validate = require('../middleware/validate');
const { getDashboard, getAdminUsers, setUserLock } = require('../controllers/adminController');

const router = express.Router();
router.use(auth, adminMiddleware);
router.get('/dashboard', getDashboard);
router.get('/users', [query('page').optional().isInt({ min: 1 }), query('limit').optional().isInt({ min: 1, max: 50 }), query('search').optional().isString().isLength({ max: 120 }), query('role').optional().isIn(['customer', 'admin'])], validate, getAdminUsers);
router.patch('/users/:id/lock', [param('id').isMongoId(), body('locked').isBoolean().toBoolean(), body('reason').isString().trim().notEmpty().isLength({ max: 500 })], validate, setUserLock);

module.exports = router;
