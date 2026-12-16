import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/useAuth';
import { getVendorPortfolio, createPortfolioItem } from '../services/portfolioService';
import VenueImage from '../components/VenueImage';
import FeatherIcon from '../components/adminkit/FeatherIcon';
import {
  AdminEmptyState,
  AdminFeedbackBanner,
  AdminLoadingState,
} from '../components/admin/AdminPageStates';
import { formatDate, formatText } from '../components/admin/adminFormatters';

export default function VendorPortfolioPage() {
  const { user } = useAuth();
  const vendorId = user?.id;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(() => Boolean(vendorId));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    serviceType: 'Venue',
    eventTitle: '',
    eventDate: '',
    description: '',
    images: [],
    imagesText: '',
    taggedVenue: '',
  });

  const loadPortfolio = useCallback(async () => {
    if (!vendorId) return;
    setLoading(true);
    try {
      const data = await getVendorPortfolio(vendorId);
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load portfolio.');
    } finally {
      setLoading(false);
    }
  }, [vendorId]);

  useEffect(() => {
    let active = true;
    if (!vendorId) {
      return undefined;
    }
    getVendorPortfolio(vendorId)
      .then((data) => {
        if (active) setItems(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Failed to load portfolio.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [vendorId]);

  const isLoading = Boolean(vendorId) && loading;

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleImageChange = (e) => {
    const val = e.target.value;
    const urls = val.split(',').map((url) => url.trim()).filter(Boolean);
    setForm((prev) => ({ ...prev, imagesText: val, images: urls }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await createPortfolioItem({
        serviceType: form.serviceType,
        eventTitle: form.eventTitle,
        eventDate: form.eventDate,
        description: form.description,
        images: form.images,
        taggedVenue: form.taggedVenue,
      });
      setForm({
        serviceType: 'Venue',
        eventTitle: '',
        eventDate: '',
        description: '',
        images: [],
        imagesText: '',
        taggedVenue: '',
      });
      setNotice('Portfolio showcase item added.');
      await loadPortfolio();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add portfolio item.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="venue-management-page">
      <header className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">
            <FeatherIcon name="image" size={13} />
            Showcase &amp; Profile
          </span>
          <h1 className="admin-page-title">Event Portfolio</h1>
          <p className="admin-page-subtitle">
            Showcase completed weddings and curated event setups on your public vendor profile.
          </p>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="admin-btn admin-btn-secondary" onClick={loadPortfolio} disabled={isLoading}>
            <FeatherIcon name="refresh-cw" size={15} />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      <AdminFeedbackBanner type="error" message={error} onDismiss={() => setError('')} />
      <AdminFeedbackBanner type="success" message={notice} onDismiss={() => setNotice('')} />

      <div className="row g-4">
        <div className="col-lg-7">
          <div className="card mb-0 h-100">
            <div className="card-header">
              <h5 className="card-title">Published Portfolio Items ({items.length})</h5>
            </div>
            <div className="card-body">
              {isLoading ? (
                <AdminLoadingState message="Loading portfolio gallery…" />
              ) : items.length === 0 ? (
                <AdminEmptyState
                  icon="image"
                  title="No portfolio items added yet"
                  description="Add photos and details from your past weddings to build trust with couples."
                />
              ) : (
                <div className="admin-entity-list">
                  {items.map((item) => (
                    <article className="admin-section-box mb-0" key={item._id}>
                      <div className="d-flex gap-3 align-items-start flex-wrap flex-sm-nowrap">
                        {item.images && item.images.length > 0 && (
                          <div style={{ width: '130px', height: '88px', flexShrink: 0, borderRadius: '8px', overflow: 'hidden', border: '1px solid #E5E7EB' }}>
                            <VenueImage src={item.images[0]} alt={item.eventTitle} className="w-100 h-100 object-fit-cover" />
                          </div>
                        )}
                        <div className="min-w-0 flex-grow-1">
                          <div className="d-flex align-items-center flex-wrap gap-2 mb-1">
                            <span className={`admin-category-pill pill-${(item.serviceType || 'venue').toLowerCase()}`}>
                              {item.serviceType}
                            </span>
                            <span className="small text-muted d-inline-flex align-items-center gap-1">
                              <FeatherIcon name="calendar" size={12} />
                              {formatDate(item.eventDate)}
                            </span>
                          </div>
                          <h6 className="fw-bold text-dark mb-1">{formatText(item.eventTitle)}</h6>
                          <p className="small text-muted mb-0" style={{ whiteSpace: 'pre-line' }}>
                            {formatText(item.description, 'No description provided.')}
                          </p>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-5">
          <div className="card mb-0">
            <div className="card-header">
              <h5 className="card-title">Add Portfolio Event</h5>
            </div>
            <div className="card-body">
              <form className="d-flex flex-column gap-3" onSubmit={handleSubmit}>
                <div>
                  <label className="form-label small fw-semibold mb-1" htmlFor="portfolio-service-type">
                    Service Category
                  </label>
                  <select
                    id="portfolio-service-type"
                    className="form-select form-select-sm"
                    name="serviceType"
                    value={form.serviceType}
                    onChange={handleChange}
                    required
                  >
                    <option value="Venue">Venue</option>
                    <option value="Catering">Catering</option>
                  </select>
                </div>

                <div>
                  <label className="form-label small fw-semibold mb-1" htmlFor="portfolio-title">
                    Event Title
                  </label>
                  <input
                    id="portfolio-title"
                    className="form-control form-control-sm"
                    name="eventTitle"
                    value={form.eventTitle}
                    onChange={handleChange}
                    placeholder="e.g. Royal Sangeet & Mandap Setup"
                    required
                  />
                </div>

                <div>
                  <label className="form-label small fw-semibold mb-1" htmlFor="portfolio-date">
                    Event Date
                  </label>
                  <input
                    id="portfolio-date"
                    className="form-control form-control-sm"
                    type="date"
                    name="eventDate"
                    value={form.eventDate}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div>
                  <label className="form-label small fw-semibold mb-1" htmlFor="portfolio-desc">
                    Description
                  </label>
                  <textarea
                    id="portfolio-desc"
                    className="form-control form-control-sm"
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    rows="3"
                    placeholder="Highlights, guest scale, or theme details…"
                  />
                </div>

                <div>
                  <label className="form-label small fw-semibold mb-1" htmlFor="portfolio-images">
                    Image URLs (comma-separated)
                  </label>
                  <input
                    id="portfolio-images"
                    className="form-control form-control-sm"
                    name="images"
                    value={form.imagesText}
                    onChange={handleImageChange}
                    placeholder="https://..., https://..."
                    required
                  />
                </div>

                <button className="admin-btn admin-btn-primary w-100" type="submit" disabled={saving}>
                  <FeatherIcon name="plus" size={15} />
                  <span>{saving ? 'Adding to Portfolio…' : 'Add to Portfolio'}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
