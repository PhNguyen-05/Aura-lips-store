import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Form, Button, Alert } from 'react-bootstrap';
import AuthLayout from '../components/AuthLayout';
import api from '../services/api.service';

const AUTH_IMAGE = '/login/login2.jpg';

const ForgotPassword = () => {
    const [email, setEmail] = useState('');
    const [otp, setOtp] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [step, setStep] = useState('email');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [completed, setCompleted] = useState(false);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState('');
    const [isError, setIsError] = useState(false);
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage('');
        setIsError(false);
        if (step === 'reset') {
            if (password !== confirmPassword) {
                setIsError(true);
                setMessage('Mật khẩu xác nhận không khớp.');
                return;
            }
            if (otp.length !== 6) {
                setIsError(true);
                setMessage('Mã OTP phải gồm 6 chữ số.');
                return;
            }
            setLoading(true);
            try {
                const res = await api.post('/auth/reset-password', { email, otp, password });
                setMessage(res.data.message || 'Đặt lại mật khẩu thành công.');
                setCompleted(true);
            } catch (error) {
                setIsError(true);
                setMessage(error.response?.data?.message || 'Không thể đặt lại mật khẩu.');
            } finally {
                setLoading(false);
            }
            return;
        }

        setLoading(true);
        try {
            const res = await api.post('/auth/forgot-password', { email });
            setMessage(res.data.email ? 'Đã gửi OTP đến email của bạn. Kiểm tra Hộp thư đến và Spam.' : (res.data.message || 'Nếu email đã đăng ký, OTP sẽ được gửi.'));
            setStep('reset');
        } catch (error) {
            setIsError(true);
            setMessage(error.response?.data?.message || 'Không thể gửi yêu cầu. Vui lòng thử lại.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout
            logoIcon="bi-key-fill"
            title="Quên mật khẩu"
            subtitle={step === 'email' ? 'Nhập email đăng ký — chúng mình sẽ gửi mã OTP 6 số qua email' : 'Nhập mã OTP và đặt mật khẩu mới để khôi phục tài khoản'}
            image={AUTH_IMAGE}
            imageAlt="Aura Lips"
            visualBadge="🔐 Bảo mật"
            visualTitle="Khôi phục tài khoản an toàn"
            visualSubtitle="Mã OTP có hiệu lực trong 15 phút."
        >
            {message && (
                <Alert variant={isError ? 'danger' : 'success'} className="small rounded-4 border-0">
                    {message}
                </Alert>
            )}

            {completed ? (
                <Button className="btn-aura w-100 py-3 mb-3" onClick={() => navigate('/login')}>
                    <i className="bi bi-box-arrow-in-right me-2" />Đăng nhập với mật khẩu mới
                </Button>
            ) : (
                <Form onSubmit={handleSubmit}>
                    <Form.Group className="mb-3">
                        <Form.Label className="aura-form-label">Email</Form.Label>
                        <Form.Control
                            type="email"
                            className="aura-form-control"
                            placeholder="ban@email.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            readOnly={step === 'reset'}
                        />
                    </Form.Group>

                    {step === 'reset' && <>
                        <Form.Group className="mb-3">
                            <Form.Label className="aura-form-label">Mã OTP</Form.Label>
                            <Form.Control type="text" inputMode="numeric" className="aura-form-control text-center" placeholder="000000" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} required />
                        </Form.Group>
                        <Form.Group className="mb-3">
                            <Form.Label className="aura-form-label">Mật khẩu mới</Form.Label>
                            <div className="aura-auth-v2-password">
                                <Form.Control type={showPassword ? 'text' : 'password'} className="aura-form-control pe-5" placeholder="Ít nhất 8 ký tự" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
                                <Button type="button" variant="link" className="aura-auth-v2-password-toggle" aria-label={showPassword ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'} aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)}><i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} /></Button>
                            </div>
                        </Form.Group>
                        <Form.Group className="mb-4">
                            <Form.Label className="aura-form-label">Nhập lại mật khẩu mới</Form.Label>
                            <div className="aura-auth-v2-password">
                                <Form.Control type={showConfirmPassword ? 'text' : 'password'} className="aura-form-control" placeholder="Nhập lại mật khẩu mới" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
                                <Button type="button" variant="link" className="aura-auth-v2-password-toggle" aria-label={showConfirmPassword ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'} aria-pressed={showConfirmPassword} onClick={() => setShowConfirmPassword((value) => !value)}><i className={`bi ${showConfirmPassword ? 'bi-eye-slash' : 'bi-eye'}`} /></Button>
                            </div>
                        </Form.Group>
                    </>}

                    <Button type="submit" className="btn-aura w-100 py-3 mb-3" disabled={loading}>
                        {loading ? <><span className="spinner-border spinner-border-sm me-2" />{step === 'email' ? 'Đang gửi...' : 'Đang cập nhật...'}</> : step === 'email' ? <><i className="bi bi-envelope me-2" />Gửi mã OTP qua email</> : <><i className="bi bi-shield-check me-2" />Xác nhận và đổi mật khẩu</>}
                    </Button>
                    {step === 'reset' && <div className="d-flex justify-content-between small mb-3"><button type="button" className="btn btn-link link-aura p-0" onClick={() => { setStep('email'); setMessage(''); setOtp(''); }}>Đổi email</button><button type="button" className="btn btn-link link-aura p-0" disabled={loading} onClick={async () => { setLoading(true); setMessage(''); setIsError(false); try { const res = await api.post('/auth/forgot-password', { email }); setMessage(res.data.message || 'Đã gửi lại mã OTP.'); setOtp(''); } catch (error) { setIsError(true); setMessage(error.response?.data?.message || 'Không gửi được OTP. Hãy kiểm tra cấu hình SMTP của máy chủ.'); } finally { setLoading(false); } }}>Gửi lại OTP</button></div>}
                </Form>
            )}

            <p className="text-center mt-3 mb-0">
                <Link to="/login" className="link-aura">
                    <i className="bi bi-arrow-left me-1" />
                    Quay lại đăng nhập
                </Link>
            </p>
        </AuthLayout>
    );
};

export default ForgotPassword;
