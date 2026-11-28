import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import UserPublicShell from '../components/user/UserPublicShell';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import VenueImage from '../components/VenueImage';
import { useVenueComparison } from '../context/useVenueComparison';
import { getVenue } from '../services/venueService';

const formatPrice = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);

const facilityRows = [
  ['Parking', 'Parking'],
  ['Rooms', 'Rooms'],
  ['Air conditioning', 'AC'],
  ['Catering', 'Catering'],
  ['Kitchen', 'Kitchen'],
  ['Decoration allowed', 'Decoration Allowed'],
  ['DJ allowed', 'DJ Allowed'],
  ['Bridal room', 'Bridal Room'],
  ['Groom room', 'Groom Room'],
  ['Power backup', 'Power Backup'],
];

export default function VenueComparePage() {
  const { venueIds, removeVenue, clearVenues } = useVenueComparison();
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      setError('');
      if (venueIds.length === 0) {
        setVenues([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const items = await Promise.all(venueIds.map((id) => getVenue(id)));
        if (active) setVenues(items);
      } catch (apiError) {
        if (active) setError(apiError.response?.data?.message || 'Selected venue details could not be loaded.');
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [venueIds]);

  const renderValue = (value) => (value === undefined || value === null || value === '' ? 'Not listed' : value);

  return (
    <UserPublicShell>
      <WedoraPageBanner
        theme="location"
        tone="duo"
        image="/images/indian-sangeet-evening.jpg"
        imageAlt="Indian wedding venue comparison"
        kicker="Side-by-Side Comparison"
        title="Compare Wedding Venues"
        subtitle="Review capacity, pricing, rooms, and facilities across up to three venues."
        actions={
          <>
            <Link className="vv-btn-outline btn-sm" to="/venues">Browse Venues</Link>
            {venues.length > 0 && (
              <button className="vv-btn-rose btn-sm" type="button" onClick={clearVenues}>Clear All</button>
            )}
          </>
        }
      />

      <div className="container py-2 pb-5">
        {error && <div className="alert alert-danger small" role="alert">{error}</div>}
        {loading && <div className="vv-card p-5 text-center" style={{ color: 'var(--vv-text-muted)' }}>Loading selected venues…</div>}

        {!loading && venues.length === 0 && !error && (
          <div className="vv-card p-5 text-center">
            <h2 className="h4 mb-2">No venues selected yet</h2>
            <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
              Click &ldquo;+ Compare&rdquo; on up to three venues in the marketplace to review them side by side.
            </p>
            <Link className="vv-btn-primary" to="/venues">Explore Venues</Link>
          </div>
        )}

        {!loading && venues.length > 0 && (
          <div className="vv-card overflow-hidden">
            <div className="table-responsive" role="region" aria-label="Venue comparison" tabIndex="0">
              <table className="table align-middle mb-0">
                <thead>
                  <tr>
                    <th scope="col" style={{ minWidth: '180px' }}>Venue Details</th>
                    {venues.map((venue) => (
                      <th scope="col" key={venue._id} style={{ minWidth: '230px' }}>
                        <div className="py-2">
                          <VenueImage
                            src={venue.coverImage}
                            alt={`${venue.venueName} cover`}
                            style={{ width: '100%', height: '130px', objectFit: 'cover', borderRadius: '8px' }}
                          />
                          <strong className="d-block mt-2" style={{ fontFamily: 'var(--vv-font-display)' }}>
                            {venue.venueName}
                          </strong>
                          <div className="d-flex gap-2 mt-2">
                            <Link to={`/venues/${venue._id}`} className="vv-btn-primary btn-sm py-1 px-2" style={{ fontSize: '0.78rem' }}>
                              View
                            </Link>
                            <button type="button" className="vv-btn-outline btn-sm py-1 px-2" style={{ fontSize: '0.78rem' }} onClick={() => removeVenue(venue._id)}>
                              Remove
                            </button>
                          </div>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['Venue Type', (venue) => venue.venueType],
                    ['Location', (venue) => [venue.location, venue.city, venue.state].filter(Boolean).join(', ')],
                    ['Starting Price', (venue) => `${formatPrice(venue.startingPrice)} · ${venue.priceType}`],
                    ['Minimum Guests', (venue) => venue.minimumGuests],
                    ['Maximum Guests', (venue) => venue.maximumGuests],
                    ['Seating Capacity', (venue) => venue.seatingCapacity],
                    ['Parking Capacity', (venue) => venue.parkingCapacity],
                  ].map(([label, getValue]) => (
                    <tr key={label}>
                      <th scope="row" className="small">{label}</th>
                      {venues.map((venue) => (
                        <td key={venue._id} className="small">{renderValue(getValue(venue))}</td>
                      ))}
                    </tr>
                  ))}
                  {facilityRows.map(([label, facility]) => (
                    <tr key={facility}>
                      <th scope="row" className="small">{label}</th>
                      {venues.map((venue) => {
                        const included = (venue.facilities || []).includes(facility);
                        return (
                          <td key={venue._id} className="small">
                            <span className={`vv-status-badge ${included ? 'vv-status-approved' : 'vv-status-rejected'}`}>
                              {included ? 'Included' : 'Not listed'}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </UserPublicShell>
  );
}
