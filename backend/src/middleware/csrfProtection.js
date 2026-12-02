const crypto = require('crypto');

const COOKIE_NAME = 'aura_csrf';
const TOKEN_TTL_MS = 60 * 60 * 1000;
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const getSigningSecret = () => process.env.CSRF_SECRET || process.env.JWT_SECRET;

const sign = (nonce) => crypto
    .createHmac('sha256', getSigningSecret() || 'missing-csrf-secret')
    .update(nonce)
    .digest('base64url');

const createToken = () => {
    const nonce = crypto.randomBytes(32).toString('base64url');
    return `${nonce}.${sign(nonce)}`;
};

const isValidToken = (token) => {
    if (typeof token !== 'string') return false;
    const [nonce, signature, extra] = token.split('.');
    if (!nonce || !signature || extra || !getSigningSecret()) return false;
    const expected = sign(nonce);
    const providedBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);
    return providedBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(providedBuffer, expectedBuffer);
};

const parseCookies = (header = '') => Object.fromEntries(
    header.split(';').map((part) => part.trim()).filter(Boolean).map((part) => {
        const separator = part.indexOf('=');
        if (separator < 0) return [part, ''];
        const name = part.slice(0, separator);
        const value = part.slice(separator + 1);
        try {
            return [name, decodeURIComponent(value)];
        } catch {
            return [name, ''];
        }
    })
);

const csrfProtection = (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();

    const cookieToken = parseCookies(req.headers.cookie)[COOKIE_NAME];
    const headerToken = req.get('X-CSRF-Token');
    if (!isValidToken(cookieToken) || !isValidToken(headerToken) || cookieToken !== headerToken) {
        return res.status(403).json({ code: 'CSRF_INVALID', message: 'Phiên bảo mật hết hạn. Vui lòng thử lại.' });
    }
    return next();
};

const issueCsrfToken = (req, res) => {
    if (!getSigningSecret()) {
        return res.status(503).json({ message: 'Máy chủ chưa cấu hình khóa bảo mật.' });
    }
    const token = createToken();
    const secure = process.env.NODE_ENV === 'production';
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${Math.floor(TOKEN_TTL_MS / 1000)}; SameSite=${secure ? 'None' : 'Lax'}${secure ? '; Secure' : ''}`);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ csrfToken: token });
};

module.exports = { COOKIE_NAME, createToken, isValidToken, csrfProtection, issueCsrfToken };
