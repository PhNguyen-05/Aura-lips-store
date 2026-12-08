const Promotion = require('../models/Promotion');
const { respondWithInternalError } = require('../middleware/errorHandler');

const getPromotions = async (req, res) => {
    try {
        const now = new Date();
        const promotions = await Promotion.find({ isActive: true })
            .sort({ order: 1, createdAt: -1 })
            .limit(50);
        res.json(promotions.filter((promotion) => (
            (!promotion.startsAt || promotion.startsAt <= now)
            && (!promotion.endsAt || promotion.endsAt > now)
            && (!promotion.usageLimit || promotion.usageCount < promotion.usageLimit)
        )));
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

module.exports = { getPromotions };
