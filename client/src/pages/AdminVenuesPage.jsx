import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import VenueImage from '../components/VenueImage';
import { getAdminVenues, moderateVenue } from '../services/venueService';

const filters = ['all', 'pending', 'approved', 'rejected', 'disabled'];

export default function AdminVenuesPage() {
  const [statusFilter, setStatusFilter] = useState('all');
  const [venues, setVenues] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0, disabled: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [working, setWorking] = useState('');

  // Rejection modal state
  const [rejectingVenue, setRejectingVenue] = useState(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  // Legal proof viewer state
  const [viewingProof, setViewingProof] = useState(null);

  const refresh = useCallback(async () => {
    const result = await getAdminVenues(statusFilter === 'all' ? '' : statusFilter);
    setVenues(result.data);
    setStats(result.stats);
  }, [statusFilter]);

  useEffect(() => {
    let active = true;
    getAdminVenues(statusFilter === 'all' ? '' : statusFilter)
      .then((result) => { if (active) { setVenues(result.data); setStats(result.stats); } })
      .catch((apiError) => { if (active) setError(apiError.response?.data?.message || 'Could not load venue moderation.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [statusFilter]);

  const handleApprove = async (venue) => {
    setWorking(venue._id);
    setError('');
    try {
      await moderateVenue(venue._id, 'approved');
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Moderation action failed.');
    } finally {
      setWorking('');
    }
  };

  const openRejectModal = (venue) => {
    setRejectingVenue(venue);
    setRejectionReasonInput('');
  };

  const handleConfirmReject = async () => {
    if (!rejectingVenue) return;
    setWorking(rejectingVenue._id);
    setError('');
    try {
      await moderateVenue(rejectingVenue._id, 'rejected', rejectionReasonInput.trim());
      setRejectingVenue(null);
      setRejectionReasonInput('');
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Rejection action failed.');
    } finally {
      setWorking('');
    }
  };

  const handleDisable = async (venue) => {
    setWorking(venue._id);
    setError('');
    try {
      await moderateVenue(venue._id, 'disabled');
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Disable action failed.');
    } finally {
      setWorking('');
    }
  };

  const changeFilter = (filter) => {
    setLoading(true);
    setError('');
    setStatusFilter(filter);
  };

  return (
    <main className="venue-management-page admin-venue-page">
      <header className="venue-management-heading">
        <div><p className="eyebrow">Platform operations</p><h1>Venue Management</h1><p>Review venue listings and maintain a trusted marketplace.</p></div>
        <Link className="secondary-button" to="/admin/bookings">Venue bookings</Link>
      </header>
      <div className="admin-venue-stats">
        {Object.entries(stats).map(([label, value]) => <div key={label}><span>{label}</span><strong>{loading ? '—' : value}</strong></div>)}
      </div>
      <div className="admin-filter-tabs" role="group" aria-label="Filter venues by approval status">
        {filters.map((filter) => <button type="button" className={statusFilter === filter ? 'active' : ''} key={filter} onClick={() => changeFilter(filter)}>{filter[0].toUpperCase() + filter.slice(1)}</button>)}
      </div>
      {error && <div className="venue-alert error" role="alert">{error}</div>}
      {loading && <div className="venue-state">Loading venue applications…</div>}
      {!loading && !error && venues.length === 0 && <div className="venue-state"><h2>No {statusFilter === 'all' ? '' : `${statusFilter} `}venue listings.</h2><p>New vendor submissions will appear here for review.</p></div>}
      {!loading && venues.length > 0 && (
        <div className="admin-venue-list">
          {venues.map((venue) => (
            <article className="admin-venue-row" key={venue._id}>
              <VenueImage className="admin-venue-image" src={venue.coverImage} alt={`${venue.venueName} venue`} />
              <div className="admin-venue-content">
                <div className="booking-card-topline">
                  <div>
                    <p className="venue-location">{venue.city}, {venue.state} · {venue.venueType}</p>
                    <h2>{venue.venueName}</h2>
                    {venue.tagline && <p className="text-muted small fst-italic mb-1">"{venue.tagline}"</p>}
                  </div>
                  <span className={`moderation-badge ${venue.approvalStatus}`}>{venue.approvalStatus}</span>
                </div>
                <p><strong>Vendor:</strong> {venue.vendor?.businessName || venue.vendor?.name || 'Vendor'} ({venue.vendor?.email || 'No email'})</p>
                <p>
                  <strong>Base Rental:</strong> ₹{Number(venue.baseRentalAmount || venue.startingPrice || 0).toLocaleString('en-IN')} ({venue.priceType || 'Per Day / Per Event'})
                  {' · '}<strong>Est. Year:</strong> {venue.establishmentYear || 'N/A'}
                  {' · '}<strong>Status:</strong> {venue.isActive ? 'Active' : 'Inactive'}
                </p>

                {/* CONFIDENTIAL LEGAL PROOF STATUS BADGE */}
                <div className="d-flex align-items-center gap-2 my-2 p-2 bg-light rounded border">
                  <span className="badge bg-dark">🔒 Confidential</span>
                  <span className="small text-secondary fw-semibold">Legal / Ownership Proof:</span>
                  {venue.legalProof ? (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary py-0 px-2 fw-bold"
                      onClick={() => setViewingProof({ venueName: venue.venueName, proofUrl: venue.legalProof })}
                    >
                      📄 View Ownership Proof (Admin Only)
                    </button>
                  ) : (
                    <span className="text-warning small fw-bold">⚠️ Not submitted by vendor</span>
                  )}
                </div>

                {venue.rejectionReason && (
                  <div style={{ marginTop: '8px', padding: '8px 12px', background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '6px', color: '#991b1b', fontSize: '0.9rem' }}>
                    <strong>Rejection Reason:</strong> {venue.rejectionReason}
                  </div>
                )}

                <details style={{ marginTop: '10px' }}>
                  <summary style={{ cursor: 'pointer', fontWeight: 600, color: '#3b82f6' }}>View full 6-section listing details</summary>
                  <div style={{ marginTop: '10px', fontSize: '0.9rem', color: '#334155', display: 'grid', gap: '8px' }}>
                    {/* SECTION 1: BASIC INFO */}
                    <div className="p-2 border rounded bg-white">
                      <strong className="text-primary d-block mb-1">Section 1: Basic Information</strong>
                      <p className="mb-1"><strong>Type:</strong> {venue.venueType} | <strong>Est. Year:</strong> {venue.establishmentYear || '—'}</p>
                      <p className="mb-0"><strong>Tagline:</strong> {venue.tagline || '—'}</p>
                      <p className="mb-0 text-muted small">{venue.description}</p>
                    </div>

                    {/* SECTION 2: LOCATION & CONTACT */}
                    <div className="p-2 border rounded bg-white">
                      <strong className="text-primary d-block mb-1">Section 2: Location & Contact Details</strong>
                      <p className="mb-1"><strong>Address:</strong> {venue.address}, {venue.area || ''}, {venue.city} - {venue.pincode || '—'}</p>
                      {venue.googleMapsLink && (
                        <p className="mb-1">
                          <strong>Maps Link:</strong>{' '}
                          <a href={venue.googleMapsLink} target="_blank" rel="noopener noreferrer" className="text-decoration-underline text-primary">
                            Open in Google Maps ↗
                          </a>
                        </p>
                      )}
                      <p className="mb-0">
                        <strong>Primary Contact:</strong> {venue.primaryContactName || '—'} | <strong>Phone:</strong> {venue.contactPhone || '—'} | <strong>WhatsApp:</strong> {venue.whatsappNumber || '—'} | <strong>Email:</strong> {venue.contactEmail || '—'}
                      </p>
                    </div>

                    {/* SECTION 3: CAPACITY & INFRASTRUCTURE */}
                    <div className="p-2 border rounded bg-white">
                      <strong className="text-primary d-block mb-1">Section 3: Capacity & Infrastructure</strong>
                      <p className="mb-1">
                        <strong>Floating Crowd Capacity:</strong> {venue.floatingCapacity || '—'} | <strong>Dining Seating Capacity:</strong> {venue.diningSeatingCapacity || venue.seatingCapacity || '—'}
                      </p>
                      <p className="mb-1">
                        <strong>Available Spaces:</strong> {(venue.availableSpaces || []).join(', ') || '—'}
                      </p>
                      <p className="mb-0">
                        <strong>Parking:</strong> Cars: {venue.parking?.carCapacity ?? venue.parkingCapacity ?? 0}, Bikes: {venue.parking?.bikeCapacity ?? 0}, Valet: {venue.parking?.valetService || 'Not Available'}
                      </p>
                    </div>

                    {/* SECTION 4: PRICING & FINANCIAL POLICIES */}
                    <div className="p-2 border rounded bg-white">
                      <strong className="text-primary d-block mb-1">Section 4: Pricing & Financial Policies</strong>
                      <p className="mb-1">
                        <strong>Pricing Type:</strong> {venue.priceType || 'Per Day / Per Event'} | <strong>Base Rental:</strong> ₹{Number(venue.baseRentalAmount || venue.startingPrice || 0).toLocaleString('en-IN')}
                      </p>
                      <p className="mb-1">
                        <strong>GST Applicable:</strong> {venue.gstApplicable?.applicable ? `Yes (${venue.gstApplicable.percentage}%)` : 'No'} | <strong>Advance Booking:</strong> {venue.advancePaymentPercentage || '30%'}
                      </p>
                      <p className="mb-0 text-muted small"><strong>Cancellation Policy:</strong> {venue.cancellationPolicy || 'Standard platform rules apply.'}</p>
                    </div>

                    {/* SECTION 5: AMENITIES & RULES */}
                    <div className="p-2 border rounded bg-white">
                      <strong className="text-primary d-block mb-1">Section 5: Amenities, Rules & Restrictions</strong>
                      <p className="mb-1">
                        <strong>Complimentary Rooms:</strong> Bridal AC Rooms: {venue.complimentaryRooms?.bridalAcRooms ?? 1}, Guest Rooms: {venue.complimentaryRooms?.guestRooms ?? 2}
                      </p>
                      <p className="mb-1">
                        <strong>Catering Policy:</strong> {venue.cateringPolicy || 'In-House Only'} | <strong>Decoration Policy:</strong> {venue.decorationPolicy || 'Panel Decorators Only'} | <strong>DJ Policy:</strong> {venue.djPolicy?.policy || 'Permitted'} ({venue.djPolicy?.timingLimit || '10:00 PM'})
                      </p>
                      <div className="venue-facility-tags" style={{ marginTop: '4px' }}>
                        {venue.generalAmenities?.powerBackup247 && <span>⚡ 24/7 Power Backup</span>}
                        {venue.generalAmenities?.centralAc && <span>❄️ Central AC</span>}
                        {venue.generalAmenities?.changingRoomsWithLockers && <span>🚪 Lockers & Changing</span>}
                        {venue.generalAmenities?.wheelchairAccessible && <span>♿ Wheelchair Accessible</span>}
                        {venue.generalAmenities?.securityCctv && <span>📹 CCTV Security</span>}
                      </div>
                    </div>

                    {/* SECTION 6: MEDIA & TOUR */}
                    <div className="p-2 border rounded bg-white">
                      <strong className="text-primary d-block mb-1">Section 6: Media Gallery & Virtual Tour</strong>
                      {venue.venueVideo && (
                        <p className="mb-1">
                          <strong>360 Tour / Video:</strong>{' '}
                          <a href={venue.venueVideo} target="_blank" rel="noopener noreferrer" className="text-primary text-decoration-underline">
                            Watch Virtual Tour ↗
                          </a>
                        </p>
                      )}
                      <p className="mb-1"><strong>Gallery Photos:</strong> {venue.gallery?.length || 0} images uploaded</p>
                      {venue.gallery?.length > 0 && (
                        <div className="d-flex gap-2 overflow-auto py-1">
                          {venue.gallery.map((img, idx) => (
                            <img key={idx} src={img} alt="Gallery thumb" className="rounded" style={{ width: '60px', height: '45px', objectFit: 'cover' }} />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </details>
                <div className="admin-venue-actions" style={{ marginTop: '12px' }}>
                  {venue.approvalStatus !== 'approved' && <button type="button" disabled={working === venue._id} onClick={() => handleApprove(venue)}>{venue.approvalStatus === 'disabled' ? 'Enable' : 'Approve'}</button>}
                  {venue.approvalStatus === 'pending' && <button type="button" className="reject-button" disabled={working === venue._id} onClick={() => openRejectModal(venue)}>Reject</button>}
                  {venue.approvalStatus === 'approved' && <button type="button" className="reject-button" disabled={working === venue._id} onClick={() => handleDisable(venue)}>Disable</button>}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* CONFIDENTIAL LEGAL PROOF VIEWER MODAL */}
      {viewingProof && (
        <div className="modal-overlay position-fixed top-0 start-0 w-100 h-100 bg-dark bg-opacity-75 d-flex align-items-center justify-content-center p-3" style={{ zIndex: 1100 }}>
          <div className="card shadow-lg border-0 rounded-3 p-4 bg-white" style={{ maxWidth: '680px', width: '95%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
              <div>
                <h3 className="h5 fw-bold text-dark mb-0">🔒 Legal & Ownership Verification Proof</h3>
                <small className="text-muted">Venue: <strong>{viewingProof.venueName}</strong> (Admin eyes only)</small>
              </div>
              <button type="button" className="btn-close" onClick={() => setViewingProof(null)}></button>
            </div>

            <div className="alert alert-warning py-2 px-3 small d-flex align-items-center gap-2 mb-3">
              <span>⚠️</span>
              <span>
                <strong>Confidential Document:</strong> This proof is permanently hidden from couples/public endpoints and accessible only during admin moderation.
              </span>
            </div>

            <div className="text-center p-3 bg-light rounded border mb-3">
              <img
                src={viewingProof.proofUrl}
                alt="Legal / Ownership Proof"
                className="img-fluid rounded shadow-sm"
                style={{ maxHeight: '450px', objectFit: 'contain' }}
              />
            </div>

            <div className="d-flex justify-content-between align-items-center pt-2 border-top">
              <a
                href={viewingProof.proofUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline-secondary btn-sm"
              >
                Open in Full Window ↗
              </a>
              <button
                type="button"
                className="btn btn-primary btn-sm px-4 fw-bold"
                onClick={() => setViewingProof(null)}
              >
                Close Proof Viewer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REJECTION REASON MODAL */}
      {rejectingVenue && (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyCenter: 'center', zIndex: 1000 }}>
          <div style={{ background: '#fff', padding: '24px', borderRadius: '10px', maxWidth: '480px', width: '90%', margin: 'auto' }}>
            <h3 style={{ marginTop: 0, color: '#0f172a' }}>Reject Venue Listing</h3>
            <p style={{ color: '#475569', fontSize: '0.95rem' }}>
              Please provide a reason for rejecting <strong>{rejectingVenue.venueName}</strong>. This will be shown to the vendor.
            </p>
            <textarea
              rows="4"
              style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.95rem', boxSizing: 'border-box' }}
              placeholder="Enter rejection reason (e.g. Invalid documents, incomplete description, etc.)"
              value={rejectionReasonInput}
              onChange={(e) => setRejectionReasonInput(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '16px' }}>
              <button type="button" className="secondary-button" onClick={() => setRejectingVenue(null)}>Cancel</button>
              <button type="button" className="reject-button" disabled={working === rejectingVenue._id} onClick={handleConfirmReject}>Confirm Rejection</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
