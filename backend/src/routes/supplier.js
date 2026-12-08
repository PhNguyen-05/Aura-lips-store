const express = require('express');
const { body, param } = require('express-validator');
const auth = require('../middleware/auth');
const { adminMiddleware } = require('../middleware/role');
const validate = require('../middleware/validate');
const controller = require('../controllers/supplierController');

const router = express.Router();
const fields = [
    body('name').isString().trim().notEmpty().isLength({ max: 160 }),
    body('contactName').optional().isString().trim().isLength({ max: 120 }),
    body('email').optional({ checkFalsy: true }).isEmail().normalizeEmail(),
    body('phone').optional().isString().trim().isLength({ max: 40 }),
    body('address').optional().isString().trim().isLength({ max: 500 }),
    body('note').optional().isString().trim().isLength({ max: 1000 }),
    body('isActive').optional().isBoolean().toBoolean(),
];
router.use(auth, adminMiddleware);
router.get('/', controller.list);
router.post('/', fields, validate, controller.create);
router.put('/:id', [param('id').isMongoId(), ...fields], validate, controller.update);
router.delete('/:id', param('id').isMongoId(), validate, controller.remove);
module.exports = router;
