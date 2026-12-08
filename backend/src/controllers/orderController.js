const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const User = require('../models/User');
const Promotion = require('../models/Promotion');
const mongoose = require('mongoose');
const { parsePagination, setPaginationHeaders } = require('../utils/pagination');
const { respondWithInternalError } = require('../middleware/errorHandler');
const { getProductPricing } = require('../services/productPricingService');

const THIRTY_MINUTES = 30 * 60 * 1000;
const USER_CANCEL_WINDOW_MS = THIRTY_MINUTES;
const FREE_SHIPPING_THRESHOLD = 300000;
const STANDARD_SHIPPING_FEE = 25000;
const WELCOME_CODE = 'AURA10';
const WELCOME_DISCOUNT_RATE = 0.10;
const WELCOME_DISCOUNT_CAP = 50000;
const WELCOME_MINIMUM = 200000;
const PAYMENT_METHODS = ['COD'];
const ORDER_STATUSES = ['pending', 'confirmed', 'preparing', 'shipping', 'delivered', 'cancelled', 'cancellation_requested'];
const PAYMENT_STATUSES = ['unpaid', 'pending', 'paid', 'failed', 'refund_pending', 'refunded'];
const ORDER_TRANSITIONS = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['preparing', 'cancelled'],
    preparing: ['shipping', 'cancellation_requested', 'cancelled'],
    cancellation_requested: ['preparing', 'cancelled'],
    shipping: ['delivered'],
    delivered: [],
    cancelled: [],
};
const canTransitionOrderStatus = (from, to) => ORDER_TRANSITIONS[from]?.includes(to) || false;

const canTransitionPaymentStatus = (order, nextStatus, resultingOrderStatus = order.status) => {
    const transitions = {
        unpaid: order.paymentMethod === 'COD' && resultingOrderStatus === 'delivered' ? ['paid'] : [],
        pending: ['paid', 'failed'],
        failed: ['pending'],
        paid: resultingOrderStatus === 'cancelled' ? ['refund_pending'] : [],
        refund_pending: resultingOrderStatus === 'cancelled' ? ['refunded'] : [],
        refunded: [],
    };
    return transitions[order.paymentStatus]?.includes(nextStatus) || false;
};

class OrderFlowError extends Error {
    constructor(message, statusCode = 400) {
        super(message);
        this.statusCode = statusCode;
    }
}

const appendStatus = (order, status, note) => {
    order.status = status;
    if (!Array.isArray(order.statusHistory)) order.statusHistory = [];
    order.statusHistory.push({ status, note, changedAt: new Date() });
};

const getItemKey = (productId, variantId) => `${productId}-${variantId || 'default'}`;

const getCartItemKey = (item) => {
    const productId = item.product?._id || item.product;
    return getItemKey(productId.toString(), item.variant?.toString());
};

const getSelectedKeys = (selectedItems = []) => {
    if (!Array.isArray(selectedItems)) return new Set();

    return new Set(
        selectedItems
            .filter((item) => item?.productId)
            .map((item) => getItemKey(item.productId.toString(), item.variantId?.toString()))
    );
};

