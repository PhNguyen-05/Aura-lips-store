import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Col, Container, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';
import { useAuth } from '../hooks/useAuth';
import api from '../services/api.service';

const PAGE_SIZE = 20;
const EMPTY_USER = { name: '', email: '', password: '', phone: '', address: '', role: 'customer', isVerified: true };

const AdminUsers = () => {
    const { user: currentUser } = useAuth();
    const [users, setUsers] = useState([]);
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('');
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState(null);
    const [form, setForm] = useState(EMPTY_USER);

    const fetchUsers = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = { page, limit: PAGE_SIZE };
            if (search.trim()) params.search = search.trim();
            if (roleFilter) params.role = roleFilter;
            const response = await api.get('/admin/users', { params });
            setUsers(response.data.data || []);
            setTotal(response.data.total || 0);
            setTotalPages(Math.max(1, response.data.totalPages || 1));
        } catch (fetchError) {
            setError(fetchError.response?.data?.message || 'Không thể tải người dùng.');
        } finally {
            setLoading(false);
        }
    }, [page, search, roleFilter]);

    useEffect(() => {
        const timer = setTimeout(() => { void fetchUsers(); }, 250);
        return () => clearTimeout(timer);
    }, [fetchUsers]);

    const startCreate = () => {
        setEditingUser(null);
        setForm(EMPTY_USER);
        setError('');
        setModalOpen(true);
    };

    const startEdit = (target) => {
        setEditingUser(target);
        setForm({ ...EMPTY_USER, ...target, password: '' });
        setError('');
        setModalOpen(true);
    };

    const handleField = (event) => {
        const { name, value, checked, type } = event.target;
        setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError('');
        const payload = { ...form, name: form.name.trim(), email: form.email.trim().toLowerCase() };
        if (editingUser && !payload.password) delete payload.password;
        try {
            if (editingUser) {
                await api.put(`/admin/users/${editingUser._id}`, payload);
                setNotice('Đã cập nhật tài khoản. Phiên đăng nhập cũ của tài khoản này đã bị thu hồi.');
            } else {
                await api.post('/admin/users', payload);
                setNotice('Đã tạo tài khoản. Người dùng có thể đăng nhập ngay.');
                setPage(1);
            }
            setModalOpen(false);
            await fetchUsers();
        } catch (saveError) {
            setError(saveError.response?.data?.message || 'Không thể lưu tài khoản.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (target) => {
        if (!window.confirm(`Xóa tài khoản ${target.email}? Đơn hàng cũ sẽ được giữ lại.`)) return;
        setError('');
        setNotice('');
        try {
            const response = await api.delete(`/admin/users/${target._id}`);
            setNotice(response.data.message || 'Đã xóa tài khoản.');
            await fetchUsers();
        } catch (deleteError) {
            setError(deleteError.response?.data?.message || 'Không thể xóa tài khoản.');
        }
    };

    return (
        <div className="aura-admin-page">
            <Container fluid className="py-4 py-xl-5 px-3 px-xl-5">
                <header className="aura-admin-hero mb-4">
                    <div><span className="aura-admin-eyebrow"><i className="bi bi-people me-2" />Tài khoản cửa hàng</span><h1 className="font-display">Người dùng</h1><p>Tạo tài khoản, cập nhật thông tin và kiểm soát quyền truy cập.</p></div>
                    <Button className="btn-aura aura-admin-add-button" onClick={startCreate}><i className="bi bi-person-plus me-2" />Tạo tài khoản</Button>
                </header>

                {error && <Alert variant="danger" className="aura-admin-alert" dismissible onClose={() => setError('')}>{error}</Alert>}
                {notice && <Alert variant="success" className="aura-admin-alert" dismissible onClose={() => setNotice('')}>{notice}</Alert>}

                <section className="aura-admin-panel">
                    <div className="aura-admin-toolbar aura-admin-users-toolbar">
                        <div className="aura-admin-search"><i className="bi bi-search" /><Form.Control aria-label="Tìm người dùng" placeholder="Tìm tên, email hoặc số điện thoại..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></div>
                        <Form.Select aria-label="Lọc vai trò" value={roleFilter} onChange={(event) => { setRoleFilter(event.target.value); setPage(1); }}><option value="">Tất cả vai trò</option><option value="customer">Khách hàng</option><option value="admin">Quản trị viên</option></Form.Select>
                        <div className="aura-admin-user-count"><strong>{total}</strong><span>tài khoản</span></div>
                    </div>
                    {loading ? <div className="aura-admin-loading"><Spinner animation="border" /><span>Đang tải tài khoản...</span></div> : (
                        <div className="table-responsive"><Table hover className="aura-admin-table align-middle mb-0"><thead><tr><th>Người dùng</th><th>Liên hệ</th><th>Vai trò</th><th>Xác minh</th><th>Ngày tham gia</th><th className="text-end">Thao tác</th></tr></thead><tbody>
                            {users.length ? users.map((item) => <tr key={item._id}>
                                <td><div className="aura-admin-user-cell"><span>{item.name?.slice(0, 1)?.toUpperCase() || 'U'}</span><div><strong>{item.name}</strong><small>{item.email}</small></div></div></td>
                                <td>{item.phone || <span className="text-muted">Chưa cập nhật</span>}<small className="d-block text-muted text-truncate" style={{ maxWidth: 190 }}>{item.address || ''}</small></td>
                                <td><Badge className={item.role === 'admin' ? 'aura-admin-tag-hot' : 'aura-admin-user-role'}>{item.role === 'admin' ? 'Quản trị viên' : 'Khách hàng'}</Badge></td>
                                <td><Badge bg={item.isVerified ? 'success' : 'secondary'}>{item.isVerified ? 'Đã xác minh' : 'Chưa xác minh'}</Badge></td>
                                <td>{item.createdAt ? new Date(item.createdAt).toLocaleDateString('vi-VN') : '—'}</td>
                                <td><div className="aura-admin-row-actions"><Button variant="light" aria-label={`Sửa ${item.email}`} onClick={() => startEdit(item)}><i className="bi bi-pencil-square" /></Button><Button variant="light" className="aura-admin-delete" aria-label={`Xóa ${item.email}`} disabled={item._id === currentUser?.id || item._id === currentUser?._id} onClick={() => handleDelete(item)}><i className="bi bi-trash3" /></Button></div></td>
                            </tr>) : <tr><td colSpan={6} className="text-center text-muted py-5">Không tìm thấy tài khoản.</td></tr>}
                        </tbody></Table></div>
                    )}
                    {!loading && total > 0 && <div className="aura-admin-pagination"><span>Trang {page}/{totalPages} · {total} tài khoản</span><div><Button variant="light" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Trước</Button><Button variant="light" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>Sau</Button></div></div>}
                </section>
            </Container>

            <Modal show={modalOpen} onHide={() => !saving && setModalOpen(false)} centered className="aura-admin-modal">
                <Form onSubmit={handleSubmit}>
                    <Modal.Header closeButton><div><span className="aura-admin-eyebrow">Quản lý tài khoản</span><Modal.Title>{editingUser ? 'Chỉnh sửa người dùng' : 'Tạo tài khoản mới'}</Modal.Title></div></Modal.Header>
                    <Modal.Body>
                        {error && <Alert variant="danger" className="aura-admin-alert">{error}</Alert>}
                        <Row className="g-3">
                            <Col xs={12}><Form.Group><Form.Label>Họ và tên *</Form.Label><Form.Control name="name" value={form.name} onChange={handleField} required maxLength={80} /></Form.Group></Col>
                            <Col xs={12}><Form.Group><Form.Label>Email *</Form.Label><Form.Control name="email" type="email" value={form.email} onChange={handleField} required /></Form.Group></Col>
                            <Col md={6}><Form.Group><Form.Label>{editingUser ? 'Đặt mật khẩu mới' : 'Mật khẩu *'}</Form.Label><Form.Control name="password" type="password" value={form.password} onChange={handleField} required={!editingUser} minLength={form.role === 'admin' ? 12 : 8} autoComplete="new-password" /></Form.Group></Col>
                            <Col md={6}><Form.Group><Form.Label>Vai trò</Form.Label><Form.Select name="role" value={form.role} onChange={handleField} disabled={editingUser && (editingUser._id === currentUser?.id || editingUser._id === currentUser?._id)}><option value="customer">Khách hàng</option><option value="admin">Quản trị viên</option></Form.Select></Form.Group></Col>
                            <Col md={6}><Form.Group><Form.Label>Số điện thoại</Form.Label><Form.Control name="phone" value={form.phone} onChange={handleField} maxLength={30} /></Form.Group></Col>
                            <Col md={6}><Form.Group><Form.Label>Địa chỉ</Form.Label><Form.Control name="address" value={form.address} onChange={handleField} maxLength={500} /></Form.Group></Col>
                            <Col xs={12}><Form.Check type="switch" name="isVerified" id="user-verified" checked={form.isVerified} onChange={handleField} disabled={editingUser?._id === currentUser?.id || editingUser?._id === currentUser?._id} label="Tài khoản đã xác minh email" /></Col>
                        </Row>
                    </Modal.Body>
                    <Modal.Footer><Button variant="light" onClick={() => setModalOpen(false)} disabled={saving}>Hủy</Button><Button className="btn-aura" type="submit" disabled={saving}>{saving ? <><Spinner size="sm" className="me-2" />Đang lưu...</> : 'Lưu tài khoản'}</Button></Modal.Footer>
                </Form>
            </Modal>
        </div>
    );
};

export default AdminUsers;
