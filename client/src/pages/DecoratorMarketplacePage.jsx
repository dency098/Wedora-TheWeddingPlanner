import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import UserPublicShell from '../components/user/UserPublicShell';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import DecoratorEnquiryModal from '../components/DecoratorEnquiryModal';
import VenueImage from '../components/VenueImage';
import { getPublicDecorators } from '../services/decoratorService';

const STYLES = ['Traditional', 'Modern', 'Luxury', 'Minimal', 'Royal', 'Floral', 'Bohemian', 'Rustic', 'Elegant', 'Pastel'];
const EVENT_TYPES = ['Wedding', 'Reception', 'Engagement', 'Mehendi', 'Haldi', 'Sangeet'];

export default function DecoratorMarketplacePage() {
  const [decorators, setDecorators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [city, setCity] = useState('');
  const [style, setStyle] = useState('');
  const [eventType, setEventType] = useState('');
  const [search, setSearch] = useState('');

  const [selectedDecoratorForEnquiry, setSelectedDecoratorForEnquiry] = useState(null);

  const fetchDecorators = async (overrideSearch = search) => {
    setLoading(true);
    setError('');
    try {
      const data = await getPublicDecorators({ city, style, eventType, search: overrideSearch });
      setDecorators(data || []);
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not load wedding decorators.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      setLoading(true);
      setError('');
      try {
        const data = await getPublicDecorators({ city, style, eventType, search: '' });
        if (active) setDecorators(data || []);
      } catch (apiError) {
        if (active) setError(apiError.response?.data?.message || 'Could not load wedding decorators.');
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [city, style, eventType]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchDecorators(search);
  };

  return (
    <UserPublicShell>
      <WedoraPageBanner
        theme="decor"
        tone="peach"
        kicker="Floral & Mandap Artistry"
        title="Wedding Decorator Studios"
        subtitle="Find bespoke floral mandaps, Haldi marigold settings, Mehndi lounges, and Sangeet stage designers."
        badges={
          <>
            <span className="wd-pill wd-pill--peach">Mandap &amp; Stage Design</span>
            <span className="wd-pill wd-pill--pink">Floral Styling</span>
            <span className="wd-pill wd-pill--yellow">Custom Event Themes</span>
          </>
        }
      />

      <section className="container py-2 pb-5">
        <div className="vv-card p-3 mb-4">
          <div className="row g-2 align-items-center">
            <div className="col-12 col-lg-5">
              <form onSubmit={handleSearchSubmit} className="d-flex gap-2">
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search decorator name or city…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <button type="submit" className="vv-btn-primary">Search</button>
              </form>
            </div>

            <div className="col-12 col-sm-4 col-lg-2">
              <select className="form-select" value={city} onChange={(e) => setCity(e.target.value)} aria-label="Filter by city">
                <option value="">All Cities</option>
                <option value="Surat">Surat</option>
                <option value="Navsari">Navsari</option>
                <option value="Bharuch">Bharuch</option>
                <option value="Vadodara">Vadodara</option>
                <option value="Ahmedabad">Ahmedabad</option>
                <option value="Mumbai">Mumbai</option>
              </select>
            </div>

            <div className="col-6 col-sm-4 col-lg-2">
              <select className="form-select" value={style} onChange={(e) => setStyle(e.target.value)} aria-label="Filter by decor style">
                <option value="">All Styles</option>
                {STYLES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="col-6 col-sm-4 col-lg-3">
              <select className="form-select" value={eventType} onChange={(e) => setEventType(e.target.value)} aria-label="Filter by ceremony type">
                <option value="">All Ceremonies</option>
                {EVENT_TYPES.map((ev) => (
                  <option key={ev} value={ev}>{ev}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {error && <div className="alert alert-danger small mb-4">{error}</div>}
        {loading && <div className="vv-card p-5 text-center" style={{ color: 'var(--vv-text-muted)' }}>Loading wedding decorators…</div>}

        {!loading && decorators.length === 0 && (
          <div className="vv-card p-5 text-center">
            <h2 className="h4 mb-2">No decorators found</h2>
            <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
              Try clearing your filters to view more decorator listings.
            </p>
          </div>
        )}

        {!loading && decorators.length > 0 && (
          <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-4">
            {decorators.map((decorator) => (
              <div className="col" key={decorator._id}>
                <article className="vv-card vv-card-hover h-100 overflow-hidden d-flex flex-column">
                  <div className="vv-listing-img-wrap">
                    <VenueImage
                      src={decorator.coverImage || '/images/indian-ceremony-decor.jpg'}
                      alt={decorator.businessName}
                    />
                    <span className="vv-listing-pill">{decorator.city}</span>
                  </div>

                  <div className="p-4 d-flex flex-column flex-grow-1">
                    <span className="vv-kicker">Wedding Decorator · {decorator.city}</span>
                    <h2 className="h4 fw-bold mt-1 mb-2">{decorator.businessName}</h2>
                    <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
                      {decorator.description}
                    </p>

                    <div className="d-flex flex-wrap gap-1 mb-3">
                      {(decorator.decorationStyles || []).slice(0, 3).map((s) => (
                        <span key={s} className="vv-tag">{s}</span>
                      ))}
                    </div>

                    <div className="mt-auto pt-3 border-top d-flex justify-content-between align-items-center gap-2" style={{ borderColor: 'var(--vv-border)' }}>
                      <div>
                        <small className="d-block" style={{ color: 'var(--vv-text-muted)', fontSize: '0.72rem' }}>Starting from</small>
                        <strong>₹{Number(decorator.startingPrice).toLocaleString('en-IN')}</strong>
                      </div>
                      <div className="d-flex gap-2">
                        <Link to={`/decorators/${decorator._id}`} className="vv-btn-outline btn-sm">
                          Profile
                        </Link>
                        <button
                          type="button"
                          className="vv-btn-primary btn-sm"
                          onClick={() => setSelectedDecoratorForEnquiry(decorator)}
                        >
                          Enquire
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              </div>
            ))}
          </div>
        )}
      </section>

      {selectedDecoratorForEnquiry && (
        <DecoratorEnquiryModal
          decorator={selectedDecoratorForEnquiry}
          onClose={() => setSelectedDecoratorForEnquiry(null)}
        />
      )}
    </UserPublicShell>
  );
}
