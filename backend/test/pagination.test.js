const test = require('node:test');
const assert = require('node:assert/strict');
const { parsePagination, PaginationError, setPaginationHeaders } = require('../src/utils/pagination');

test('pagination applies a safe default when no page values are supplied', () => {
    assert.deepEqual(parsePagination({}, { defaultLimit: 20, maxLimit: 50 }), {
        page: 1,
        limit: 20,
        skip: 0,
    });
});

test('pagination calculates offsets and caps a requested page size', () => {
    assert.deepEqual(parsePagination({ page: '3', limit: '500' }, { defaultLimit: 20, maxLimit: 50 }), {
        page: 3,
        limit: 50,
        skip: 100,
    });
});

test('pagination rejects non-integer and non-positive values', () => {
    for (const query of [{ page: '1.5' }, { limit: '-1' }, { page: 'abc' }, { limit: '0' }]) {
        assert.throws(() => parsePagination(query), PaginationError);
    }
});

test('pagination exposes stable metadata headers for clients', () => {
    const headers = {};
    const response = { set: (key, value) => { headers[key] = value; } };
    setPaginationHeaders(response, { page: 2, limit: 12, total: 25 });
    assert.deepEqual(headers, {
        'X-Total-Count': '25',
        'X-Page': '2',
        'X-Page-Limit': '12',
        'X-Total-Pages': '3',
    });
});
