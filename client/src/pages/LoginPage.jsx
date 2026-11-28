import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import VivaahLogo from '../components/user/VivaahLogo';
import { OrnamentalDivider } from '../components/user/VivaahMotifs';
import { useAuth } from '../context/useAuth';
import '../styles/vivaahvow.css';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      const response = await login(form);
      const userRole = response.user?.role || 'user';
      navigate(`/${userRole}/dashboard`);
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Login failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="vv-auth">
      <div className="vv-auth-card">
        <div className="text-center mb-3">
          <Link to="/" className="d-inline-flex justify-content-center mb-2 text-decoration-none">
            <VivaahLogo placement="auth" />
          </Link>
          <OrnamentalDivider />
          <span className="vv-kicker">Welcome Back</span>
          <h1 className="h2 fw-bold mt-1 mb-1">Sign In to Your Wedding</h1>
          <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
            Access your wedding timeline, quotations, and vendor responses.
          </p>
        </div>

        <form className="d-flex flex-column gap-3 mt-4" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="login-email" className="form-label small fw-semibold">Email Address</label>
            <input
              id="login-email"
              className="form-control"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              placeholder="couple@example.com"
              required
            />
          </div>

          <div>
            <label htmlFor="login-password" className="form-label small fw-semibold">Password</label>
            <input
              id="login-password"
              className="form-control"
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Enter your password"
              required
            />
          </div>

          {error && <div className="alert alert-danger py-2 small mb-0" role="alert">{error}</div>}

          <button type="submit" className="vv-btn-primary w-100 py-2" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <div className="text-center mt-3 small" style={{ color: 'var(--vv-text-muted)' }}>
          <p className="mb-2">
            <Link to="/forgot-password" className="text-decoration-none fw-semibold" style={{ color: 'var(--vv-rose-deep)' }}>
              Forgot your password?
            </Link>
          </p>
          <p className="mb-1">
            Planning your wedding?{' '}
            <Link to="/register" className="text-decoration-none fw-semibold" style={{ color: 'var(--vv-text)' }}>
              Create couple account
            </Link>
          </p>
          <p className="mb-0">
            Wedding service partner?{' '}
            <Link to="/register/vendor" className="text-decoration-none fw-semibold" style={{ color: 'var(--vv-sky-deep)' }}>
              Register as vendor
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
