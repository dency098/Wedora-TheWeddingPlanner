import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import UserPublicShell from '../components/user/UserPublicShell';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import { OrnamentalDivider } from '../components/user/VivaahMotifs';
import EventScheduleForm from '../components/EventScheduleForm';
import { CompareButton } from '../components/ComparisonControls';
import VenueImage from '../components/VenueImage';
import VenueEnquiryModal from '../components/VenueEnquiryModal';
import { useAuth } from '../context/useAuth';
import api from '../services/api';
import { calculateDistanceToVenue } from '../utils/distanceCalculator';
import { createVenueEnquiry } from '../services/venueEnquiryService';
import { checkVenueAvailability, getVenue } from '../services/venueService';

const formatPrice = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);

export default function VenueDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user, setUser } = useAuth();
  const [venue, setVenue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [showEnquiryModal, setShowEnquiryModal] = useState(false);
  const [editingAddress, setEditingAddress] = useState(false);
  const [addressArea, setAddressArea] = useState(user?.savedAddress?.area || 'Vesu');
  const [addressCity, setAddressCity] = useState(user?.savedAddress?.city || 'Surat');
  const [savingAddress, setSavingAddress] = useState(false);

  const [schedule, setSchedule] = useState([
    {
      eventType: 'Wedding Ceremony',
      eventDate: '',
      guestCount: 200,
      notes: '',
    },
  ]);

  const [enquiry, setEnquiry] = useState({
    city: '',
    budget: '₹3,00,000 – ₹5,00,000',
    cateringRequired: true,
    decorationRequired: true,
    djRequired: false,
    numberOfRooms: '10',
    message: '',
  });

  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [availabilityError, setAvailabilityError] = useState('');
  const [availabilityByEvent, setAvailabilityByEvent] = useState([]);
  const [availabilityRetry, setAvailabilityRetry] = useState(0);

  useEffect(() => {
    let active = true;
    getVenue(id)
      .then((result) => {
        if (active) {
          setVenue(result);
          setEnquiry((prev) => ({
            ...prev,
            city: result.city || '',
            numberOfRooms: String(result.numberOfRooms || 0),
          }));

          const nextDate = new Date();
          nextDate.setDate(nextDate.getDate() + 30);

          setSchedule([
            {
              eventType: 'Wedding Ceremony',
              eventDate: nextDate.toISOString().slice(0, 10),
              guestCount: result.minimumGuests || 200,
              startTime: '',
              endTime: '',
              requirements: '',
              notes: '',
            },
          ]);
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
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const checks = schedule.map((event, index) => {
      const guestCount = Number(event.guestCount);
      if (!event.eventDate) return { index, status: 'incomplete', reason: 'Select an event date.' };
      const eventDate = new Date(`${event.eventDate}T00:00:00`);
      if (Number.isNaN(eventDate.getTime())) return { index, status: 'unavailable', reason: 'Select a valid event date.' };
      if (eventDate < today) return { index, status: 'unavailable', reason: 'Past event dates are not allowed.' };
      if (!Number.isInteger(guestCount) || guestCount < 1) {
        return { index, status: 'unavailable', reason: 'Guest count must be a positive whole number.' };
      }
      if (guestCount < venue.minimumGuests || guestCount > Math.min(venue.maximumGuests, venue.seatingCapacity)) {
        return {
          index,
          status: 'unavailable',
          reason: `Guest count must be between ${venue.minimumGuests} and ${Math.min(venue.maximumGuests, venue.seatingCapacity)}.`,
        };
      }
      return { index, status: 'checking', reason: '' };
    });

    const validEvents = schedule
      .map((event, index) => ({ ...event, index, guestCount: Number(event.guestCount) }))
      .filter((event) => checks[event.index].status === 'checking')
      .map(({ eventType, eventDate, guestCount, index }) => ({ eventType, eventDate, guestCount, index }));

    Promise.resolve().then(() => {
      if (!active) return;
      setAvailabilityByEvent(checks);
      setAvailabilityError('');

      if (validEvents.length === 0) {
        setCheckingAvailability(false);
        return;
      }

      setCheckingAvailability(true);
      checkVenueAvailability(venue._id, validEvents)
        .then((result) => {
          if (!active) return;
          const resultByIndex = new Map((result.eventAvailability || []).map((item) => [item.index, item]));
          setAvailabilityByEvent((current) =>
            current.map((item) => {
              const apiResult = resultByIndex.get(item.index);
              return item.status !== 'checking'
                ? item
                : apiResult
                ? { ...item, status: apiResult.status, reason: apiResult.reason || '' }
                : { ...item, status: 'unknown', reason: 'Availability was not returned for this event.' };
            })
          );
        })
        .catch((apiError) => {
          if (!active) return;
          const message = apiError.response?.data?.message || 'Could not verify event availability. Please retry.';
          setAvailabilityError(message);
          setAvailabilityByEvent((current) =>
            current.map((item) => (item.status === 'checking' ? { ...item, status: 'unknown', reason: message } : item))
          );
        })
        .finally(() => {
          if (active) setCheckingAvailability(false);
        });
    });

    return () => {
      active = false;
    };
  }, [venue, schedule, availabilityRetry]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setEnquiry((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSendEnquiry = async (e) => {
    e.preventDefault();
    if (!isAuthenticated || user?.role !== 'user') {
      navigate('/login');
      return;
    }

    if (
      checkingAvailability ||
      availabilityError ||
      availabilityByEvent.length !== schedule.length ||
      availabilityByEvent.some((item) => item.status !== 'available')
    ) {
      return;
    }

    setSubmitting(true);
    setNotice('');
    setError('');

    try {
      const primary = schedule[0];
      const payload = {
        venueId: venue._id,
        eventType: primary.eventType,
        eventDate: primary.eventDate,
        eventSchedule: schedule,
        city: enquiry.city || venue.city,
        guestCount: Number(primary.guestCount),
        venueName: venue.venueName,
        preferredVenueType: venue.venueType,
        budget: enquiry.budget,
        cateringRequired: enquiry.cateringRequired,
        decorationRequired: enquiry.decorationRequired,
        djRequired: enquiry.djRequired,
        numberOfRooms: Number(enquiry.numberOfRooms || 0),
        message: enquiry.message,
        userName: user?.name || user?.fullName || '',
        userEmail: user?.email || '',
        userPhone: user?.phone || '',
      };

      await createVenueEnquiry(payload);
      setNotice('✓ Venue enquiry sent successfully! Redirecting to your bookings dashboard…');
      setTimeout(() => {
        navigate('/user/bookings');
      }, 1500);
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to send venue enquiry. Please try again.');
    } finally {
      setSubmitting(false);
    }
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
                <button type="button" className="vv-btn-rose btn-sm" onClick={() => setShowEnquiryModal(true)}>
                  Open 4-Section Inquiry Form
                </button>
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

          {/* Right Column: Live Availability & Venue Enquiry Form */}
          <div className="col-lg-5">
            <aside className="vv-card p-4 position-sticky" style={{ top: '86px' }} id="enquiry">
              <span className="vv-kicker">Direct Venue Enquiry</span>
              <h2 className="h4 fw-bold mt-1 mb-1">Check Dates &amp; Request Quote</h2>
              <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
                Verify live ceremony date availability and send requirements to <strong>{venue.venueName}</strong>.
              </p>

              <button
                type="button"
                className="vv-btn-rose w-100 mb-3"
                onClick={() => setShowEnquiryModal(true)}
              >
                Open 4-Section Multi-Day Inquiry Form
              </button>

              {notice && <div className="alert alert-success small mb-3" role="status">{notice}</div>}
              {error && <div className="alert alert-danger small mb-3" role="alert">{error}</div>}

              <form onSubmit={handleSendEnquiry}>
                <EventScheduleForm
                  schedule={schedule}
                  onChange={setSchedule}
                  minGuests={venue.minimumGuests}
                  maxGuests={venue.maximumGuests}
                />

                <section className="mb-3" aria-live="polite">
                  <h3 className="small fw-bold mb-2">Availability by Ceremony Date</h3>
                  <div className="d-flex flex-column gap-2">
                    {schedule.map((event, index) => {
                      const check = availabilityByEvent[index];
                      const status = checkingAvailability && check?.status === 'checking' ? 'checking' : check?.status || 'unknown';
                      return (
                        <div
                          key={`availability-${index}`}
                          className="p-2 rounded-3 border d-flex justify-content-between align-items-center gap-2 small"
                          style={{ borderColor: 'var(--vv-border)', backgroundColor: 'var(--vv-bg-soft)' }}
                        >
                          <div>
                            <strong className="d-block">{event.eventType || 'Wedding function'}</strong>
                            <span style={{ color: 'var(--vv-text-muted)' }}>
                              {event.eventDate
                                ? new Date(`${event.eventDate}T00:00:00`).toLocaleDateString('en-IN', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                  })
                                : 'Date not selected'}{' '}
                              · {Number(event.guestCount) || 0} guests
                            </span>
                          </div>
                          <div className="text-end">
                            <span className={`vv-status-badge vv-status-${status === 'available' ? 'available' : status === 'unavailable' ? 'unavailable' : 'pending'}`}>
                              {status === 'checking'
                                ? 'Checking…'
                                : status === 'available'
                                ? 'Available'
                                : status === 'incomplete'
                                ? 'Needs date'
                                : status === 'unavailable'
                                ? 'Unavailable'
                                : 'Not verified'}
                            </span>
                            {check?.reason && <small className="d-block text-danger mt-1">{check.reason}</small>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {availabilityError && (
                  <div className="alert alert-danger small py-2 mb-3 d-flex justify-content-between align-items-center gap-2">
                    <span>{availabilityError}</span>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => setAvailabilityRetry((retry) => retry + 1)}
                      disabled={checkingAvailability}
                    >
                      {checkingAvailability ? 'Checking…' : 'Retry'}
                    </button>
                  </div>
                )}

                <div className="row g-2 mb-3">
                  <div className="col-6">
                    <label className="form-label small fw-semibold">City *</label>
                    <input type="text" name="city" className="form-control" value={enquiry.city} onChange={handleChange} required />
                  </div>
                  <div className="col-6">
                    <label className="form-label small fw-semibold">Rooms Needed</label>
                    <input type="number" name="numberOfRooms" className="form-control" min="0" value={enquiry.numberOfRooms} onChange={handleChange} />
                  </div>
                  <div className="col-12">
                    <label className="form-label small fw-semibold">Budget Range</label>
                    <select name="budget" className="form-select" value={enquiry.budget} onChange={handleChange}>
                      <option value="Under ₹1,00,000">Under ₹1,00,000</option>
                      <option value="₹1,00,000 – ₹3,00,000">₹1,00,000 – ₹3,00,000</option>
                      <option value="₹3,00,000 – ₹5,00,000">₹3,00,000 – ₹5,00,000</option>
                      <option value="₹5,00,000 – ₹10,00,000">₹5,00,000 – ₹10,00,000</option>
                      <option value="Above ₹10,00,000">Above ₹10,00,000</option>
                    </select>
                  </div>
                </div>

                <div className="mb-3">
                  <span className="form-label small fw-semibold d-block mb-1">Additional Services</span>
                  <div className="d-flex flex-wrap gap-3 small">
                    <label className="form-check-label d-inline-flex align-items-center gap-1">
                      <input type="checkbox" name="cateringRequired" className="form-check-input" checked={enquiry.cateringRequired} onChange={handleChange} />
                      Catering
                    </label>
                    <label className="form-check-label d-inline-flex align-items-center gap-1">
                      <input type="checkbox" name="decorationRequired" className="form-check-input" checked={enquiry.decorationRequired} onChange={handleChange} />
                      Decoration
                    </label>
                    <label className="form-check-label d-inline-flex align-items-center gap-1">
                      <input type="checkbox" name="djRequired" className="form-check-input" checked={enquiry.djRequired} onChange={handleChange} />
                      DJ / Music
                    </label>
                  </div>
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-semibold">Message to Venue</label>
                  <textarea
                    name="message"
                    className="form-control"
                    rows="3"
                    maxLength="2000"
                    placeholder="Share ceremony timings, mandap layout, or special requests…"
                    value={enquiry.message}
                    onChange={handleChange}
                  />
                </div>

                <button
                  type="submit"
                  className="vv-btn-primary w-100 py-2"
                  disabled={
                    submitting ||
                    checkingAvailability ||
                    Boolean(availabilityError) ||
                    availabilityByEvent.length !== schedule.length ||
                    availabilityByEvent.some((item) => item.status !== 'available')
                  }
                >
                  {submitting ? 'Sending Enquiry…' : 'Send Venue Enquiry'}
                </button>
              </form>
            </aside>
          </div>
        </div>
      </div>

      {showEnquiryModal && (
        <VenueEnquiryModal
          venue={venue}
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
