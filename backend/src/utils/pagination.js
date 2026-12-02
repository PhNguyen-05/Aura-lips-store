class PaginationError extends Error {
    constructor(message) {
        super(message);
        this.statusCode = 400;
    }
}

const parsePositiveInteger = (value, field, fallback, maximum) => {
    if (value === undefined || value === null || value === '') return fallback;
    const raw = String(value);
    if (!/^\d+$/.test(raw)) throw new PaginationError(`${field} phải là số nguyên dương.`);
    const parsed = Number(raw);
    if (!Number.isSafeInteger(parsed) || parsed < 1) throw new PaginationError(`${field} phải là số nguyên dương.`);
    return Math.min(parsed, maximum);
};

const parsePagination = (query = {}, { defaultLimit = 20, maxLimit = 100 } = {}) => {
    const page = parsePositiveInteger(query.page, 'page', 1, 1000000);
    const limit = parsePositiveInteger(query.limit, 'limit', defaultLimit, maxLimit);
    return { page, limit, skip: (page - 1) * limit };
};

const setPaginationHeaders = (res, { page, limit, total }) => {
    res.set('X-Total-Count', String(total));
    res.set('X-Page', String(page));
    res.set('X-Page-Limit', String(limit));
    res.set('X-Total-Pages', String(Math.ceil(total / limit)));
};

module.exports = { PaginationError, parsePositiveInteger, parsePagination, setPaginationHeaders };
