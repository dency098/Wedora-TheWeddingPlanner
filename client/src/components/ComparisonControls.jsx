import { Link } from 'react-router-dom';
import { useState } from 'react';
import { useVenueComparison } from '../context/useVenueComparison';

export function CompareButton({ venueId }) {
  const { venueIds, addVenue, removeVenue } = useVenueComparison();
  const [message, setMessage] = useState('');
  const selected = venueIds.includes(venueId);

  const toggle = () => {
    if (selected) {
      removeVenue(venueId);
      setMessage('');
      return;
    }
    const result = addVenue(venueId);
    setMessage(result.reason === 'limit-reached' ? 'You can compare up to three venues.' : '');
  };

  return (
    <span className="d-inline-flex flex-column align-items-start gap-1">
      <button
        className={selected ? 'vv-btn-rose btn-sm' : 'vv-btn-outline btn-sm'}
        type="button"
        aria-pressed={selected}
        onClick={toggle}
        style={{ fontSize: '0.82rem', padding: '0.38rem 0.85rem' }}
      >
        {selected ? '✓ In Compare' : '+ Compare'}
      </button>
      {message && (
        <small className="text-danger" role="status" style={{ fontSize: '0.74rem' }}>
          {message}
        </small>
      )}
    </span>
  );
}

export default function ComparisonTray() {
  const { venueIds, clearVenues } = useVenueComparison();
  if (!venueIds.length) return null;

  return (
    <aside className="vv-compare-tray" aria-label="Venue comparison selection">
      <div>
        <strong className="d-block" style={{ fontSize: '0.9rem', color: 'var(--vv-text)' }}>
          Compare Venues ({venueIds.length}/3)
        </strong>
        <span className="small" style={{ color: 'var(--vv-text-muted)' }}>
          {venueIds.length === 1 ? 'Select up to 2 more spaces' : 'Ready to compare side by side'}
        </span>
      </div>
      <div className="d-flex align-items-center gap-2">
        <Link className="vv-btn-primary btn-sm" to="/venues/compare">
          Compare Now
        </Link>
        <button className="vv-btn-outline btn-sm" type="button" onClick={clearVenues}>
          Clear
        </button>
      </div>
    </aside>
  );
}
