const ProductReview = require('../models/ProductReview');

const HIGH_STOCK_THRESHOLD = 60;
const MIN_VIEWS_FOR_LOW_SALES = 30;
const LOW_SALES_THRESHOLD = 5;
const MIN_REVIEWS_FOR_LOW_RATING = 3;
const LOW_RATING_THRESHOLD = 3;

const getProductPricing = async (products = [], { session } = {}) => {
    const validProducts = products.filter(Boolean);
    const saleCandidates = validProducts.filter((product) => product.originalPrice > product.price);
    const reviewStats = new Map();

    if (saleCandidates.length) {
        let aggregate = ProductReview.aggregate([
            { $match: { product: { $in: saleCandidates.map((product) => product._id) }, isVisible: true } },
            { $group: { _id: '$product', averageRating: { $avg: '$rating' }, reviewCount: { $sum: 1 } } },
        ]);
        if (session) aggregate = aggregate.session(session);
        const results = await aggregate;
        results.forEach((result) => reviewStats.set(String(result._id), result));
    }

    return new Map(validProducts.map((product) => {
        const rating = reviewStats.get(String(product._id));
        const views = Number(product.views) || 0;
        const sold = Number(product.sold) || 0;
        const reviewCount = Number(rating?.reviewCount) || 0;
        const averageRating = Number(rating?.averageRating) || 0;
        const hasConfiguredSale = product.originalPrice > product.price;
        const isEligible = Number(product.stock) > 0 && (
            Number(product.stock) >= HIGH_STOCK_THRESHOLD
            || (views >= MIN_VIEWS_FOR_LOW_SALES && sold <= LOW_SALES_THRESHOLD)
            || (reviewCount >= MIN_REVIEWS_FOR_LOW_RATING && averageRating <= LOW_RATING_THRESHOLD)
        );
        const saleActive = hasConfiguredSale && isEligible;
        const regularPrice = hasConfiguredSale ? Number(product.originalPrice) : Number(product.price);
        const displayPrice = saleActive ? Number(product.price) : regularPrice;
        const displayOriginalPrice = saleActive ? Number(product.originalPrice) : null;
        const serialized = typeof product.toObject === 'function' ? product.toObject() : { ...product };
        return [String(product._id), {
            ...serialized,
            displayPrice,
            displayOriginalPrice,
            saleActive,
            saleDiscountPercent: saleActive && displayOriginalPrice > displayPrice
                ? Math.round((1 - displayPrice / displayOriginalPrice) * 100)
                : 0,
            averageRating,
            reviewCount,
        }];
    }));
};

const attachProductPricing = async (products = [], options = {}) => {
    const pricing = await getProductPricing(products, options);
    return products.map((product) => pricing.get(String(product._id)) || product);
};

module.exports = { getProductPricing, attachProductPricing };