const calculatePromotionTotals = async ({ userId, discountCode, subtotal, orderItems, session }) => {
    let shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0 ? 0 : STANDARD_SHIPPING_FEE;
    const normalizedCode = typeof discountCode === 'string' ? discountCode.trim().toUpperCase() : '';
    if (!normalizedCode) return { discountAmount: 0, shippingFee, totalAmount: subtotal + shippingFee, normalizedCode, promotion: null };

    let query = Promotion.findOne({ code: normalizedCode });
    if (session) query = query.session(session);
    const promotion = await query;
    if (promotion) {
        if (promotion.type === 'banner') throw new OrderFlowError('Chương trình này chỉ hiển thị thông tin, không áp dụng tại checkout.');
        const now = new Date();
        if (!promotion.isActive) throw new OrderFlowError('Ưu đãi này hiện không hoạt động.');
        if (promotion.startsAt && promotion.startsAt > now) throw new OrderFlowError('Ưu đãi này chưa đến thời gian áp dụng.');
        if (promotion.endsAt && promotion.endsAt <= now) throw new OrderFlowError('Ưu đãi này đã hết hạn.');
        if (promotion.usageLimit > 0 && promotion.usageCount >= promotion.usageLimit) throw new OrderFlowError('Ưu đãi đã hết lượt sử dụng.');
        if (subtotal < (promotion.minimumOrder || 0)) {
            throw new OrderFlowError(`Mã ${normalizedCode} áp dụng cho đơn từ ${(promotion.minimumOrder || 0).toLocaleString('vi-VN')}đ.`);
        }
        if (promotion.firstOrderOnly) {
            const previousOrderQuery = Order.exists({ user: userId, status: { $ne: 'cancelled' } });
            const previousOrder = session ? await previousOrderQuery.session(session) : await previousOrderQuery;
            if (previousOrder) throw new OrderFlowError('Mã này chỉ áp dụng cho đơn hàng đầu tiên.');
        }

        let discountAmount = 0;
        if (promotion.type === 'freeship') {
            if (shippingFee <= 0) throw new OrderFlowError('Đơn hàng này đã được miễn phí vận chuyển.');
            const shipDiscount = Number(promotion.shippingDiscount || promotion.discountValue || shippingFee);
            shippingFee -= Math.min(shippingFee, Math.max(0, shipDiscount));
        } else {
            let discountBase = subtotal;
            if (promotion.type === 'product-sale' && promotion.product) {
                discountBase = orderItems
                    .filter((item) => String(item.product) === String(promotion.product))
                    .reduce((sum, item) => sum + item.price * item.quantity, 0);
                if (!discountBase) throw new OrderFlowError('Đơn hàng không có sản phẩm thuộc mã giảm giá này.');
            }
            discountAmount = promotion.discountType === 'percent'
                ? Math.round(discountBase * Number(promotion.discountValue || 0) / 100)
                : Math.min(discountBase, Number(promotion.discountValue || 0));
            if (promotion.maxDiscount > 0) discountAmount = Math.min(discountAmount, promotion.maxDiscount);
            if (discountAmount <= 0) throw new OrderFlowError('Mã ưu đãi chưa có mức giảm hợp lệ.');
        }
        return {
            discountAmount,
            shippingFee,
            totalAmount: subtotal - discountAmount + shippingFee,
            normalizedCode,
            promotion,
        };
    }

    if (normalizedCode !== WELCOME_CODE) throw new OrderFlowError('Mã giảm giá không hợp lệ.');
    if (subtotal < WELCOME_MINIMUM) throw new OrderFlowError(`Mã AURA10 áp dụng cho đơn từ ${WELCOME_MINIMUM.toLocaleString('vi-VN')}đ.`);
    const previousOrderQuery = Order.exists({ user: userId, status: { $ne: 'cancelled' } });
    const previousOrder = session ? await previousOrderQuery.session(session) : await previousOrderQuery;
    if (previousOrder) throw new OrderFlowError('Mã AURA10 chỉ áp dụng cho đơn hàng đầu tiên.');
    const discountAmount = Math.min(Math.round(subtotal * WELCOME_DISCOUNT_RATE), WELCOME_DISCOUNT_CAP);
    return { discountAmount, shippingFee, totalAmount: subtotal - discountAmount + shippingFee, normalizedCode, promotion: null };
};

const incrementPromotionUsage = async (promotion, session) => {
    if (!promotion) return;
    const filter = { _id: promotion._id, isActive: true };
    if (Number(promotion.usageCount) === 0) filter.$or = [{ usageCount: 0 }, { usageCount: { $exists: false } }];
    else filter.usageCount = promotion.usageCount;
    if (promotion.usageLimit > 0) filter.$expr = { $lt: [{ $ifNull: ['$usageCount', 0] }, '$usageLimit'] };
    const result = await Promotion.updateOne(
        filter,
        { $inc: { usageCount: 1 } },
        { session }
    );
    if (result.matchedCount !== 1) throw new OrderFlowError('Ưu đãi vừa hết lượt sử dụng. Vui lòng tải lại đơn hàng.', 409);
};

