const { query, param } = require('express-validator');

const paginationRules = [
    query('page').optional().isInt({ min: 1, max: 1000000 }).withMessage('Trang phải là số nguyên dương.'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Số mục mỗi trang phải từ 1 đến 100.'),
];

const productListRules = [
    ...paginationRules,
    query('search').optional().isString().isLength({ max: 120 }).withMessage('Từ khóa tìm kiếm tối đa 120 ký tự.'),
    query('category').optional().isMongoId().withMessage('Danh mục không hợp lệ.'),
    query('lineSlug').optional().isString().isLength({ max: 180 }).withMessage('Mã dòng sản phẩm không hợp lệ.'),
    query('minPrice').optional().isFloat({ min: 0, max: 100000000 }).withMessage('Giá thấp nhất không hợp lệ.'),
    query('maxPrice').optional().isFloat({ min: 0, max: 100000000 }).withMessage('Giá cao nhất không hợp lệ.'),
    query('featured').optional().isIn(['true', 'false']).withMessage('Bộ lọc nổi bật không hợp lệ.'),
    query('onSale').optional().isIn(['true', 'false']).withMessage('Bộ lọc khuyến mãi không hợp lệ.'),
    query('inStock').optional().isIn(['true', 'false']).withMessage('Bộ lọc tồn kho không hợp lệ.'),
    query('sort').optional().isIn(['sold', 'views', 'newest', 'price_asc', 'price_desc']).withMessage('Thứ tự sắp xếp không hợp lệ.'),
    query('minPrice').optional().custom((value, { req }) => {
        if (req.query.minPrice !== undefined && req.query.maxPrice !== undefined && Number(req.query.minPrice) > Number(req.query.maxPrice)) {
            throw new Error('Giá thấp nhất không thể lớn hơn giá cao nhất.');
        }
        return true;
    }),
];

const productLinesRules = [
    query('lineLimit').optional().isInt({ min: 1, max: 100 }).withMessage('Số dòng sản phẩm tối đa là 100.'),
    query('productLimit').optional().isInt({ min: 1, max: 100 }).withMessage('Số sản phẩm mỗi dòng tối đa là 100.'),
];

const articleListRules = [
    ...paginationRules,
    query('search').optional().isString().isLength({ max: 120 }).withMessage('Từ khóa tìm kiếm tối đa 120 ký tự.'),
    query('type').optional().isIn(['news', 'article']).withMessage('Loại bài viết không hợp lệ.'),
    query('featured').optional().isIn(['true', 'false']).withMessage('Bộ lọc nổi bật không hợp lệ.'),
];

const orderListRules = [
    ...paginationRules,
    query('search').optional().isString().isLength({ max: 120 }).withMessage('Từ khóa tìm đơn tối đa 120 ký tự.'),
    query('status').optional().isIn([
        'pending', 'confirmed', 'preparing', 'shipping', 'delivered', 'cancelled', 'cancellation_requested',
    ]).withMessage('Trạng thái đơn hàng không hợp lệ.'),
];

const mongoIdParamRules = [param('id').isMongoId().withMessage('Mã dữ liệu không hợp lệ.')];

module.exports = { paginationRules, productListRules, productLinesRules, articleListRules, orderListRules, mongoIdParamRules };
