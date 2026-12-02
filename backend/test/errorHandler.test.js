const test = require('node:test');
const assert = require('node:assert/strict');
const { errorHandler, respondWithInternalError } = require('../src/middleware/errorHandler');

const createResponse = () => ({
    locals: { requestId: 'request-123' },
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
});

test('internal errors return a generic message and request id without leaking details', (t) => {
    const previousError = console.error;
    console.error = () => {};
    t.after(() => { console.error = previousError; });

    const response = createResponse();
    respondWithInternalError(response, new Error('database-uri-secret'));

    assert.equal(response.statusCode, 500);
    assert.equal(response.body.requestId, 'request-123');
    assert.equal(response.body.message.includes('database-uri-secret'), false);
});

test('central error handler maps CORS and payload errors to safe responses', (t) => {
    const previousError = console.error;
    console.error = () => {};
    t.after(() => { console.error = previousError; });

    const forbidden = createResponse();
    errorHandler({ statusCode: 403, message: 'secret internal detail' }, { requestId: 'request-123' }, forbidden, () => {});
    assert.equal(forbidden.statusCode, 403);
    assert.equal(forbidden.body.message.includes('secret internal detail'), false);

    const oversized = createResponse();
    errorHandler({ status: 413, message: 'private parser detail' }, { requestId: 'request-456' }, oversized, () => {});
    assert.equal(oversized.statusCode, 413);
    assert.equal(oversized.body.message.includes('private parser detail'), false);
});
