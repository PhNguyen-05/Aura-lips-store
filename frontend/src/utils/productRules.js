export const isSaleActive = (product = {}) => typeof product.saleActive === 'boolean'
    ? product.saleActive
    : Boolean(product.stock > 0 && (product.stock >= 60 || (product.sold || 0) <= 100) && product.originalPrice > product.price);
