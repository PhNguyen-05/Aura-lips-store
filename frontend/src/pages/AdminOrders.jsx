import { useCallback, useEffect, useState } from 'react';
import { Container, Table, Form, Badge, Alert, Spinner, Button } from 'react-bootstrap';
import api from '../services/api.service';
import { useAuth } from '../hooks/useAuth';
import { formatCurrency } from '../utils/formatters';
import AuraPagination from '../components/AuraPagination';

const PAGE_SIZE = 10;

const STATUS_OPTIONS = [
    { value: '', label: 'Tất cả' },
    { value: 'pending', label: 'Đơn mới' },
    { value: 'confirmed', label: 'Đã xác nhận' },
    { value: 'preparing', label: 'Chuẩn bị hàng' },
    { value: 'shipping', label: 'Đang giao' },
    { value: 'delivered', label: 'Đã giao' },
    { value: 'cancellation_requested', label: 'Yêu cầu hủy' },
    { value: 'cancelled', label: 'Đã hủy' },
];

const STATUS_LABELS = {
    pending: 'Đơn mới',
    confirmed: 'Đã xác nhận',
    preparing: 'Chuẩn bị hàng',
    shipping: 'Đang giao',
    delivered: 'Đã giao',
    cancelled: 'Đã hủy',
    cancellation_requested: 'Yêu cầu hủy',
};

const PAYMENT_OPTIONS = [
    { value: 'unpaid', label: 'Chưa thanh toán' },
    { value: 'pending', label: 'Đang chờ' },
    { value: 'paid', label: 'Đã thanh toán' },
    { value: 'failed', label: 'Thất bại' },
    { value: 'refund_pending', label: 'Chờ hoàn tiền' },
    { value: 'refunded', label: 'Đã hoàn tiền' },
];

const ORDER_TRANSITIONS = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['preparing', 'cancelled'],
    preparing: ['shipping', 'cancellation_requested', 'cancelled'],
    cancellation_requested: ['preparing', 'cancelled'],
    shipping: ['delivered'],
    delivered: [],
    cancelled: [],
};

const paymentOptionsFor = (order) => {
    const allowed = {
        unpaid: order.paymentMethod === 'COD' && order.status === 'delivered' ? ['paid'] : [],
        pending: ['paid', 'failed'],
        failed: ['pending'],
        paid: order.status === 'cancelled' ? ['refund_pending'] : [],
        refund_pending: order.status === 'cancelled' ? ['refunded'] : [],
        refunded: [],
    }[order.paymentStatus] || [];
    return PAYMENT_OPTIONS.filter((option) => option.value === order.paymentStatus || allowed.includes(option.value));
};

