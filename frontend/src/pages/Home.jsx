import { useEffect, useMemo, useState } from 'react';
import { Button, Carousel, Col, Container, Row } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import CategoryStrip from '../components/CategoryStrip';
import api from '../services/api.service';
import { useAuth } from '../hooks/useAuth';
import { resolveImageUrl } from '../utils/imageUrl';
import { formatCurrency } from '../utils/formatters';

const Home = () => {
    const { user } = useAuth();
    const [promotions, setPromotions] = useState([]);
    const [promoProducts, setPromoProducts] = useState([]);
    const [bestSellers, setBestSellers] = useState([]);
    const [newProducts, setNewProducts] = useState([]);
    const [categories, setCategories] = useState([]);

    useEffect(() => {
        let active = true;
        const fetchData = async () => {
            const requests = await Promise.allSettled([
                api.get('/promotions'),
                api.get('/categories'),
                api.get('/products?onSale=true&limit=4'),
                api.get('/products?featured=true&sort=sold&limit=4'),
                api.get('/products?sort=newest&limit=4'),
            ]);
            if (!active) return;

            const data = requests.map((result) => result.status === 'fulfilled' ? result.value.data : null);
            setPromotions(Array.isArray(data[0]) ? data[0] : []);
            setCategories(Array.isArray(data[1]) ? data[1] : []);
            setPromoProducts(data[2]?.data || []);
            setBestSellers(data[3]?.data || []);
            setNewProducts(data[4]?.data || []);
        };

        fetchData();
        return () => { active = false; };
    }, []);

    const heroSlides = useMemo(() => {
        const brandSlides = promotions
            .filter((promotion) => promotion.title)
            .map((promotion) => ({
                image: resolveImageUrl(promotion.image, resolveImageUrl('/home-hero.png')),
                title: promotion.title,
                subtitle: promotion.description,
                link: promotion.link || '/shop?onSale=true',
            }));

        const categorySlides = categories.map((category) => ({
            image: resolveImageUrl(category.image, resolveImageUrl('/home-hero.png')),
            title: `Khám phá ${category.name}`,
            subtitle: category.description || 'Tìm sắc son yêu thích từ thương hiệu này.',
            link: `/shop?category=${category._id}`,
        }));

        const slides = brandSlides.length ? brandSlides : categorySlides.length ? categorySlides : [{
            image: resolveImageUrl('/home-hero.png'),
            title: 'Sắc son dành riêng cho bạn',
            subtitle: 'Khám phá màu son yêu thích và ưu đãi đang có tại Aura Lips.',
            link: '/shop',
        }];

        if (user) {
            slides.unshift({
                image: resolveImageUrl('/home-hero.png'),
                title: `Chào mừng ${user.name || 'bạn'} đến với Aura Lips`,
                isWelcome: true,
                subtitle: 'Khám phá sắc son dành riêng cho bạn và những thương hiệu yêu thích.',
                link: '/shop',
            });
        }

        return slides;
    }, [promotions, categories, user]);

    const renderProducts = (products) => (
        <Row className="g-4 aura-home-products">
            {products.slice(0, 4).map((product) => (
                <Col key={product._id} xs={6} lg={3}>
                    <ProductCard product={product} showQuickActions />
                </Col>
            ))}
        </Row>
    );

    return (
        <div className="aura-home">
            <section className="aura-home-hero" aria-label="Ưu đãi nổi bật">
                <Carousel fade interval={6000} controls={heroSlides.length > 1} indicators={heroSlides.length > 1} pause="hover">
                    {heroSlides.map((slide, index) => (
                        <Carousel.Item key={`${slide.title}-${index}`}>
                            <img src={slide.image} alt={slide.title} className="aura-home-hero-image" />
                            <div className="aura-home-hero-shade" />
                            <Container className="aura-home-hero-container">
                                <div className={`aura-home-hero-copy${slide.isWelcome ? ' aura-home-hero-welcome' : ''}`}>
                                    <h1>{slide.title}</h1>
                                    {slide.subtitle && <p>{slide.subtitle}</p>}
                                    <div className="aura-home-hero-actions">
                                        <Button as={Link} to={slide.link} className="aura-home-button aura-home-button-light">
                                            Khám phá ngay <i className="bi bi-arrow-right ms-2" />
                                        </Button>
                                        <Button as={Link} to="/shop" className="aura-home-button aura-home-button-quiet">
                                            Xem tất cả sản phẩm
                                        </Button>
                                    </div>
                                </div>
                            </Container>
                        </Carousel.Item>
                    ))}
                </Carousel>
            </section>

            <Container className="aura-home-promise-wrap">
                <div className="aura-home-promise">
                    <div><i className="bi bi-patch-check" /><span><strong>Chính hãng</strong><small>Cam kết nguồn gốc</small></span></div>
                    <div><i className="bi bi-truck" /><span><strong>Giao hàng nhanh</strong><small>Freeship từ {formatCurrency(300000)}</small></span></div>
                    <div><i className="bi bi-arrow-repeat" /><span><strong>Đổi trả dễ dàng</strong><small>Hỗ trợ trong 15 ngày</small></span></div>
                    <div><i className="bi bi-credit-card" /><span><strong>Thanh toán an tâm</strong><small>Nhiều hình thức linh hoạt</small></span></div>
                </div>
            </Container>

            {categories.length > 0 && (
                <section className="aura-home-section aura-home-category-section">
                    <Container>
                        <div className="aura-home-section-heading">
                            <div><span className="aura-home-section-kicker">Tìm đúng gu của bạn</span><h2>Mua theo thương hiệu</h2></div>
                            <Link to="/shop" className="aura-home-text-link">Tất cả thương hiệu <i className="bi bi-arrow-right" /></Link>
                        </div>
                        <CategoryStrip categories={categories} limit={5} />
                    </Container>
                </section>
            )}

            {bestSellers.length > 0 && (
                <section className="aura-home-section aura-home-product-section">
                    <Container>
                        <div className="aura-home-section-heading">
                            <div><span className="aura-home-section-kicker">Được yêu thích</span><h2>Sản phẩm bán chạy</h2><p>Những lựa chọn được khách hàng Aura Lips yêu thích nhất.</p></div>
                            <Link to="/shop?featured=true&sort=sold" className="aura-home-text-link">Xem tất cả sản phẩm hot <i className="bi bi-arrow-right" /></Link>
                        </div>
                        {renderProducts(bestSellers)}
                    </Container>
                </section>
            )}

            {promoProducts.length > 0 && (
                <section className="aura-home-section aura-home-sale-section">
                    <Container>
                        <div className="aura-home-section-heading">
                            <div><span className="aura-home-section-kicker"><i className="bi bi-lightning-charge-fill" /> Ưu đãi đang diễn ra</span><h2>Giá tốt hôm nay</h2><p>Một vài sắc son yêu thích đang có mức giá đặc biệt.</p></div>
                            <Link to="/shop?onSale=true" className="aura-home-text-link">Tất cả ưu đãi <i className="bi bi-arrow-right" /></Link>
                        </div>
                        {renderProducts(promoProducts)}
                    </Container>
                </section>
            )}

            {newProducts.length > 0 && (
                <section className="aura-home-section aura-home-product-section">
                    <Container>
                        <div className="aura-home-section-heading">
                            <div><span className="aura-home-section-kicker">Vừa lên kệ</span><h2>Mới đến Aura Lips</h2></div>
                            <Link to="/shop?sort=newest" className="aura-home-text-link">Khám phá bộ sưu tập <i className="bi bi-arrow-right" /></Link>
                        </div>
                        {renderProducts(newProducts)}
                    </Container>
                </section>
            )}

            {!user && (
                <section className="aura-home-member-section">
                    <Container>
                        <div className="aura-home-member-card">
                            <div><span className="aura-home-section-kicker">Aura Lips Member</span><h2>Đẹp hơn mỗi ngày,<br />ưu đãi hơn mỗi lần mua.</h2><p>Tạo tài khoản để lưu lựa chọn yêu thích và nhận thông tin ưu đãi mới.</p></div>
                            <Button as={Link} to="/register" className="aura-home-button aura-home-button-dark">Tạo tài khoản <i className="bi bi-arrow-right ms-2" /></Button>
                        </div>
                    </Container>
                </section>
            )}
        </div>
    );
};

export default Home;
