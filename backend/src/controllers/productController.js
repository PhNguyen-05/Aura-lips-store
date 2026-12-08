const Product = require('../models/Product');
const Category = require('../models/Category');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const mongoose = require('mongoose');
const { parsePagination } = require('../utils/pagination');
const { attachProductPricing } = require('../services/productPricingService');
const { respondWithInternalError } = require('../middleware/errorHandler');

const slugify = (value = '') =>
    value
        .toString()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getLineKey = (productOrName) => {
    if (typeof productOrName === 'object' && productOrName?.lineName) {
        return productOrName.lineName;
    }

    const name = typeof productOrName === 'string' ? productOrName : productOrName?.name || '';
    return name
        .replace(/\s*[-–—]\s*[^-–—]+$/i, '')
        .replace(/\s+#?\d{1,2}\s*$/i, '')
        .trim();
};

const getLineSlug = (product) => product.lineSlug || slugify(getLineKey(product));

const getProducts = async (req, res) => {
    try {
        const {
            search,
            category,
            minPrice,
            maxPrice,
            sort,
            featured,
            onSale,
            inStock,
            page,
            limit,
            lineSlug,
        } = req.query;
        const filter = {};

        if (minPrice !== undefined && maxPrice !== undefined && Number(minPrice) > Number(maxPrice)) {
            return res.status(400).json({ message: 'Giá thấp nhất không thể lớn hơn giá cao nhất.' });
        }

        if (search) {
            const safeSearch = escapeRegex(search);
            filter.$or = [
                { name: { $regex: safeSearch, $options: 'i' } },
                { description: { $regex: safeSearch, $options: 'i' } },
                { lineName: { $regex: safeSearch, $options: 'i' } },
                { shadeName: { $regex: safeSearch, $options: 'i' } },
                { shadeCode: { $regex: safeSearch, $options: 'i' } },
                { sku: { $regex: safeSearch, $options: 'i' } },
            ];
        }
        if (category) {
            filter.category = new mongoose.Types.ObjectId(category);
        }
        if (lineSlug) {
            filter.lineSlug = lineSlug;
        }
        if (featured === 'true') {
            filter.isFeatured = true;
        }
        if (inStock === 'true') {
            filter.stock = { $gt: 0 };
        }

        const { page: pageNumber, limit: pageSize, skip } = parsePagination({ page, limit }, { defaultLimit: 16, maxLimit: 48 });
        const needsEffectiveFiltering = onSale === 'true' || minPrice !== undefined || maxPrice !== undefined || ['price_asc', 'price_desc'].includes(sort);
        let products;
        let total;

        if (needsEffectiveFiltering) {
            let candidates = await Product.find(filter).populate('category');
            candidates = await attachProductPricing(candidates);
            if (onSale === 'true') candidates = candidates.filter((product) => product.saleActive);
            if (minPrice !== undefined) candidates = candidates.filter((product) => product.displayPrice >= Number(minPrice));
            if (maxPrice !== undefined) candidates = candidates.filter((product) => product.displayPrice <= Number(maxPrice));
            if (sort === 'price_asc') candidates.sort((a, b) => a.displayPrice - b.displayPrice);
            else if (sort === 'price_desc') candidates.sort((a, b) => b.displayPrice - a.displayPrice);
            else if (sort === 'sold') candidates.sort((a, b) => b.sold - a.sold);
            else if (sort === 'views') candidates.sort((a, b) => b.views - a.views);
            else if (sort === 'newest') candidates.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            else candidates.sort((a, b) => String(a.lineName || '').localeCompare(String(b.lineName || '')) || String(a.shadeCode || '').localeCompare(String(b.shadeCode || '')));
            total = candidates.length;
            products = candidates.slice(skip, skip + pageSize);
        } else {
            let query = Product.find(filter).populate('category');
            if (sort === 'sold') query = query.sort({ sold: -1 });
            else if (sort === 'views') query = query.sort({ views: -1 });
            else if (sort === 'newest') query = query.sort({ createdAt: -1 });
            else query = query.sort({ lineName: 1, shadeCode: 1, createdAt: -1 });
            [total, products] = await Promise.all([
                Product.countDocuments(filter),
                query.skip(skip).limit(pageSize),
            ]);
            products = await attachProductPricing(products);
        }

        res.json({
            data: products,
            page: pageNumber,
            limit: pageSize,
            total,
            totalPages: Math.ceil(total / pageSize),
        });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const getTopSellingProducts = async (req, res) => {
    try {
        const { page: pageNumber, limit: pageSize, skip } = parsePagination(req.query, { defaultLimit: 10, maxLimit: 24 });

        const total = await Product.countDocuments();
        let products = await Product.find()
            .populate('category')
            .sort({ sold: -1 })
            .skip(skip)
            .limit(pageSize);
        products = await attachProductPricing(products);

        res.json({
            data: products,
            page: pageNumber,
            limit: pageSize,
            total,
            totalPages: Math.ceil(total / pageSize),
        });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const getTopViewedProducts = async (req, res) => {
    try {
        const { page: pageNumber, limit: pageSize, skip } = parsePagination(req.query, { defaultLimit: 10, maxLimit: 24 });

        const total = await Product.countDocuments();
        let products = await Product.find()
            .populate('category')
            .sort({ views: -1 })
            .skip(skip)
            .limit(pageSize);
        products = await attachProductPricing(products);

        res.json({
            data: products,
            page: pageNumber,
            limit: pageSize,
            total,
            totalPages: Math.ceil(total / pageSize),
        });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const getProductLines = async (req, res) => {
    try {
        const lineLimit = Math.min(100, Number(req.query.lineLimit) || 8);
        const productLimit = Math.min(100, Number(req.query.productLimit) || 10);

        let products = await Product.find()
            .populate('category')
            .sort({ lineName: 1, name: 1, shadeCode: 1, createdAt: -1 })
            .limit(5000);
        const pricedProducts = await attachProductPricing(products);

        const groups = new Map();
        pricedProducts.forEach((product) => {
            const lineSlug = getLineSlug(product);
            const lineName = product.lineName || getLineKey(product);
            const groupKey = `${product.category?._id?.toString() || 'uncategorized'}:${lineSlug}`;

            if (!groups.has(groupKey)) {
                groups.set(groupKey, {
                    lineSlug,
                    lineName,
                    category: product.category,
                    products: [],
                });
            }

            const group = groups.get(groupKey);
            if (group.products.length < productLimit) {
                group.products.push(product);
            }
        });

        res.json(
            Array.from(groups.values())
                .filter((line) => line.products.length > 0)
                .slice(0, lineLimit)
        );
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const getProductById = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Mã sản phẩm không hợp lệ.' });
        const product = await Product.findByIdAndUpdate(
            req.params.id,
            { $inc: { views: 1 } },
            { new: true }
        ).populate('category');

        if (!product) return res.status(404).json({ message: 'Khong tim thay san pham' });
        const [pricedProduct] = await attachProductPricing([product]);
        res.json(pricedProduct);
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const getProductLine = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Mã sản phẩm không hợp lệ.' });
        const product = await Product.findById(req.params.id).populate('category');
        if (!product) return res.status(404).json({ message: 'Khong tim thay san pham' });

        const lineKey = getLineKey(product);
        const lineSlug = getLineSlug(product);
        const pattern = new RegExp(`^${escapeRegex(lineKey)}(\\s+0?\\d+|\\s*[-–—]\\s*.+)?$`, 'i');

        const line = await Product.find({
            category: product.category,
            $or: [
                { lineSlug },
                { lineName: lineKey },
                { name: pattern },
            ],
        })
            .populate('category')
            .sort({ shadeCode: 1, name: 1 })
            .limit(100);

        res.json(await attachProductPricing(line.length > 0 ? line : [product]));
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const getSimilarProducts = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Mã sản phẩm không hợp lệ.' });
        const product = await Product.findById(req.params.id);
        if (!product) return res.status(404).json({ message: 'Khong tim thay san pham' });

        const similar = await Product.find({
            category: product.category,
            _id: { $ne: product._id },
        })
            .populate('category')
            .limit(4);

        res.json(await attachProductPricing(similar));
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const createProduct = async (req, res) => {
    try {
        const allowedFields = [
            'name', 'description', 'lineName', 'lineSlug', 'shadeCode', 'shadeName', 'sku',
            'price', 'originalPrice', 'images', 'colors', 'variants', 'stock', 'lowStockThreshold', 'category', 'isFeatured', 'saleNote', 'featuredNote',
        ];
        const body = req.body || {};
        const productData = Object.fromEntries(
            allowedFields
                .filter((field) => body[field] !== undefined)
                .map((field) => [field, body[field]])
        );

        if (productData.category && !await Category.exists({ _id: productData.category })) {
            return res.status(400).json({ message: 'Danh mục sản phẩm không tồn tại.' });
        }

        const product = await Product.create(productData);
        res.status(201).json(product);
    } catch (error) {
        if (error.name === 'ValidationError' || error.name === 'CastError') {
            return res.status(400).json({ message: 'Dữ liệu sản phẩm không hợp lệ.' });
        }
        if (error.code === 11000) {
            return res.status(409).json({ message: 'Sản phẩm bị trùng dữ liệu duy nhất.' });
        }
        return respondWithInternalError(res, error);
    }
};

const updateProduct = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: 'Mã sản phẩm không hợp lệ.' });
        }

        const allowedFields = [
            'name', 'description', 'lineName', 'lineSlug', 'shadeCode', 'shadeName', 'sku',
            'price', 'originalPrice', 'images', 'colors', 'variants', 'stock', 'lowStockThreshold', 'category', 'isFeatured', 'saleNote', 'featuredNote',
        ];
        const productData = Object.fromEntries(
            allowedFields
                .filter((field) => req.body?.[field] !== undefined)
                .map((field) => [field, req.body[field]])
        );

        if (productData.category && !await Category.exists({ _id: productData.category })) {
            return res.status(400).json({ message: 'Danh mục sản phẩm không tồn tại.' });
        }

        const product = await Product.findByIdAndUpdate(
            req.params.id,
            { $set: productData },
            { new: true, runValidators: true }
        ).populate('category');
        if (!product) return res.status(404).json({ message: 'Không tìm thấy sản phẩm.' });
        res.json(product);
    } catch (error) {
        if (error.name === 'ValidationError' || error.name === 'CastError') {
            return res.status(400).json({ message: 'Dữ liệu sản phẩm không hợp lệ.' });
        }
        if (error.code === 11000) {
            return res.status(409).json({ message: 'SKU sản phẩm đã tồn tại.' });
        }
        return respondWithInternalError(res, error);
    }
};

const deleteProduct = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: 'Mã sản phẩm không hợp lệ.' });
        }

        const productId = req.params.id;
        const [inCart, inActiveOrder] = await Promise.all([
            Cart.exists({ 'items.product': productId }),
            Order.exists({
                'items.product': productId,
                status: { $in: ['pending', 'confirmed', 'preparing', 'shipping', 'cancellation_requested'] },
            }),
        ]);
        if (inActiveOrder) {
            return res.status(409).json({ message: 'Không thể xóa sản phẩm đang nằm trong đơn hàng chưa hoàn tất.' });
        }
        if (inCart) {
            return res.status(409).json({ message: 'Không thể xóa sản phẩm đang có trong giỏ hàng. Hãy chờ khách hoàn tất hoặc bỏ sản phẩm khỏi giỏ.' });
        }

        const product = await Product.findByIdAndDelete(productId);
        if (!product) return res.status(404).json({ message: 'Không tìm thấy sản phẩm.' });
        res.json({ message: 'Đã xóa sản phẩm.' });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

module.exports = {
    getProducts,
    getProductById,
    getProductLine,
    getProductLines,
    getSimilarProducts,
    createProduct,
    getTopSellingProducts,
    getTopViewedProducts,
    updateProduct,
    deleteProduct,
};
