import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Button } from 'react-bootstrap';
import { useAuth } from '../hooks/useAuth';
import api from '../services/api.service';
import BrandLogo from './BrandLogo';

const NAV_ITEMS = [
    { to: '/admin/dashboard', icon: 'bi-grid-1x2', label: 'Tổng quan' },
    { to: '/admin/products', icon: 'bi-bag-heart', label: 'Sản phẩm' },
    { to: '/admin/orders', icon: 'bi-receipt-cutoff', label: 'Đơn hàng' },
    { to: '/admin/users', icon: 'bi-people', label: 'Người dùng' },
    { to: '/admin/reviews', icon: 'bi-chat-square-heart', label: 'Đánh giá & bình luận' },
    { to: '/admin/suppliers', icon: 'bi-truck', label: 'Nhà cung cấp' },
    { to: '/admin/promotions', icon: 'bi-ticket-perforated', label: 'Voucher & ưu đãi' },
    { to: '/admin/profile', icon: 'bi-person-gear', label: 'Tài khoản admin' },
];

const AdminLayout = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
        try { await api.post('/auth/logout'); } catch { /* Clear local session even if the server is unavailable. */ }
        logout();
        navigate('/login');
    };

    return (
        <div className="aura-admin-shell">
            <aside className="aura-admin-sidebar">
                <NavLink to="/admin/dashboard" className="aura-admin-brand"><BrandLogo /><span>ADMIN STUDIO</span></NavLink>
                <div className="aura-admin-sidebar-label">Không gian quản lý</div>
                <nav className="aura-admin-sidebar-nav" aria-label="Menu quản trị">
                    {NAV_ITEMS.map((item) => (
                        <NavLink key={item.to} to={item.to} className={({ isActive }) => `aura-admin-nav-item${isActive ? ' active' : ''}`}>
                            <i className={`bi ${item.icon}`} /><span>{item.label}</span>
                        </NavLink>
                    ))}
                </nav>
                <div className="aura-admin-sidebar-bottom">
                    <NavLink to="/admin/profile" className="aura-admin-identity text-decoration-none"><span className="aura-admin-avatar">{user?.name?.slice(0, 1)?.toUpperCase() || 'A'}</span><span><strong>Admin</strong><small>{user?.name || 'Quản trị viên'}</small></span></NavLink>
                    <Button variant="light" className="aura-admin-logout" onClick={handleLogout}><i className="bi bi-box-arrow-right me-2" />Đăng xuất</Button>
                </div>
            </aside>
            <main className="aura-admin-workspace"><Outlet /></main>
        </div>
    );
};

export default AdminLayout;
