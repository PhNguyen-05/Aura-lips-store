import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import api from '../services/api.service';

const GoogleAuthButton = ({ label = 'Tiếp tục với Google' }) => {
    const buttonRef = useRef(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { login } = useAuth();
    const navigate = useNavigate();
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

    useEffect(() => {
        if (!clientId || !buttonRef.current) return;
        let cancelled = false;
        const render = () => {
            if (cancelled || !window.google?.accounts?.id || !buttonRef.current) return;
            window.google.accounts.id.initialize({
                client_id: clientId,
                callback: async ({ credential }) => {
                    setError('');
                    setLoading(true);
                    try {
                        const { data } = await api.post('/auth/google', { credential });
                        login(data.user, data.token);
                        navigate(data.redirectUrl || '/', { replace: true });
                    } catch (e) {
                        setError(e.response?.data?.message || 'Không thể đăng nhập bằng Google.');
                    } finally {
                        setLoading(false);
                    }
                },
            });
            window.google.accounts.id.renderButton(buttonRef.current, {
                type: 'standard', style: 'outline', size: 'large', shape: 'pill',
                text: 'continue_with', width: Math.min(buttonRef.current.parentElement?.clientWidth || 320, 360),
                locale: 'vi',
            });
        };
        if (window.google?.accounts?.id) render();
        else {
            let script = document.querySelector('script[data-google-identity]');
            if (!script) {
                script = document.createElement('script');
                script.src = 'https://accounts.google.com/gsi/client';
                script.async = true;
                script.defer = true;
                script.dataset.googleIdentity = 'true';
                document.head.appendChild(script);
            }
            script.addEventListener('load', render);
        }
        return () => { cancelled = true; };
    }, [clientId, login, navigate]);

    if (!clientId) return <p className="aura-google-unavailable">Đăng nhập Google chưa được cấu hình.</p>;
    return <div className="aura-google-auth">
        {loading ? <span className="text-muted small">Đang kết nối Google…</span> : <div ref={buttonRef} />}
        {error && <span className="aura-form-error">{error}</span>}
        <span className="visually-hidden">{label}</span>
    </div>;
};

export default GoogleAuthButton;
