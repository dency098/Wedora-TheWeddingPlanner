import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import UserPublicShell from '../components/user/UserPublicShell';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import VenueImage from '../components/VenueImage';
import { CompareButton } from '../components/ComparisonControls';
import { searchVenues } from '../services/venueService';

const venueTypes = ['', 'Banquet Hall', 'Wedding Lawn', 'Resort', 'Hotel', 'Farmhouse', 'Community Hall'];
const facilities = [
  'AC',
  'Parking',
  'Rooms',
  'Catering',
  'Kitchen',
  'Decoration Allowed',
  'DJ Allowed',
  'Bridal Room',
  'Groom Room',
  'Power Backup',
];

const formatPrice = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);

export default function VenueMarketplacePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState({
    city: searchParams.get('city') || '',
    venueType: searchParams.get('venueType') || '',
    minGuests: searchParams.get('minGuests') || '',
    maxGuests: searchParams.get('maxGuests') || '',
    minPrice: searchParams.get('minPrice') || '',
    maxPrice: searchParams.get('maxPrice') || '',
    date: searchParams.get('date') || '',
    facilities: searchParams.get('facilities') ? searchParams.get('facilities').split(',') : [],
  });
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    searchVenues(Object.fromEntries(searchParams.entries()))
      .then((result) => {
        if (active) setVenues(result);
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'We could not load venues. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [searchParams, retryCount]);

  const change = (event) => setFilters((current) => ({ ...current, [event.target.name]: event.target.value }));

  const submitSearch = (event) => {
    event.preventDefault();
    const params = Object.fromEntries(
      Object.entries(filters)
        .filter(([, value]) => (Array.isArray(value) ? value.length > 0 : Boolean(value)))
        .map(([key, value]) => [key, Array.isArray(value) ? value.join(',') : value])
    );
    setLoading(true);
    setError('');
    setSearchParams(params);
  };

  const toggleFacility = (facility) => {
    setFilters((current) => ({
      ...current,
      facilities: current.facilities.includes(facility)
        ? current.facilities.filter((item) => item !== facility)
        : [...current.facilities, facility],
    }));
  };

  const clearFilters = () => {
    setFilters({
      city: '',
      venueType: '',
      minGuests: '',
      maxGuests: '',
      minPrice: '',
      maxPrice: '',
      date: '',
      facilities: [],
    });
    setLoading(true);
    setError('');
    setSearchParams({});
  };

  return (
    <UserPublicShell>
      <WedoraPageBanner
        theme="location"
        tone="pink"
        image="/images/indian-mandap-hero.jpg"
        imageAlt="Indian wedding mandap venue"
        kicker="Curated Wedding Venues"
        title="Find a Venue That Feels Like Yours"
        subtitle="Explore approved banquet halls, lawns, heritage resorts, and mandap spaces with live event-date availability."
        badges={
          <>
            <span className="wd-pill wd-pill--pink">Verified Listings</span>
            <span className="wd-pill wd-pill--blue">Live Date Availability</span>
            <span className="wd-pill wd-pill--yellow">Direct Vendor Quotations</span>
          </>
        }
      />

      {/* Filter Bar */}
      <section className="container py-2 pb-5">
        <form className="vv-card p-3 p-md-4 mb-4" onSubmit={submitSearch}>
          <div className="row g-3 align-items-end">
            <div className="col-12 col-sm-6 col-lg-3">
              <label className="form-label small fw-semibold mb-1" htmlFor="filter-city">City</label>
              <input
                id="filter-city"
                className="form-control"
                name="city"
                value={filters.city}
                onChange={change}
                placeholder="e.g. Surat, Udaipur"
              />
            </div>

            <div className="col-12 col-sm-6 col-lg-3">
              <label className="form-label small fw-semibold mb-1" htmlFor="filter-type">Venue Type</label>
              <select
                id="filter-type"
                className="form-select"
                name="venueType"
                value={filters.venueType}
                onChange={change}
              >
                {venueTypes.map((type) => (
                  <option key={type} value={type}>{type || 'All venue types'}</option>
                ))}
              </select>
            </div>

            <div className="col-6 col-lg-2">
              <label className="form-label small fw-semibold mb-1" htmlFor="filter-minguests">Min Guests</label>
              <input
                id="filter-minguests"
                className="form-control"
                name="minGuests"
                type="number"
                min="1"
                value={filters.minGuests}
                onChange={change}
                placeholder="Any"
              />
            </div>

            <div className="col-6 col-lg-2">
              <label className="form-label small fw-semibold mb-1" htmlFor="filter-maxguests">Max Guests</label>
              <input
                id="filter-maxguests"
                className="form-control"
                name="maxGuests"
                type="number"
                min="1"
                value={filters.maxGuests}
                onChange={change}
                placeholder="Any"
              />
            </div>

            <div className="col-12 col-lg-2">
              <label className="form-label small fw-semibold mb-1" htmlFor="filter-date">Available On</label>
              <input
                id="filter-date"
                className="form-control"
                name="date"
                type="date"
                value={filters.date}
                onChange={change}
              />
            </div>

            <div className="col-6 col-lg-2">
              <label className="form-label small fw-semibold mb-1" htmlFor="filter-minprice">Min Price (₹)</label>
              <input
                id="filter-minprice"
                className="form-control"
                name="minPrice"
                type="number"
                min="0"
                value={filters.minPrice}
                onChange={change}
                placeholder="Any"
              />
            </div>

            <div className="col-6 col-lg-2">
              <label className="form-label small fw-semibold mb-1" htmlFor="filter-maxprice">Max Price (₹)</label>
              <input
                id="filter-maxprice"
                className="form-control"
                name="maxPrice"
                type="number"
                min="0"
                value={filters.maxPrice}
                onChange={change}
                placeholder="Any"
              />
            </div>

            <div className="col-12 col-sm-6 col-lg-4">
              <details className="filter-facilities w-100">
                <summary className="w-100 justify-content-between bg-white">
                  <span>Facilities {filters.facilities.length ? `(${filters.facilities.length} selected)` : ''}</span>
                  <span aria-hidden="true">▾</span>
                </summary>
                <div>
                  {facilities.map((facility) => (
                    <label key={facility}>
                      <input
                        className="form-check-input"
                        type="checkbox"
                        checked={filters.facilities.includes(facility)}
                        onChange={() => toggleFacility(facility)}
                      />
                      {facility}
                    </label>
                  ))}
                </div>
              </details>
            </div>

            <div className="col-12 col-sm-6 col-lg-4 d-flex gap-2 justify-content-lg-end">
              <button className="vv-btn-primary flex-grow-1 flex-lg-grow-0" type="submit">
                Search Venues
              </button>
              {searchParams.size > 0 && (
                <button className="vv-btn-outline" type="button" onClick={clearFilters}>
                  Reset
                </button>
              )}
            </div>
          </div>
        </form>

        {/* Results Heading */}
        <div className="d-flex justify-content-between align-items-end flex-wrap gap-2 mb-4" aria-live="polite">
          <div>
            <span className="vv-kicker vv-kicker-sky">Approved Spaces</span>
            <h2 className="h3 fw-bold mt-1 mb-0">
              {loading ? 'Finding your venue…' : `${venues.length} ${venues.length === 1 ? 'Venue' : 'Venues'} Available`}
            </h2>
          </div>
          <Link to="/venues/compare" className="vv-btn-outline btn-sm">
            Compare Selected
          </Link>
        </div>

        {loading && (
          <div className="vv-card p-5 text-center" role="status">
            <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
            <span style={{ color: 'var(--vv-text-muted)' }}>Finding spaces for your celebration…</span>
          </div>
        )}

        {!loading && error && (
          <div className="vv-card p-4 text-center border-danger" role="alert">
            <h3 className="h5 mb-2">We couldn’t load the venues</h3>
            <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>{error}</p>
            <button
              type="button"
              className="vv-btn-primary btn-sm"
              onClick={() => {
                setLoading(true);
                setRetryCount((count) => count + 1);
              }}
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && venues.length === 0 && (
          <div className="vv-card p-5 text-center">
            <h3 className="h4 mb-2">No wedding venues found</h3>
            <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
              Try another city, ceremony date, guest count, or price range.
            </p>
            {searchParams.size > 0 && (
              <button type="button" className="vv-btn-rose" onClick={clearFilters}>
                Clear All Filters
              </button>
            )}
          </div>
        )}

        {!loading && !error && venues.length > 0 && (
          <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-4">
            {venues.map((venue) => (
              <div className="col" key={venue._id}>
                <article className="vv-card vv-card-hover h-100 overflow-hidden d-flex flex-column">
                  <Link to={`/venues/${venue._id}`} className="vv-listing-img-wrap d-block" aria-label={`View ${venue.venueName}`}>
                    <VenueImage src={venue.coverImage} alt={`${venue.venueName} wedding venue`} />
                    <span className="vv-listing-pill">{venue.venueType}</span>
                  </Link>
                  <div className="p-4 d-flex flex-column flex-grow-1">
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <div>
                        <small style={{ color: 'var(--vv-text-muted)' }}>{venue.city}, {venue.state}</small>
                        <h3 className="h5 fw-bold mt-1 mb-0">{venue.venueName}</h3>
                      </div>
                      <div className="text-end flex-shrink-0">
                        <strong className="d-block" style={{ color: 'var(--vv-text)' }}>{formatPrice(venue.startingPrice)}</strong>
                        <small style={{ color: 'var(--vv-text-muted)', fontSize: '0.72rem' }}>{venue.priceType}</small>
                      </div>
                    </div>

                    <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
                      {venue.minimumGuests}–{Math.min(venue.maximumGuests, venue.seatingCapacity)} guests
                    </p>

                    <div className="d-flex flex-wrap gap-1 mb-3">
                      {(venue.facilities || []).slice(0, 3).map((facility) => (
                        <span className="vv-tag" key={facility}>{facility}</span>
                      ))}
                      {(venue.facilities || []).length > 3 && (
                        <span className="vv-tag vv-tag--sky">+{venue.facilities.length - 3} more</span>
                      )}
                    </div>

                    <div className="mt-auto pt-3 border-top d-flex justify-content-between align-items-center gap-2" style={{ borderColor: 'var(--vv-border)' }}>
                      <CompareButton venueId={venue._id} />
                      <Link className="vv-btn-primary btn-sm" to={`/venues/${venue._id}`}>
                        View Venue →
                      </Link>
                    </div>
                  </div>
                </article>
              </div>
            ))}
          </div>
        )}
      </section>
    </UserPublicShell>
  );
}
