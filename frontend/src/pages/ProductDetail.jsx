import { useContext, useEffect, useState, useMemo, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Alert, Card, Container, Row, Col, Button, Form, Spinner } from 'react-bootstrap';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation, Pagination, Thumbs } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import 'swiper/css/thumbs';
import api from '../services/api.service';
import ProductCard from '../components/ProductCard';
import ShadePicker from '../components/ShadePicker';
import { useAuth } from '../hooks/useAuth';
import { CartContext } from '../context/cartContextValue';
import { resolveImageList } from '../utils/imageUrl';
import { formatCurrency, formatNumber } from '../utils/formatters';
import { isSaleActive } from '../utils/productRules';

const LINE_SHADE_COPY = {
    '3ce-velvet-lip-tint-plush': [
        {
            shadeCode: '01',
            shadeName: 'Speak Up',
            colorFamily: 'Đỏ Rượu',
            swatch: '#8f2532',
            description: 'Sắc đỏ rượu vang đầy quyến rũ và vô cùng tôn da. Đây là tông màu mang lại vẻ đẹp sang trọng, quyền lực, giúp làm bừng sáng khuôn mặt và cực kỳ phù hợp cho những buổi tiệc hay sự kiện.',
        },
        {
            shadeCode: '02',
            shadeName: 'Taupe',
            colorFamily: 'Nâu Đỏ',
            swatch: '#9a4b3e',
            description: 'Tông nâu đỏ trầm ấm, cá tính và luôn dẫn đầu xu hướng. Màu son này không hề kén tông da, mang đến phong cách tây hiện đại và dễ dàng kết hợp với nhiều layout trang điểm khác nhau.',
        },
        {
            shadeCode: '07',
            shadeName: 'Dusky Pink',
            colorFamily: 'Hồng Đậu',
            swatch: '#c37a83',
            description: 'Sắc hồng đậu êm dịu, ngọt ngào và thanh lịch. Lựa chọn hoàn hảo cho phong cách trang điểm tự nhiên, trong trẻo, rất phù hợp để sử dụng hàng ngày khi đi học hay đi làm.',
        },
        {
            shadeCode: '08',
            shadeName: 'Figtachio',
            colorFamily: 'Mơ Khô',
            swatch: '#c77a61',
            description: 'Tông màu mơ khô nhã nhặn, pha trộn sự tươi tắn và chút trầm tĩnh. Màu son mang lại vẻ ngoài ấm áp, trẻ trung, rạng rỡ nhưng không bị chói.',
        },
        {
            shadeCode: '23',
            shadeName: 'Darkest Hour',
            colorFamily: 'Đỏ Rượu Rum',
            swatch: '#5b1822',
            description: 'Sắc đỏ rượu rum đậm đà, huyền bí và đầy ma mị. Một tông màu hoàn hảo cho những cô nàng theo đuổi phong cách sắc sảo, gợi cảm và muốn tạo điểm nhấn thu hút mọi ánh nhìn.',
        },
    ],
};

const GENERIC_SHADE_SWATCHES = ['#b64552', '#9f5645', '#c7797d', '#d28a67', '#6f2430', '#d45e51', '#b96a8a', '#a84b3c', '#d9a084', '#8d3347'];

const getShadeLabel = (name, index) => {
    const match = name?.match(/(\d+)\s*$/);
    return match ? match[1].padStart(2, '0') : String(index + 1).padStart(2, '0');
};

const getShadeCopy = (product, index) => {
    if (product?.shadeName) {
        return {
            shadeCode: product.shadeCode || getShadeLabel(product.name, index),
            shadeName: product.shadeName,
            colorFamily: '',
            swatch: product.colors?.[0] || GENERIC_SHADE_SWATCHES[index % GENERIC_SHADE_SWATCHES.length],
            description: product.description || 'Tone son dễ dùng, lên màu hài hòa và phù hợp để phối cùng nhiều phong cách trang điểm hằng ngày.',
        };
    }

    const custom = product?.lineSlug ? LINE_SHADE_COPY[product.lineSlug]?.[index] : null;
    if (custom) return custom;

    const shadeCode = product?.shadeCode || getShadeLabel(product?.name, index);
    const shadeName = product?.shadeName || `Tone ${shadeCode}`;

    return {
        shadeCode,
        shadeName,
        colorFamily: '',
        swatch: GENERIC_SHADE_SWATCHES[index % GENERIC_SHADE_SWATCHES.length],
        description: product?.description || 'Tone son dễ dùng, lên màu hài hòa và phù hợp để phối cùng nhiều phong cách trang điểm hằng ngày.',
    };
};

