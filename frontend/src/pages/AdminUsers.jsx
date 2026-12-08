import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Col, Container, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';
import api from '../services/api.service';
import AuraPagination from '../components/AuraPagination';

const PAGE_SIZE = 10;
export default function AdminUsers() {
    const [users, setUsers] = useState([]); const [search, setSearch] = useState(''); const [roleFilter, setRoleFilter] = useState('');
    const [page, setPage] = useState(1); const [total, setTotal] = useState(0); const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [error, setError] = useState(''); const [notice, setNotice] = useState('');
    const [target, setTarget] = useState(null); const [reason, setReason] = useState('');
    const fetchUsers = useCallback(async () => {
        setLoading(true); setError('');
        try { const params = { page, limit: PAGE_SIZE }; if (search.trim()) params.search = search.trim(); if (roleFilter) params.role = roleFilter; const { data } = await api.get('/admin/users', { params }); setUsers(data.data || []); setTotal(data.total || 0); setTotalPages(Math.max(1, data.totalPages || 1)); }
        catch (e) { setError(e.response?.data?.message || 'Không thể tải người dùng.'); }
        finally { setLoading(false); }
    }, [page, search, roleFilter]);
    useEffect(() => { const timer = setTimeout(() => void fetchUsers(), 250); return () => clearTimeout(timer); }, [fetchUsers]);
    const openAction = (user) => { setTarget(user); setReason(''); setError(''); };
    const submitAction = async (event) => {
        event.preventDefault(); if (!target || !reason.trim()) return;
        setSaving(true); setError('');
        try { const locked = !target.isLocked; const { data } = await api.patch(`/admin/users/${target._id}/lock`, { locked, reason: reason.trim() }); setTarget(null); setReason(''); setNotice(data.message); await fetchUsers(); }
        catch (e) { setError(e.response?.data?.message || 'Không thể thay đổi trạng thái tài khoản.'); }
        finally { setSaving(false); }
    };
    return <div className="aura-admin-page"><Container fluid className="py-4 py-xl-5 px-3 px-xl-5">
        <header className="aura-admin-hero mb-4"><div><span className="aura-admin-eyebrow"><i className="bi bi-people me-2"/>Tài khoản cửa hàng</span><h1 className="font-display">Người dùng</h1><p>Quản lý quyền truy cập bằng cách khóa hoặc mở khóa tài khoản và ghi rõ lý do.</p></div></header>
        {error && <Alert variant="danger" className="aura-admin-alert" dismissible onClose={() => setError('')}>{error}</Alert>}{notice && <Alert variant="success" className="aura-admin-alert" dismissible onClose={() => setNotice('')}>{notice}</Alert>}
        <section className="aura-admin-panel"><div className="aura-admin-toolbar aura-admin-users-toolbar"><div className="aura-admin-search"><i className="bi bi-search"/><Form.Control aria-label="Tìm người dùng" placeholder="Tìm tên, email hoặc số điện thoại..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}/></div><Form.Select aria-label="Lọc vai trò" value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}><option value="">Tất cả vai trò</option><option value="customer">Khách hàng</option><option value="admin">Admin</option></Form.Select><div className="aura-admin-user-count"><strong>{total}</strong><span>tài khoản</span></div></div>
            {loading ? <div className="aura-admin-loading"><Spinner animation="border"/><span>Đang tải tài khoản...</span></div> : <div className="table-responsive"><Table hover className="aura-admin-table align-middle mb-0"><thead><tr><th>Tài khoản</th><th>Vai trò</th><th>Trạng thái</th><th>Lý do khóa</th><th>Tham gia</th><th className="text-end">Thao tác</th></tr></thead><tbody>{users.length ? users.map((item) => <tr key={item._id}><td><div className="aura-admin-user-cell"><span>{item.name?.slice(0, 1)?.toUpperCase() || 'U'}</span><div><strong>{item.name}</strong><small>{item.email}</small></div></div></td><td><Badge className={item.role === 'admin' ? 'aura-admin-tag-hot' : 'aura-admin-user-role'}>{item.role === 'admin' ? 'Admin' : 'Khách hàng'}</Badge></td><td><Badge bg={item.isLocked ? 'danger' : 'success'}>{item.isLocked ? 'Đã khóa' : 'Hoạt động'}</Badge></td><td className="text-muted">{item.isLocked ? item.lockReason || 'Không có lý do' : '—'}</td><td>{item.createdAt ? new Date(item.createdAt).toLocaleDateString('vi-VN') : '—'}</td><td className="text-end">{item.role === 'admin' ? <span className="text-muted small">Tài khoản quản trị</span> : <Button size="sm" variant={item.isLocked ? 'success' : 'outline-danger'} onClick={() => openAction(item)}><i className={`bi ${item.isLocked ? 'bi-unlock' : 'bi-lock'} me-1`}/>{item.isLocked ? 'Mở khóa' : 'Khóa tài khoản'}</Button>}</td></tr>) : <tr><td colSpan={6} className="text-center text-muted py-5">Không tìm thấy tài khoản.</td></tr>}</tbody></Table></div>}
            {!loading && total > 0 && <AuraPagination admin page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} label="tài khoản" onPageChange={setPage} />}
        </section>
    </Container><Modal show={Boolean(target)} onHide={() => !saving && setTarget(null)} centered className="aura-admin-modal"><Form onSubmit={submitAction}><Modal.Header closeButton><div><span className="aura-admin-eyebrow">Quản lý truy cập</span><Modal.Title>{target?.isLocked ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}</Modal.Title></div></Modal.Header><Modal.Body>{error && <Alert variant="danger">{error}</Alert>}<p>{target?.isLocked ? <>Mở khóa tài khoản <strong>{target?.email}</strong>.</> : <>Tài khoản <strong>{target?.email}</strong> sẽ không thể đăng nhập khi bị khóa.</>}</p><Form.Group><Form.Label>Lý do *</Form.Label><Form.Control as="textarea" rows={4} value={reason} onChange={(e) => setReason(e.target.value)} required minLength={3} maxLength={500} placeholder={target?.isLocked ? 'Nhập lý do mở khóa...' : 'Ví dụ: vi phạm chính sách cửa hàng...'}/><Form.Text>Lý do được lưu trong lịch sử trạng thái tài khoản.</Form.Text></Form.Group></Modal.Body><Modal.Footer><Button variant="light" onClick={() => setTarget(null)} disabled={saving}>Hủy</Button><Button className="btn-aura" type="submit" disabled={saving || reason.trim().length < 3}>{saving ? <><Spinner size="sm" className="me-2"/>Đang cập nhật...</> : target?.isLocked ? 'Xác nhận mở khóa' : 'Xác nhận khóa'}</Button></Modal.Footer></Form></Modal></div>;
}