const sanitizeUser = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone || '',
    address: user.address || '',
    isVerified: user.isVerified !== false,
});

const autoConfirmOrder = async (order) => {
    if (!order || order.status !== 'pending') return order;

    const confirmAt = order.autoConfirmAt || new Date(order.createdAt.getTime() + THIRTY_MINUTES);
    if (confirmAt > new Date()) return order;

    appendStatus(order, 'confirmed', 'Tu dong xac nhan sau 30 phut');
    order.confirmedAt = new Date();
    await order.save();
    return order;
};

const autoConfirmOrders = async (orders) => Promise.all(orders.map(autoConfirmOrder));

const restockOrder = async (order, session) => {
    for (const item of order.items || []) {
        const quantity = Number(item.quantity);
        if (!item.product || !Number.isInteger(quantity) || quantity <= 0) {
            throw new OrderFlowError('Không thể hoàn kho do dữ liệu sản phẩm trong đơn không hợp lệ.', 409);
        }

        const filter = { _id: item.product };
        const increment = { stock: quantity, sold: -quantity };
        if (item.variant) {
            filter['variants._id'] = item.variant;
            increment['variants.$.stock'] = quantity;
        }

        const result = await Product.updateOne(filter, { $inc: increment }, { session });
        if (result.matchedCount !== 1) {
            throw new OrderFlowError('Không thể hoàn kho vì sản phẩm hoặc biến thể không còn tồn tại.', 409);
        }

        // Sold is a display counter; keep it non-negative even for legacy data.
        await Product.updateOne({ _id: item.product }, { $max: { sold: 0 } }, { session });
    }
};

const quoteOrder = async (req, res) => {
    try {
        const { selectedItems = [], discountCode = '' } = req.body || {};
        const selectedKeys = getSelectedKeys(selectedItems);
        const cart = await Cart.findOne({ user: req.user.id }).populate('items.product');
        if (!cart?.items?.length) throw new OrderFlowError('Giỏ hàng trống.');
        const cartItems = selectedKeys.size ? cart.items.filter((item) => selectedKeys.has(getCartItemKey(item))) : cart.items;
        if (selectedKeys.size && cartItems.length !== selectedKeys.size) {
            throw new OrderFlowError('Không tìm thấy một hoặc nhiều sản phẩm đã chọn trong giỏ hàng.', 409);
        }
        if (!cartItems.length) throw new OrderFlowError('Giỏ hàng trống.');

        const pricing = await getProductPricing(cartItems.map((item) => item.product).filter(Boolean));
        const orderItems = [];
        for (const item of cartItems) {
            const product = item.product;
            if (!product) throw new OrderFlowError('Một sản phẩm trong giỏ không còn tồn tại.', 409);
            const quantity = Number(item.quantity);
            if (!Number.isSafeInteger(quantity) || quantity <= 0) throw new OrderFlowError('Số lượng sản phẩm trong giỏ không hợp lệ.');
            let variant = null;
            if (item.variant) {
                variant = product.variants?.find((entry) => String(entry._id) === String(item.variant));
                if (!variant) throw new OrderFlowError(`${product.name}: biến thể đã chọn không còn tồn tại.`, 409);
            }
            const availableStock = variant ? Math.min(product.stock, variant.stock) : product.stock;
            if (availableStock < quantity) throw new OrderFlowError(`${product.name} không đủ tồn kho cho số lượng đã chọn.`, 409);
            orderItems.push({
                product: product._id,
                price: pricing.get(String(product._id))?.displayPrice ?? product.price,
                quantity,
            });
        }
        const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
        const totals = await calculatePromotionTotals({ userId: req.user.id, discountCode, subtotal, orderItems });
        res.json({
            subtotal,
            discountAmount: totals.discountAmount,
            shippingFee: totals.shippingFee,
            totalAmount: totals.totalAmount,
            discountCode: totals.normalizedCode,
            promotionTitle: totals.promotion?.title || (totals.normalizedCode === WELCOME_CODE ? 'Ưu đãi khách hàng mới' : ''),
        });
    } catch (error) {
        if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
        return respondWithInternalError(res, error);
    }
};

