import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Col, Container, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';
import api from '../services/api.service';
import { resolveImageUrl } from '../utils/imageUrl';

const PAGE_SIZE = 20;
const EMPTY_REVIEW = { productId: '', userId: '', rating: '5', title: '', comment: '', isVisible: true };

const AdminReviews = () => {
    const [reviews, setReviews] = useState([]);
    const [products, setProducts] = useState([]);
    const [users, setUsers] = useState([]);
    const [search, setSearch] = useState('');
    const [ratingFilter, setRatingFilter] = useState('');
    const [visibility, setVisibility] = useState('');
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [editingReview, setEditingReview] = useState(null);
    const [form, setForm] = useState(EMPTY_REVIEW);

    const fetchReviews = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = { page, limit: PAGE_SIZE };
            if (search.trim()) params.search = search.trim();
            if (ratingFilter) params.rating = ratingFilter;
            if (visibility) params.visible = visibility;
            const response = await api.get('/reviews/admin/all', { params });
            setReviews(response.data.data || []);
            setTotal(response.data.total || 0);
            setTotalPages(Math.max(1, response.data.totalPages || 1));
        } catch (fetchError) {
            setError(fetchError.response?.data?.message || 'Không thể tải đánh giá.');
        } finally {
            setLoading(false);
        }
    }, [page, search, ratingFilter, visibility]);

    useEffect(() => {
        const timer = setTimeout(() => { void fetchReviews(); }, 250);
        return () => clearTimeout(timer);
    }, [fetchReviews]);

    useEffect(() => {
        Promise.allSettled([
            api.get('/products/lines', { params: { lineLimit: 24, productLimit: 100 } }),
            api.get('/admin/users', { params: { page: 1, limit: 50, role: 'customer' } }),
        ]).then(([productResult, userResult]) => {
            if (productResult.status === 'fulfilled') setProducts((productResult.value.data || []).flatMap((line) => line.products || []));
            if (userResult.status === 'fulfilled') setUsers(userResult.value.data.data || []);
        });
    }, []);

    const startCreate = () => {
        setEditingReview(null);
        setForm(EMPTY_REVIEW);
        setError('');
        setModalOpen(true);
    };

    const startEdit = (review) => {
        setEditingReview(review);
        setForm({ productId: review.product?._id || '', userId: review.user?._id || '', rating: String(review.rating), title: review.title || '', comment: review.comment || '', isVisible: review.isVisible });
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
        const payload = { ...form, rating: Number(form.rating), title: form.title.trim(), comment: form.comment.trim() };
        try {
            if (editingReview) {
                await api.put(`/reviews/admin/${editingReview._id}`, payload);
                setNotice('Đã cập nhật đánh giá.');
            } else {
                await api.post('/reviews/admin', payload);
                setNotice('Đã tạo đánh giá.');
                setPage(1);
            }
            setModalOpen(false);
            await fetchReviews();
        } catch (saveError) {
            setError(saveError.response?.data?.message || 'Không thể lưu đánh giá.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (review) => {
        if (!window.confirm('Xóa đánh giá và bình luận này?')) return;
        setError('');
        setNotice('');
        try {
            const response = await api.delete(`/reviews/admin/${review._id}`);
            setNotice(response.data.message || 'Đã xóa đánh giá.');
            await fetchReviews();
        } catch (deleteError) {
            setError(deleteError.response?.data?.message || 'Không thể xóa đánh giá.');
        }
    };

    return (
        <div className="aura-admin-page">
            <Container fluid className="py-4 py-xl-5 px-3 px-xl-5">
                <header className="aura-admin-hero mb-4">
                    <div><span className="aura-admin-eyebrow"><i className="bi bi-chat-square-heart me-2" />Phản hồi khách hàng</span><h1 className="font-display">Đánh giá & bình luận</h1><p>Kiểm duyệt nội dung, cập nhật đánh giá và phản hồi về sản phẩm.</p></div>
                    <Button className="btn-aura aura-admin-add-button" onClick={startCreate}><i className="bi bi-plus-lg me-2" />Thêm đánh giá</Button>
                </header>

                {error && <Alert variant="danger" className="aura-admin-alert" dismissible onClose={() => setError('')}>{error}</Alert>}
                {notice && <Alert variant="success" className="aura-admin-alert" dismissible onClose={() => setNotice('')}>{notice}</Alert>}

                <section className="aura-admin-panel">
                    <div className="aura-admin-toolbar aura-admin-reviews-toolbar">
                        <div className="aura-admin-search"><i className="bi bi-search" /><Form.Control aria-label="Tìm đánh giá" placeholder="Tìm nội dung bình luận..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></div>
                        <Form.Select aria-label="Lọc điểm đánh giá" value={ratingFilter} onChange={(event) => { setRatingFilter(event.target.value); setPage(1); }}><option value="">Mọi mức sao</option>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} sao</option>)}</Form.Select>
                        <Form.Select aria-label="Lọc trạng thái hiển thị" value={visibility} onChange={(event) => { setVisibility(event.target.value); setPage(1); }}><option value="">Tất cả trạng thái</option><option value="true">Đang hiển thị</option><option value="false">Đã ẩn</option></Form.Select>
                    </div>
                    {loading ? <div className="aura-admin-loading"><Spinner animation="border" /><span>Đang tải đánh giá...</span></div> : (
                        <div className="table-responsive"><Table hover className="aura-admin-table align-middle mb-0"><thead><tr><th>Sản phẩm</th><th>Khách hàng</th><th>Đánh giá</th><th>Bình luận</th><th>Hiển thị</th><th className="text-end">Thao tác</th></tr></thead><tbody>
                            {reviews.length ? reviews.map((review) => <tr key={review._id}>
                                <td><div className="aura-admin-product-cell"><img src={resolveImageUrl(review.product?.images?.[0])} alt="" /><div><strong>{review.product?.lineName || review.product?.name || 'Sản phẩm đã xóa'}</strong><small>{review.product?.name || ''}</small></div></div></td>
                                <td><strong>{review.user?.name || 'Tài khoản đã xóa'}</strong><small className="d-block text-muted">{review.user?.email || ''}</small></td>
                                <td><span className="aura-admin-review-stars">{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</span><small className="d-block text-muted">{review.title || 'Không có tiêu đề'}</small></td>
                                <td><div className="aura-admin-review-comment">{review.comment}</div><small className="text-muted">{new Date(review.createdAt).toLocaleDateString('vi-VN')}</small></td>
                                <td><Badge bg={review.isVisible ? 'success' : 'secondary'}>{review.isVisible ? 'Đang hiện' : 'Đã ẩn'}</Badge></td>
                                <td><div className="aura-admin-row-actions"><Button variant="light" aria-label="Chỉnh sửa" onClick={() => startEdit(review)}><i className="bi bi-pencil-square" /></Button><Button variant="light" className="aura-admin-delete" aria-label="Xóa đánh giá" onClick={() => handleDelete(review)}><i className="bi bi-trash3" /></Button></div></td>
                            </tr>) : <tr><td colSpan={6} className="text-center text-muted py-5">Chưa có đánh giá phù hợp.</td></tr>}
                        </tbody></Table></div>
                    )}
                    {!loading && total > 0 && <div className="aura-admin-pagination"><span>Trang {page}/{totalPages} · {total} đánh giá</span><div><Button variant="light" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Trước</Button><Button variant="light" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>Sau</Button></div></div>}
                </section>
            </Container>

            <Modal show={modalOpen} onHide={() => !saving && setModalOpen(false)} centered size="lg" className="aura-admin-modal">
                <Form onSubmit={handleSubmit}>
                    <Modal.Header closeButton><div><span className="aura-admin-eyebrow">Nội dung khách hàng</span><Modal.Title>{editingReview ? 'Chỉnh sửa đánh giá' : 'Thêm đánh giá'}</Modal.Title></div></Modal.Header>
                    <Modal.Body>
                        {error && <Alert variant="danger" className="aura-admin-alert">{error}</Alert>}
                        <Row className="g-3">
                            <Col md={8}><Form.Group><Form.Label>Sản phẩm *</Form.Label><Form.Select name="productId" value={form.productId} onChange={handleField} required disabled={Boolean(editingReview)}><option value="">Chọn sản phẩm</option>{products.map((product) => <option key={product._id} value={product._id}>{product.lineName || product.name} · {product.shadeName || product.shadeCode || ''}</option>)}</Form.Select></Form.Group></Col>
                            <Col md={4}><Form.Group><Form.Label>Khách hàng *</Form.Label><Form.Select name="userId" value={form.userId} onChange={handleField} required disabled={Boolean(editingReview)}><option value="">Chọn khách hàng</option>{users.map((item) => <option key={item._id} value={item._id}>{item.name} · {item.email}</option>)}</Form.Select></Form.Group></Col>
                            <Col md={4}><Form.Group><Form.Label>Số sao *</Form.Label><Form.Select name="rating" value={form.rating} onChange={handleField}>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} sao</option>)}</Form.Select></Form.Group></Col>
                            <Col md={8}><Form.Group><Form.Label>Tiêu đề</Form.Label><Form.Control name="title" value={form.title} onChange={handleField} maxLength={120} /></Form.Group></Col>
                            <Col xs={12}><Form.Group><Form.Label>Bình luận *</Form.Label><Form.Control as="textarea" name="comment" rows={4} value={form.comment} onChange={handleField} required maxLength={3000} /></Form.Group></Col>
                            <Col xs={12}><Form.Check type="switch" name="isVisible" id="review-visible" checked={form.isVisible} onChange={handleField} label="Hiển thị đánh giá cho khách hàng" /></Col>
                        </Row>
                    </Modal.Body>
                    <Modal.Footer><Button variant="light" onClick={() => setModalOpen(false)} disabled={saving}>Hủy</Button><Button className="btn-aura" type="submit" disabled={saving}>{saving ? <><Spinner size="sm" className="me-2" />Đang lưu...</> : 'Lưu đánh giá'}</Button></Modal.Footer>
                </Form>
            </Modal>
        </div>
    );
};

export default AdminReviews;
