const AUTH_COOKIE = 'aura_auth';

const cookieOptions = () => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/',
});

const getAuthCookie = (req) => {
    const cookieHeader = req.headers.cookie || '';
    const entry = cookieHeader.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${AUTH_COOKIE}=`));
    if (!entry) return null;
    try {
        return decodeURIComponent(entry.slice(AUTH_COOKIE.length + 1));
    } catch {
        return null;
    }
};

const setAuthCookie = (res, token) => {
    res.cookie(AUTH_COOKIE, token, { ...cookieOptions(), maxAge: 60 * 60 * 1000 });
};

const clearAuthCookie = (res) => res.clearCookie(AUTH_COOKIE, cookieOptions());

module.exports = { AUTH_COOKIE, cookieOptions, getAuthCookie, setAuthCookie, clearAuthCookie };
