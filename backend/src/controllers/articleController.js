const Article = require('../models/Article');
const mongoose = require('mongoose');
const { parsePagination, setPaginationHeaders } = require('../utils/pagination');
const { respondWithInternalError } = require('../middleware/errorHandler');

const getArticles = async (req, res) => {
    try {
        const { type, featured, search } = req.query;
        const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 50 });
        const filter = {};

        if (type) filter.type = type;
        if (featured !== undefined) filter.isFeatured = featured === 'true';
        if (search) {
            filter.$or = [
                { title: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
                { excerpt: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
            ];
        }

        const [articles, total] = await Promise.all([
            Article.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
            Article.countDocuments(filter),
        ]);
        setPaginationHeaders(res, { page, limit, total });
        res.json(articles);
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const getArticleById = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Mã bài viết không hợp lệ.' });
        const article = await Article.findById(req.params.id);
        if (!article) {
            return res.status(404).json({ message: 'Không tìm thấy bài viết' });
        }
        article.views += 1;
        await article.save();
        res.json(article);
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

module.exports = { getArticles, getArticleById };
