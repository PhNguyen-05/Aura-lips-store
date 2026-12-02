const Promotion = require('../models/Promotion');
const { respondWithInternalError } = require('../middleware/errorHandler');

const getPromotions = async (req, res) => {
    try {
        const promotions = await Promotion.find({ isActive: true })
            .sort({ order: 1, createdAt: -1 })
            .limit(50);
        res.json(promotions);
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

module.exports = { getPromotions };
