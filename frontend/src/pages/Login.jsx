import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Form, Button } from 'react-bootstrap';
import AuthLayout from '../components/AuthLayout';
import AuthNoticeModal from '../components/AuthNoticeModal';
import api from '../services/api.service';
import { useAuth } from '../hooks/useAuth';
import GoogleAuthButton from '../components/GoogleAuthButton';

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState({});
    const [touchedFields, setTouchedFields] = useState({});
    const [notice, setNotice] = useState('');

    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const validateField = (name, value) => {
        const newErrors = { ...errors };
        if (name === 'email') {
            if (!value.trim()) {
                newErrors.email = 'Email không được để trống';
            } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
                newErrors.email = 'Email không hợp lệ';
            } else {
                delete newErrors.email;
            }
        } else if (name === 'password') {
            if (!value) {
                newErrors.password = 'Mật khẩu không được để trống';
            } else if (value.length < 6) {
                newErrors.password = 'Mật khẩu phải có ít nhất 6 ký tự';
            } else {
                delete newErrors.password;
            }
        }
        return newErrors;
    };

    const handleEmailChange = (e) => {
        const value = e.target.value;
        setEmail(value);
        if (touchedFields.email) {
            setErrors(validateField('email', value));
        }
    };

    const handlePasswordChange = (e) => {
        const value = e.target.value;
        setPassword(value);
        if (touchedFields.password) {
            setErrors(validateField('password', value));
        }
    };

    const handleBlur = (e) => {
        const { name } = e.target;
        setTouchedFields({ ...touchedFields, [name]: true });
        setErrors(validateField(name, name === 'email' ? email : password));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        // Validate all fields
        const newErrors = validateField('email', email);
        const passwordErrors = validateField('password', password);
        Object.assign(newErrors, passwordErrors);
        
        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            setTouchedFields({ email: true, password: true });
            // Focus on first error field
            if (newErrors.email) {
                document.querySelector('input[name="email"]')?.focus();
            } else if (newErrors.password) {
                document.querySelector('input[name="password"]')?.focus();
            }
            return;
        }
        
        setNotice('');
        setLoading(true);
        try {
            const res = await api.post('/auth/login', { email, password });
            login(res.data.user);
            const candidate = location.state?.from;
            const isProfilePath = candidate === '/user/profile' || candidate === '/admin/profile' || candidate === '/admin/dashboard' || candidate === '/profile';
            const roleProfileUrl = res.data.redirectUrl || res.data.profileUrl || (res.data.user?.role === 'admin' ? '/admin/dashboard' : '/user/profile');
            const target = candidate && !isProfilePath
                ? candidate
                : res.data.user?.role === 'admin'
                    ? roleProfileUrl
                    : '/';
            navigate(target, { replace: true });
        } catch (error) {
            const data = error.response?.data;
            if (data?.requiresVerification) {
                navigate(`/verify-email?email=${encodeURIComponent(data.email || email)}`);
                return;
            }
            // Show API error on email field if it's a login error
            setNotice(data?.message || 'Không thể đăng nhập. Vui lòng kiểm tra thông tin và thử lại.');

        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout
            title="Đăng nhập"
            subtitle=""
            image="/login/login1.jpg"
            imageAlt="Son môi Aura Lips"
            visualBadge="AURA LIPS · BEAUTY ESSENTIALS"
            visualTitle={'Một sắc son.\nMột phiên bản rạng rỡ hơn.'}
            visualSubtitle="Khám phá những gam màu mềm mại, được chọn để tôn lên nét riêng của bạn."
        >
            <Form onSubmit={handleSubmit}>
                <Form.Group className="mb-3">
                    <Form.Label className="aura-form-label">Email</Form.Label>
                    <Form.Control
                        type="email"
                        name="email"
                        className={`aura-form-control ${errors.email ? 'is-invalid' : ''}`}
                        placeholder="ban@email.com"
                        value={email}
                        onChange={handleEmailChange}
                        onBlur={handleBlur}
                        required
                    />
                    {errors.email && <span className="aura-form-error">{errors.email}</span>}
                </Form.Group>

                <Form.Group className="mb-3">
                    <Form.Label className="aura-form-label">Mật khẩu</Form.Label>
                    <div className="position-relative">
                        <Form.Control
                            type={showPassword ? 'text' : 'password'}
                            name="password"
                            className={`aura-form-control pe-5 ${errors.password ? 'is-invalid' : ''}`}
                            placeholder="••••••••"
                            value={password}
                            onChange={handlePasswordChange}
                            onBlur={handleBlur}
                            required
                        />
                        <Button
                            type="button"
                            variant="link"
                            className="position-absolute end-0 top-50 translate-middle-y text-muted"
                            onClick={() => setShowPassword(!showPassword)}
                        >
                            <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                        </Button>
                    </div>
                    {errors.password && <span className="aura-form-error">{errors.password}</span>}
                </Form.Group>

                <div className="text-end mb-4">
                    <Link to="/forgot-password" className="link-aura small">
                        Quên mật khẩu?
                    </Link>
                </div>

                <Button type="submit" className="btn-aura w-100 py-3 mb-3" disabled={loading}>
                    {loading ? (
                        <>
                            <span className="spinner-border spinner-border-sm me-2" />
                            Đang đăng nhập...
                        </>
                    ) : (
                        <>
                            <i className="bi bi-box-arrow-in-right me-2" />
                            Đăng nhập
                        </>
                    )}
                </Button>
            </Form>

            <div className="aura-divider">hoặc</div>

            <GoogleAuthButton />

            <p className="text-center mt-4 mb-0">
                Chưa có tài khoản?{' '}
                <Link to="/register" className="link-aura">
                    Đăng ký ngay
                </Link>
            </p>
            <AuthNoticeModal show={Boolean(notice)} title="Chưa thể đăng nhập" message={notice} variant="danger" onHide={() => setNotice('')} />
        </AuthLayout>
    );
};

export default Login;