const createOrder = async (req, res) => {
    const { shippingAddress, paymentMethod = 'COD', selectedItems = [], discountCode = '' } = req.body || {};
    const idempotencyKey = req.get?.('Idempotency-Key') || req.headers?.['idempotency-key'];

    if (typeof idempotencyKey !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
        return res.status(400).json({ message: 'Thiếu hoặc sai mã yêu cầu đặt hàng.' });
    }

    if (
        typeof shippingAddress?.fullName !== 'string' || !shippingAddress.fullName.trim() ||
        typeof shippingAddress?.phone !== 'string' || !shippingAddress.phone.trim() ||
        typeof shippingAddress?.address !== 'string' || !shippingAddress.address.trim()
    ) {
        return res.status(400).json({ message: 'Vui lòng nhập đầy đủ thông tin giao hàng.' });
    }

    if (!PAYMENT_METHODS.includes(paymentMethod)) {
        return res.status(400).json({ message: 'Phương thức thanh toán không hợp lệ.' });
    }

    if (!Array.isArray(selectedItems)) {
        return res.status(400).json({ message: 'Danh sách sản phẩm đã chọn không hợp lệ.' });
    }

    if (selectedItems.some((item) =>
        !item || !mongoose.isValidObjectId(item.productId) ||
        (item.variantId != null && !mongoose.isValidObjectId(item.variantId))
    )) {
        return res.status(400).json({ message: 'Mã sản phẩm hoặc biến thể không hợp lệ.' });
    }

    const selectedKeys = getSelectedKeys(selectedItems);
    let session;

    try {
        session = await mongoose.startSession();
        let result;

        await session.withTransaction(async () => {
            const existingOrder = await Order.findOne({ user: req.user.id, idempotencyKey }).session(session);
            if (existingOrder) {
                result = { order: existingOrder.toObject(), user: undefined, replayed: true };
                return;
            }

            const cart = await Cart.findOne({ user: req.user.id })
                .populate('items.product')
                .session(session);
            if (!cart || cart.items.length === 0) {
                throw new OrderFlowError('Giỏ hàng trống.');
            }

            const cartItems = selectedKeys.size > 0
                ? cart.items.filter((item) => selectedKeys.has(getCartItemKey(item)))
                : cart.items;
            if (selectedKeys.size > 0 && cartItems.length !== selectedKeys.size) {
                throw new OrderFlowError('Không tìm thấy một hoặc nhiều sản phẩm đã chọn trong giỏ hàng.');
            }
            if (cartItems.length === 0) throw new OrderFlowError('Giỏ hàng trống.');

            let totalAmount = 0;
            const orderItems = [];
            const productPricing = await getProductPricing(cartItems.map((item) => item.product).filter(Boolean), { session });

            for (const item of cartItems) {
                const product = item.product;
                const quantity = Number(item.quantity);
                if (!product) {
                    throw new OrderFlowError('Một sản phẩm trong giỏ không còn tồn tại.', 409);
                }
                if (!Number.isSafeInteger(quantity) || quantity <= 0) {
                    throw new OrderFlowError('Số lượng sản phẩm trong giỏ không hợp lệ.', 400);
                }

                let selectedVariant = null;
                if (item.variant) {
                    selectedVariant = product.variants?.find(
                        (variant) => variant._id.toString() === item.variant.toString()
                    );
                    if (!selectedVariant) {
                        throw new OrderFlowError(`${product.name}: biến thể đã chọn không còn tồn tại.`, 409);
                    }
                }

                const stockFilter = { _id: product._id, stock: { $gte: quantity } };
                const stockIncrement = { stock: -quantity, sold: quantity };
                if (item.variant) {
                    stockFilter.variants = {
                        $elemMatch: { _id: item.variant, stock: { $gte: quantity } },
                    };
                    stockIncrement['variants.$.stock'] = -quantity;
                }

                const stockResult = await Product.updateOne(
                    stockFilter,
                    { $inc: stockIncrement },
                    { session }
                );
                if (stockResult.matchedCount !== 1) {
                    throw new OrderFlowError(`${product.name} không đủ tồn kho cho số lượng đã chọn.`, 409);
                }

                const pricing = productPricing.get(String(product._id));
                const unitPrice = pricing?.displayPrice ?? product.price;
                totalAmount += unitPrice * quantity;
                orderItems.push({
                    product: product._id,
                    sku: selectedVariant?.sku || product.sku,
                    name: product.name,
                    lineName: product.lineName,
                    shadeCode: product.shadeCode,
                    shadeName: selectedVariant?.colorName || product.shadeName,
                    image: selectedVariant?.images?.[0] || product.images?.[0],
                    price: unitPrice,
                    quantity,
                    color: item.color || selectedVariant?.color || product.colors?.[0],
                    variant: item.variant || null,
                });
            }

            const totals = await calculatePromotionTotals({
                userId: req.user.id,
                discountCode,
                subtotal: totalAmount,
                orderItems,
                session,
            });

            const order = new Order({
                user: req.user.id,
                idempotencyKey,
                items: orderItems,
                shippingFee: totals.shippingFee,
                discountCode: totals.normalizedCode,
                discountAmount: totals.discountAmount,
                promotion: totals.promotion?._id || null,
                promotionTitle: totals.promotion?.title || (totals.normalizedCode === WELCOME_CODE ? 'Ưu đãi khách hàng mới' : ''),
                totalAmount: totals.totalAmount,
                shippingAddress: {
                    fullName: shippingAddress.fullName.trim(),
                    phone: shippingAddress.phone.trim(),
                    address: shippingAddress.address.trim(),
                    note: typeof shippingAddress.note === 'string' ? shippingAddress.note.trim() : '',
                },
                paymentMethod,
                paymentStatus: paymentMethod === 'COD' ? 'unpaid' : 'pending',
                autoConfirmAt: new Date(Date.now() + USER_CANCEL_WINDOW_MS),
            });
            await order.save({ session });
            await incrementPromotionUsage(totals.promotion, session);

            const updatedUser = await User.findByIdAndUpdate(
                req.user.id,
                {
                    name: shippingAddress.fullName.trim(),
                    phone: shippingAddress.phone.trim(),
                    address: shippingAddress.address.trim(),
                },
                { new: true, runValidators: true, session }
            );

            if (selectedKeys.size > 0 && cartItems.length < cart.items.length) {
                cart.items = cart.items.filter((cartItem) => !selectedKeys.has(getCartItemKey(cartItem)));
                await cart.save({ session });
            } else {
                await Cart.deleteOne({ user: req.user.id }, { session });
            }

            result = {
                order: order.toObject(),
                user: updatedUser ? sanitizeUser(updatedUser) : undefined,
            };
        }, {
            readConcern: { level: 'snapshot' },
            writeConcern: { w: 'majority' },
            readPreference: 'primary',
        });

        res.status(result.replayed ? 200 : 201).json({
            message: result.replayed ? 'Đơn hàng đã được tạo từ yêu cầu trước đó.' : 'Đặt hàng thành công',
            ...result,
        });
    } catch (error) {
        if (error.code === 11000 && idempotencyKey) {
            const existingOrder = await Order.findOne({ user: req.user.id, idempotencyKey });
            if (existingOrder) {
                return res.status(200).json({ message: 'Đơn hàng đã được tạo từ yêu cầu trước đó.', order: existingOrder });
            }
        }
        if (/transaction numbers are only allowed|replica set member or mongos/i.test(error.message || '')) {
            return res.status(503).json({
                message: 'MongoDB hiện chưa hỗ trợ transaction. Hãy cấu hình MongoDB thành replica set rồi thử đặt hàng lại.',
            });
        }
        if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
        return respondWithInternalError(res, error);
    } finally {
        await session?.endSession();
    }
};

