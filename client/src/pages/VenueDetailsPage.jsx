import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import UserPublicShell from '../components/user/UserPublicShell';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import { OrnamentalDivider } from '../components/user/VivaahMotifs';
import { CompareButton } from '../components/ComparisonControls';
import VenueImage from '../components/VenueImage';
import VenueEnquiryModal from '../components/VenueEnquiryModal';
import { useAuth } from '../context/useAuth';
import api from '../services/api';
import { calculateDistanceToVenue } from '../utils/distanceCalculator';
import { checkVenueAvailability, getVenue } from '../services/venueService';

const formatPrice = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);

const todayInputValue = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
};

export default function VenueDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user, setUser } = useAuth();
  const [venue, setVenue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [showEnquiryModal, setShowEnquiryModal] = useState(false);
  const [editingAddress, setEditingAddress] = useState(false);
  const [addressArea, setAddressArea] = useState(user?.savedAddress?.area || 'Vesu');
  const [addressCity, setAddressCity] = useState(user?.savedAddress?.city || 'Surat');
  const [savingAddress, setSavingAddress] = useState(false);

  const [selectedDate, setSelectedDate] = useState('');
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [availabilityStatus, setAvailabilityStatus] = useState('idle'); // 'idle' | 'checking' | 'available' | 'unavailable' | 'error'
  const [availabilityReason, setAvailabilityReason] = useState('');
  const [availabilityRetry, setAvailabilityRetry] = useState(0);

  useEffect(() => {
    let active = true;
    getVenue(id)
      .then((result) => {
        if (active) {
          setVenue(result);
        }
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'We could not find this venue.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!venue) return undefined;
    let active = true;

    Promise.resolve().then(() => {
      if (!active) return;

      if (!selectedDate) {
        setAvailabilityStatus('idle');
        setAvailabilityReason('');
        setCheckingAvailability(false);
        return;
      }

      const todayStr = todayInputValue();
      if (selectedDate < todayStr) {
        setAvailabilityStatus('unavailable');
        setAvailabilityReason('Past dates cannot be selected. Please choose an upcoming date.');
        setCheckingAvailability(false);
        return;
      }

      const isBlockedLocally = (venue.blockedDates || []).some((blockedDate) => {
        const parsed = new Date(blockedDate);
        return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === selectedDate;
      });

      if (isBlockedLocally) {
        const detail = (venue.blockedDateDetails || []).find((item) => {
          const parsed = new Date(item.date);
          return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === selectedDate;
        });
        setAvailabilityStatus('unavailable');
        setAvailabilityReason(
          detail?.reason ? `Blocked / Unavailable: ${detail.reason}` : 'This date is blocked / unavailable.'
        );
        setCheckingAvailability(false);
        return;
      }

      setCheckingAvailability(true);
      setAvailabilityStatus('checking');
      setAvailabilityReason('');

      checkVenueAvailability(venue._id, [selectedDate], venue.minimumGuests || 1)
        .then((result) => {
          if (!active) return;
          const firstEvent = result.eventAvailability?.[0];
          if (result.available && firstEvent?.available !== false) {
            setAvailabilityStatus('available');
            setAvailabilityReason(result.reason || 'This date is available for your wedding event.');
          } else {
            setAvailabilityStatus('unavailable');
            setAvailabilityReason(firstEvent?.reason || result.reason || 'This date is blocked / unavailable.');
          }
        })
        .catch((apiError) => {
          if (!active) return;
          setAvailabilityStatus('error');
          setAvailabilityReason(apiError.response?.data?.message || 'Could not verify date availability. Please retry.');
        })
        .finally(() => {
          if (active) setCheckingAvailability(false);
        });
    });

    return () => {
      active = false;
    };
  }, [venue, selectedDate, availabilityRetry]);

  const handleOpenInquiryForm = () => {
    if (!selectedDate || checkingAvailability || availabilityStatus !== 'available') return;
    if (!isAuthenticated || user?.role !== 'user') {
      navigate('/login');
      return;
    }
    setShowEnquiryModal(true);
  };

  const distanceInfo = venue && user?.savedAddress ? calculateDistanceToVenue(user.savedAddress, venue) : null;

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    setSavingAddress(true);
    try {
      const response = await api.patch('/auth/profile', {
        savedAddress: {
          area: addressArea.trim(),
          city: addressCity.trim(),
          fullAddress: `${addressArea.trim()}, ${addressCity.trim()}`,
        },
      });
      if (response.data?.user && setUser) {
        setUser(response.data.user);
      }
      setEditingAddress(false);
    } catch (err) {
      console.error('Failed to update saved address', err);
    } finally {
      setSavingAddress(false);
    }
  };

  if (loading) {
    return (
      <UserPublicShell>
        <div className="container py-5 text-center" style={{ color: 'var(--vv-text-muted)' }}>
          Loading venue details…
        </div>
      </UserPublicShell>
    );
  }

  if (error || !venue) {
    return (
      <UserPublicShell>
        <div className="container py-5 text-center">
          <div className="vv-card p-5 mx-auto" style={{ maxWidth: '520px' }} role="alert">
            <h1 className="h4 mb-2">Venue Unavailable</h1>
            <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>{error || 'Venue not found.'}</p>
            <Link to="/venues" className="vv-btn-primary">Back to Venues</Link>
          </div>
        </div>
      </UserPublicShell>
    );
  }

  const images = [...new Set([venue.coverImage, ...(venue.gallery || [])].filter(Boolean))];

  return (
    <UserPublicShell>
      <WedoraPageBanner
        theme="location"
        tone="blue"
        compact
        image={venue.coverImage || '/images/indian-wedding-pheras.jpg'}
        imageAlt={venue.venueName}
        kicker={`${venue.venueType} · ${venue.city}`}
        title={venue.venueName}
        titleAs="div"
        subtitle="Check real-time ceremony date availability, compare spaces, and send a direct venue enquiry."
        actions={
          <Link to="/venues" className="vvh-btn-secondary vvh-btn-sm">
            ← All Venues
          </Link>
        }
      />

      <div className="container pb-5">
        <nav aria-label="Breadcrumb" className="mb-3 small" style={{ color: 'var(--vv-text-muted)' }}>
          <Link to="/venues" className="text-decoration-none fw-semibold" style={{ color: 'var(--vv-rose-deep)' }}>
            Venues
          </Link>
          <span className="mx-2">/</span>
          <span>{venue.city}</span>
          <span className="mx-2">/</span>
          <span style={{ color: 'var(--vv-text)' }}>{venue.venueName}</span>
        </nav>

        {/* Distance Calculator Banner */}
        <div className="vv-card vv-surface-sky p-3 mb-4">
          {user?.savedAddress ? (
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
              <div>
                <span className="vv-kicker vv-kicker-sky">Distance Estimate</span>
                <div className="fw-bold small mt-1">
                  {distanceInfo ? distanceInfo.formatted : 'Calculating…'}{' '}
                  {distanceInfo && <span className="fw-normal" style={{ color: 'var(--vv-text-muted)' }}>({distanceInfo.durationText})</span>}
                </div>
                <small style={{ color: 'var(--vv-text-muted)' }}>
                  From: {user.savedAddress.fullAddress || `${user.savedAddress.area || ''}, ${user.savedAddress.city || ''}`}
                </small>
              </div>
              <button
                type="button"
                className="vv-btn-outline btn-sm"
                onClick={() => {
                  setAddressArea(user.savedAddress.area || '');
                  setAddressCity(user.savedAddress.city || venue.city || 'Surat');
                  setEditingAddress(true);
                }}
              >
                Update Saved Address
              </button>
            </div>
          ) : isAuthenticated ? (
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
              <div>
                <strong className="small d-block">Calculate Travel Distance from Your Locality</strong>
                <small style={{ color: 'var(--vv-text-muted)' }}>
                  Save your area to view estimated road distance and driving duration.
                </small>
              </div>
              <button
                type="button"
                className="vv-btn-primary btn-sm"
                onClick={() => {
                  setAddressArea('Vesu');
                  setAddressCity(venue.city || 'Surat');
                  setEditingAddress(true);
                }}
              >
                + Set Saved Address
              </button>
            </div>
          ) : (
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
              <div>
                <strong className="small d-block">Know the Road Distance to This Venue</strong>
                <small style={{ color: 'var(--vv-text-muted)' }}>
                  Sign in to calculate distance from your saved home or hotel address.
                </small>
              </div>
              <Link to="/login" className="vv-btn-sky btn-sm">Sign In to Calculate</Link>
            </div>
          )}
        </div>

        {/* Address Modal */}
        {editingAddress && (
          <div className="vv-modal-backdrop">
            <div className="vv-modal-dialog p-4" style={{ maxWidth: '440px' }}>
              <h3 className="h5 fw-bold mb-1">Set Saved Locality</h3>
              <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
                Used to estimate driving distance across all wedding venues.
              </p>
              <form onSubmit={handleSaveAddress}>
                <div className="mb-2">
                  <label className="form-label small fw-semibold">Locality / Area *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Piplod, Vesu, Bandra"
                    value={addressArea}
                    onChange={(e) => setAddressArea(e.target.value)}
                    required
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">City *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Surat, Jaipur, Mumbai"
                    value={addressCity}
                    onChange={(e) => setAddressCity(e.target.value)}
                    required
                  />
                </div>
                <div className="d-flex justify-content-end gap-2">
                  <button type="button" className="vv-btn-outline btn-sm" onClick={() => setEditingAddress(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="vv-btn-primary btn-sm" disabled={savingAddress}>
                    {savingAddress ? 'Saving…' : 'Save & Calculate'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Photo-first Gallery */}
        <section className="row g-3 mb-4" aria-label="Venue photos">
          <div className="col-lg-8">
            <div className="vv-card overflow-hidden h-100">
              <VenueImage
                src={images[0]}
                alt={`${venue.venueName} venue`}
                style={{ width: '100%', height: '420px', objectFit: 'cover' }}
              />
            </div>
          </div>
          <div className="col-lg-4 d-flex flex-column gap-3">
            {images.slice(1, 3).map((image, index) => (
              <div className="vv-card overflow-hidden flex-grow-1" key={image}>
                <VenueImage
                  src={image}
                  alt={`${venue.venueName} photo ${index + 2}`}
                  style={{ width: '100%', height: '200px', objectFit: 'cover' }}
                />
              </div>
            ))}
            {images.length < 2 && (
              <div className="vv-card vv-surface-soft-pink p-4 text-center flex-grow-1 d-flex align-items-center justify-content-center">
                <span className="small vv-editorial-quote">Additional gallery photographs coming soon</span>
              </div>
            )}
          </div>
        </section>

        {/* Main 2-Column Details + Enquiry Panel */}
        <div className="row g-4">
          <div className="col-lg-7">
            <article className="vv-card p-4 mb-4">
              <div className="d-flex flex-wrap gap-2 align-items-center mb-2">
                <span className="vv-tag">{venue.venueType}</span>
                {venue.establishmentYear && <span className="vv-tag vv-tag--champagne">Est. {venue.establishmentYear}</span>}
                <span className="vv-status-badge vv-status-approved">Approved Partner</span>
              </div>

              <span className="vv-kicker">{venue.city}, {venue.state}</span>
              <h1 className="h1 fw-bold mt-1 mb-1">{venue.venueName}</h1>
              {venue.tagline && <p className="vv-editorial-quote mb-2">“{venue.tagline}”</p>}

              <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
                {venue.address}
                {venue.landmark && ` (Landmark: ${venue.landmark})`}
                {venue.area && ` · ${venue.area}`}
                {venue.pincode && ` - ${venue.pincode}`}
              </p>

              <div className="d-flex flex-wrap gap-2 mb-3">
                <CompareButton venueId={venue._id} />
                {venue.googleMapsLink && (
                  <a href={venue.googleMapsLink} target="_blank" rel="noopener noreferrer" className="vv-btn-outline btn-sm">
                    Open Maps ↗
                  </a>
                )}
                {venue.venueVideo && (
                  <a href={venue.venueVideo} target="_blank" rel="noopener noreferrer" className="vv-btn-sky btn-sm">
                    Tour Video ↗
                  </a>
                )}
              </div>

              {(venue.contactPhone || venue.contactEmail || venue.whatsappNumber) && (
                <div className="p-3 rounded-3 vv-surface-soft-pink small mb-3">
                  <strong>Direct Contact:</strong>{' '}
                  {venue.primaryContactName && <span>({venue.primaryContactName}) </span>}
                  {venue.contactPhone && <span>{venue.contactPhone} · </span>}
                  {venue.whatsappNumber && <span>WhatsApp: {venue.whatsappNumber} · </span>}
                  {venue.contactEmail && <span>{venue.contactEmail}</span>}
                </div>
              )}

              <div className="p-3 rounded-3 vv-surface-pink d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <div>
                  <small className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Starting Package</small>
                  <strong className="fs-3">{formatPrice(venue.baseRentalAmount || venue.startingPrice)}</strong>
                  <span className="small ms-2" style={{ color: 'var(--vv-text-muted)' }}>({venue.priceType || 'Per Day / Event'})</span>
                </div>
                {venue.gstApplicable?.applicable && (
                  <span className="vv-tag">GST: {venue.gstApplicable.percentage}%</span>
                )}
              </div>

              <p className="mb-0" style={{ color: 'var(--vv-text-muted)' }}>{venue.description}</p>
            </article>

            {venue.availableSpaces?.length > 0 && (
              <section className="vv-card p-4 mb-4">
                <h2 className="h5 fw-bold mb-3">Available Spaces</h2>
                <div className="d-flex flex-wrap gap-2">
                  {venue.availableSpaces.map((sp) => (
                    <span key={sp} className="vv-tag vv-tag--sky">{sp}</span>
                  ))}
                </div>
              </section>
            )}

            {venue.eventTypes?.length > 0 && (
              <section className="vv-card p-4 mb-4">
                <h2 className="h5 fw-bold mb-3">Event Types Hosted</h2>
                <div className="d-flex flex-wrap gap-2">
                  {venue.eventTypes.map((et) => (
                    <span key={et} className="vv-tag">{et}</span>
                  ))}
                </div>
              </section>
            )}

            <section className="vv-card p-4 mb-4">
              <h2 className="h5 fw-bold mb-3">Capacity &amp; Facilities</h2>
              <div className="row g-3 small mb-3">
                <div className="col-6 col-md-4">
                  <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Guest Range</span>
                  <strong>{venue.minimumGuests}–{Math.min(venue.maximumGuests, venue.seatingCapacity)} guests</strong>
                </div>
                <div className="col-6 col-md-4">
                  <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Dining Seating</span>
                  <strong>{venue.diningSeatingCapacity || venue.seatingCapacity} guests</strong>
                </div>
                <div className="col-6 col-md-4">
                  <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Floating Capacity</span>
                  <strong>{venue.floatingCapacity || '1,500'} guests</strong>
                </div>
                <div className="col-6 col-md-4">
                  <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Parking</span>
                  <strong>{venue.parking?.carCapacity ?? venue.parkingCapacity ?? 0} cars</strong>
                </div>
                <div className="col-6 col-md-4">
                  <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Rooms</span>
                  <strong>{venue.complimentaryRooms?.bridalAcRooms || 1} Bridal, {venue.complimentaryRooms?.guestRooms || 2} Guest</strong>
                </div>
                <div className="col-6 col-md-4">
                  <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Event Duration</span>
                  <strong>{venue.eventDuration || '8'} hours</strong>
                </div>
              </div>

              <div className="d-flex flex-wrap gap-2">
                {venue.generalAmenities?.powerBackup247 && <span className="vv-tag vv-tag--sage">24/7 Power Backup</span>}
                {venue.generalAmenities?.centralAc && <span className="vv-tag vv-tag--sage">Central AC</span>}
                {venue.generalAmenities?.changingRoomsWithLockers && <span className="vv-tag vv-tag--sage">Changing Rooms</span>}
                {venue.generalAmenities?.wheelchairAccessible && <span className="vv-tag vv-tag--sage">Wheelchair Accessible</span>}
                {venue.generalAmenities?.securityCctv && <span className="vv-tag vv-tag--sage">Security &amp; CCTV</span>}
                {(venue.facilities || []).map((facility) => (
                  <span key={facility} className="vv-tag">{facility}</span>
                ))}
              </div>
            </section>

            <section className="vv-card p-4 mb-4">
              <h2 className="h5 fw-bold mb-3">Policies &amp; Terms</h2>
              <div className="row g-3 small">
                <div className="col-md-6">
                  <strong>Catering Policy</strong>
                  <p className="mb-0" style={{ color: 'var(--vv-text-muted)' }}>{venue.cateringPolicy || 'In-House Only'}</p>
                </div>
                <div className="col-md-6">
                  <strong>Decoration Policy</strong>
                  <p className="mb-0" style={{ color: 'var(--vv-text-muted)' }}>{venue.decorationPolicy || 'Panel Decorators Only'}</p>
                </div>
                <div className="col-md-6">
                  <strong>DJ / Sound Policy</strong>
                  <p className="mb-0" style={{ color: 'var(--vv-text-muted)' }}>
                    {venue.djPolicy?.policy || 'Permitted up to limit'} ({venue.djPolicy?.timingLimit || '10:00 PM'})
                  </p>
                </div>
                <div className="col-md-6">
                  <strong>Advance Payment</strong>
                  <p className="mb-0" style={{ color: 'var(--vv-text-muted)' }}>{venue.advancePaymentPercentage || '30%'} advance at booking</p>
                </div>
                <div className="col-12">
                  <strong>Cancellation Policy</strong>
                  <p className="mb-0" style={{ color: 'var(--vv-text-muted)' }}>{venue.cancellationPolicy || 'Standard venue terms apply.'}</p>
                </div>
                {venue.additionalCharges?.length > 0 && (
                  <div className="col-12">
                    <strong>Additional Charges</strong>
                    <ul className="mb-0 mt-1">
                      {venue.additionalCharges.map((ch, idx) => (
                        <li key={idx}>{ch.name}: {formatPrice(ch.amount)}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>

            <OrnamentalDivider />

            <section className="vv-card p-4 d-flex gap-3 align-items-center">
              {venue.vendor?.profileImage && (
                <img
                  src={venue.vendor.profileImage}
                  alt=""
                  className="rounded-circle border"
                  style={{ width: '64px', height: '64px', objectFit: 'cover', borderColor: 'var(--vv-rose)' }}
                />
              )}
              <div>
                <span className="vv-kicker">Venue Partner</span>
                <h3 className="h5 fw-bold mt-1 mb-1">{venue.vendor?.businessName || venue.vendor?.name || 'Wedding venue partner'}</h3>
                {venue.vendor?.businessLocation && <p className="small mb-1" style={{ color: 'var(--vv-text-muted)' }}>{venue.vendor.businessLocation}</p>}
                {venue.vendor?._id && (
                  <Link className="vv-btn-outline btn-sm mt-1" to={`/vendors/${venue.vendor._id}`}>
                    View Vendor Profile →
                  </Link>
                )}
              </div>
            </section>
          </div>

          {/* Right Column: 2-Step Date Availability Check & Enquiry Action */}
          <div className="col-lg-5">
            <aside className="vv-card p-4 position-sticky" style={{ top: '86px' }} id="enquiry">
              <span className="vv-kicker">Venue Availability &amp; Enquiry</span>
              <h2 className="h4 fw-bold mt-1 mb-1">Check Date &amp; Send Inquiry</h2>
              <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
                Check live date availability for <strong>{venue.venueName}</strong> and proceed to the 4-section enquiry form.
              </p>

              {notice && <div className="alert alert-success small mb-3" role="status">{notice}</div>}

              {/* STEP 1: Date Availability Check */}
              <div className="p-3 rounded-3 vv-surface-soft-pink mb-3">
                <label htmlFor="venue-availability-date" className="form-label small fw-bold mb-1">
                  Step 1: Check Event Date Availability *
                </label>
                <input
                  id="venue-availability-date"
                  type="date"
                  className="form-control mb-2"
                  min={todayInputValue()}
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                />

                <div aria-live="polite" className="mt-2">
                  {availabilityStatus === 'idle' && (
                    <small style={{ color: 'var(--vv-text-muted)' }}>
                      Select a future date above to check whether the venue is available.
                    </small>
                  )}

                  {availabilityStatus === 'checking' && (
                    <div className="p-2 rounded-3 bg-white border small d-flex align-items-center justify-content-between" style={{ borderColor: 'var(--vv-border)' }}>
                      <span style={{ color: 'var(--vv-text-muted)' }}>Checking live availability…</span>
                      <span className="vv-status-badge vv-status-pending">Checking</span>
                    </div>
                  )}

                  {availabilityStatus === 'available' && (
                    <div className="p-2 rounded-3 bg-white border small" style={{ borderColor: 'var(--vv-sage-deep)' }}>
                      <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                        <strong style={{ color: 'var(--vv-sage-deep)' }}>
                          {new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </strong>
                        <span className="vv-status-badge vv-status-available">Available</span>
                      </div>
                      <small style={{ color: 'var(--vv-text-muted)' }}>{availabilityReason}</small>
                    </div>
                  )}

                  {availabilityStatus === 'unavailable' && (
                    <div className="p-2 rounded-3 bg-white border border-danger-subtle small">
                      <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                        <strong className="text-danger">
                          {new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </strong>
                        <span className="vv-status-badge vv-status-unavailable">Blocked / Unavailable</span>
                      </div>
                      <small className="text-danger d-block">{availabilityReason}</small>
                    </div>
                  )}

                  {availabilityStatus === 'error' && (
                    <div className="alert alert-danger small py-2 mb-0 d-flex justify-content-between align-items-center gap-2">
                      <span>{availabilityReason}</span>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => setAvailabilityRetry((retry) => retry + 1)}
                        disabled={checkingAvailability}
                      >
                        Retry
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* STEP 2: Conditional Send Inquiry Action */}
              <button
                type="button"
                className="vv-btn-primary w-100 py-2"
                disabled={!selectedDate || checkingAvailability || availabilityStatus !== 'available'}
                onClick={handleOpenInquiryForm}
              >
                {checkingAvailability ? 'Checking Date…' : 'Send Inquiry'}
              </button>
              <p className="small text-center mt-2 mb-0" style={{ color: 'var(--vv-text-muted)' }}>
                {availabilityStatus === 'available'
                  ? 'Click Send Inquiry to complete the 4-section inquiry form with your selected date.'
                  : 'You can send an inquiry once an available date is selected.'}
              </p>
            </aside>
          </div>
        </div>
      </div>

      {showEnquiryModal && (
        <VenueEnquiryModal
          key={selectedDate || 'enquiry-modal'}
          venue={venue}
          initialDate={selectedDate}
          onClose={() => setShowEnquiryModal(false)}
          onSuccess={() => {
            setShowEnquiryModal(false);
            setNotice('✓ Venue enquiry sent successfully!');
          }}
        />
      )}
    </UserPublicShell>
  );
}
