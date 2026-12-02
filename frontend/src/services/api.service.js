import axios from 'axios';
import { store } from '../store/index';
import { logout } from '../store/authSlice';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
    headers: { 'Content-Type': 'application/json' },
    withCredentials: true,
});

let csrfToken = null;
let csrfRequest = null;

const fetchCsrfToken = async () => {
    if (csrfToken) return csrfToken;
    if (!csrfRequest) {
        csrfRequest = api.get('/auth/csrf')
            .then(({ data }) => {
                csrfToken = data.csrfToken;
                return csrfToken;
            })
            .finally(() => { csrfRequest = null; });
    }
    return csrfRequest;
};

api.interceptors.request.use(async (config) => {
    if (!['post', 'put', 'patch', 'delete'].includes((config.method || 'get').toLowerCase())) return config;
    const token = await fetchCsrfToken();
    config.headers.set('X-CSRF-Token', token);
    return config;
});

api.interceptors.response.use(
    (response) => response,
    async (error) => {
        if (error.response?.status === 403 && error.response?.data?.code === 'CSRF_INVALID' && !error.config?._csrfRetried) {
            csrfToken = null;
            error.config._csrfRetried = true;
            await fetchCsrfToken();
            return api(error.config);
        }
        const isUnauthorized = error.response?.status === 401;
        const isAuthRequest = /\/auth\/(login|google|register|verify-email|resend-otp|forgot-password|reset-password|logout)/.test(error.config?.url || '');

        if (isUnauthorized && !isAuthRequest && store.getState().auth.user) {
            store.dispatch(logout());
        }

        return Promise.reject(error);
    }
);

export default api;
