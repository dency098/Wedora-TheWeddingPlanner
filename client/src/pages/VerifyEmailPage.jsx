import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import VivaahLogo from '../components/user/VivaahLogo';
import { OrnamentalDivider } from '../components/user/VivaahMotifs';
import api from '../services/api';
import '../styles/vivaahvow.css';

export default function VerifyEmailPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const email = searchParams.get('email') || '';
  const purpose = searchParams.get('purpose') === 'reset' ? 'reset' : 'verify';
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    if (purpose === 'reset') {
      if (!password || password.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }

      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const endpoint = purpose === 'reset' ? '/auth/reset-password' : '/auth/verify-email';
      const payload = purpose === 'reset' ? { email, otp, password } : { email, otp };

      const response = await api.post(endpoint, payload);
      setMessage(response.data.message);
      setTimeout(() => navigate('/login'), 1400);
    } catch (apiError) {
      setError(apiError.response?.data?.message || (purpose === 'reset' ? 'Reset failed.' : 'Verification failed.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    setError('');
    setMessage('');

    try {
      const endpoint = purpose === 'reset' ? '/auth/forgot-password' : '/auth/resend-otp';
      const response = await api.post(endpoint, { email });
      setMessage(response.data.message);
    } catch (apiError) {
      setError(
        apiError.response?.data?.message ||
          (purpose === 'reset' ? 'Could not resend reset code.' : 'Could not resend OTP.')
      );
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
          <span className="vv-kicker">{purpose === 'reset' ? 'Password Reset' : 'Email Verification'}</span>
          <h1 className="h2 fw-bold mt-1 mb-1">
            {purpose === 'reset' ? 'Enter Reset Code' : 'Verify Your Email'}
          </h1>
          <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
            {purpose === 'reset' ? 'Code sent to:' : 'We sent a 6-digit OTP to:'}{' '}
            <strong style={{ color: 'var(--vv-text)' }}>{email || 'your email'}</strong>
          </p>
        </div>

        <form className="d-flex flex-column gap-3 mt-4" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="verify-otp" className="form-label small fw-semibold">6-Digit OTP</label>
            <input
              id="verify-otp"
              className="form-control"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              required
            />
          </div>

          {purpose === 'reset' && (
            <>
              <div>
                <label htmlFor="reset-password" className="form-label small fw-semibold">New Password</label>
                <input
                  id="reset-password"
                  className="form-control"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 6 characters"
                  required
                />
              </div>

              <div>
                <label htmlFor="reset-confirm" className="form-label small fw-semibold">Confirm Password</label>
                <input
                  id="reset-confirm"
                  className="form-control"
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Confirm your new password"
                  required
                />
              </div>
            </>
          )}

          {error && <div className="alert alert-danger py-2 small mb-0" role="alert">{error}</div>}
          {message && <div className="alert alert-success py-2 small mb-0" role="status">{message}</div>}

          <button type="submit" className="vv-btn-primary w-100 py-2" disabled={isSubmitting}>
            {isSubmitting
              ? purpose === 'reset'
                ? 'Resetting…'
                : 'Verifying…'
              : purpose === 'reset'
              ? 'Reset Password'
              : 'Verify OTP'}
          </button>
        </form>

        <button type="button" className="vv-btn-outline w-100 mt-2 py-2" onClick={handleResendOtp}>
          {purpose === 'reset' ? 'Resend Reset Code' : 'Resend OTP'}
        </button>

        <p className="text-center mt-3 mb-0 small">
          <Link to="/login" className="text-decoration-none fw-semibold" style={{ color: 'var(--vv-rose-deep)' }}>
            ← Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