const getShadeDisplayName = (product, index) => {
    const shade = getShadeCopy(product, index);
    return `Màu ${shade.shadeCode} - ${shade.shadeName}${shade.colorFamily ? ` (${shade.colorFamily})` : ''}`;
};

const ProductDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { addToCart } = useContext(CartContext);

    const [lineProducts, setLineProducts] = useState([]);
    const [activeProduct, setActiveProduct] = useState(null);
    const [similar, setSimilar] = useState([]);
    const [quantity, setQuantity] = useState(1);
    const [loading, setLoading] = useState(false);
    const [thumbsSwiper, setThumbsSwiper] = useState(null);
    const [selectedVariantId, setSelectedVariantId] = useState(null);
    const [loadError, setLoadError] = useState('');
    const [reviewData, setReviewData] = useState({ data: [], averageRating: 0, reviewCount: 0 });
    const [myReview, setMyReview] = useState(null);
    const [reviewForm, setReviewForm] = useState({ rating: '5', comment: '' });
    const [replyDrafts, setReplyDrafts] = useState({});
    const [replySavingId, setReplySavingId] = useState('');
    const [reviewLoading, setReviewLoading] = useState(false);
    const [reviewSaving, setReviewSaving] = useState(false);
    const [reviewMessage, setReviewMessage] = useState('');
    const [reviewError, setReviewError] = useState('');

    useEffect(() => {
        const fetchData = async () => {
            setLoadError('');
            try {
                const [productRes, lineRes, similarRes] = await Promise.all([
                    api.get(`/products/${id}`),
                    api.get(`/products/${id}/line`),
                    api.get(`/products/${id}/similar`),
                ]);

                const product = productRes.data;
                const line = lineRes.data?.length ? lineRes.data : [product];
                const current = line.find((p) => p._id === id) || product;

                setLineProducts(line);
                setActiveProduct(current);
                setSimilar(similarRes.data || []);
                setSelectedVariantId(current.variants?.length ? current.variants[0]._id : null);
                setQuantity(1);
                setThumbsSwiper(null);
            } catch (err) {
                console.error(err);
                setLoadError(err.response?.data?.message || 'Không thể tải sản phẩm. Kiểm tra backend đang chạy.');
                setActiveProduct(null);
            }
        };

        fetchData();
    }, [id]);

    const loadReviews = useCallback(async (productId) => {
        setReviewLoading(true);
        setReviewMessage('');
        setReviewError('');
        try {
            const response = await api.get('/reviews', { params: { productId } });
            setReviewData(response.data);
            let ownReview = null;
            if (user) {
                try {
                    const ownResponse = await api.get('/reviews/mine', { params: { productId } });
                    ownReview = ownResponse.data.review || null;
                } catch {
                    ownReview = null;
                }
            }
            setMyReview(ownReview);
            setReviewForm(ownReview
                ? { rating: String(ownReview.rating), comment: ownReview.comment || '' }
                : { rating: '5', comment: '' });
        } catch {
            setReviewData({ data: [], averageRating: 0, reviewCount: 0 });
            setMyReview(null);
        } finally {
            setReviewLoading(false);
        }
    }, [user]);

    useEffect(() => {
        if (activeProduct?._id) void loadReviews(activeProduct._id);
    }, [activeProduct?._id, loadReviews]);

    const handleReviewSubmit = async (event) => {
        event.preventDefault();
        if (!user) {
            navigate('/login', { state: { from: `/product/${activeProduct._id}` } });
            return;
        }
        setReviewSaving(true);
        setReviewError('');
        setReviewMessage('');
        try {
            const payload = { productId: activeProduct._id, rating: Number(reviewForm.rating), comment: reviewForm.comment };
            const response = myReview
                ? await api.put(`/reviews/${myReview._id}`, payload)
                : await api.post('/reviews', payload);
            setReviewMessage(response.data.message || 'Đã lưu đánh giá.');
            await loadReviews(activeProduct._id);
        } catch (error) {
            setReviewError(error.response?.data?.message || 'Không thể gửi đánh giá.');
        } finally {
            setReviewSaving(false);
        }
    };

    const handleReplySubmit = async (event, reviewId) => {
        event.preventDefault();
        if (!user) {
            navigate('/login', { state: { from: `/product/${activeProduct._id}` } });
            return;
        }
        const comment = (replyDrafts[reviewId] || '').trim();
        if (!comment) return;
        setReplySavingId(reviewId);
        setReviewError('');
        try {
            await api.post(`/reviews/${reviewId}/replies`, { comment });
            setReplyDrafts((current) => ({ ...current, [reviewId]: '' }));
            await loadReviews(activeProduct._id);
        } catch (error) {
            setReviewError(error.response?.data?.message || 'Không thể gửi bình luận trả lời.');
        } finally {
            setReplySavingId('');
        }
    };

    const selectedVariant = useMemo(
        () => activeProduct?.variants?.find((v) => v._id === selectedVariantId) || null,
        [activeProduct, selectedVariantId]
    );

    const displayProduct = selectedVariant || activeProduct;

    const selectedProductIndex = useMemo(
        () => Math.max(0, lineProducts.findIndex((product) => product._id === activeProduct?._id)),
        [activeProduct, lineProducts]
    );


    const pickerItems = useMemo(() => {
        if (!activeProduct) return [];

        if (activeProduct.variants?.length) {
            return activeProduct.variants.map((variant, index) => ({
                id: variant._id,
                label: variant.colorName || variant.color || `Màu ${String(index + 1).padStart(2, '0')}`,
                image: variant.images?.[0] || activeProduct.images?.[0],
                name: variant.colorName || variant.color,
                stock: variant.stock ?? 0,
                productId: activeProduct._id,
                variantId: variant._id,
                type: 'variant',
            }));
        }

        return lineProducts.map((product, index) => {
            const shade = getShadeCopy(product, index);

            return {
                id: product._id,
                label: getShadeDisplayName(product, index),
                image: product.images?.[0],
                name: getShadeDisplayName(product, index),
                description: shade.description,
                swatch: shade.swatch,
                stock: product.stock ?? 0,
                productId: product._id,
                variantId: null,
                type: 'product',
            };
        });
    }, [activeProduct, lineProducts]);

    const selectedPickerId = activeProduct?.variants?.length ? selectedVariantId : activeProduct?._id;

    const slideItems = useMemo(() => {
        if (!activeProduct) return [];

        if (activeProduct.variants?.length) {
            return activeProduct.variants.map((variant, index) => ({
                id: variant._id,
                image: resolveImageList(variant.images?.length ? variant.images : activeProduct.images)[0],
                title: variant.colorName || variant.color || `Màu ${String(index + 1).padStart(2, '0')}`,
                description: variant.description || activeProduct.description,
                productId: activeProduct._id,
                variantId: variant._id,
                stock: variant.stock ?? 0,
            }));
        }

        return lineProducts.map((product, index) => ({
            id: product._id,
            image: resolveImageList(product.images)[0],
            title: getShadeDisplayName(product, index),
            description: getShadeCopy(product, index).description,
            productId: product._id,
            variantId: null,
            stock: product.stock ?? 0,
        }));
    }, [activeProduct, lineProducts]);

    const images = useMemo(() => slideItems.map((item) => item.image).filter(Boolean), [slideItems]);
    const stock = selectedVariant?.stock ?? activeProduct?.stock ?? 0;

    const selectedCartItem = useMemo(() => ({
        id: selectedPickerId || activeProduct?._id,
        productId: activeProduct?._id,
        variantId: selectedVariantId || null,
        stock,
    }), [activeProduct, selectedPickerId, selectedVariantId, stock]);

    const handlePickerSelect = useCallback(
        (pickerId) => {
            if (activeProduct?.variants?.length) {
                setSelectedVariantId(pickerId);
                setQuantity(1);
                setThumbsSwiper(null);
                return;
            }

            const next = lineProducts.find((product) => product._id === pickerId);
            if (!next) return;

            setActiveProduct(next);
            setSelectedVariantId(null);
            setQuantity(1);
            setThumbsSwiper(null);
            navigate(`/product/${next._id}`, { replace: true });
        },
        [activeProduct, lineProducts, navigate]
    );

    const handleSlideChange = useCallback((swiper) => {
        const nextSlide = slideItems[swiper.realIndex];
        if (!nextSlide || nextSlide.id === selectedPickerId) return;
        handlePickerSelect(nextSlide.id);
    }, [handlePickerSelect, selectedPickerId, slideItems]);

    const handleCartAction = async (item = selectedCartItem, buyNow = false) => {
        if (!user) {
            alert('Vui lòng đăng nhập để thêm vào giỏ hàng');
            navigate('/login');
            return;
        }
        if (!item?.productId || item.stock <= 0) {
            alert('Sản phẩm đã hết hàng!');
            return;
        }

        const orderQuantity = Math.min(quantity, item.stock);
        setLoading(true);
        const success = await addToCart(item.productId, orderQuantity, item.variantId || null);
        setLoading(false);

        if (success && buyNow) {
            const checkoutSelection = [{ productId: item.productId, variantId: item.variantId || null }];
            sessionStorage.setItem('checkoutSelection', JSON.stringify(checkoutSelection));
            navigate('/checkout', { state: { selectedItems: checkoutSelection } });
            return;
        }
    };

    if (loadError) {
        return (
            <Container className="py-5 text-center">
                <p className="text-danger mb-3">{loadError}</p>
                <Button as={Link} to="/shop" className="btn-aura">
                    Quay lại cửa hàng
                </Button>
            </Container>
        );
    }

    if (!activeProduct || !displayProduct) {
        return (
            <Container className="py-5 text-center">
                <p>Đang tải thông tin sản phẩm...</p>
            </Container>
        );
    }

    const showShadePicker = pickerItems.length > 1;
    const discountPercent = isSaleActive(activeProduct)
        ? activeProduct.saleDiscountPercent || Math.round(100 - ((activeProduct.displayPrice || activeProduct.price || 0) / (activeProduct.displayOriginalPrice || activeProduct.originalPrice)) * 100)
        : 0;

    return (
        <Container className="py-4 product-detail-page">
            <Button as={Link} to="/shop" variant="link" className="link-aura mb-3 p-0 product-detail-back">
                <i className="bi bi-arrow-left me-1" />
                Quay lại cửa hàng
            </Button>

            <section className="product-detail-shell">
                <Row className="g-0">
                    <Col lg={5} className="product-detail-media">
                        <Swiper
                            key={`main-${activeProduct.lineSlug || activeProduct._id}-${selectedPickerId || 'line'}`}
                            modules={[Navigation, Pagination, Thumbs]}
                            navigation
                            pagination={{ clickable: true }}
                            thumbs={{ swiper: thumbsSwiper && !thumbsSwiper.destroyed ? thumbsSwiper : null }}
                            onSlideChange={handleSlideChange}
                            initialSlide={activeProduct.variants?.length ? Math.max(0, pickerItems.findIndex((item) => item.id === selectedVariantId)) : selectedProductIndex}
                            className="product-main-swiper"
                        >
                            {slideItems.map((item, index) => (
                                <SwiperSlide key={`${item.id}-${index}`}>
                                    <img src={item.image} alt={item.title || activeProduct.name} className="product-detail-main-img" />
                                </SwiperSlide>
                            ))}
                        </Swiper>

                        {images.length > 1 && (
                            <Swiper
                                key={`thumbs-${activeProduct.lineSlug || activeProduct._id}-${selectedPickerId || 'line'}`}
                                onSwiper={setThumbsSwiper}
                                spaceBetween={10}
                                slidesPerView={Math.min(5, images.length)}
                                freeMode
                                watchSlidesProgress
                                className="product-thumb-swiper"
                            >
                                {slideItems.map((item, index) => (
                                    <SwiperSlide key={`thumb-${item.id}-${index}`}>
                                        <img src={item.image} alt={item.title} className="product-detail-thumb-img" />
                                    </SwiperSlide>
                                ))}
                            </Swiper>
                        )}

                        <div className="product-share-row">
                            <span>Chia sẻ:</span>
                            <span className="share-dot">f</span>
                            <span className="share-dot">p</span>
                            <span className="share-dot dark">x</span>
                            <span className="product-liked">
                                <i className="bi bi-bag-check" />
                                Đã bán {activeProduct.sold || 0}
                            </span>
                        </div>
                    </Col>

                    <Col lg={7} className="product-detail-info">
                        <div className="product-title-row">
                            <span className="product-favorite-badge">Aura Pick</span>
                            <h1>{activeProduct.lineName || activeProduct.name}</h1>
                        </div>

                        <div className="product-category-sold-row d-flex flex-wrap align-items-center gap-2 mb-3">
                            {activeProduct.category && (
                                <Link
                                    to={`/shop?category=${activeProduct.category._id || activeProduct.category}`}
                                    className="badge rounded-pill text-decoration-none"
                                    style={{ background: 'var(--gradient-btn)', color: '#fff' }}
                                >
                                    <i className="bi bi-tag me-1" />
                                    {activeProduct.category.name || 'Danh mục'}
                                </Link>
                            )}
                            <span className="badge rounded-pill bg-light text-dark border">
                                <i className="bi bi-bag-check me-1 text-aura" />
                                Đã bán: <strong>{formatNumber(activeProduct.sold)}</strong>
                            </span>
                            <span className="badge rounded-pill bg-light text-dark border">
                                <i className="bi bi-eye me-1" />
                                {activeProduct.views || 0} lượt xem
                            </span>
                        </div>

                        <div className="product-meta-row">
                            <span className="text-muted">{reviewData.reviewCount ? `${reviewData.averageRating.toFixed(1)} / 5 · ${reviewData.reviewCount} đánh giá` : 'Chưa có đánh giá'}</span>
                            <span className="meta-divider" />
                            <span className="meta-spacer" />
                            <span className="product-report-btn">Chính hãng</span>
                        </div>

                        <div className="product-price-panel">
                            <span className="product-price">{formatCurrency(activeProduct.displayPrice ?? activeProduct.price)}</span>
                            {discountPercent > 0 && (
                                <>
                                    <span className="product-original-price">
                                        {formatCurrency(activeProduct.displayOriginalPrice ?? activeProduct.originalPrice)}
                                    </span>
                                    <span className="product-discount">-{discountPercent}%</span>
                                </>
                            )}
                        </div>

                        <div className="product-service-list">
                            <div className="detail-option-row">
                                <div className="detail-option-label">Vận chuyển</div>
                                <div className="detail-option-content">
                                    <i className="bi bi-truck me-2" />
                                    {stock > 0 ? 'Sẵn hàng, giao nhanh nội thành' : 'Tạm hết hàng'}
                                </div>
                            </div>
                            <div className="detail-option-row">
                                <div className="detail-option-label">Cam kết</div>
                                <div className="detail-option-content">
                                    <i className="bi bi-shield-check me-2 text-aura" />
                                    Sản phẩm chính hãng, hỗ trợ đổi trả trong 15 ngày nếu còn nguyên tem
                                </div>
                            </div>
                        </div>

                        {showShadePicker && (
                            <div className="detail-option-row product-color-row">
                                <div className="detail-option-label">Bảng màu</div>
                                <div className="detail-option-content">
                                    <ShadePicker
                                        items={pickerItems}
                                        selectedId={selectedPickerId}
                                        onSelect={handlePickerSelect}
                                        onAddToCart={(item) => handleCartAction(item, false)}
                                        onBuyNow={(item) => handleCartAction(item, true)}
                                    />
                                </div>
                            </div>
                        )}

                        <div className="detail-option-row product-quantity-row">
                            <div className="detail-option-label">Số lượng</div>
                            <div className="detail-option-content d-flex align-items-center gap-3">
                                <div className="d-inline-flex align-items-center aura-shade-qty">
                                    <button
                                        type="button"
                                        className="aura-shade-qty-btn"
                                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                                        disabled={quantity <= 1}
                                        aria-label="Giảm số lượng"
                                    >
                                        -
                                    </button>
                                    <span className="aura-shade-qty-value">{quantity}</span>
                                    <button
                                        type="button"
                                        className="aura-shade-qty-btn"
                                        onClick={() => setQuantity((q) => Math.min(q + 1, stock))}
                                        disabled={quantity >= stock || stock <= 0}
                                        aria-label="Tăng số lượng"
                                    >
                                        +
                                    </button>
                                </div>
                                <span className={`product-stock-note ${stock > 0 ? '' : 'soldout'}`}>
                                    {stock > 0 ? `${stock} sản phẩm có sẵn` : 'Hết hàng'}
                                </span>
                            </div>
                        </div>

                        <div className="product-action-row">
                            <Button
                                className="product-add-cart-btn"
                                onClick={() => handleCartAction(selectedCartItem, false)}
                                disabled={loading || stock <= 0}
                            >
                                <i className="bi bi-cart-plus me-2" />
                                {loading ? 'Đang thêm...' : 'Thêm vào giỏ hàng'}
                            </Button>
                            <Button
                                className="product-buy-now-btn"
                                onClick={() => handleCartAction(selectedCartItem, true)}
                                disabled={loading || stock <= 0}
                            >
                                Mua ngay màu này
                            </Button>
                        </div>
                    </Col>
                </Row>
            </section>

            <section className="aura-review-section mt-5" aria-labelledby="product-reviews-title">
                <div className="aura-review-heading">
                    <div><span className="aura-home-section-kicker">Chia sẻ trải nghiệm</span><h2 id="product-reviews-title" className="font-display">Đánh giá từ khách hàng</h2></div>
                    <div className="aura-review-summary"><strong>{reviewData.averageRating ? reviewData.averageRating.toFixed(1) : '—'}</strong><span className="aura-review-stars">{'★'.repeat(Math.round(reviewData.averageRating))}{'☆'.repeat(5 - Math.round(reviewData.averageRating))}</span><small>{reviewData.reviewCount} đánh giá</small></div>
                </div>

                {reviewMessage && <Alert variant="success" className="rounded-4 border-0">{reviewMessage}</Alert>}
                {reviewError && <Alert variant="danger" className="rounded-4 border-0">{reviewError}</Alert>}

                {user && user.role !== 'admin' ? (
                    <Card className="aura-review-form-card border-0 mb-4"><Card.Body className="p-3 p-md-4">
                        <h3 className="h5 fw-bold mb-1">{myReview ? 'Cập nhật đánh giá của bạn' : 'Viết đánh giá'}</h3>
                        <p className="text-muted small mb-3">Chia sẻ đánh giá công khai với cộng đồng Aura Lips.</p>
                        <Form onSubmit={handleReviewSubmit}>
                            <Row className="g-3">
                                <Col md={3}><Form.Label>Số sao</Form.Label><Form.Select className="aura-form-control" value={reviewForm.rating} onChange={(event) => setReviewForm((current) => ({ ...current, rating: event.target.value }))}>{[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} sao</option>)}</Form.Select></Col>
                                <Col xs={12}><Form.Label>Bình luận</Form.Label><Form.Control as="textarea" rows={4} className="aura-form-control" required maxLength={3000} value={reviewForm.comment} onChange={(event) => setReviewForm((current) => ({ ...current, comment: event.target.value }))} placeholder="Chia sẻ cảm nhận về màu son, chất son và trải nghiệm của bạn..." /></Col>
                                <Col xs={12}><Button className="btn-aura rounded-pill px-4" type="submit" disabled={reviewSaving}>{reviewSaving ? <><Spinner size="sm" className="me-2" />Đang gửi...</> : myReview ? 'Cập nhật đánh giá' : 'Gửi đánh giá'}</Button></Col>
                            </Row>
                        </Form>
                    </Card.Body></Card>
                ) : user?.role === 'admin' ? <p className="text-muted">Admin có thể phản hồi bình luận trong trang quản lý đánh giá.</p> : <p className="text-muted"><Link to="/login" state={{ from: `/product/${activeProduct?._id}` }}>Đăng nhập</Link> để đánh giá và bình luận.</p>}

                {reviewLoading ? <div className="aura-admin-loading"><Spinner animation="border" /><span>Đang tải đánh giá...</span></div> : reviewData.data.length ? (
                    <div className="aura-review-list">{reviewData.data.map((review) => <article className="aura-review-card" key={review._id}>
                        <div className="aura-review-avatar">{review.user?.name?.slice(0, 1)?.toUpperCase() || 'K'}</div>
                        <div className="flex-grow-1"><div className="d-flex flex-wrap align-items-center gap-2"><strong>{review.user?.name || 'Khách hàng'}</strong><span className="aura-review-stars">{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</span><small className="text-muted">{new Date(review.createdAt).toLocaleDateString('vi-VN')}</small></div><p className="mb-0 text-muted">{review.comment}</p>
                            {!!review.replies?.length && <div className="mt-3 ps-3 border-start">{review.replies.map((reply) => <div className="mb-2" key={reply._id}><strong>{reply.user?.name || 'Người dùng'}</strong><small className="text-muted ms-2">{new Date(reply.createdAt).toLocaleDateString('vi-VN')}</small><p className="mb-0 text-muted">{reply.comment}</p></div>)}</div>}
                            {review.adminReply && <div className="mt-3 rounded-3 bg-light p-3"><strong className="d-block text-aura">Phản hồi từ Aura Lips{review.repliedBy?.name ? ` · ${review.repliedBy.name}` : ''}</strong><span>{review.adminReply}</span></div>}
                            {user && user.role !== 'admin' ? <Form className="mt-3" onSubmit={(event) => void handleReplySubmit(event, review._id)}><div className="d-flex flex-column flex-sm-row gap-2"><Form.Control aria-label={`Trả lời bình luận của ${review.user?.name || 'khách hàng'}`} value={replyDrafts[review._id] || ''} onChange={(event) => setReplyDrafts((current) => ({ ...current, [review._id]: event.target.value }))} placeholder="Viết bình luận trả lời..." maxLength={2000}/><Button type="submit" className="btn-aura rounded-pill" disabled={replySavingId === review._id || !(replyDrafts[review._id] || '').trim()}>{replySavingId === review._id ? <Spinner size="sm"/> : 'Trả lời'}</Button></div></Form> : !user && <small className="d-block mt-3"><Link to="/login" state={{ from: `/product/${activeProduct?._id}` }}>Đăng nhập để trả lời bình luận</Link></small>}
                        </div>
                    </article>)}</div>
                ) : <div className="aura-review-empty"><i className="bi bi-chat-square-heart" /><p>Chưa có đánh giá hiển thị. Đăng nhập để chia sẻ cảm nhận đầu tiên về sản phẩm.</p></div>}
            </section>

            {similar.length > 0 && (
                <section className="mt-5 pt-4">
                    <h3 className="font-display mb-4">Sản phẩm tương tự</h3>
                    <Row className="g-4">
                        {similar.map((product) => (
                            <Col key={product._id} sm={6} lg={3}>
                                <ProductCard product={product} />
                            </Col>
                        ))}
                    </Row>
                </section>
            )}
        </Container>
    );
};

export default ProductDetail;