const AdminOrders = () => {
    const { isAdmin } = useAuth();
    const [orders, setOrders] = useState([]);
    const [statusFilter, setStatusFilter] = useState('');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');
    const [updatingId, setUpdatingId] = useState(null);

    const fetchOrders = useCallback(async () => {
        try {
            setLoading(true);
            const params = { page, limit: PAGE_SIZE };
            if (statusFilter) params.status = statusFilter;
            if (search.trim()) params.search = search.trim();
            const res = await api.get('/orders/admin/all', { params });
            setOrders(res.data.data || []);
            setTotal(res.data.total || 0);
            setTotalPages(Math.max(1, res.data.totalPages || 1));
        } catch (error) {
            setMessage(error.response?.data?.message || 'Không thể tải danh sách đơn hàng');
        } finally {
            setLoading(false);
        }
    }, [statusFilter, search, page]);

    useEffect(() => {
        if (!isAdmin) return undefined;
        const timer = setTimeout(fetchOrders, 250);
        return () => clearTimeout(timer);
    }, [fetchOrders, isAdmin]);

    const handleStatusChange = async (orderId, status) => {
        setUpdatingId(orderId);
        setMessage('');
        try {
            await api.patch(`/orders/${orderId}/status`, { status, note: 'Admin cập nhật trạng thái' });
            setMessage('Cập nhật trạng thái thành công');
            await fetchOrders();
        } catch (error) {
            setMessage(error.response?.data?.message || 'Cập nhật thất bại');
        } finally {
            setUpdatingId(null);
        }
    };

    const handlePaymentChange = async (orderId, paymentStatus) => {
        setUpdatingId(orderId);
        setMessage('');
        try {
            await api.patch(`/orders/${orderId}/status`, { paymentStatus, note: 'Admin cập nhật thanh toán' });
            setMessage('Đã cập nhật trạng thái thanh toán.');
            await fetchOrders();
        } catch (error) {
            setMessage(error.response?.data?.message || 'Không thể cập nhật thanh toán.');
        } finally {
            setUpdatingId(null);
        }
    };

    return (
        <div className="aura-admin-page">
        <Container fluid className="py-4 py-xl-5 px-3 px-xl-5">
            <header className="aura-admin-hero mb-4">
                <div><span className="aura-admin-eyebrow"><i className="bi bi-receipt-cutoff me-2" />Vận hành cửa hàng</span><h1 className="font-display">Đơn hàng</h1><p>Theo dõi khách đặt mua và cập nhật tiến trình giao hàng.</p></div>
            </header>
            <div className="aura-admin-panel mb-4">
            <div className="aura-admin-toolbar aura-admin-orders-toolbar">
                <div className="aura-admin-search"><i className="bi bi-search" /><Form.Control aria-label="Tìm đơn hàng" placeholder="Tìm mã đơn, tên, email hoặc số điện thoại..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></div>
                <Form.Select aria-label="Lọc theo trạng thái" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
                    {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                </Form.Select>
            </div>
            </div>

            {message && <Alert variant="info" className="rounded-4 border-0">{message}</Alert>}

            {loading ? (
                <div className="text-center py-5">
                    <Spinner animation="border" />
                </div>
            ) : (
                <div className="table-responsive aura-admin-panel">
                    <Table hover className="aura-admin-table align-middle mb-0">
                        <thead>
                            <tr>
                                <th>Mã đơn</th>
                                <th>Khách</th>
                                <th>Tổng tiền</th>
                                <th>Trạng thái</th>
                                <th>Thanh toán</th>
                                <th>Ngày đặt</th>
                                <th>Cập nhật</th>
                            </tr>
                        </thead>
                        <tbody>
                            {orders.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="text-center text-muted py-4">Chưa có đơn hàng</td>
                                </tr>
                            ) : (
                                orders.map((order) => (
                                    <tr key={order._id}>
                                        <td><code>{order._id.slice(-8).toUpperCase()}</code></td>
                                        <td>
                                            <div>{order.user?.name || order.shippingAddress?.fullName}</div>
                                            <small className="text-muted">{order.user?.email}</small>
                                        </td>
                                        <td>{formatCurrency(order.totalAmount)}</td>
                                        <td><Badge bg={order.status === 'delivered' ? 'success' : order.status === 'cancelled' ? 'secondary' : 'warning'}>{STATUS_LABELS[order.status] || order.status}</Badge></td>
                                        <td><Form.Select size="sm" value={order.paymentStatus} disabled={updatingId === order._id} onChange={(e) => handlePaymentChange(order._id, e.target.value)} style={{ minWidth: 150 }}>{paymentOptionsFor(order).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</Form.Select></td>
                                        <td>{new Date(order.createdAt).toLocaleString('vi-VN')}</td>
                                        <td>
                                            <Form.Select
                                                size="sm"
                                                value={order.status}
                                                disabled={updatingId === order._id}
                                                onChange={(e) => handleStatusChange(order._id, e.target.value)}
                                                style={{ minWidth: 160 }}
                                            >
                                                {STATUS_OPTIONS.filter((o) => [order.status, ...(ORDER_TRANSITIONS[order.status] || [])].includes(o.value)).map((opt) => (
                                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                                ))}
                                            </Form.Select>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </Table>
                </div>
            )}
            {!loading && total > 0 && <AuraPagination admin page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} label="đơn hàng" onPageChange={setPage} />}
        </Container>
        </div>
    );
};

export default AdminOrders;
