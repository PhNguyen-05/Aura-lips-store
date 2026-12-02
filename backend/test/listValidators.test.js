const test = require('node:test');
const assert = require('node:assert/strict');
const { validationResult } = require('express-validator');
const { productListRules, articleListRules, orderListRules } = require('../src/validators/listValidators');

const validateQuery = async (rules, query) => {
    const req = { query, body: {}, params: {} };
    for (const rule of rules) await rule.run(req);
    return validationResult(req).array();
};

test('product list accepts bounded filters and rejects malformed filters', async () => {
    const valid = await validateQuery(productListRules, { page: '2', limit: '24', sort: 'price_asc', minPrice: '100', maxPrice: '200' });
    assert.equal(valid.length, 0);

    const invalid = await validateQuery(productListRules, { category: 'bad-id', sort: 'price;drop', search: 'x'.repeat(121) });
    assert.ok(invalid.length >= 3);
});

test('product list rejects a price range whose minimum is higher than its maximum', async () => {
    const errors = await validateQuery(productListRules, { minPrice: '500', maxPrice: '100' });
    assert.ok(errors.some((error) => error.msg.includes('Giá thấp nhất')));
});

test('article and order list filters only accept supported values', async () => {
    const articleErrors = await validateQuery(articleListRules, { type: 'javascript', page: '0' });
    const orderErrors = await validateQuery(orderListRules, { status: 'unknown', limit: '1000' });
    assert.ok(articleErrors.length >= 2);
    assert.ok(orderErrors.length >= 2);
});
