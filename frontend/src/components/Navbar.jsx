import { useContext, useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { CartContext } from '../context/cartContextValue';
import { Navbar as BootstrapNavbar, Nav, Container, Button, Badge } from 'react-bootstrap';
import BrandLogo from './BrandLogo';
import api from '../services/api.service';

const Navbar = () => {
    const { user, logout, isAdmin } = useAuth();
    const { getTotalItems } = useContext(CartContext);
    const navigate = useNavigate();
    const location = useLocation();
    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 12);
        window.addEventListener('scroll', onScroll);
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    const handleLogout = async () => {
        try { await api.post('/auth/logout'); } catch { /* Clear client state even if the server is unreachable. */ }
        logout();
        navigate('/login');
    };

    const isActive = (path) => location.pathname === path;
    const cartCount = getTotalItems();
    const profilePath = isAdmin ? '/admin/profile' : '/user/profile';

    return (
        <BootstrapNavbar
            expand="lg"
            sticky="top"
            className={`aura-navbar ${scrolled ? 'scrolled' : ''}`}
        >
            <Container>
                <BootstrapNavbar.Brand as={Link} to="/" className="aura-brand">
                    <BrandLogo />
                </BootstrapNavbar.Brand>

                <BootstrapNavbar.Toggle aria-controls="aura-nav" />
                <BootstrapNavbar.Collapse id="aura-nav">
                    <Nav className="me-auto ms-lg-3">
                        <Nav.Link as={Link} to="/" className={`aura-nav-link ${isActive('/') ? 'active' : ''}`}>
                            <i className="bi bi-house-heart me-1" />
                            Trang chủ
                        </Nav.Link>
                        <Nav.Link as={Link} to="/shop" className={`aura-nav-link ${isActive('/shop') ? 'active' : ''}`}>
                            <i className="bi bi-bag-heart me-1" />
                            Cửa hàng
                        </Nav.Link>
                        <Nav.Link as={Link} to="/news" className={`aura-nav-link ${isActive('/news') ? 'active' : ''}`}>
                            <i className="bi bi-newspaper me-1" />
                            Tin & bài viết
                        </Nav.Link>
                    </Nav>

                    <Nav className="ms-auto align-items-center gap-2">
                        {user ? (
                            <>
                                <Nav.Link as={Link} to="/cart" className="aura-nav-link d-flex align-items-center gap-1">
                                    <i className="bi bi-cart3" />
                                    Giỏ hàng
                                    {cartCount > 0 && (
                                        <Badge
                                            pill
                                            className="align-self-center"
                                            style={{ background: 'var(--gradient-btn)' }}
                                        >
                                            {cartCount}
                                        </Badge>
                                    )}
                                </Nav.Link>
                                <Nav.Link as={Link} to="/orders" className={`aura-nav-link ${isActive('/orders') ? 'active' : ''}`}>
                                    <i className="bi bi-receipt-cutoff me-1" />
                                    Đơn hàng
                                </Nav.Link>
                                {isAdmin && (
                                    <>
                                        <Nav.Link as={Link} to="/admin/products" className={`aura-nav-link ${isActive('/admin/products') ? 'active' : ''}`}>
                                            <i className="bi bi-bag-heart me-1" />
                                            Quản lý son
                                        </Nav.Link>
                                        <Nav.Link as={Link} to="/admin/orders" className={`aura-nav-link ${isActive('/admin/orders') ? 'active' : ''}`}>
                                            <i className="bi bi-gear me-1" />
                                            Quản trị
                                        </Nav.Link>
                                    </>
                                )}
                                <Nav.Link
                                    as={Link}
                                    to={profilePath}
                                    className={`aura-user-pill d-inline-flex align-items-center gap-1 text-decoration-none ${isActive(profilePath) ? 'active' : ''}`}
                                    title={user.email}
                                >
                                    <i className={`bi ${isAdmin ? 'bi-shield-lock' : 'bi-person-heart'} me-1 text-aura`} />
                                    <strong>{isAdmin ? 'Admin' : user.name}</strong>
                                </Nav.Link>
                                <Button className="btn-aura-outline btn-sm" onClick={handleLogout}>
                                    <i className="bi bi-box-arrow-right me-1" />
                                    Đăng xuất
                                </Button>
                            </>
                        ) : (
                            <Button as={Link} to="/login" className="btn-aura">
                                <i className="bi bi-person-heart me-2" />
                                Đăng nhập
                            </Button>
                        )}
                    </Nav>
                </BootstrapNavbar.Collapse>
            </Container>
        </BootstrapNavbar>
    );
};

export default Navbar;
