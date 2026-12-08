import { useEffect, useState } from 'react';
import { Badge, Col, Container, Row, Spinner, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import api from '../services/api.service';
import { formatCurrency } from '../utils/formatters';

const ORDER_LABELS = { pending: 'Đơn mới', confirmed: 'Đã xác nhận', preparing: 'Đang chuẩn bị', shipping: 'Đang giao', delivered: 'Đã giao', cancelled: 'Đã hủy', cancellation_requested: 'Chờ hủy' };

const AdminDashboard = () => {
    const [dashboard, setDashboard] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;
        api.get('/admin/dashboard')
            .then(({ data }) => { if (active) setDashboard(data); })
            .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Không thể tải bảng tổng quan.'); });
        return () => { active = false; };
    }, []);

    if (error) return <Container className="py-5"><div className="alert alert-danger">{error}</div></Container>;
    if (!dashboard) return <div className="aura-admin-loading"><Spinner animation="border" /><span>Đang tải tổng quan...</span></div>;

    const { stats, latestOrders } = dashboard;
    const tiles = [
        { label: 'Sản phẩm', value: stats.products, icon: 'bi-bag-heart', to: '/admin/products' },
        { label: 'Khách hàng', value: stats.users, icon: 'bi-people', to: '/admin/users' },
        { label: 'Đơn cần xử lý', value: stats.openOrders, icon: 'bi-box-seam', to: '/admin/orders' },
        { label: 'Đánh giá', value: stats.reviews, icon: 'bi-chat-square-heart', to: '/admin/reviews' },
    ];

    return (
        <div className="aura-admin-page">
            <Container fluid className="py-4 py-xl-5 px-3 px-xl-5">
                <header className="aura-admin-hero mb-4">
                    <div><span className="aura-admin-eyebrow"><i className="bi bi-sparkle me-2" />Aura Lips · Tổng quan</span><h1 className="font-display">Bảng điều khiển</h1><p>Theo dõi cửa hàng và xử lý các công việc mới nhất.</p></div>
                    <Link to="/" className="btn btn-aura-outline rounded-pill"><i className="bi bi-arrow-up-right me-2" />Xem cửa hàng</Link>
                </header>

                <Row className="g-3 mb-4">
                    {tiles.map((tile) => <Col key={tile.to} xs={6} xl={3}><Link to={tile.to} className="aura-admin-dashboard-tile"><span>{tile.label}</span><strong>{tile.value}</strong><i className={`bi ${tile.icon}`} /></Link></Col>)}
                </Row>

                <Row className="g-3 mb-4">
                    <Col md={6}><div className="aura-admin-revenue-card"><span>Doanh thu đơn đã giao</span><strong>{formatCurrency(stats.deliveredRevenue)}</strong><small>Tính từ các đơn có trạng thái đã giao</small><i className="bi bi-cash-coin" /></div></Col>
                    <Col md={6}><Link to="/admin/products" className="aura-admin-alert-card"><span><i className="bi bi-exclamation-circle me-2" />Sản phẩm sắp hết</span><strong>{stats.lowStock}</strong><small>Theo ngưỡng cảnh báo đã cài cho từng sản phẩm</small><i className="bi bi-arrow-right" /></Link></Col>
                </Row>

                <section className="aura-admin-panel">
                    <div className="aura-admin-section-head"><div><span className="aura-admin-eyebrow">Hoạt động gần đây</span><h2>Đơn hàng mới</h2></div><Link to="/admin/orders" className="aura-home-text-link">Mở quản lý đơn <i className="bi bi-arrow-right" /></Link></div>
                    <div className="table-responsive"><Table hover className="aura-admin-table align-middle mb-0"><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Ngày đặt</th><th>Tổng tiền</th><th>Trạng thái</th></tr></thead><tbody>
                        {latestOrders.length ? latestOrders.map((order) => <tr key={order._id}><td><code>{order._id.slice(-8).toUpperCase()}</code></td><td><strong>{order.user?.name || order.shippingAddress?.fullName || 'Khách hàng'}</strong><small className="d-block text-muted">{order.user?.email || ''}</small></td><td>{new Date(order.createdAt).toLocaleDateString('vi-VN')}</td><td className="aura-admin-price fw-bold">{formatCurrency(order.totalAmount)}</td><td><Badge bg={order.status === 'delivered' ? 'success' : order.status === 'cancelled' ? 'secondary' : 'warning'}>{ORDER_LABELS[order.status] || order.status}</Badge></td></tr>) : <tr><td colSpan={5} className="text-center text-muted py-4">Chưa có đơn hàng.</td></tr>}
                    </tbody></Table></div>
                </section>
            </Container>
        </div>
    );
};

export default AdminDashboard;
