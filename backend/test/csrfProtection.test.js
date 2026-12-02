const test = require('node:test');
const assert = require('node:assert/strict');
const { COOKIE_NAME, createToken, csrfProtection } = require('../src/middleware/csrfProtection');

process.env.JWT_SECRET ||= 'test-only-csrf-signing-secret';

const runMiddleware = ({ method = 'POST', cookie = '', header = '' } = {}) => {
    const response = {
        statusCode: 200,
        body: null,
        status(code) { this.statusCode = code; return this; },
        json(body) { this.body = body; return this; },
    };
    let nextCalled = false;
    csrfProtection({
        method,
        headers: { cookie },
        get: () => header,
    }, response, () => { nextCalled = true; });
    return { response, nextCalled };
};

test('CSRF middleware allows safe methods without a token', () => {
    assert.equal(runMiddleware({ method: 'GET' }).nextCalled, true);
});

test('CSRF middleware rejects missing or mismatched tokens', () => {
    const result = runMiddleware();
    assert.equal(result.response.statusCode, 403);
    assert.equal(result.response.body.code, 'CSRF_INVALID');
});

test('CSRF middleware accepts a signed matching cookie and request header', () => {
    const token = createToken();
    const result = runMiddleware({ cookie: `${COOKIE_NAME}=${token}`, header: token });
    assert.equal(result.nextCalled, true);
});
