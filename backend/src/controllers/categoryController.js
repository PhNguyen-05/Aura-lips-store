const Category = require('../models/Category');
const { respondWithInternalError } = require('../middleware/errorHandler');

const getCategories = async (req, res) => {
    try {
        const order = ['3ce', 'romand', 'intoyou', 'merzy', 'bbia'];
        const categories = await Category.find().sort({ name: 1 }).limit(100);
        categories.sort((a, b) => order.indexOf(a.slug) - order.indexOf(b.slug));
        res.json(categories);
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

module.exports = { getCategories };
