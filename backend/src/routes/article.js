const express = require('express');
const router = express.Router();
const { getArticles, getArticleById } = require('../controllers/articleController');
const validate = require('../middleware/validate');
const { articleListRules, mongoIdParamRules } = require('../validators/listValidators');

router.get('/', articleListRules, validate, getArticles);
router.get('/:id', mongoIdParamRules, validate, getArticleById);

module.exports = router;
