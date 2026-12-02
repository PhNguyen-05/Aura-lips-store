import axios from 'axios';
import { store } from '../store/index';
import { logout } from '../store/authSlice';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
    headers: { 'Content-Type': 'application/json' },
    withCredentials: true,
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        const isUnauthorized = error.response?.status === 401;
        const isAuthRequest = /\/auth\/(login|google|register|verify-email|resend-otp|forgot-password|reset-password|logout)/.test(error.config?.url || '');

        if (isUnauthorized && !isAuthRequest && store.getState().auth.user) {
            store.dispatch(logout());
        }

        return Promise.reject(error);
    }
);

export default api;
