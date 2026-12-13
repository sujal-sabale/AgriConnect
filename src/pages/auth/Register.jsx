import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, UserPlus } from 'lucide-react';
import Header from '../../components/layout/Header';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Register() {
  const { register } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [role, setRole] = useState('farmer');
  const [name, setName] = useState('');
  const [shopName, setShopName] = useState('');
  const [shopCategory, setShopCategory] = useState('General Agro Store');
  const [shopAddress, setShopAddress] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.body.classList.remove('dashboard-active');
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!name.trim()) nextErrors.name = 'Full name is required';
    if (role === 'shopkeeper' && !shopName.trim()) {
      nextErrors.shopName = 'Shop / store name is required';
    }
    if (!EMAIL_REGEX.test(email.trim())) nextErrors.email = 'Please enter a valid email address';
    if (!location.trim()) nextErrors.location = 'District or state is required';
    if (password.length < 6) nextErrors.password = 'Password must be at least 6 characters';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      await register({
        type: role,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        location: location.trim(),
        password,
        ...(role === 'shopkeeper'
          ? {
              shopName: shopName.trim(),
              shopAddress: shopAddress.trim(),
              shopCategory: shopCategory.trim(),
              gstNumber: gstNumber.trim().toUpperCase(),
            }
          : {}),
      });
      navigate(role === 'shopkeeper' ? '/shopkeeper' : '/farmer', { replace: true });
    } catch (err) {
      setSubmitting(false);
      setErrors({ email: err?.message || 'Could not register account.' });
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
            <div className="login-form fade-in" style={{ maxWidth: '500px' }}>
              <Link to="/login" className="btn btn-outline btn-sm" style={{ marginBottom: '16px' }}>
                <ArrowLeft size={15} aria-hidden="true" />
                <span>{t('back')}</span>
              </Link>

              <h2>{t('registerAccount')}</h2>
              <p className="post-meta" style={{ marginBottom: '16px' }}>
                Join farmers and agricultural shopkeepers on AgriConnect.
              </p>

              <form onSubmit={handleSubmit} noValidate>
                <div className="role-switch-pills">
                  <button
                    type="button"
                    className={`community-filter-btn ${role === 'farmer' ? 'active' : ''}`}
                    onClick={() => setRole('farmer')}
                  >
                    {t('farmer')}
                  </button>
                  <button
                    type="button"
                    className={`community-filter-btn ${role === 'shopkeeper' ? 'active' : ''}`}
                    onClick={() => setRole('shopkeeper')}
                  >
                    {t('shopkeeper')}
                  </button>
                </div>

                <div className="form-group">
                  <label htmlFor="regName">
                    {role === 'shopkeeper' ? 'Owner Full Name' : t('fullName')}
                  </label>
                  <input
                    id="regName"
                    type="text"
                    placeholder={
                      role === 'shopkeeper' ? 'e.g., Suresh Patil' : 'e.g., Raj Kumar'
                    }
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setErrors((p) => ({ ...p, name: '' }));
                    }}
                  />
                  {errors.name && <span className="error-message">{errors.name}</span>}
                </div>

                {role === 'shopkeeper' && (
                  <>
                    <div className="two-col-form">
                      <div className="form-group">
                        <label htmlFor="regShopName">Shop / Store Name</label>
                        <input
                          id="regShopName"
                          type="text"
                          placeholder="e.g., Patil Agro Store"
                          value={shopName}
                          onChange={(e) => {
                            setShopName(e.target.value);
                            setErrors((p) => ({ ...p, shopName: '' }));
                          }}
                        />
                        {errors.shopName && (
                          <span className="error-message">{errors.shopName}</span>
                        )}
                      </div>
                      <div className="form-group">
                        <label htmlFor="regShopCat">Store Category</label>
                        <select
                          id="regShopCat"
                          value={shopCategory}
                          onChange={(e) => setShopCategory(e.target.value)}
                        >
                          <option value="General Agro Store">General Agro Store</option>
                          <option value="Seeds & Fertilizers">Seeds &amp; Fertilizers</option>
                          <option value="Pesticides & Crop Protection">
                            Pesticides &amp; Crop Protection
                          </option>
                          <option value="Irrigation & Tools">Irrigation &amp; Tools</option>
                          <option value="Machinery & Custom Hiring">
                            Machinery &amp; Custom Hiring
                          </option>
                        </select>
                      </div>
                    </div>

                    <div className="two-col-form">
                      <div className="form-group">
                        <label htmlFor="regShopAddr">Shop Address (Optional)</label>
                        <input
                          id="regShopAddr"
                          type="text"
                          placeholder="e.g., Market Yard, Main Road"
                          value={shopAddress}
                          onChange={(e) => setShopAddress(e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="regGst">GSTIN / License No. (Optional)</label>
                        <input
                          id="regGst"
                          type="text"
                          placeholder="e.g., 27ABCDE1234F1Z5"
                          value={gstNumber}
                          onChange={(e) => setGstNumber(e.target.value)}
                        />
                      </div>
                    </div>
                  </>
                )}

                <div className="form-group">
                  <label htmlFor="regEmail">
                    {role === 'farmer' ? t('emailAddress') : t('businessEmail')}
                  </label>
                  <input
                    id="regEmail"
                    type="email"
                    placeholder={t('enterEmail')}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setErrors((p) => ({ ...p, email: '' }));
                    }}
                  />
                  {errors.email && <span className="error-message">{errors.email}</span>}
                </div>

                <div className="two-col-form">
                  <div className="form-group">
                    <label htmlFor="regLocation">{t('location')}</label>
                    <input
                      id="regLocation"
                      type="text"
                      placeholder="Pune, Maharashtra"
                      value={location}
                      onChange={(e) => {
                        setLocation(e.target.value);
                        setErrors((p) => ({ ...p, location: '' }));
                      }}
                    />
                    {errors.location && <span className="error-message">{errors.location}</span>}
                  </div>
                  <div className="form-group">
                    <label htmlFor="regPhone">{t('phoneNumber')} (Optional)</label>
                    <input
                      id="regPhone"
                      type="tel"
                      placeholder="+91 98XXXXXXXX"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="regPass">{t('password')}</label>
                  <div className="password-input-wrap">
                    <input
                      id="regPass"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Minimum 6 characters"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setErrors((p) => ({ ...p, password: '' }));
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
                  {errors.password && <span className="error-message">{errors.password}</span>}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className={`btn ${role === 'farmer' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ width: '100%' }}
                >
                  <UserPlus size={16} aria-hidden="true" />
                  <span>{t('signUp')}</span>
                </button>
              </form>

              <div className="login-footer-links">
                <span>{t('alreadyHaveAccount')}</span>
                <Link to="/login" className="auth-inline-link">
                  {t('signIn')}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

