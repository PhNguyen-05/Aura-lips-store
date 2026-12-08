import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Col, Container, Form, Row, Spinner } from 'react-bootstrap';
import { useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import AuraPagination from '../components/AuraPagination';
import api from '../services/api.service';
import { resolveImageUrl } from '../utils/imageUrl';
import { formatCurrency } from '../utils/formatters';
import { isSaleActive } from '../utils/productRules';

const PAGE_SIZE = 12;
const normalizePriceInput = (value = '') => value.replace(/\D/g, '');
const formatPriceInput = (value = '') => normalizePriceInput(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const lineKey = (line) => `${line.category?._id || 'other'}:${line.lineSlug}`;

export default function Shop() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [categories, setCategories] = useState([]);
    const [lines, setLines] = useState([]);
    const [linesLoading, setLinesLoading] = useState(true);
    const [products, setProducts] = useState([]);
    const [search, setSearch] = useState(searchParams.get('search') || '');
    const [category, setCategory] = useState(searchParams.get('category') || '');
    const [lineSlug, setLineSlug] = useState(searchParams.get('lineSlug') || '');
    const [minPrice, setMinPrice] = useState(normalizePriceInput(searchParams.get('minPrice') || ''));
    const [maxPrice, setMaxPrice] = useState(normalizePriceInput(searchParams.get('maxPrice') || ''));
    const [sort, setSort] = useState(searchParams.get('sort') || '');
    const [onSale, setOnSale] = useState(searchParams.get('onSale') === 'true');
    const [inStock, setInStock] = useState(searchParams.get('inStock') === 'true');
    const [featured, setFeatured] = useState(searchParams.get('featured') === 'true');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(1);

    useEffect(() => {
        let active = true;
        setLinesLoading(true);
        Promise.allSettled([
            api.get('/categories'),
            api.get('/products/lines', { params: { lineLimit: 100, productLimit: 100 } }),
        ]).then(([categoryResult, lineResult]) => {
            if (!active) return;
            setCategories(categoryResult.status === 'fulfilled' && Array.isArray(categoryResult.value.data) ? categoryResult.value.data : []);
            setLines(lineResult.status === 'fulfilled' && Array.isArray(lineResult.value.data) ? lineResult.value.data : []);
            if (lineResult.status === 'rejected') setError(lineResult.reason.response?.data?.message || 'Không thể tải danh sách dòng son.');
        }).finally(() => { if (active) setLinesLoading(false); });
        return () => { active = false; };
    }, []);

    const fetchProducts = useCallback(async () => {
        if (!lineSlug) {
            setProducts([]);
            setTotal(0);
            setTotalPages(1);
            setLoading(false);
            setError('');
            return;
        }
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE), lineSlug });
            if (category) params.set('category', category);
            if (search.trim()) params.set('search', search.trim());
            if (minPrice) params.set('minPrice', minPrice);
            if (maxPrice) params.set('maxPrice', maxPrice);
            if (sort) params.set('sort', sort);
            if (onSale) params.set('onSale', 'true');
            if (inStock) params.set('inStock', 'true');
            if (featured) params.set('featured', 'true');
            const { data } = await api.get(`/products?${params.toString()}`);
            setProducts(data.data || []);
            setTotal(data.total || 0);
            setTotalPages(Math.max(1, data.totalPages || 1));
        } catch (fetchError) {
            setProducts([]);
            setTotal(0);
            setTotalPages(1);
            setError(fetchError.response?.data?.message || 'Không thể tải màu son của dòng này.');
        } finally {
            setLoading(false);
        }
    }, [lineSlug, category, search, minPrice, maxPrice, sort, onSale, inStock, featured, page]);

    useEffect(() => {
        const timer = setTimeout(() => { void fetchProducts(); }, 250);
        return () => clearTimeout(timer);
    }, [fetchProducts]);

    const selectedLine = useMemo(() => lines.find((line) => line.lineSlug === lineSlug && (!category || line.category?._id === category)), [lines, lineSlug, category]);
    const brandGroups = useMemo(() => {
        const filtered = lines.filter((line) => {
            if (category && line.category?._id !== category) return false;
            if (!search.trim()) return true;
            const term = search.trim().toLocaleLowerCase('vi-VN');
            return line.lineName?.toLocaleLowerCase('vi-VN').includes(term) || line.products?.some((product) => [product.name, product.shadeCode, product.shadeName].some((value) => value?.toLocaleLowerCase('vi-VN').includes(term)));
        }).filter((line) => {
            const shades = (line.products || []).filter((product) => {
                if (onSale && !(product.originalPrice > product.price)) return false;
                if (inStock && product.stock <= 0) return false;
                if (featured && !product.isFeatured) return false;
                if (minPrice && product.price < Number(minPrice)) return false;
                if (maxPrice && product.price > Number(maxPrice)) return false;
                return true;
            });
            return shades.length > 0;
        });
        const groups = new Map();
        filtered.forEach((line) => {
            const key = line.category?._id || 'other';
            if (!groups.has(key)) groups.set(key, { category: line.category || { _id: key, name: 'Thương hiệu khác' }, lines: [] });
            groups.get(key).lines.push(line);
        });
        const values = Array.from(groups.values());
        if (sort === 'sold') values.forEach((group) => group.lines.sort((a, b) => b.products.reduce((sum, item) => sum + (item.sold || 0), 0) - a.products.reduce((sum, item) => sum + (item.sold || 0), 0)));
        if (sort === 'newest') values.forEach((group) => group.lines.sort((a, b) => new Date(b.products[0]?.createdAt || 0) - new Date(a.products[0]?.createdAt || 0)));
        return values;
    }, [lines, category, search, onSale, inStock, featured, minPrice, maxPrice, sort]);

    const updateFilter = (setter, value) => { setter(value); setPage(1); };
    const openLine = (line) => {
        const next = new URLSearchParams(searchParams);
        next.set('lineSlug', line.lineSlug);
        if (line.category?._id) next.set('category', line.category._id);
        setSearchParams(next);
        setLineSlug(line.lineSlug);
        if (line.category?._id) setCategory(line.category._id);
        setPage(1);
    };
    const backToLines = () => {
        const next = new URLSearchParams(searchParams);
        next.delete('lineSlug');
        setSearchParams(next);
        setLineSlug('');
        setPage(1);
    };
    const resetFilters = () => {
        setSearch(''); setMinPrice(''); setMaxPrice(''); setSort(''); setOnSale(false); setInStock(false); setFeatured(false); setPage(1);
    };

    return (
        <Container className="py-5 aura-shop-page">
            <header className="aura-section-header mb-4">
                <span className="aura-section-tag">Cửa hàng</span>
                <h1 className="aura-section-title font-display">{selectedLine ? selectedLine.lineName : 'Khám phá các dòng son'}</h1>
                <p className="aura-section-desc">{selectedLine ? `Chọn màu son yêu thích trong dòng ${selectedLine.lineName}.` : 'Chọn một dòng son của thương hiệu bạn yêu thích để xem bảng màu.'}</p>
            </header>

            {selectedLine && <div className="aura-shop-breadcrumb mb-4"><Button variant="link" className="link-aura p-0" onClick={backToLines}><i className="bi bi-arrow-left me-2"/>Tất cả dòng son</Button><span>/</span><strong>{selectedLine.category?.name}</strong><span>/</span><span>{selectedLine.lineName}</span></div>}

            {!selectedLine && <>
                <div className="aura-filter-panel p-4 mb-4 rounded-4">
                    <Row className="g-3 align-items-end">
                        <Col lg={4} md={6}><Form.Label className="aura-form-label small">Tìm dòng son hoặc màu</Form.Label><Form.Control className="aura-form-control" placeholder="Tên dòng, tên màu, mã màu..." value={search} onChange={(e) => updateFilter(setSearch, e.target.value)}/></Col>
                        <Col md={4} lg={2}><Form.Label className="aura-form-label small">Giá từ</Form.Label><Form.Control inputMode="numeric" className="aura-form-control" placeholder="0" value={formatPriceInput(minPrice)} onChange={(e) => updateFilter(setMinPrice, normalizePriceInput(e.target.value))}/></Col>
                        <Col md={4} lg={2}><Form.Label className="aura-form-label small">Giá đến</Form.Label><Form.Control inputMode="numeric" className="aura-form-control" placeholder="500.000" value={formatPriceInput(maxPrice)} onChange={(e) => updateFilter(setMaxPrice, normalizePriceInput(e.target.value))}/></Col>
                        <Col md={4} lg={2}><Form.Label className="aura-form-label small">Sắp xếp</Form.Label><Form.Select className="aura-form-control" value={sort} onChange={(e) => updateFilter(setSort, e.target.value)}><option value="">Mặc định</option><option value="newest">Mới nhất</option><option value="sold">Bán chạy</option></Form.Select></Col>
                        <Col lg={2} className="text-lg-end"><Button variant="link" className="link-aura p-0" onClick={resetFilters}><i className="bi bi-x-circle me-1"/>Xóa bộ lọc</Button></Col>
                    </Row>
                    <div className="d-flex flex-wrap gap-3 mt-3"><Form.Check type="checkbox" label="Đang giảm giá" checked={onSale} onChange={(e) => updateFilter(setOnSale, e.target.checked)}/><Form.Check type="checkbox" label="Còn hàng" checked={inStock} onChange={(e) => updateFilter(setInStock, e.target.checked)}/><Form.Check type="checkbox" label="Nổi bật" checked={featured} onChange={(e) => updateFilter(setFeatured, e.target.checked)}/></div>
                </div>
                <div className="aura-shop-brand-filters mb-4"><Button variant={!category ? 'dark' : 'light'} className={!category ? 'active' : ''} onClick={() => setCategory('')}>Tất cả thương hiệu</Button>{categories.map((brand) => <Button key={brand._id} variant={category === brand._id ? 'dark' : 'light'} className={category === brand._id ? 'active' : ''} onClick={() => setCategory(category === brand._id ? '' : brand._id)}>{brand.name}</Button>)}</div>
            </>}

            {selectedLine && <div className="aura-filter-panel p-4 mb-4 rounded-4">
                <Row className="g-3 align-items-end">
                    <Col lg={3} md={6}><Form.Label className="aura-form-label small">Tìm màu son</Form.Label><Form.Control className="aura-form-control" placeholder="Tên màu, mã màu..." value={search} onChange={(e) => updateFilter(setSearch, e.target.value)}/></Col>
                    <Col lg={2} md={6}><Form.Label className="aura-form-label small">Giá từ</Form.Label><Form.Control inputMode="numeric" className="aura-form-control" placeholder="0" value={formatPriceInput(minPrice)} onChange={(e) => updateFilter(setMinPrice, normalizePriceInput(e.target.value))}/></Col>
                    <Col lg={2} md={6}><Form.Label className="aura-form-label small">Giá đến</Form.Label><Form.Control inputMode="numeric" className="aura-form-control" placeholder="500.000" value={formatPriceInput(maxPrice)} onChange={(e) => updateFilter(setMaxPrice, normalizePriceInput(e.target.value))}/></Col>
                    <Col lg={3} md={6}><Form.Label className="aura-form-label small">Sắp xếp</Form.Label><Form.Select className="aura-form-control" value={sort} onChange={(e) => updateFilter(setSort, e.target.value)}><option value="">Mặc định</option><option value="newest">Mới nhất</option><option value="sold">Bán chạy</option><option value="views">Xem nhiều nhất</option><option value="price_asc">Giá tăng dần</option><option value="price_desc">Giá giảm dần</option></Form.Select></Col>
                    <Col lg={2} className="text-lg-end"><Button variant="link" className="link-aura p-0" onClick={resetFilters}><i className="bi bi-x-circle me-1"/>Xóa bộ lọc</Button></Col>
                </Row>
                <div className="d-flex flex-wrap gap-3 mt-3"><Form.Check type="checkbox" label="Đang giảm giá" checked={onSale} onChange={(e) => updateFilter(setOnSale, e.target.checked)}/><Form.Check type="checkbox" label="Còn hàng" checked={inStock} onChange={(e) => updateFilter(setInStock, e.target.checked)}/><Form.Check type="checkbox" label="Nổi bật" checked={featured} onChange={(e) => updateFilter(setFeatured, e.target.checked)}/></div>
            </div>}

            {error && <Alert variant="danger" className="rounded-4">{error}</Alert>}

            {!selectedLine && (linesLoading ? <div className="aura-admin-loading"><Spinner animation="border"/><span>Đang tải các dòng son...</span></div> : brandGroups.length ? brandGroups.map((group) => (
                <section className="aura-shop-brand-section" key={group.category._id}>
                    <div className="aura-shop-brand-heading"><div><span className="aura-section-tag">Thương hiệu</span><h2 className="font-display">{group.category.name}</h2></div><span>{group.lines.length} dòng son</span></div>
                    <Row className="g-3 g-lg-4">
                        {group.lines.map((line) => {
                            const samples = line.products || [];
                            const image = samples.find((product) => product.images?.[0])?.images?.[0];
                            const lowestPrice = Math.min(...samples.map((product) => product.displayPrice ?? product.price).filter(Number.isFinite));
                            const isSale = samples.some(isSaleActive);
                            const isHot = samples.some((product) => product.isFeatured);
                            return <Col key={lineKey(line)} xs={6} md={4} lg={3}>
                                <button type="button" className="aura-shop-line-card" onClick={() => openLine(line)}>
                                    <span className="aura-shop-line-image"><img src={resolveImageUrl(image)} alt={line.lineName} loading="lazy"/>{isSale && <Badge className="aura-shop-line-sale">Sale</Badge>}{isHot && <Badge className="aura-shop-line-hot">Hot</Badge>}</span>
                                    <span className="aura-shop-line-copy"><strong>{line.lineName}</strong><small>{samples.length} màu son</small><span>Từ {Number.isFinite(lowestPrice) ? formatCurrency(lowestPrice) : 'Liên hệ'} <i className="bi bi-arrow-right"/></span></span>
                                </button>
                            </Col>;
                        })}
                    </Row>
                </section>
            )) : <div className="aura-shop-empty">Không tìm thấy dòng son phù hợp.</div>)}

            {selectedLine && (loading ? <div className="aura-admin-loading"><Spinner animation="border"/><span>Đang tải bảng màu...</span></div> : products.length ? <>
                <div className="aura-shop-shade-heading"><h2 className="font-display">Bảng màu {selectedLine.lineName}</h2><span>{total} màu son</span></div>
                <Row className="g-4">{products.map((product) => <Col key={product._id} xs={6} md={4} lg={3}><ProductCard product={product} showQuickActions/></Col>)}</Row>
                {total > 0 && <AuraPagination page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} label="màu son" onPageChange={setPage}/>}
            </> : <div className="aura-shop-empty">Dòng son này chưa có màu phù hợp với bộ lọc.</div>)}
        </Container>
    );
}
