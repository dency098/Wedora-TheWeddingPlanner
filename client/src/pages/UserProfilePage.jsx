import { useState } from 'react';
import UserPortalLayout from '../components/user/UserPortalLayout';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import { useAuth } from '../context/useAuth';
import api from '../services/api';

export default function UserProfilePage() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState(() => ({
    name: user?.name || '',
    phone: user?.phone || '',
    whatsappNumber: user?.whatsappNumber || '',
    street: user?.savedAddress?.street || '',
    area: user?.savedAddress?.area || '',
    city: user?.savedAddress?.city || '',
    pincode: user?.savedAddress?.pincode || '',
  }));
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const response = await api.patch('/auth/profile', {
        name: form.name.trim(),
        phone: form.phone.trim(),
        whatsappNumber: form.whatsappNumber.trim(),
        savedAddress: {
          street: form.street.trim(),
          area: form.area.trim(),
          city: form.city.trim(),
          pincode: form.pincode.trim(),
          fullAddress: [form.street, form.area, form.city, form.pincode].filter((p) => p && p.trim()).join(', '),
        },
      });
      if (response.data?.user && setUser) {
        setUser(response.data.user);
      }
      setNotice('Profile details updated successfully.');
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <UserPortalLayout pageTitle="My Profile">
      <WedoraPageBanner
        insideContainer
        theme="floral"
        tone="pink"
        image="/images/indian-couple-editorial.jpg"
        imageAlt="Indian wedding couple portrait"
        kicker="Couple Account"
        title={user?.name || 'My Profile'}
        subtitle={`${user?.email || ''} · ${user?.isEmailVerified ? 'Verified Account' : 'Verification Pending'}`}
        leading={
          <div
            className="rounded-circle d-flex align-items-center justify-content-center fw-bold"
            style={{
              width: '56px',
              height: '56px',
              backgroundColor: '#FFFFFF',
              border: '1px solid var(--vv-rose)',
              fontFamily: 'var(--vv-font-display)',
              fontSize: '1.4rem',
              color: '#493449',
            }}
          >
            {user?.name?.charAt(0)?.toUpperCase() || 'W'}
          </div>
        }
      />

      {notice && <div className="alert alert-success small mb-3">{notice}</div>}
      {error && <div className="alert alert-danger small mb-3">{error}</div>}

      <form className="vv-card p-4" onSubmit={handleSubmit}>
        <div className="row g-3">
          <div className="col-12">
            <h2 className="h5 fw-bold mb-0">Contact Information</h2>
            <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
              Used to prefill your venue, catering, and decorator enquiries.
            </p>
          </div>

          <div className="col-md-6">
            <label className="form-label small fw-semibold">Full Name *</label>
            <input
              type="text"
              className="form-control"
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            />
          </div>

          <div className="col-md-6">
            <label className="form-label small fw-semibold">Email Address</label>
            <input type="email" className="form-control" value={user?.email || ''} disabled />
          </div>

          <div className="col-md-6">
            <label className="form-label small fw-semibold">Phone Number</label>
            <input
              type="tel"
              className="form-control"
              placeholder="e.g. +91 98765 43210"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            />
          </div>

          <div className="col-md-6">
            <label className="form-label small fw-semibold">WhatsApp Number</label>
            <input
              type="tel"
              className="form-control"
              placeholder="e.g. +91 98765 43210"
              value={form.whatsappNumber}
              onChange={(e) => setForm((p) => ({ ...p, whatsappNumber: e.target.value }))}
            />
          </div>

          <div className="col-12 pt-3 border-top" style={{ borderColor: 'var(--vv-border)' }}>
            <h2 className="h5 fw-bold mb-0">Saved Wedding Locality</h2>
            <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
              Used to calculate road distance and travel time on venue detail pages.
            </p>
          </div>

          <div className="col-md-6">
            <label className="form-label small fw-semibold">Street / Building</label>
            <input
              type="text"
              className="form-control"
              placeholder="Optional street or residence name"
              value={form.street}
              onChange={(e) => setForm((p) => ({ ...p, street: e.target.value }))}
            />
          </div>

          <div className="col-md-6">
            <label className="form-label small fw-semibold">Locality / Area</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. Vesu, Piplod, Satellite"
              value={form.area}
              onChange={(e) => setForm((p) => ({ ...p, area: e.target.value }))}
            />
          </div>

          <div className="col-md-6">
            <label className="form-label small fw-semibold">City</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. Surat, Ahmedabad, Mumbai"
              value={form.city}
              onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
            />
          </div>

          <div className="col-md-6">
            <label className="form-label small fw-semibold">Pincode</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. 395007"
              value={form.pincode}
              onChange={(e) => setForm((p) => ({ ...p, pincode: e.target.value }))}
            />
          </div>

          <div className="col-12 d-flex justify-content-end pt-2">
            <button type="submit" className="vv-btn-primary" disabled={saving}>
              {saving ? 'Saving Changes…' : 'Save Profile'}
            </button>
          </div>
        </div>
      </form>
    </UserPortalLayout>
  );
}
