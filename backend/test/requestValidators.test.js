const test = require('node:test');
const assert = require('node:assert/strict');
const { validationResult } = require('express-validator');
const { addToCartRules } = require('../src/validators/cartValidators');
const { createOrderRules } = require('../src/validators/orderValidators');

const runRules = async (rules, { body = {}, params = {}, query = {}, headers = {} } = {}) => {
    const req = { body, params, query, headers };
    for (const rule of rules) await rule.run(req);
    return validationResult(req).array();
};

test('cart validator accepts a valid product and quantity', async () => {
    const errors = await runRules(addToCartRules, {
        body: { productId: '507f1f77bcf86cd799439011', quantity: 2 },
    });
    assert.equal(errors.length, 0);
});

test('cart validator rejects malformed product ids and excessive quantities', async () => {
    const errors = await runRules(addToCartRules, {
        body: { productId: 'invalid', quantity: 1000 },
    });
    assert.ok(errors.length >= 2);
});

test('checkout validator rejects incomplete addresses and oversized item lists', async () => {
    const errors = await runRules(createOrderRules, {
        body: {
            shippingAddress: { fullName: '', phone: '', address: '' },
            selectedItems: Array.from({ length: 51 }, () => ({ productId: '507f1f77bcf86cd799439011' })),
        },
    });
    assert.ok(errors.length >= 4);
});

test('checkout validator allows ordering the full cart without selectedItems', async () => {
    const errors = await runRules(createOrderRules, {
        headers: { 'idempotency-key': '00000000-0000-4000-8000-000000000123' },
        body: { shippingAddress: { fullName: 'Aura Customer', phone: '0900000000', address: '123 Nguyễn Huệ' } },
    });
    assert.equal(errors.length, 0);
});
