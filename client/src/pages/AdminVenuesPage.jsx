import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import VenueImage from '../components/VenueImage';
import { getAdminVenues, moderateVenue } from '../services/venueService';
import FeatherIcon from '../components/adminkit/FeatherIcon';
import AdminStatusBadge from '../components/admin/AdminStatusBadge';
import {
  AdminEmptyState,
  AdminFeedbackBanner,
  AdminLoadingState,
  AdminModal,
} from '../components/admin/AdminPageStates';
import {
  formatDate,
  formatINR,
  formatList,
  formatText,
} from '../components/admin/adminFormatters';

const FILTERS = ['all', 'pending', 'approved', 'rejected', 'disabled'];

export default function AdminVenuesPage() {
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [venues, setVenues] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0, disabled: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState('');

  // Modal states
  const [inspectingVenue, setInspectingVenue] = useState(null);
  const [rejectingVenue, setRejectingVenue] = useState(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [disablingVenue, setDisablingVenue] = useState(null);
  const [viewingProof, setViewingProof] = useState(null);

  const refresh = useCallback(async () => {
    const result = await getAdminVenues(statusFilter === 'all' ? '' : statusFilter);
    setVenues(result.data || []);
    if (result.stats) setStats(result.stats);
  }, [statusFilter]);

  useEffect(() => {
    let active = true;
    getAdminVenues(statusFilter === 'all' ? '' : statusFilter)
      .then((result) => {
        if (active) {
          setVenues(result.data || []);
          if (result.stats) setStats(result.stats);
        }
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'Could not load venue listings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  const filteredVenues = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return venues;
    return venues.filter(
      (v) =>
        v.venueName?.toLowerCase().includes(q) ||
        v.city?.toLowerCase().includes(q) ||
        v.state?.toLowerCase().includes(q) ||
        v.venueType?.toLowerCase().includes(q) ||
        v.vendor?.businessName?.toLowerCase().includes(q) ||
        v.vendor?.name?.toLowerCase().includes(q) ||
        v.vendor?.email?.toLowerCase().includes(q)
    );
  }, [venues, search]);

  const handleApprove = async (venue) => {
    setWorking(venue._id);
    setError('');
    setNotice('');
    try {
      await moderateVenue(venue._id, 'approved');
      setNotice(`"${venue.venueName}" approved and published to the marketplace.`);
      setInspectingVenue(null);
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not approve venue.');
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
    setNotice('');
    try {
      await moderateVenue(rejectingVenue._id, 'rejected', rejectionReasonInput.trim());
      setNotice(`"${rejectingVenue.venueName}" rejected with vendor feedback.`);
      setRejectingVenue(null);
      setInspectingVenue(null);
      setRejectionReasonInput('');
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Rejection action failed.');
    } finally {
      setWorking('');
    }
  };

  const handleConfirmDisable = async () => {
    if (!disablingVenue) return;
    setWorking(disablingVenue._id);
    setError('');
    setNotice('');
    try {
      await moderateVenue(disablingVenue._id, 'disabled');
      setNotice(`"${disablingVenue.venueName}" has been disabled and hidden from public listings.`);
      setDisablingVenue(null);
      setInspectingVenue(null);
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

  const buildAmenitiesList = (venue) => {
    const items = [...(Array.isArray(venue.facilities) ? venue.facilities : [])];
    if (venue.generalAmenities?.powerBackup247) items.push('24/7 Power Backup');
    if (venue.generalAmenities?.centralAc) items.push('Central AC');
    if (venue.generalAmenities?.changingRoomsWithLockers) items.push('Changing Rooms with Lockers');
    if (venue.generalAmenities?.wheelchairAccessible) items.push('Wheelchair Accessible');
    if (venue.generalAmenities?.securityCctv) items.push('CCTV Security');
    return Array.from(new Set(items));
  };

  return (
    <main className="venue-management-page admin-venue-page">
      <header className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">
            <FeatherIcon name="map-pin" size={13} />
            Service Moderation
          </span>
          <h1 className="admin-page-title">Wedding Venues</h1>
          <p className="admin-page-subtitle">
            Review venue submissions, inspect capacities, facilities, and ownership proofs, and manage marketplace approvals.
          </p>
        </div>
        <div className="admin-page-actions">
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={() => {
              setLoading(true);
              refresh().finally(() => setLoading(false));
            }}
            disabled={loading}
          >
            <FeatherIcon name="refresh-cw" size={15} />
            <span>Refresh</span>
          </button>
          <Link className="admin-btn admin-btn-primary" to="/admin/bookings">
            <FeatherIcon name="calendar" size={15} />
            <span>View Bookings</span>
          </Link>
        </div>
      </header>

      {/* Summary KPIs */}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div>
            <div className="admin-kpi-label">Total Venues</div>
            <div className="admin-kpi-value">{loading ? '—' : stats.total}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="map-pin" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-amber">
          <div>
            <div className="admin-kpi-label">Pending Review</div>
            <div className="admin-kpi-value">{loading ? '—' : stats.pending}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="clock" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-green">
          <div>
            <div className="admin-kpi-label">Approved</div>
            <div className="admin-kpi-value">{loading ? '—' : stats.approved}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="check-circle" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-red">
          <div>
            <div className="admin-kpi-label">Rejected</div>
            <div className="admin-kpi-value">{loading ? '—' : stats.rejected}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="x-circle" size={18} /></div>
        </div>
        <div className="admin-kpi-card">
          <div>
            <div className="admin-kpi-label">Disabled</div>
            <div className="admin-kpi-value">{loading ? '—' : stats.disabled}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="slash" size={18} /></div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="admin-toolbar">
        <div className="admin-segmented-tabs" role="group" aria-label="Filter venues by approval status">
          {FILTERS.map((filter) => {
            const count = filter === 'all' ? stats.total : stats[filter];
            return (
              <button
                type="button"
                className={`admin-segmented-tab ${statusFilter === filter ? 'active' : ''}`}
                key={filter}
                onClick={() => changeFilter(filter)}
              >
                <span>{filter[0].toUpperCase() + filter.slice(1)}</span>
                <span className="admin-tab-count">{count ?? 0}</span>
              </button>
            );
          })}
        </div>

        <div className="admin-toolbar-right">
          <div className="admin-search-input-wrap">
            <FeatherIcon name="search" size={15} />
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder="Search venue, city, type, or vendor…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      <AdminFeedbackBanner type="error" message={error} onDismiss={() => setError('')} />
      <AdminFeedbackBanner type="success" message={notice} onDismiss={() => setNotice('')} />

      {loading && <AdminLoadingState message="Loading venue listings…" />}

      {!loading && !error && filteredVenues.length === 0 && (
        <AdminEmptyState
          icon="map-pin"
          title={`No ${statusFilter === 'all' ? '' : `${statusFilter} `}venue listings found`}
          description={
            search
              ? 'No venues match your current search term. Try clearing the search box.'
              : 'Submitted vendor venues for this status will appear here.'
          }
          action={
            (search || statusFilter !== 'all') && (
              <button
                type="button"
                className="admin-btn admin-btn-secondary admin-btn-sm"
                onClick={() => {
                  setSearch('');
                  if (statusFilter !== 'all') changeFilter('all');
                }}
              >
                Show All Venues
              </button>
            )
          }
        />
      )}

      {!loading && filteredVenues.length > 0 && (
        <div className="admin-entity-list">
          {filteredVenues.map((venue) => {
            const startingAmount = venue.baseRentalAmount ?? venue.startingPrice;
            const isBusy = working === venue._id;

            return (
              <article className="admin-entity-card" key={venue._id}>
                <div className="admin-entity-layout">
                  <VenueImage className="admin-entity-thumb" src={venue.coverImage} alt={`${venue.venueName} venue`} />

                  <div className="min-w-0">
                    <div className="admin-entity-head">
                      <div className="min-w-0">
                        <div className="admin-entity-subline mb-1">
                          <span className="admin-tag-chip">{formatText(venue.venueType, 'Venue')}</span>
                          <span className="d-inline-flex align-items-center gap-1">
                            <FeatherIcon name="map-pin" size={12} />
                            {formatText(venue.city)}{venue.state ? `, ${venue.state}` : ''}
                          </span>
                          <span className="d-inline-flex align-items-center gap-1">
                            <FeatherIcon name="calendar" size={12} />
                            Submitted {formatDate(venue.createdAt)}
                          </span>
                        </div>
                        <h2 className="admin-entity-title">{venue.venueName}</h2>
                        {venue.tagline && <div className="small text-muted">{venue.tagline}</div>}
                      </div>

                      <div className="d-flex flex-column align-items-end gap-1 flex-shrink-0">
                        <AdminStatusBadge status={venue.approvalStatus} />
                        <span className="small text-muted">
                          {venue.isActive ? 'Live on marketplace' : 'Hidden from public'}
                        </span>
                      </div>
                    </div>

                    {/* Key Metrics Grid */}
                    <div className="admin-meta-grid">
                      <div>
                        <span className="admin-meta-item-label">Vendor</span>
                        <span className="admin-meta-item-value">
                          {formatText(venue.vendor?.businessName || venue.vendor?.name)}
                        </span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Starting Price</span>
                        <span className="admin-meta-item-value">
                          {formatINR(startingAmount)}
                          {venue.priceType ? ` · ${venue.priceType}` : ''}
                        </span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Guest Capacity</span>
                        <span className="admin-meta-item-value">
                          {venue.minimumGuests || venue.maximumGuests
                            ? `${venue.minimumGuests ?? 0}–${venue.maximumGuests ?? 0} guests`
                            : 'Not provided'}
                        </span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Available Spaces</span>
                        <span className="admin-meta-item-value">
                          {formatList(venue.availableSpaces, 'Not specified')}
                        </span>
                      </div>
                    </div>

                    {/* Legal Proof Callout */}
                    <div className={`admin-callout ${venue.legalProof ? 'admin-callout-info' : 'admin-callout-warning'}`}>
                      <div className="d-flex align-items-center gap-2">
                        <FeatherIcon name="shield" size={15} />
                        <span>
                          <strong>Ownership / Legal Proof:</strong>{' '}
                          {venue.legalProof ? 'Document uploaded (Confidential)' : 'Not submitted by vendor'}
                        </span>
                      </div>
                      {venue.legalProof && (
                        <button
                          type="button"
                          className="admin-btn admin-btn-secondary admin-btn-sm"
                          onClick={() => setViewingProof({ venueName: venue.venueName, proofUrl: venue.legalProof })}
                        >
                          <FeatherIcon name="eye" size={13} />
                          <span>View Legal Proof</span>
                        </button>
                      )}
                    </div>

                    {venue.rejectionReason && (
                      <div className="admin-callout admin-callout-danger">
                        <span>
                          <strong>Rejection Reason:</strong> {venue.rejectionReason}
                        </span>
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="admin-entity-actions">
                      <button
                        type="button"
                        className="admin-btn admin-btn-view admin-btn-sm"
                        onClick={() => setInspectingVenue(venue)}
                      >
                        <FeatherIcon name="eye" size={14} />
                        <span>View Full Details</span>
                      </button>

                      <div className="d-flex flex-wrap gap-2">
                        {venue.approvalStatus !== 'approved' && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-approve admin-btn-sm"
                            disabled={isBusy}
                            onClick={() => handleApprove(venue)}
                          >
                            <FeatherIcon name="check-circle" size={14} />
                            <span>
                              {isBusy
                                ? 'Approving…'
                                : venue.approvalStatus === 'disabled'
                                ? 'Enable Listing'
                                : 'Approve Venue'}
                            </span>
                          </button>
                        )}
                        {venue.approvalStatus === 'pending' && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-reject admin-btn-sm"
                            disabled={isBusy}
                            onClick={() => openRejectModal(venue)}
                          >
                            <FeatherIcon name="x-circle" size={14} />
                            <span>Reject</span>
                          </button>
                        )}
                        {venue.approvalStatus === 'approved' && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-danger-outline admin-btn-sm"
                            disabled={isBusy}
                            onClick={() => setDisablingVenue(venue)}
                          >
                            <FeatherIcon name="slash" size={14} />
                            <span>Disable Listing</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* FULL VENUE DETAILS & APPROVAL MODAL */}
      {inspectingVenue && (
        <AdminModal
          title={inspectingVenue.venueName}
          subtitle={`${formatText(inspectingVenue.venueType)} · Submitted ${formatDate(inspectingVenue.createdAt)}`}
          size="xl"
          onClose={() => setInspectingVenue(null)}
          footer={
            <>
              <button
                type="button"
                className="admin-btn admin-btn-cancel"
                onClick={() => setInspectingVenue(null)}
              >
                Close
              </button>
              {inspectingVenue.approvalStatus === 'pending' && (
                <button
                  type="button"
                  className="admin-btn admin-btn-reject"
                  disabled={working === inspectingVenue._id}
                  onClick={() => openRejectModal(inspectingVenue)}
                >
                  <FeatherIcon name="x-circle" size={15} />
                  <span>Reject Venue</span>
                </button>
              )}
              {inspectingVenue.approvalStatus === 'approved' && (
                <button
                  type="button"
                  className="admin-btn admin-btn-danger-outline"
                  disabled={working === inspectingVenue._id}
                  onClick={() => setDisablingVenue(inspectingVenue)}
                >
                  <FeatherIcon name="slash" size={15} />
                  <span>Disable Listing</span>
                </button>
              )}
              {inspectingVenue.approvalStatus !== 'approved' && (
                <button
                  type="button"
                  className="admin-btn admin-btn-approve"
                  disabled={working === inspectingVenue._id}
                  onClick={() => handleApprove(inspectingVenue)}
                >
                  <FeatherIcon name="check-circle" size={15} />
                  <span>
                    {working === inspectingVenue._id
                      ? 'Approving…'
                      : inspectingVenue.approvalStatus === 'disabled'
                      ? 'Enable Listing'
                      : 'Approve Venue'}
                  </span>
                </button>
              )}
            </>
          }
        >
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <AdminStatusBadge status={inspectingVenue.approvalStatus} />
            <span className="small text-muted">
              {inspectingVenue.establishmentYear ? `Established ${inspectingVenue.establishmentYear} · ` : ''}
              {inspectingVenue.isActive ? 'Active on marketplace' : 'Inactive'}
            </span>
          </div>

          <div className="admin-section-box">
            <div className="admin-section-box-title">
              <FeatherIcon name="info" size={14} />
              Venue Overview &amp; Description
            </div>
            <p className="small text-dark mb-0" style={{ whiteSpace: 'pre-line', lineHeight: 1.55 }}>
              {formatText(inspectingVenue.description, 'No description provided.')}
            </p>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-md-6">
              <div className="admin-section-box h-100 mb-0">
                <div className="admin-section-box-title">
                  <FeatherIcon name="briefcase" size={14} />
                  Vendor &amp; Contact Information
                </div>
                <div className="d-flex flex-column gap-1 small">
                  <div><strong>Vendor Account:</strong> {formatText(inspectingVenue.vendor?.businessName || inspectingVenue.vendor?.name)}</div>
                  <div className="text-muted">{formatText(inspectingVenue.vendor?.email)}</div>
                  {inspectingVenue.vendor?.phone && <div className="text-muted">{inspectingVenue.vendor.phone}</div>}
                  <hr className="my-2" />
                  <div><strong>Primary Contact:</strong> {formatText(inspectingVenue.primaryContactName)}</div>
                  <div><strong>Phone:</strong> {formatText(inspectingVenue.contactPhone)}</div>
                  <div><strong>WhatsApp:</strong> {formatText(inspectingVenue.whatsappNumber)}</div>
                  <div><strong>Contact Email:</strong> {formatText(inspectingVenue.contactEmail)}</div>
                </div>
              </div>
            </div>

            <div className="col-md-6">
              <div className="admin-section-box h-100 mb-0">
                <div className="admin-section-box-title">
                  <FeatherIcon name="map-pin" size={14} />
                  Address &amp; Location
                </div>
                <div className="d-flex flex-column gap-1 small">
                  <div><strong>Address:</strong> {formatText(inspectingVenue.address)}</div>
                  <div>
                    <strong>Area / City / State:</strong>{' '}
                    {[inspectingVenue.area, inspectingVenue.city, inspectingVenue.state].filter(Boolean).join(', ') || 'Not provided'}
                  </div>
                  <div><strong>Pincode:</strong> {formatText(inspectingVenue.pincode)}</div>
                  {inspectingVenue.landmark && <div><strong>Landmark:</strong> {inspectingVenue.landmark}</div>}
                  {inspectingVenue.googleMapsLink && (
                    <div className="mt-1">
                      <a
                        href={inspectingVenue.googleMapsLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="admin-btn admin-btn-secondary admin-btn-sm"
                      >
                        <FeatherIcon name="external-link" size={13} />
                        <span>Open Google Maps</span>
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="admin-section-box">
            <div className="admin-section-box-title">
              <FeatherIcon name="users" size={14} />
              Capacity, Spaces &amp; Pricing
            </div>
            <div className="admin-kv-grid small">
              <div>
                <span className="admin-kv-label">Guest Capacity Range</span>
                <span className="admin-kv-value">
                  {inspectingVenue.minimumGuests ?? 0} – {inspectingVenue.maximumGuests ?? 0} guests
                </span>
              </div>
              <div>
                <span className="admin-kv-label">Seating / Floating Capacity</span>
                <span className="admin-kv-value">
                  {inspectingVenue.diningSeatingCapacity || inspectingVenue.seatingCapacity || '—'} seating
                  {inspectingVenue.floatingCapacity ? ` · ${inspectingVenue.floatingCapacity} floating` : ''}
                </span>
              </div>
              <div>
                <span className="admin-kv-label">Starting / Base Price</span>
                <span className="admin-kv-value">
                  {formatINR(inspectingVenue.baseRentalAmount ?? inspectingVenue.startingPrice)} ({formatText(inspectingVenue.priceType, 'Per Event')})
                </span>
              </div>
              <div>
                <span className="admin-kv-label">GST &amp; Advance Policy</span>
                <span className="admin-kv-value">
                  GST: {inspectingVenue.gstApplicable?.applicable ? `${inspectingVenue.gstApplicable.percentage}%` : 'Not applicable'} · Advance: {formatText(inspectingVenue.advancePaymentPercentage, '30%')}
                </span>
              </div>
              <div>
                <span className="admin-kv-label">Available Spaces</span>
                <span className="admin-kv-value">{formatList(inspectingVenue.availableSpaces, 'Not specified')}</span>
              </div>
              <div>
                <span className="admin-kv-label">Parking &amp; Rooms</span>
                <span className="admin-kv-value">
                  Cars: {inspectingVenue.parking?.carCapacity ?? inspectingVenue.parkingCapacity ?? 0}, Bikes: {inspectingVenue.parking?.bikeCapacity ?? 0}, Valet: {inspectingVenue.parking?.valetService || 'Not Available'} · Bridal Rooms: {inspectingVenue.complimentaryRooms?.bridalAcRooms ?? 0}, Guest Rooms: {inspectingVenue.complimentaryRooms?.guestRooms ?? 0}
                </span>
              </div>
            </div>
          </div>

          <div className="admin-section-box">
            <div className="admin-section-box-title">
              <FeatherIcon name="layers" size={14} />
              Facilities &amp; Policies
            </div>
            {buildAmenitiesList(inspectingVenue).length > 0 ? (
              <div className="admin-tag-list mb-2">
                {buildAmenitiesList(inspectingVenue).map((item) => (
                  <span key={item} className="admin-tag-chip">{item}</span>
                ))}
              </div>
            ) : (
              <p className="small text-muted mb-2">No facilities listed.</p>
            )}
            <div className="small d-flex flex-column gap-1">
              <div><strong>Catering Policy:</strong> {formatText(inspectingVenue.cateringPolicy)}</div>
              <div><strong>Decoration Policy:</strong> {formatText(inspectingVenue.decorationPolicy)}</div>
              <div>
                <strong>DJ Policy:</strong> {formatText(inspectingVenue.djPolicy?.policy)}
                {inspectingVenue.djPolicy?.timingLimit ? ` (Until ${inspectingVenue.djPolicy.timingLimit})` : ''}
              </div>
              {inspectingVenue.cancellationPolicy && (
                <div><strong>Cancellation Policy:</strong> {inspectingVenue.cancellationPolicy}</div>
              )}
            </div>
          </div>

          {/* Images & Legal Proof */}
          <div className="admin-section-box mb-0">
            <div className="admin-section-box-title">
              <FeatherIcon name="image" size={14} />
              Images &amp; Verification Documents
            </div>
            <div className="admin-gallery-grid mb-3">
              {inspectingVenue.coverImage && (
                <a href={inspectingVenue.coverImage} target="_blank" rel="noopener noreferrer" title="Open cover photo">
                  <img src={inspectingVenue.coverImage} alt="Venue cover" className="admin-gallery-thumb" />
                </a>
              )}
              {(inspectingVenue.gallery || []).map((img, idx) => (
                <a key={idx} href={img} target="_blank" rel="noopener noreferrer" title={`Open gallery image ${idx + 1}`}>
                  <img src={img} alt={`Venue gallery ${idx + 1}`} className="admin-gallery-thumb" />
                </a>
              ))}
            </div>
            <div className="d-flex flex-wrap gap-2">
              {inspectingVenue.legalProof && (
                <button
                  type="button"
                  className="admin-btn admin-btn-secondary admin-btn-sm"
                  onClick={() => setViewingProof({ venueName: inspectingVenue.venueName, proofUrl: inspectingVenue.legalProof })}
                >
                  <FeatherIcon name="shield" size={14} />
                  <span>Inspect Legal Proof</span>
                </button>
              )}
              {inspectingVenue.venueVideo && (
                <a
                  href={inspectingVenue.venueVideo}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="admin-btn admin-btn-secondary admin-btn-sm"
                >
                  <FeatherIcon name="external-link" size={14} />
                  <span>Open Virtual Tour / Video</span>
                </a>
              )}
            </div>
          </div>
        </AdminModal>
      )}

      {/* CONFIDENTIAL LEGAL PROOF VIEWER MODAL */}
      {viewingProof && (
        <AdminModal
          title="Legal & Ownership Verification Proof"
          subtitle={`Venue: ${viewingProof.venueName} · Admin confidential review`}
          size="lg"
          onClose={() => setViewingProof(null)}
          footer={
            <>
              <a
                href={viewingProof.proofUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="admin-btn admin-btn-secondary"
              >
                <FeatherIcon name="external-link" size={14} />
                <span>Open in New Tab</span>
              </a>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => setViewingProof(null)}>
                Close Viewer
              </button>
            </>
          }
        >
          <div className="admin-callout admin-callout-warning mb-3">
            <div className="d-flex align-items-center gap-2">
              <FeatherIcon name="lock" size={15} />
              <span>This ownership document is restricted to Admin moderation and never exposed on public endpoints.</span>
            </div>
          </div>
          <div className="text-center p-3 bg-light rounded border">
            <img
              src={viewingProof.proofUrl}
              alt="Legal or ownership proof"
              className="img-fluid rounded"
              style={{ maxHeight: '460px', objectFit: 'contain' }}
            />
          </div>
        </AdminModal>
      )}

      {/* REJECTION REASON MODAL */}
      {rejectingVenue && (
        <AdminModal
          title="Reject Venue Listing"
          subtitle={rejectingVenue.venueName}
          tone="danger"
          onClose={() => {
            if (working !== rejectingVenue._id) setRejectingVenue(null);
          }}
          footer={
            <>
              <button
                type="button"
                className="admin-btn admin-btn-cancel"
                disabled={working === rejectingVenue._id}
                onClick={() => setRejectingVenue(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-reject"
                disabled={working === rejectingVenue._id}
                onClick={handleConfirmReject}
              >
                <FeatherIcon name="x-circle" size={14} />
                <span>{working === rejectingVenue._id ? 'Rejecting…' : 'Confirm Rejection'}</span>
              </button>
            </>
          }
        >
          <p className="text-muted small mb-3">
            Provide a clear reason for rejecting <strong>{rejectingVenue.venueName}</strong>. This feedback will be displayed to the vendor so they can correct and resubmit.
          </p>
          <label htmlFor="venue-reject-reason" className="form-label small fw-semibold">
            Rejection Reason
          </label>
          <textarea
            id="venue-reject-reason"
            rows="4"
            className="form-control"
            placeholder="e.g. Ownership proof document is illegible, or guest capacity details are incomplete."
            value={rejectionReasonInput}
            onChange={(e) => setRejectionReasonInput(e.target.value)}
          />
        </AdminModal>
      )}

      {/* DISABLE CONFIRMATION MODAL */}
      {disablingVenue && (
        <AdminModal
          title="Disable Venue Listing"
          subtitle={disablingVenue.venueName}
          tone="danger"
          onClose={() => {
            if (working !== disablingVenue._id) setDisablingVenue(null);
          }}
          footer={
            <>
              <button
                type="button"
                className="admin-btn admin-btn-cancel"
                disabled={working === disablingVenue._id}
                onClick={() => setDisablingVenue(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-danger"
                disabled={working === disablingVenue._id}
                onClick={handleConfirmDisable}
              >
                <FeatherIcon name="slash" size={14} />
                <span>{working === disablingVenue._id ? 'Disabling…' : 'Confirm Disable'}</span>
              </button>
            </>
          }
        >
          <p className="small text-dark mb-0">
            Are you sure you want to disable <strong>{disablingVenue.venueName}</strong>? It will be removed from public marketplace search results until re-enabled by an admin.
          </p>
        </AdminModal>
      )}
    </main>
  );
}
