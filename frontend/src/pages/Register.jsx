import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Form, Button } from 'react-bootstrap';
import AuthLayout from '../components/AuthLayout';
import AuthNoticeModal from '../components/AuthNoticeModal';
import api from '../services/api.service';
import GoogleAuthButton from '../components/GoogleAuthButton';

const AUTH_IMAGE = 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=1200&q=80';

const Register = () => {
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        confirmPassword: '',
    });
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const [errors, setErrors] = useState({});
    const [touchedFields, setTouchedFields] = useState({});
    const [notice, setNotice] = useState(null);
    const passwordStrength = formData.password.length === 0
        ? 0
        : formData.password.length < 8
            ? 1
            : formData.password.length < 12
                ? 2
                : 3;
    const passwordStrengthLabel = ['', 'Yếu', 'Vừa', 'Tốt'][passwordStrength];
    const validateField = (name, value) => {
        const newErrors = { ...errors };
        if (name === 'name') {
            if (!value.trim()) {
                newErrors.name = 'Họ và tên không được để trống';
            } else if (value.trim().length < 2) {
                newErrors.name = 'Họ và tên phải có ít nhất 2 ký tự';
            } else {
                delete newErrors.name;
            }
        } else if (name === 'email') {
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
            } else if (value.length < 8) {
                newErrors.password = 'Mật khẩu phải có ít nhất 8 ký tự';
            } else {
                delete newErrors.password;
            }
        } else if (name === 'confirmPassword') {
            if (!value) {
                newErrors.confirmPassword = 'Xác nhận mật khẩu không được để trống';
            } else if (value !== formData.password) {
                newErrors.confirmPassword = 'Mật khẩu xác nhận không khớp';
            } else {
                delete newErrors.confirmPassword;
            }
        }
        return newErrors;
    };
    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
        if (touchedFields[name]) {
            setErrors(validateField(name, value));
        }
    };

    const handleBlur = (e) => {
        const { name, value } = e.target;
        setTouchedFields({ ...touchedFields, [name]: true });
        setErrors(validateField(name, value));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        const newErrors = validateField('name', formData.name);
        Object.assign(newErrors, validateField('email', formData.email));
        Object.assign(newErrors, validateField('password', formData.password));
        Object.assign(newErrors, validateField('confirmPassword', formData.confirmPassword));
        
        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            setTouchedFields({ name: true, email: true, password: true, confirmPassword: true });
            // Focus on first error field
            const fieldOrder = ['name', 'email', 'password', 'confirmPassword'];
            for (const field of fieldOrder) {
                if (newErrors[field]) {
                    document.querySelector(`input[name="${field}"]`)?.focus();
                    break;
                }
            }
            return;
        }
        setLoading(true);
        try {
            const res = await api.post('/auth/register', {
                name: formData.name,
                email: formData.email,
                password: formData.password,
            });
            if (res.data.requiresVerification) {
                setNotice({ title: 'Kiểm tra email của bạn', message: res.data.message || 'Mã OTP đã được gửi. Hãy nhập mã để xác nhận tài khoản.', destination: `/verify-email?email=${encodeURIComponent(formData.email)}`, confirmLabel: 'Nhập mã OTP', variant: 'success' });
            } else {
                setNotice({ title: 'Đăng ký thành công', message: res.data.message || 'Tài khoản đã được tạo. Bạn có thể đăng nhập.', destination: '/login', confirmLabel: 'Đăng nhập', variant: 'success' });
            }
        } catch (error) {
            const apiError = error.response?.data?.message || 'Đăng ký thất bại';
            if (/email.*(tồn tại|đăng ký|đã có)|duplicate key/i.test(apiError)) {
                setErrors({ email: 'Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng email khác.' });
            } else {
                setErrors({ submit: apiError });
            }
            setTouchedFields({ name: true, email: true, password: true, confirmPassword: true });
            // Focus on email if it's an email conflict error
            if (apiError.toLowerCase().includes('email')) {
                document.querySelector('input[name="email"]')?.focus();
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout
            title="Tạo tài khoản"
            image={AUTH_IMAGE}
            imageAlt="Trang điểm Aura Lips"
            visualBadge="AURA LIPS · MEMBER PERKS"
            visualTitle={'Tìm thấy sắc son\nkhiến bạn là chính mình.'}
            visualSubtitle="Gia nhập Aura để khám phá bộ sưu tập mới và nhận ưu đãi cho đơn hàng đầu tiên."
            reverse
            contentClassName="aura-auth-v2-register-content"
        >
            <Form onSubmit={handleSubmit}>
                <Form.Group className="mb-3">
                    <Form.Label className="aura-form-label">Họ và tên</Form.Label>
                    <Form.Control type="text" name="name" className={`aura-form-control ${errors.name ? 'is-invalid' : ''}`} placeholder="Tên của bạn" value={formData.name} onChange={handleChange} onBlur={handleBlur} required />
                    {errors.name && <span className="aura-form-error">{errors.name}</span>}
                </Form.Group>

                <Form.Group className="mb-3">
                    <Form.Label className="aura-form-label">Email</Form.Label>
                    <Form.Control type="email" name="email" className={`aura-form-control ${errors.email ? 'is-invalid' : ''}`} placeholder="abc@email.com" value={formData.email} onChange={handleChange} onBlur={handleBlur} required />
                    {errors.email && <span className="aura-form-error">{errors.email}</span>}
                </Form.Group>

                <Form.Group className="mb-3">
                    <Form.Label className="aura-form-label">Mật khẩu</Form.Label>
                    <div className="aura-auth-v2-password">
<Form.Control type={showPassword ? 'text' : 'password'} name="password" className={`aura-form-control ${errors.password ? 'is-invalid' : ''}`} placeholder="Tối thiểu 8 ký tự" value={formData.password} onChange={handleChange} onBlur={handleBlur} required minLength={8} />
                        <Button type="button" variant="link" className="aura-auth-v2-password-toggle" aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setShowPassword(!showPassword)}>
                            <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                        </Button>
                    </div>
                    {formData.password && (
                        <div className={`aura-auth-v2-strength strength-${passwordStrength}`} role="img" aria-label={`Độ mạnh mật khẩu: ${passwordStrengthLabel}`}>
                            {[1, 2, 3].map((level) => <span key={level} />)}
                            <small>{passwordStrengthLabel}</small>
                        </div>
                    )}
                    {errors.password && <span className="aura-form-error">{errors.password}</span>}
                </Form.Group>

                <Form.Group className="mb-4">
                    <Form.Label className="aura-form-label">Xác nhận mật khẩu</Form.Label>
                    <div className={`aura-auth-v2-password ${formData.confirmPassword && formData.confirmPassword === formData.password ? 'is-matching' : ''}`}>
                        <Form.Control type={showConfirmPassword ? 'text' : 'password'} name="confirmPassword" className={`aura-form-control ${errors.confirmPassword ? 'is-invalid' : ''}`} placeholder="Nhập lại mật khẩu" value={formData.confirmPassword} onChange={handleChange} onBlur={handleBlur} required />
                        {formData.confirmPassword && formData.confirmPassword === formData.password && <i className="bi bi-check-circle-fill aura-auth-v2-password-match" aria-label="Mật khẩu khớp" />}
                        <Button type="button" variant="link" className="aura-auth-v2-password-toggle" aria-label={showConfirmPassword ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'} onClick={() => setShowConfirmPassword(!showConfirmPassword)}>
                            <i className={`bi ${showConfirmPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                        </Button>
                    </div>
                    {errors.confirmPassword && <span className="aura-form-error">{errors.confirmPassword}</span>}
                </Form.Group>

                {errors.submit && <div className="aura-form-error mb-3" role="alert">{errors.submit}</div>}
                <Button type="submit" className="btn-aura w-100 py-3" disabled={loading}>
                    {loading ? (
                        <>
                            <span className="spinner-border spinner-border-sm me-2" />
                            Đang tạo tài khoản...
                        </>
                    ) : (
                        <>
                            <i className="bi bi-person-plus me-2" />
                            Đăng ký
                        </>
                    )}
                </Button>
            </Form>

            <div className="aura-divider">hoặc</div>
            <GoogleAuthButton label="Đăng ký với Google" />

            <p className="text-center mt-4 mb-0">
                Đã có tài khoản?{' '}
                <Link to="/login" className="link-aura">
                    Đăng nhập
                </Link>
            </p>
            <AuthNoticeModal show={Boolean(notice)} title={notice?.title} message={notice?.message} variant={notice?.variant} confirmLabel={notice?.confirmLabel} onConfirm={() => navigate(notice?.destination || '/login')} onHide={() => setNotice(null)} />
        </AuthLayout>
    );
};

export default Register;
