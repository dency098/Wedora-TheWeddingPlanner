import { useEffect, useState } from 'react';
import { getOwnVendorProfile, updateOwnVendorProfile } from '../services/vendorService';
import FeatherIcon from './adminkit/FeatherIcon';
import { AdminFeedbackBanner } from './admin/AdminPageStates';

const emptyProfile = {
  businessName: '',
  businessDescription: '',
  businessLocation: '',
  yearsOfExperience: '',
  profileImage: '',
  publicContact: '',
};

export default function VendorProfileEditor() {
  const [profile, setProfile] = useState(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getOwnVendorProfile()
      .then((result) => {
        if (active) {
          setProfile({
            ...emptyProfile,
            ...result,
            yearsOfExperience: result.yearsOfExperience ?? '',
          });
        }
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'Business profile could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const change = (event) => setProfile((current) => ({ ...current, [event.target.name]: event.target.value }));

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const response = await updateOwnVendorProfile({
        ...profile,
        yearsOfExperience: profile.yearsOfExperience === '' ? null : Number(profile.yearsOfExperience),
      });
      setProfile({ ...emptyProfile, ...response.data, yearsOfExperience: response.data.yearsOfExperience ?? '' });
      setMessage(response.message || 'Business profile updated.');
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Business profile could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-3 text-center small text-muted">
        Loading business profile…
      </div>
    );
  }

  return (
    <form className="text-start d-flex flex-column gap-2" onSubmit={save}>
      <AdminFeedbackBanner type="error" message={error} onDismiss={() => setError('')} />
      <AdminFeedbackBanner type="success" message={message} onDismiss={() => setMessage('')} />

      <div>
        <label className="form-label small fw-semibold mb-1" htmlFor="vendor-profile-company">
          Business Name
        </label>
        <input
          id="vendor-profile-company"
          className="form-control form-control-sm"
          name="businessName"
          value={profile.businessName}
          onChange={change}
          maxLength="120"
          required
        />
      </div>

      <div>
        <label className="form-label small fw-semibold mb-1" htmlFor="vendor-profile-desc">
          Business Description
        </label>
        <textarea
          id="vendor-profile-desc"
          className="form-control form-control-sm"
          name="businessDescription"
          value={profile.businessDescription}
          onChange={change}
          maxLength="2000"
          rows="2"
        />
      </div>

      <div className="row g-2">
        <div className="col-7">
          <label className="form-label small fw-semibold mb-1" htmlFor="vendor-profile-loc">
            Location
          </label>
          <input
            id="vendor-profile-loc"
            className="form-control form-control-sm"
            name="businessLocation"
            value={profile.businessLocation}
            onChange={change}
            maxLength="160"
            placeholder="City, State"
          />
        </div>
        <div className="col-5">
          <label className="form-label small fw-semibold mb-1" htmlFor="vendor-profile-exp">
            Experience (yrs)
          </label>
          <input
            id="vendor-profile-exp"
            className="form-control form-control-sm"
            name="yearsOfExperience"
            type="number"
            min="0"
            max="100"
            step="1"
            value={profile.yearsOfExperience}
            onChange={change}
          />
        </div>
      </div>

      <div>
        <label className="form-label small fw-semibold mb-1" htmlFor="vendor-profile-contact">
          Public Contact
        </label>
        <input
          id="vendor-profile-contact"
          className="form-control form-control-sm"
          name="publicContact"
          value={profile.publicContact}
          onChange={change}
          maxLength="100"
          placeholder="Phone or support email"
        />
      </div>

      <div>
        <label className="form-label small fw-semibold mb-1" htmlFor="vendor-profile-image">
          Profile Image URL
        </label>
        <input
          id="vendor-profile-image"
          className="form-control form-control-sm"
          name="profileImage"
          type="url"
          value={profile.profileImage}
          onChange={change}
          maxLength="2048"
          placeholder="https://..."
        />
      </div>

      <button className="admin-btn admin-btn-primary admin-btn-sm w-100 mt-1" type="submit" disabled={saving}>
        <FeatherIcon name="check-circle" size={14} />
        <span>{saving ? 'Saving Profile…' : 'Save Business Profile'}</span>
      </button>
    </form>
  );
}
