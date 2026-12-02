import { useCallback, useEffect, useState } from 'react';
import { Container, Row, Col, Form, Pagination } from 'react-bootstrap';
import ArticleCard from '../components/ArticleCard';
import api from '../services/api.service';

const News = () => {
    const [articles, setArticles] = useState([]);
    const [search, setSearch] = useState('');
    const [type, setType] = useState('');
    const [loading, setLoading] = useState(false);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);

    const fetchArticles = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ page: String(page), limit: '12' });
            if (search) params.append('search', search);
            if (type) params.append('type', type);
            const res = await api.get(`/articles?${params.toString()}`);
            setArticles(res.data);
            setTotalPages(Number(res.headers['x-total-pages']) || 1);
        } catch {
            setArticles([]);
        } finally {
            setLoading(false);
        }
    }, [search, type, page]);

    useEffect(() => {
        const timer = setTimeout(() => { void fetchArticles(); }, 300);
        return () => clearTimeout(timer);
    }, [fetchArticles]);

    const firstPage = Math.max(1, Math.min(page - 2, totalPages - 4));
    const visiblePages = Array.from({ length: Math.min(5, totalPages) }, (_, index) => firstPage + index);

    return (
        <Container className="py-5">
            <header className="aura-section-header mb-4">
                <span className="aura-section-tag">Tin & bài viết</span>
                <h1 className="aura-section-title font-display">Tin tức & Bí quyết làm đẹp</h1>
                <p className="aura-section-desc">
                    Cập nhật xu hướng son môi, review và hướng dẫn chăm sóc môi
                </p>
            </header>

            <Row className="mb-4 g-3">
                <Col md={6}>
                    <Form.Control
                        className="aura-form-control"
                        placeholder="Tìm kiếm bài viết..."
                        value={search}
                        onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    />
                </Col>
                <Col md={4}>
                    <Form.Select
                        className="aura-form-control"
                        value={type}
                        onChange={(e) => { setType(e.target.value); setPage(1); }}
                    >
                        <option value="">Tất cả loại</option>
                        <option value="news">Tin tức</option>
                        <option value="article">Bài viết</option>
                    </Form.Select>
                </Col>
            </Row>

            {loading ? (
                <p className="text-center py-5">Đang tải...</p>
            ) : articles.length === 0 ? (
                <p className="text-center text-muted py-5">Không có bài viết phù hợp.</p>
            ) : (
                <Row className="g-4">
                    {articles.map((article) => (
                        <Col key={article._id} md={6} lg={4}>
                            <ArticleCard article={article} />
                        </Col>
                    ))}
                </Row>
            )}
            {totalPages > 1 && (
                <Pagination className="justify-content-center mt-4">
                    <Pagination.Prev disabled={page <= 1} onClick={() => setPage((current) => current - 1)} />
                    {visiblePages.map((pageNumber) => (
                        <Pagination.Item key={pageNumber} active={pageNumber === page} onClick={() => setPage(pageNumber)}>
                            {pageNumber}
                        </Pagination.Item>
                    ))}
                    <Pagination.Next disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)} />
                </Pagination>
            )}
        </Container>
    );
};

export default News;
