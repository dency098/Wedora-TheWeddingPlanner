import { Link } from 'react-router-dom';
import UserPortalLayout from '../components/user/UserPortalLayout';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import { useAuth } from '../context/useAuth';

export default function UserSettingsPage() {
  const { user } = useAuth();

  return (
    <UserPortalLayout pageTitle="Account Settings">
      <WedoraPageBanner
        insideContainer
        theme="floral"
        tone="yellow"
        image="/images/indian-mehndi-artistry.jpg"
        imageAlt="Indian wedding mehndi celebration"
        kicker="Account & Security"
        title="Settings"
        subtitle="Review your account status, saved locality preferences, and password recovery options."
      />

      <div className="row g-3">
        <div className="col-md-6">
          <div className="vv-card p-4 h-100">
            <span className="vv-kicker">Account Status</span>
            <h2 className="h5 fw-bold mt-1 mb-3">Identity &amp; Verification</h2>
            <div className="d-flex flex-column gap-2 small">
              <div className="d-flex justify-content-between py-2 border-bottom" style={{ borderColor: 'var(--vv-border)' }}>
                <span style={{ color: 'var(--vv-text-muted)' }}>Account Holder</span>
                <strong>{user?.name || 'Couple User'}</strong>
              </div>
              <div className="d-flex justify-content-between py-2 border-bottom" style={{ borderColor: 'var(--vv-border)' }}>
                <span style={{ color: 'var(--vv-text-muted)' }}>Email</span>
                <strong>{user?.email || '—'}</strong>
              </div>
              <div className="d-flex justify-content-between py-2 border-bottom" style={{ borderColor: 'var(--vv-border)' }}>
                <span style={{ color: 'var(--vv-text-muted)' }}>Email Verification</span>
                <span className={`vv-status-badge ${user?.isEmailVerified ? 'vv-status-approved' : 'vv-status-pending'}`}>
                  {user?.isEmailVerified ? 'Verified' : 'Pending'}
                </span>
              </div>
              <div className="d-flex justify-content-between py-2">
                <span style={{ color: 'var(--vv-text-muted)' }}>Saved Locality</span>
                <strong>{user?.savedAddress?.fullAddress || 'Not configured'}</strong>
              </div>
            </div>
            <div className="mt-3">
              <Link to="/user/profile" className="vv-btn-rose btn-sm">
                Update Profile &amp; Address
              </Link>
            </div>
          </div>
        </div>

        <div className="col-md-6">
          <div className="vv-card p-4 h-100 d-flex flex-column justify-content-between">
            <div>
              <span className="vv-kicker vv-kicker-sky">Security</span>
              <h2 className="h5 fw-bold mt-1 mb-2">Password &amp; Access</h2>
              <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
                Need to update your account password? Use the OTP-verified password reset flow to set a new password securely.
              </p>
            </div>
            <div className="d-flex flex-wrap gap-2">
              <Link to="/forgot-password" className="vv-btn-sky btn-sm">
                Reset Password via OTP
              </Link>
              <Link to="/user/notifications" className="vv-btn-outline btn-sm">
                View Notifications
              </Link>
            </div>
          </div>
        </div>
      </div>
    </UserPortalLayout>
  );
}
