const test = require('node:test');
const assert = require('node:assert/strict');
const { sameVariant } = require('../src/controllers/cartController');

test('cart lines compare the exact variant, including the default variant', () => {
    assert.equal(sameVariant({ variant: null }, null), true);
    assert.equal(sameVariant({}, null), true);
    assert.equal(sameVariant({ variant: 'variant-a' }, null), false);
    assert.equal(sameVariant({ variant: 'variant-a' }, 'variant-b'), false);
    assert.equal(sameVariant({ variant: 'variant-a' }, 'variant-a'), true);
});
