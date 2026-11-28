import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import VivaahLogo from '../components/user/VivaahLogo';
import { OrnamentalDivider } from '../components/user/VivaahMotifs';
import FeatherIcon from '../components/adminkit/FeatherIcon';
import api from '../services/api';
import '../styles/vivaahvow.css';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await api.post('/auth/user/register', {
        name: form.name,
        email: form.email,
        password: form.password,
      });

      setMessage(response.data.message);
      navigate(`/verify-email?email=${encodeURIComponent(form.email)}`);
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Registration failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const passwordMismatch =
    Boolean(form.confirmPassword) && form.password !== form.confirmPassword;

  return (
    <div className="vv-auth wd-auth-page">
      <div className="wd-auth-split">
        {/* Editorial Indian Wedding Visual Column */}
        <aside className="wd-auth-visual" aria-label="Wedora Indian Wedding Showcase">
          <img
            src="/images/indian-couple-editorial.jpg"
            alt="Indian bride and groom celebrating their wedding day"
            className="wd-auth-visual-img"
          />
          <div className="wd-auth-visual-overlay" aria-hidden="true" />

          <div className="wd-auth-visual-content">
            <div className="d-flex flex-wrap gap-2 mb-3">
              <span className="wd-auth-pill wd-auth-pill--pink">Verified Venues</span>
              <span className="wd-auth-pill wd-auth-pill--blue">Tastings &amp; Decor</span>
              <span className="wd-auth-pill wd-auth-pill--yellow">Transparent Quotes</span>
            </div>

            <h2 className="wd-auth-visual-title mb-2">
              Your Wedding Story, Thoughtfully Orchestrated.
            </h2>
            <p className="wd-auth-visual-copy mb-0">
              Shortlist heritage venues, book pre-event tastings, compare itemized quotations, and manage every ceremony in one serene couple workspace.
            </p>
          </div>
        </aside>

        {/* Registration Form Column */}
        <div className="wd-auth-form-panel">
          <div className="wd-auth-form-inner">
            <div className="text-center mb-3">
              <Link to="/" className="d-inline-flex justify-content-center mb-2 text-decoration-none">
                <VivaahLogo placement="auth" />
              </Link>
              <OrnamentalDivider />
              <span className="vv-kicker">Begin Planning</span>
              <h1 className="h2 fw-bold mt-1 mb-1">Create Couple Account</h1>
              <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
                Organize your ceremonies, shortlist venues, and track vendor quotes.
              </p>
            </div>

            <form className="d-flex flex-column gap-3 mt-4" onSubmit={handleSubmit}>
              <div>
                <label htmlFor="reg-name" className="form-label small fw-semibold mb-1">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  className="form-control wd-auth-input"
                  name="name"
                  type="text"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="e.g. Aarav & Meera"
                  autoComplete="name"
                  required
                />
              </div>

              <div>
                <label htmlFor="reg-email" className="form-label small fw-semibold mb-1">
                  Email Address
                </label>
                <input
                  id="reg-email"
                  className="form-control wd-auth-input"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="couple@example.com"
                  autoComplete="email"
                  required
                />
              </div>

              <div>
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <label htmlFor="reg-password" className="form-label small fw-semibold mb-0">
                    Password
                  </label>
                  <small style={{ color: 'var(--vv-text-muted)', fontSize: '0.73rem' }}>
                    Min. 6 characters
                  </small>
                </div>
                <div className="wd-password-wrap">
                  <input
                    id="reg-password"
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
                <label htmlFor="reg-confirm" className="form-label small fw-semibold mb-1">
                  Confirm Password
                </label>
                <div className="wd-password-wrap">
                  <input
                    id="reg-confirm"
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
              {message && (
                <div className="alert alert-success py-2 px-3 small mb-0" role="status">
                  {message}
                </div>
              )}

              <button type="submit" className="vv-btn-primary w-100 py-2 mt-1 wd-auth-submit" disabled={isSubmitting}>
                {isSubmitting ? 'Creating account…' : 'Create Couple Account'}
              </button>
            </form>

            <div className="wd-auth-footer text-center mt-4 pt-3 small" style={{ color: 'var(--vv-text-muted)' }}>
              <p className="mb-1">
                Already have an account?{' '}
                <Link to="/login" className="text-decoration-none fw-semibold" style={{ color: 'var(--vv-rose-deep)' }}>
                  Sign in
                </Link>
              </p>
              <p className="mb-0">
                Are you a wedding vendor?{' '}
                <Link to="/register/vendor" className="text-decoration-none fw-semibold" style={{ color: 'var(--vv-sky-deep)' }}>
                  Register as partner
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
