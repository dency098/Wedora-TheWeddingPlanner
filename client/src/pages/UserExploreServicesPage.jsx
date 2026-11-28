import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import UserPortalLayout from '../components/user/UserPortalLayout';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import VenueImage from '../components/VenueImage';
import { OrnamentalDivider } from '../components/user/VivaahMotifs';
import { searchVenues } from '../services/venueService';
import { getPublicCatering } from '../services/cateringService';
import { getPublicDecorators } from '../services/decoratorService';

const formatPrice = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);

export default function UserExploreServicesPage() {
  const [venues, setVenues] = useState([]);
  const [caterings, setCaterings] = useState([]);
  const [decorators, setDecorators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      searchVenues().catch(() => []),
      getPublicCatering().catch(() => []),
      getPublicDecorators().catch(() => []),
    ])
      .then(([v, c, d]) => {
        if (!active) return;
        setVenues(v || []);
        setCaterings(c || []);
        setDecorators(d || []);
      })
      .catch(() => {
        if (active) setError('Could not load wedding services.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <UserPortalLayout pageTitle="Explore Wedding Services">
      <WedoraPageBanner
        insideContainer
        theme="floral"
        tone="duo"
        image="/images/indian-sangeet-evening.jpg"
        imageAlt="Indian Sangeet celebration"
        kicker="Curated Wedding Marketplace"
        title="Explore Trusted Indian Wedding Partners"
        subtitle="Browse verified mandap venues, authentic regional catering kitchens, and floral decorators for every function."
        actions={
          <>
            <Link to="/vendors" className="vv-btn-primary btn-sm">Explore Vendor Portfolios</Link>
            <Link to="/venues" className="vv-btn-outline btn-sm">Venues ({venues.length})</Link>
            <Link to="/catering" className="vv-btn-rose btn-sm">Catering ({caterings.length})</Link>
            <Link to="/decorators" className="vv-btn-sky btn-sm">Decorators ({decorators.length})</Link>
            <Link to="/venues/compare" className="vv-btn-outline btn-sm">Compare Venues</Link>
          </>
        }
      />

      {error && <div className="alert alert-danger small">{error}</div>}

      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="vv-card p-4 h-100 d-flex flex-column justify-content-between" style={{ borderTop: '3px solid var(--vv-rose)' }}>
            <div>
              <span className="vv-kicker">Spaces &amp; Mandaps</span>
              <h2 className="h4 mt-1 mb-2">Wedding Venues</h2>
              <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
                {loading ? 'Loading listings…' : `${venues.length} approved banquet halls, wedding lawns, resorts, and heritage venues.`}
              </p>
            </div>
            <Link to="/venues" className="vv-btn-rose w-100">Explore Venues →</Link>
          </div>
        </div>
        <div className="col-md-4">
          <div className="vv-card p-4 h-100 d-flex flex-column justify-content-between" style={{ borderTop: '3px solid var(--vv-border-sky)' }}>
            <div>
              <span className="vv-kicker vv-kicker-sky">Culinary &amp; Tastings</span>
              <h2 className="h4 mt-1 mb-2">Catering Services</h2>
              <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
                {loading ? 'Loading listings…' : `${caterings.length} verified catering kitchens with multi-day menus and food tasting scheduling.`}
              </p>
            </div>
            <Link to="/catering" className="vv-btn-sky w-100">Explore Catering →</Link>
          </div>
        </div>
        <div className="col-md-4">
          <div className="vv-card p-4 h-100 d-flex flex-column justify-content-between" style={{ borderTop: '3px solid var(--vv-plum)' }}>
            <div>
              <span className="vv-kicker vv-kicker-rose">Mandap &amp; Floral Art</span>
              <h2 className="h4 mt-1 mb-2">Wedding Decorators</h2>
              <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
                {loading ? 'Loading listings…' : `${decorators.length} approved decor studios for Haldi, Mehndi, Sangeet, and Mandap themes.`}
              </p>
            </div>
            <Link to="/decorators" className="vv-btn-outline w-100">Explore Decorators →</Link>
          </div>
        </div>
      </div>

      <OrnamentalDivider label="Featured Venues" />

      {!loading && venues.length > 0 && (
        <div className="row row-cols-1 row-cols-md-3 g-3 mb-4">
          {venues.slice(0, 3).map((venue) => (
            <div className="col" key={venue._id}>
              <article className="vv-card vv-card-hover h-100 overflow-hidden d-flex flex-column">
                <div className="vv-listing-img-wrap" style={{ height: '185px' }}>
                  <VenueImage src={venue.coverImage} alt={venue.venueName} />
                  <span className="vv-listing-pill">{venue.venueType}</span>
                </div>
                <div className="p-3 d-flex flex-column flex-grow-1">
                  <small style={{ color: 'var(--vv-text-muted)' }}>{venue.city}, {venue.state}</small>
                  <h3 className="h5 mt-1 mb-2">{venue.venueName}</h3>
                  <div className="mt-auto d-flex justify-content-between align-items-center pt-2 border-top" style={{ borderColor: 'var(--vv-border)' }}>
                    <strong className="small">{formatPrice(venue.startingPrice)}</strong>
                    <Link to={`/venues/${venue._id}`} className="vv-btn-outline btn-sm py-1 px-2" style={{ fontSize: '0.8rem' }}>
                      View Details
                    </Link>
                  </div>
                </div>
              </article>
            </div>
          ))}
        </div>
      )}
    </UserPortalLayout>
  );
}
