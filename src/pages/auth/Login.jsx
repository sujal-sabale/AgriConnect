import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, LogIn, Store, Tractor } from 'lucide-react';
import Header from '../../components/layout/Header';
import Modal from '../../components/Modal';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { authService } from '../../services';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const { currentUser, login } = useAuth();
  const { t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [view, setView] = useState('choose'); // 'choose' | 'farmer' | 'shopkeeper'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const timerRef = useRef(null);

  useEffect(() => {
    document.body.classList.remove('dashboard-active');
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (currentUser?.type && !submitting) {
      navigate(currentUser.type === 'shopkeeper' ? '/shopkeeper' : '/farmer', {
        replace: true,
      });
    }
  }, [currentUser?.type, navigate, submitting]);

  const switchView = (nextView) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setView(nextView);
    setEmail('');
    setPassword('');
    setShowPassword(false);
    setErrors({});
    setSubmitting(false);
    setShowSuccess(false);
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    const role = view;
    const trimmedEmail = email.trim();
    const nextErrors = {};

    if (!trimmedEmail) {
      nextErrors.email =
        role === 'farmer' ? 'Email is required' : 'Business email is required';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address';
    }

    if (!password) {
      nextErrors.password = 'Password is required';
    } else if (password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters long';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await login(role, trimmedEmail, { password });
      setShowSuccess(true);
      timerRef.current = setTimeout(() => {
        navigate(role === 'farmer' ? '/farmer' : '/shopkeeper', { replace: true });
      }, 350);
    } catch (err) {
      setSubmitting(false);
      const msg = err?.message || 'Sign in failed. Please check your credentials.';
      setErrors({ form: msg });
      showToast(msg, true);
    }
  };

  const handleResetRequest = async (e) => {
    e.preventDefault();
    const cleanEmail = resetEmail.trim();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      showToast('Please enter a valid email address.', true);
      return;
    }
    try {
      const res = await authService.requestPasswordReset(cleanEmail);
      setForgotOpen(false);
      setResetEmail('');
      showToast(
        res?.data?.message ||
          'Reset instructions will be sent if your account matches.'
      );
    } catch (err) {
      showToast(
        err?.response?.data?.error || 'Could not process reset request.',
        true
      );
    }
  };

  return (
    <>
      <div className="login-video-bg" aria-hidden="true">
        <video autoPlay muted loop playsInline>
          <source src="Assets/intro_video.mp4" type="video/mp4" />
        </video>
      </div>

      <Header />

      <div className="container">
        <div className="page">
          <div className="login-container">
            {view === 'choose' ? (
              <div className="login-box fade-in">
                <div className="login-brand-row" data-no-translate="true">
                  <img src="Assets/logo.png" alt="AgriConnect" className="site-logo" />
                  <span style={{ fontWeight: 700, fontSize: '15px', color: 'var(--primary-green)' }}>
                    AgriConnect Portal
                  </span>
                </div>
                <h2>{t('welcome')}</h2>
                <p>{t('chooseRole')}</p>

                <div className="login-options">
                  <button
                    type="button"
                    className="login-option"
                    onClick={() => switchView('farmer')}
                  >
                    <div className="role-icon-badge">
                      <Tractor size={22} aria-hidden="true" />
                    </div>
                    <h3>{t('farmer')}</h3>
                    <p>{t('farmerDesc')}</p>
                    <span className="btn btn-primary">
                      <span>{t('loginFarmer')}</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    className="login-option shopkeeper-card"
                    onClick={() => switchView('shopkeeper')}
                  >
                    <div className="role-icon-badge">
                      <Store size={22} aria-hidden="true" />
                    </div>
                    <h3>{t('shopkeeper')}</h3>
                    <p>{t('shopkeeperDesc')}</p>
                    <span className="btn btn-secondary">
                      <span>{t('loginShopkeeper')}</span>
                    </span>
                  </button>
                </div>

                <div className="login-footer-links" style={{ justifyContent: 'center' }}>
                  <Link to="/register" className="auth-inline-link">
                    {t('registerAccount')}
                  </Link>
                </div>
              </div>
            ) : (
              <div className="login-form fade-in">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ marginBottom: '18px' }}
                  onClick={() => switchView('choose')}
                >
                  <ArrowLeft size={15} aria-hidden="true" />
                  <span>{t('back')}</span>
                </button>

                <h2>
                  {view === 'farmer' ? t('farmerLogin') : t('shopkeeperLogin')}
                </h2>

                <form onSubmit={handleLoginSubmit} noValidate>
                  <div className="form-group">
                    <label htmlFor="loginEmail">
                      {view === 'farmer' ? t('emailAddress') : t('businessEmail')}
                    </label>
                    <input
                      id="loginEmail"
                      type="email"
                      autoComplete="email"
                      className={errors.email ? 'error' : ''}
                      placeholder={
                        view === 'farmer' ? t('enterEmail') : t('enterBusinessEmail')
                      }
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setErrors((prev) => ({ ...prev, email: '' }));
                      }}
                    />
                    {errors.email && (
                      <span className="error-message">{errors.email}</span>
                    )}
                  </div>

                  <div className="form-group">
                    <div className="label-row">
                      <label htmlFor="loginPassword">{t('password')}</label>
                      <button
                        type="button"
                        className="auth-inline-link"
                        onClick={() => setForgotOpen(true)}
                      >
                        {t('forgotPassword')}
                      </button>
                    </div>
                    <div className="password-input-wrap">
                      <input
                        id="loginPassword"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        className={errors.password ? 'error' : ''}
                        placeholder={`${t('enterPassword')} (min. 6 characters)`}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setErrors((prev) => ({ ...prev, password: '' }));
                        }}
                      />
                      <button
                        type="button"
                        className="password-toggle-btn"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                    {errors.password && (
                      <span className="error-message">{errors.password}</span>
                    )}
                  </div>

                  {errors.form && (
                    <div className="error-message" style={{ marginBottom: '12px', display: 'block' }}>
                      {errors.form}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className={`btn ${
                      view === 'farmer' ? 'btn-primary' : 'btn-secondary'
                    }`}
                    style={{ width: '100%' }}
                  >
                    <LogIn size={16} aria-hidden="true" />
                    <span>
                      {submitting
                        ? 'Signing in...'
                        : view === 'farmer'
                          ? t('loginFarmer')
                          : t('loginShopkeeper')}
                    </span>
                  </button>
                </form>

                <div className="login-footer-links">
                  <span>{t('newHere') || 'New to AgriConnect?'}</span>
                  <Link to="/register" className="auth-inline-link">
                    {t('registerAccount')}
                  </Link>
                </div>

                {showSuccess && (
                  <div className="success-message show" role="status">
                    {t('loginSuccess')}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal
        isOpen={forgotOpen}
        title={t('forgotPassword')}
        onClose={() => setForgotOpen(false)}
      >
        <form onSubmit={handleResetRequest}>
          <p className="post-meta" style={{ marginBottom: '14px' }}>
            Enter your registered email address. Password recovery emails will connect to the MERN authentication API once deployed.
          </p>
          <div className="form-group">
            <label htmlFor="resetEmail">{t('emailAddress')}</label>
            <input
              id="resetEmail"
              type="email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder={t('enterEmail')}
              required
            />
          </div>
          <div className="modal-actions-end">
            <button
              type="button"
              className="btn btn-subtle"
              onClick={() => setForgotOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Send Reset Request
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}

