import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import VivaahLogo from '../components/user/VivaahLogo';
import { OrnamentalDivider } from '../components/user/VivaahMotifs';
import FeatherIcon from '../components/adminkit/FeatherIcon';
import api from '../services/api';
import '../styles/vivaahvow.css';

export default function VendorRegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    businessName: '',
    phone: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);

    try {
      await api.post('/auth/vendor/register', {
        name: form.name,
        email: form.email,
        password: form.password,
        businessName: form.businessName,
        phone: form.phone,
      });

      navigate(`/verify-email?email=${encodeURIComponent(form.email)}`);
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Vendor registration failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const passwordMismatch =
    Boolean(form.confirmPassword) && form.password !== form.confirmPassword;

  return (
    <div className="vv-auth wd-auth-page wd-auth-page--vendor">
      <div className="wd-auth-split">
        {/* Editorial Indian Wedding Venue & Decor Visual Column */}
        <aside className="wd-auth-visual" aria-label="Wedora Partner Showcase">
          <img
            src="/images/indian-ceremony-decor.jpg"
            alt="Indian wedding venue and floral mandap decoration"
            className="wd-auth-visual-img"
          />
          <div className="wd-auth-visual-overlay" aria-hidden="true" />

          <div className="wd-auth-visual-content">
            <div className="d-flex flex-wrap gap-2 mb-3">
              <span className="wd-auth-pill wd-auth-pill--vendor-peach">Venue Partners</span>
              <span className="wd-auth-pill wd-auth-pill--vendor-soft">Catering Kitchens</span>
              <span className="wd-auth-pill wd-auth-pill--vendor-white">Decor Studios</span>
            </div>

            <h2 className="wd-auth-visual-title mb-2">
              Showcase Your Craft to Engaged Couples.
            </h2>
            <p className="wd-auth-visual-copy mb-0">
              Publish your venues, menus, and event portfolios after approval—and receive structured enquiries, tasting requests, and booking leads on Wedora.
            </p>
          </div>
        </aside>

        {/* Vendor Registration Form Column */}
        <div className="wd-auth-form-panel">
          <div className="wd-auth-form-inner" style={{ maxWidth: '440px' }}>
            <div className="text-center mb-3">
              <Link to="/" className="d-inline-flex justify-content-center mb-2 text-decoration-none">
                <VivaahLogo placement="auth" />
              </Link>
              <OrnamentalDivider />
              <span className="vv-kicker" style={{ color: '#8A3F54' }}>
                Wedding Partner Network
              </span>
              <h1 className="h2 fw-bold mt-1 mb-1">Grow Your Wedding Business with Wedora</h1>
              <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
                Create your partner account to list venues, catering packages, or decor portfolios.
              </p>
            </div>

            <form className="d-flex flex-column gap-3 mt-4" onSubmit={handleSubmit}>
              <div className="wd-auth-section-label">Business &amp; Contact Details</div>

              <div className="row g-3">
                <div className="col-12 col-sm-6">
                  <label htmlFor="vendor-reg-business" className="form-label small fw-semibold mb-1">
                    Business Name
                  </label>
                  <input
                    id="vendor-reg-business"
                    className="form-control wd-auth-input"
                    name="businessName"
                    type="text"
                    value={form.businessName}
                    onChange={handleChange}
                    placeholder="e.g. Royal Palace Events"
                    required
                  />
                </div>

                <div className="col-12 col-sm-6">
                  <label htmlFor="vendor-reg-name" className="form-label small fw-semibold mb-1">
                    Your Name
                  </label>
                  <input
                    id="vendor-reg-name"
                    className="form-control wd-auth-input"
                    name="name"
                    type="text"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Full name"
                    autoComplete="name"
                    required
                  />
                </div>
              </div>

              <div className="row g-3">
                <div className="col-12 col-sm-6">
                  <label htmlFor="vendor-reg-email" className="form-label small fw-semibold mb-1">
                    Business Email
                  </label>
                  <input
                    id="vendor-reg-email"
                    className="form-control wd-auth-input"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="partner@studio.in"
                    autoComplete="email"
                    required
                  />
                </div>

                <div className="col-12 col-sm-6">
                  <label htmlFor="vendor-reg-phone" className="form-label small fw-semibold mb-1">
                    Phone Number
                  </label>
                  <input
                    id="vendor-reg-phone"
                    className="form-control wd-auth-input"
                    name="phone"
                    type="tel"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="+91 98765 43210"
                    autoComplete="tel"
                    required
                  />
                </div>
              </div>

              <div className="wd-auth-section-label mt-1">Account Security</div>

              <div>
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <label htmlFor="vendor-reg-password" className="form-label small fw-semibold mb-0">
                    Password
                  </label>
                  <small style={{ color: 'var(--vv-text-muted)', fontSize: '0.73rem' }}>
                    Min. 6 characters
                  </small>
                </div>
                <div className="wd-password-wrap">
                  <input
                    id="vendor-reg-password"
                    className="form-control wd-auth-input wd-password-input"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={form.password}
                    onChange={handleChange}
                    placeholder="Create a secure password"
                    autoComplete="new-password"
                    minLength={6}
                    required
                  />
                  <button
                    type="button"
                    className="wd-password-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                  >
                    <FeatherIcon name={showPassword ? 'eye-off' : 'eye'} size={16} />
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="vendor-reg-confirm" className="form-label small fw-semibold mb-1">
                  Confirm Password
                </label>
                <div className="wd-password-wrap">
                  <input
                    id="vendor-reg-confirm"
                    className={`form-control wd-auth-input wd-password-input ${passwordMismatch ? 'is-invalid' : ''}`}
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={form.confirmPassword}
                    onChange={handleChange}
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                    minLength={6}
                    required
                  />
                  <button
                    type="button"
                    className="wd-password-toggle"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    aria-pressed={showConfirmPassword}
                  >
                    <FeatherIcon name={showConfirmPassword ? 'eye-off' : 'eye'} size={16} />
                  </button>
                </div>
                {passwordMismatch && (
                  <small className="d-block mt-1" style={{ color: 'var(--vv-status-danger-text)', fontSize: '0.76rem' }}>
                    Passwords do not match yet.
                  </small>
                )}
              </div>

              {error && (
                <div className="alert alert-danger py-2 px-3 small mb-0" role="alert">
                  {error}
                </div>
              )}

              <button type="submit" className="w-100 py-2 mt-1 wd-auth-submit wd-auth-submit--vendor" disabled={isSubmitting}>
                {isSubmitting ? 'Registering partner…' : 'Register as Partner'}
              </button>
            </form>

            <div className="wd-auth-footer text-center mt-4 pt-3 small" style={{ color: 'var(--vv-text-muted)' }}>
              <p className="mb-1">
                Already have a partner account?{' '}
                <Link to="/login" className="text-decoration-none fw-semibold" style={{ color: '#8A3F54' }}>
                  Log in
                </Link>
              </p>
              <p className="mb-0">
                Planning your own wedding?{' '}
                <Link to="/register" className="text-decoration-none fw-semibold" style={{ color: 'var(--vv-rose-deep)' }}>
                  Create couple account
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
