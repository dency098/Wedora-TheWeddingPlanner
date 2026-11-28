import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import VivaahLogo from '../components/user/VivaahLogo';
import { OrnamentalDivider } from '../components/user/VivaahMotifs';
import api from '../services/api';
import '../styles/vivaahvow.css';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setIsSubmitting(true);

    try {
      const response = await api.post('/auth/forgot-password', { email });
      setMessage(response.data.message);
      setTimeout(() => {
        navigate(`/verify-email?email=${encodeURIComponent(email)}&purpose=reset`);
      }, 1200);
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not send the reset code.');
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
          <span className="vv-kicker vv-kicker-sky">Account Recovery</span>
          <h1 className="h2 fw-bold mt-1 mb-1">Reset Password</h1>
          <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
            Enter your email and we will send a 6-digit verification code.
          </p>
        </div>

        <form className="d-flex flex-column gap-3 mt-4" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="forgot-email" className="form-label small fw-semibold">Email Address</label>
            <input
              id="forgot-email"
              className="form-control"
              name="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          {error && <div className="alert alert-danger py-2 small mb-0" role="alert">{error}</div>}
          {message && <div className="alert alert-success py-2 small mb-0" role="status">{message}</div>}

          <button type="submit" className="vv-btn-primary w-100 py-2" disabled={isSubmitting}>
            {isSubmitting ? 'Sending code…' : 'Send Reset Code'}
          </button>
        </form>

        <p className="text-center mt-3 mb-0 small">
          <Link to="/login" className="text-decoration-none fw-semibold" style={{ color: 'var(--vv-rose-deep)' }}>
            ← Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
