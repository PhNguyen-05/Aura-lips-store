const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { attachProductPricing } = require('../services/productPricingService');
const { respondWithInternalError } = require('../middleware/errorHandler');

const sameVariant = (item, variantId) => (item.variant?.toString() || null) === (variantId || null);

const getAvailableStock = (product, variantId) => {
    if (!variantId) return product.stock;
    const variant = product.variants?.find((entry) => entry._id.toString() === variantId);
    return variant ? variant.stock : null;
};

const attachCartPricing = async (cart) => {
    const result = cart?.toObject ? cart.toObject() : cart || { items: [] };
    const products = (result.items || []).map((item) => item.product).filter(Boolean);
    const pricedProducts = await attachProductPricing(products);
    const pricedById = new Map(pricedProducts.map((product) => [String(product._id), product]));
    result.items = (result.items || []).map((item) => ({
        ...item,
        product: item.product ? pricedById.get(String(item.product._id)) || item.product : null,
    }));
    return result;
};

const getCart = async (req, res) => {
    try {
        let cart = await Cart.findOne({ user: req.user.id }).populate('items.product');
        res.json(await attachCartPricing(cart));
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const addToCart = async (req, res) => {
    try {
        const { productId, quantity = 1, color, variantId } = req.body;

        const product = await Product.findById(productId);
        if (!product) {
            return res.status(404).json({ message: 'Sản phẩm không tồn tại' });
        }

        const availableStock = getAvailableStock(product, variantId);
        if (availableStock === null) return res.status(400).json({ message: 'Biến thể sản phẩm không tồn tại.' });

        if (availableStock <= 0) {
            return res.status(400).json({ message: 'Sản phẩm đã hết hàng' });
        }

        let cart = await Cart.findOne({ user: req.user.id });

        if (!cart) {
            cart = new Cart({ user: req.user.id, items: [] });
        }

        // Find item by product AND variant
        const itemIndex = cart.items.findIndex((item) =>
            item.product.toString() === productId && sameVariant(item, variantId)
        );

        const currentQty = itemIndex > -1 ? cart.items[itemIndex].quantity : 0;
        const newQty = currentQty + quantity;

        if (newQty > availableStock) {
            return res.status(400).json({
                message: `Chỉ còn ${availableStock} sản phẩm trong kho`,
            });
        }

        if (itemIndex > -1) {
            cart.items[itemIndex].quantity = newQty;
        } else {
            cart.items.push({ product: productId, quantity, color, variant: variantId || null });
        }

        await cart.save();
        const updated = await Cart.findOne({ user: req.user.id }).populate('items.product');
        res.json(await attachCartPricing(updated));
    } catch (error) {
        if (error.code === 11000 && !req.cartUniqueRetry) {
            req.cartUniqueRetry = true;
            return addToCart(req, res);
        }
        return respondWithInternalError(res, error);
    }
};

const updateCartItem = async (req, res) => {
    try {
        const { productId, quantity, variantId } = req.body;
        if (!productId || quantity == null) {
            return res.status(400).json({ message: 'Thiếu productId hoặc quantity' });
        }

        const product = await Product.findById(productId);
        if (!product) {
            return res.status(404).json({ message: 'Sản phẩm không tồn tại' });
        }

        const cart = await Cart.findOne({ user: req.user.id });
        if (!cart) {
            return res.status(404).json({ message: 'Giỏ hàng trống' });
        }

        // Find item by product AND variant
        const itemIndex = cart.items.findIndex((item) =>
            item.product.toString() === productId && sameVariant(item, variantId)
        );
        if (itemIndex === -1) {
            return res.status(404).json({ message: 'Sản phẩm không có trong giỏ hàng' });
        }

        // Get available stock from variant or product
        const availableStock = getAvailableStock(product, variantId);
        if (availableStock === null) return res.status(400).json({ message: 'Biến thể sản phẩm không tồn tại.' });

        if (quantity <= 0) {
            cart.items.splice(itemIndex, 1);
        } else if (quantity > availableStock) {
            return res.status(400).json({
                message: `Chỉ còn ${availableStock} sản phẩm trong kho`,
            });
        } else {
            cart.items[itemIndex].quantity = quantity;
        }

        await cart.save();
        const updated = await Cart.findOne({ user: req.user.id }).populate('items.product');
        res.json(await attachCartPricing(updated));
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const removeFromCart = async (req, res) => {
    try {
        const { productId, variantId } = req.params;
        const cart = await Cart.findOne({ user: req.user.id });
        if (!cart) {
            return res.status(404).json({ message: 'Giỏ hàng trống' });
        }

        cart.items = cart.items.filter((item) => {
            if (item.product.toString() !== productId) return true;
            if (variantId) return item.variant?.toString() !== variantId;
            return item.variant != null;
        });
        await cart.save();

        const updated = await Cart.findOne({ user: req.user.id }).populate('items.product');
        res.json(await attachCartPricing(updated));
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

module.exports = { getCart, addToCart, updateCartItem, removeFromCart, sameVariant };
