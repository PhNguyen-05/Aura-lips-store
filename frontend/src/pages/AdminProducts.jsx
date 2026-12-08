import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Col, Container, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';
import api from '../services/api.service';
import { formatCurrency } from '../utils/formatters';
import { resolveImageUrl } from '../utils/imageUrl';

const PAGE_SIZE = 12;
const EMPTY_FORM = {
    name: '', lineName: '', lineSlug: '', shadeCode: '', shadeName: '', sku: '',
    price: '', originalPrice: '', stock: '', category: '', imageUrl: '', description: '', isFeatured: false,
};

const getFormValues = (product) => ({
    ...EMPTY_FORM,
    name: product?.name || '',
    lineName: product?.lineName || '',
    lineSlug: product?.lineSlug || '',
    shadeCode: product?.shadeCode || '',
    shadeName: product?.shadeName || '',
    sku: product?.sku || '',
    price: product?.price ?? '',
    originalPrice: product?.originalPrice || '',
    stock: product?.stock ?? 0,
    category: product?.category?._id || product?.category || '',
    imageUrl: product?.images?.[0] || '',
    description: product?.description || '',
    isFeatured: Boolean(product?.isFeatured),
});

const AdminProducts = () => {
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('');
    const [status, setStatus] = useState('');
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [editingProduct, setEditingProduct] = useState(undefined);
    const [form, setForm] = useState(EMPTY_FORM);

    const statusParams = useMemo(() => {
        if (status === 'sale') return { onSale: 'true' };
        if (status === 'featured') return { featured: 'true' };
        if (status === 'stock') return { inStock: 'true' };
        return {};
    }, [status]);

    const fetchProducts = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
            if (search.trim()) params.set('search', search.trim());
            if (category) params.set('category', category);
            Object.entries(statusParams).forEach(([key, value]) => params.set(key, value));
            const response = await api.get(`/products?${params.toString()}`);
            setProducts(response.data.data || []);
            setTotal(response.data.total || 0);
            setTotalPages(Math.max(1, response.data.totalPages || 1));
        } catch (fetchError) {
            setError(fetchError.response?.data?.message || 'Không thể tải danh sách sản phẩm.');
            setProducts([]);
        } finally {
            setLoading(false);
        }
    }, [page, search, category, statusParams]);

    useEffect(() => {
        const timer = setTimeout(() => { void fetchProducts(); }, 250);
        return () => clearTimeout(timer);
    }, [fetchProducts]);

    useEffect(() => {
        api.get('/categories')
            .then((response) => setCategories(Array.isArray(response.data) ? response.data : []))
            .catch(() => setCategories([]));
    }, []);

    const openCreate = () => {
        setEditingProduct(null);
        setForm(EMPTY_FORM);
        setNotice('');
    };

    const openEdit = (product) => {
        setEditingProduct(product);
        setForm(getFormValues(product));
        setNotice('');
    };

    const closeModal = () => {
        if (!saving) setEditingProduct(undefined);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError('');
        const payload = {
            name: form.name.trim(),
            lineName: form.lineName.trim(),
            lineSlug: form.lineSlug.trim(),
            shadeCode: form.shadeCode.trim(),
            shadeName: form.shadeName.trim(),
            sku: form.sku.trim(),
            price: Number(form.price),
            stock: Number(form.stock),
            category: form.category,
            images: form.imageUrl.trim() ? [form.imageUrl.trim()] : [],
            description: form.description.trim(),
            isFeatured: form.isFeatured,
            originalPrice: form.originalPrice === '' ? null : Number(form.originalPrice),
        };
        try {
            if (editingProduct) {
                await api.put(`/products/${editingProduct._id}`, payload);
                setNotice('Đã cập nhật sản phẩm.');
            } else {
                await api.post('/products', payload);
                setNotice('Đã thêm sản phẩm mới.');
                setPage(1);
            }
            setEditingProduct(undefined);
            await fetchProducts();
        } catch (saveError) {
            setError(saveError.response?.data?.message || 'Không thể lưu sản phẩm. Vui lòng kiểm tra thông tin.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (product) => {
        if (!window.confirm(`Xóa sản phẩm “${product.name}”? Thao tác này không thể hoàn tác.`)) return;
        setError('');
        setNotice('');
        try {
            await api.delete(`/products/${product._id}`);
            setNotice('Đã xóa sản phẩm.');
            await fetchProducts();
        } catch (deleteError) {
            setError(deleteError.response?.data?.message || 'Không thể xóa sản phẩm.');
        }
    };

    const updateForm = (event) => {
        const { name, value, type, checked } = event.target;
        setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
    };

    const lowStockCount = products.filter((product) => product.stock > 0 && product.stock <= 5).length;
    const outOfStockCount = products.filter((product) => product.stock <= 0).length;

    return (
        <div className="aura-admin-page">
            <Container className="py-4 py-lg-5">
                <header className="aura-admin-hero mb-4 mb-lg-5">
                    <div>
                        <span className="aura-admin-eyebrow"><i className="bi bi-stars me-2" />Aura Lips · Quản trị</span>
                        <h1 className="font-display">Quản lý son</h1>
                        <p>Quản lý danh mục, giá bán, tồn kho và trạng thái nổi bật trên cửa hàng.</p>
                    </div>
                    <Button className="btn-aura aura-admin-add-button" onClick={openCreate}>
                        <i className="bi bi-plus-lg me-2" />Thêm sản phẩm
                    </Button>
                </header>

                <Row className="g-3 mb-4">
                    <Col xs={12} sm={4}>
                        <div className="aura-admin-stat"><span>Tổng sản phẩm phù hợp</span><strong>{total}</strong><i className="bi bi-bag-heart" /></div>
                    </Col>
                    <Col xs={6} sm={4}>
                        <div className="aura-admin-stat"><span>Sắp hết · trang này</span><strong>{lowStockCount}</strong><i className="bi bi-exclamation-circle" /></div>
                    </Col>
                    <Col xs={6} sm={4}>
                        <div className="aura-admin-stat"><span>Hết hàng · trang này</span><strong>{outOfStockCount}</strong><i className="bi bi-box-seam" /></div>
                    </Col>
                </Row>

                {error && <Alert variant="danger" className="aura-admin-alert" dismissible onClose={() => setError('')}>{error}</Alert>}
                {notice && <Alert variant="success" className="aura-admin-alert" dismissible onClose={() => setNotice('')}>{notice}</Alert>}

                <section className="aura-admin-panel">
                    <div className="aura-admin-toolbar">
                        <div className="aura-admin-search">
                            <i className="bi bi-search" />
                            <Form.Control
                                aria-label="Tìm sản phẩm"
                                placeholder="Tìm tên son, mã màu hoặc SKU..."
                                value={search}
                                onChange={(event) => { setSearch(event.target.value); setPage(1); }}
                            />
                        </div>
                        <Form.Select aria-label="Lọc theo thương hiệu" value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }}>
                            <option value="">Tất cả thương hiệu</option>
                            {categories.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
                        </Form.Select>
                        <Form.Select aria-label="Lọc trạng thái sản phẩm" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
                            <option value="">Mọi trạng thái</option>
                            <option value="featured">Nổi bật</option>
                            <option value="sale">Đang giảm giá</option>
                            <option value="stock">Còn hàng</option>
                        </Form.Select>
                    </div>

                    {loading ? (
                        <div className="aura-admin-loading"><Spinner animation="border" /><span>Đang tải sản phẩm...</span></div>
                    ) : (
                        <div className="table-responsive">
                            <Table hover className="aura-admin-table align-middle mb-0">
                                <thead><tr><th>Sản phẩm</th><th>Thương hiệu · màu</th><th>Giá bán</th><th>Tồn kho</th><th>Hiệu quả</th><th>Trạng thái</th><th className="text-end">Thao tác</th></tr></thead>
                                <tbody>
                                    {products.length === 0 ? (
                                        <tr><td colSpan={7} className="text-center text-muted py-5">Không tìm thấy sản phẩm phù hợp.</td></tr>
                                    ) : products.map((product) => (
                                        <tr key={product._id}>
                                            <td>
                                                <div className="aura-admin-product-cell">
                                                    <img src={resolveImageUrl(product.images?.[0])} alt="" onError={(event) => { event.currentTarget.src = resolveImageUrl('/home-hero.png'); }} />
                                                    <div><strong>{product.name}</strong><small>{product.sku || 'Chưa có SKU'}</small></div>
                                                </div>
                                            </td>
                                            <td><strong>{product.category?.name || product.lineName || '—'}</strong><small className="d-block text-muted">{[product.shadeCode, product.shadeName].filter(Boolean).join(' · ') || 'Màu mặc định'}</small></td>
                                            <td><strong className="aura-admin-price">{formatCurrency(product.price)}</strong>{product.originalPrice > product.price && <small className="d-block text-muted text-decoration-line-through">{formatCurrency(product.originalPrice)}</small>}</td>
                                            <td><Badge bg={product.stock <= 0 ? 'danger' : product.stock <= 5 ? 'warning' : 'success'}>{product.stock <= 0 ? 'Hết hàng' : `${product.stock} sản phẩm`}</Badge></td>
                                            <td><strong>{product.views || 0}</strong><small className="d-block text-muted">lượt xem</small><strong>{product.sold || 0}</strong><small className="ms-1 text-muted">đã bán</small></td>
                                            <td><div className="aura-admin-tags">{product.isFeatured && <Badge className="aura-admin-tag-hot"><i className="bi bi-stars me-1" />Nổi bật</Badge>}{product.originalPrice > product.price && <Badge className="aura-admin-tag-sale">Sale</Badge>}{!product.isFeatured && !(product.originalPrice > product.price) && <span className="text-muted small">Thường</span>}</div></td>
                                            <td><div className="aura-admin-row-actions"><Button variant="light" aria-label={`Sửa ${product.name}`} onClick={() => openEdit(product)}><i className="bi bi-pencil-square" /></Button><Button variant="light" className="aura-admin-delete" aria-label={`Xóa ${product.name}`} onClick={() => handleDelete(product)}><i className="bi bi-trash3" /></Button></div></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </Table>
                        </div>
                    )}

                    {!loading && total > 0 && <div className="aura-admin-pagination"><span>Trang {page}/{totalPages} · {total} sản phẩm</span><div><Button variant="light" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Trước</Button><Button variant="light" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>Sau</Button></div></div>}
                </section>
            </Container>

            <Modal show={editingProduct !== undefined} onHide={closeModal} centered size="lg" className="aura-admin-modal">
                <Form onSubmit={handleSubmit}>
                    <Modal.Header closeButton>
                        <div><span className="aura-admin-eyebrow">Danh mục sản phẩm</span><Modal.Title>{editingProduct ? 'Chỉnh sửa sản phẩm' : 'Thêm son mới'}</Modal.Title></div>
                    </Modal.Header>
                    <Modal.Body>
                        {error && <Alert variant="danger" className="aura-admin-alert">{error}</Alert>}
                        <Row className="g-3">
                            <Col md={8}><Form.Group><Form.Label>Tên sản phẩm *</Form.Label><Form.Control name="name" value={form.name} onChange={updateForm} required maxLength={160} /></Form.Group></Col>
                            <Col md={4}><Form.Group><Form.Label>Thương hiệu *</Form.Label><Form.Select name="category" value={form.category} onChange={updateForm} required><option value="">Chọn thương hiệu</option>{categories.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</Form.Select></Form.Group></Col>
                            <Col md={6}><Form.Group><Form.Label>Dòng son</Form.Label><Form.Control name="lineName" value={form.lineName} onChange={updateForm} /></Form.Group></Col>
                            <Col md={3}><Form.Group><Form.Label>Mã màu</Form.Label><Form.Control name="shadeCode" value={form.shadeCode} onChange={updateForm} /></Form.Group></Col>
                            <Col md={3}><Form.Group><Form.Label>Tên màu</Form.Label><Form.Control name="shadeName" value={form.shadeName} onChange={updateForm} /></Form.Group></Col>
                            <Col md={6}><Form.Group><Form.Label>SKU</Form.Label><Form.Control name="sku" value={form.sku} onChange={updateForm} /></Form.Group></Col>
                            <Col md={3}><Form.Group><Form.Label>Giá bán (đ) *</Form.Label><Form.Control name="price" type="number" min="0" step="1000" value={form.price} onChange={updateForm} required /></Form.Group></Col>
                            <Col md={3}><Form.Group><Form.Label>Giá gốc (đ)</Form.Label><Form.Control name="originalPrice" type="number" min="0" step="1000" value={form.originalPrice} onChange={updateForm} /></Form.Group></Col>
                            <Col md={4}><Form.Group><Form.Label>Tồn kho *</Form.Label><Form.Control name="stock" type="number" min="0" step="1" value={form.stock} onChange={updateForm} required /></Form.Group></Col>
                            <Col md={8}><Form.Group><Form.Label>Đường dẫn ảnh</Form.Label><Form.Control name="imageUrl" value={form.imageUrl} onChange={updateForm} placeholder="/romand/Tên dòng/1.jpg" /></Form.Group></Col>
                            <Col xs={12}><Form.Group><Form.Label>Mô tả</Form.Label><Form.Control as="textarea" rows={3} name="description" value={form.description} onChange={updateForm} maxLength={10000} /></Form.Group></Col>
                            <Col xs={12}><Form.Check type="switch" name="isFeatured" id="product-featured" checked={form.isFeatured} onChange={updateForm} label="Đánh dấu sản phẩm nổi bật trên cửa hàng" /></Col>
                        </Row>
                        {form.originalPrice && Number(form.originalPrice) > Number(form.price) && <div className="aura-admin-discount-hint mt-3"><i className="bi bi-tag-fill me-2" />Mức giảm dự kiến: {Math.round((1 - Number(form.price) / Number(form.originalPrice)) * 100)}%</div>}
                    </Modal.Body>
                    <Modal.Footer><Button variant="light" onClick={closeModal} disabled={saving}>Hủy</Button><Button className="btn-aura" type="submit" disabled={saving}>{saving ? <><Spinner size="sm" className="me-2" />Đang lưu...</> : 'Lưu sản phẩm'}</Button></Modal.Footer>
                </Form>
            </Modal>
        </div>
    );
};

export default AdminProducts;