const getMyOrders = async (req, res) => {
    try {
        const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });
        const filter = { user: req.user.id };
        const [orders, total] = await Promise.all([
            Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
            Order.countDocuments(filter),
        ]);
        setPaginationHeaders(res, { page, limit, total });
        res.json(await autoConfirmOrders(orders));
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const getOrderById = async (req, res) => {
    try {
        const order = await Order.findOne({ _id: req.params.id, user: req.user.id });
        if (!order) {
            return res.status(404).json({ message: 'Khong tim thay don hang' });
        }

        res.json(await autoConfirmOrder(order));
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

const cancelOrder = async (req, res) => {
    let session;
    try {
        session = await mongoose.startSession();
        let result;

        await session.withTransaction(async () => {
            const order = await Order.findOne({ _id: req.params.id, user: req.user.id }).session(session);
            if (!order) throw new OrderFlowError('Không tìm thấy đơn hàng.', 404);

            const now = new Date();
            const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
            let nextStatus;
            let note;
            const update = { $set: {}, $push: {} };

            if (order.status === 'preparing') {
                nextStatus = 'cancellation_requested';
                note = 'Người dùng gửi yêu cầu hủy đơn';
                update.$set.cancelRequestedAt = now;
                update.$set.cancelRequestReason = reason;
            } else if (order.status === 'pending') {
                const elapsed = now.getTime() - new Date(order.createdAt).getTime();
                if (elapsed > USER_CANCEL_WINDOW_MS) {
                    throw new OrderFlowError('Chỉ có thể hủy đơn trong 30 phút đầu sau khi đặt hàng.');
                }
                nextStatus = 'cancelled';
                note = 'Người dùng hủy đơn trong 30 phút đầu';
                update.$set.cancelledAt = now;
                update.$set.cancelReason = reason;
                if (order.paymentStatus === 'paid') update.$set.paymentStatus = 'refund_pending';
                await restockOrder(order, session);
            } else {
                throw new OrderFlowError('Đơn hàng không thể hủy ở trạng thái hiện tại.');
            }

            update.$set.status = nextStatus;
            update.$push.statusHistory = { status: nextStatus, note, changedAt: now };
            const updatedOrder = await Order.findOneAndUpdate(
                { _id: order._id, user: req.user.id, status: order.status },
                update,
                { new: true, runValidators: true, session }
            );
            if (!updatedOrder) {
                throw new OrderFlowError('Đơn hàng vừa được cập nhật. Vui lòng tải lại rồi thử lại.', 409);
            }

            result = { order: updatedOrder.toObject(), nextStatus };
        }, {
            readConcern: { level: 'snapshot' },
            writeConcern: { w: 'majority' },
            readPreference: 'primary',
        });

        res.json({
            message: result.nextStatus === 'cancellation_requested'
                ? 'Đã gửi yêu cầu hủy đơn cho shop.'
                : 'Hủy đơn hàng thành công.',
            order: result.order,
        });
    } catch (error) {
        if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
        return respondWithInternalError(res, error);
    } finally {
        await session?.endSession();
    }
};

const updateOrderStatus = async (req, res) => {
    const { status, paymentStatus, note = '' } = req.body || {};
    if (status && !ORDER_STATUSES.includes(status)) {
        return res.status(400).json({ message: 'Trạng thái đơn hàng không hợp lệ.' });
    }
    if (paymentStatus && !PAYMENT_STATUSES.includes(paymentStatus)) {
        return res.status(400).json({ message: 'Trạng thái thanh toán không hợp lệ.' });
    }
    if (!status && !paymentStatus) {
        return res.status(400).json({ message: 'Không có thông tin cần cập nhật.' });
    }
    if (typeof note !== 'string') {
        return res.status(400).json({ message: 'Ghi chú trạng thái không hợp lệ.' });
    }

    let session;
    try {
        session = await mongoose.startSession();
        let updatedOrder;

        await session.withTransaction(async () => {
            const order = await Order.findById(req.params.id).session(session);
            if (!order) throw new OrderFlowError('Không tìm thấy đơn hàng.', 404);

            const update = { $set: {}, $push: {} };
            if (status && status !== order.status) {
                if (!canTransitionOrderStatus(order.status, status)) {
                    throw new OrderFlowError(`Không thể chuyển đơn từ ${order.status} sang ${status}.`, 409);
                }

                if (status === 'cancelled') await restockOrder(order, session);
                update.$set.status = status;
                if (status === 'confirmed') update.$set.confirmedAt = new Date();
                if (status === 'cancelled') update.$set.cancelledAt = new Date();
                if (status === 'cancelled' && order.paymentStatus === 'paid') update.$set.paymentStatus = 'refund_pending';
                if (status === 'delivered' && order.paymentMethod === 'COD' && order.paymentStatus === 'unpaid') update.$set.paymentStatus = 'paid';
                update.$push.statusHistory = {
                    status,
                    note: note.trim() || 'Admin cập nhật trạng thái đơn hàng',
                    changedAt: new Date(),
                };
            }

            if (paymentStatus && paymentStatus !== order.paymentStatus) {
                const resultingStatus = status || order.status;
                if (!canTransitionPaymentStatus(order, paymentStatus, resultingStatus)) {
                    throw new OrderFlowError('Không thể chuyển trạng thái thanh toán theo trạng thái đơn hiện tại.', 409);
                }
                update.$set.paymentStatus = paymentStatus;
            }

            if (!Object.keys(update.$set).length) {
                updatedOrder = order;
                return;
            }
            if (!Object.keys(update.$push).length) delete update.$push;

            updatedOrder = await Order.findOneAndUpdate(
                { _id: order._id, status: order.status, paymentStatus: order.paymentStatus },
                update,
                { new: true, runValidators: true, session }
            );
            if (!updatedOrder) {
                throw new OrderFlowError('Đơn hàng vừa được cập nhật. Vui lòng tải lại rồi thử lại.', 409);
            }
        }, {
            readConcern: { level: 'snapshot' },
            writeConcern: { w: 'majority' },
            readPreference: 'primary',
        });

        res.json({ message: 'Cập nhật đơn hàng thành công.', order: updatedOrder });
    } catch (error) {
        if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
        return respondWithInternalError(res, error);
    } finally {
        await session?.endSession();
    }
};

const getAllOrders = async (req, res) => {
    try {
        const { status, search } = req.query;
        const filter = {};
        if (status) filter.status = status;
        if (search?.trim()) {
            const safeSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const matchingUsers = await User.find({
                $or: [
                    { name: { $regex: safeSearch, $options: 'i' } },
                    { email: { $regex: safeSearch, $options: 'i' } },
                    { phone: { $regex: safeSearch, $options: 'i' } },
                ],
            }).select('_id');
            filter.$or = [
                { 'shippingAddress.fullName': { $regex: safeSearch, $options: 'i' } },
                { 'shippingAddress.phone': { $regex: safeSearch, $options: 'i' } },
                { user: { $in: matchingUsers.map((user) => user._id) } },
            ];
            if (mongoose.isValidObjectId(search.trim())) filter.$or.push({ _id: search.trim() });
        }

        const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 50 });

        const [orders, total] = await Promise.all([
            Order.find(filter)
                .populate('user', 'name email phone')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            Order.countDocuments(filter),
        ]);

        await autoConfirmOrders(orders);

        res.json({
            data: orders,
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        });
    } catch (error) {
        return respondWithInternalError(res, error);
    }
};

module.exports = {
    createOrder,
    quoteOrder,
    getMyOrders,
    getAllOrders,
    getOrderById,
    cancelOrder,
    updateOrderStatus,
    canTransitionOrderStatus,
    canTransitionPaymentStatus,
};
