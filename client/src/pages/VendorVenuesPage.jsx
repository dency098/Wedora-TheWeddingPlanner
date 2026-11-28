import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import VenueImage from '../components/VenueImage';
import VenueFields from '../components/VenueFields';
import {
  createVenue,
  deleteVenue,
  getVendorVenue,
  getVendorVenues,
  setVenueActive,
  updateBlockedDates,
  updateVenue,
} from '../services/venueService';
import { uploadVenueImages, validateVenueImages } from '../services/venueImageService';

const emptyForm = {
  venueName: '',
  venueType: '',
  tagline: '',
  establishmentYear: '',
  description: '',
  address: '',
  city: '',
  state: 'Gujarat',
  area: '',
  landmark: '',
  location: '',
  pincode: '',
  googleMapsLink: '',
  primaryContactName: '',
  contactPhone: '',
  whatsappNumber: '',
  contactEmail: '',
  minimumGuests: '100',
  maximumGuests: '1000',
  floatingCapacity: '1500',
  diningSeatingCapacity: '500',
  seatingCapacity: '500',
  availableSpaces: ['Indoor AC Hall', 'Outdoor Lawn'],
  parking: { carCapacity: 100, bikeCapacity: 200, valetService: 'Available' },
  parkingCapacity: '100',
  numberOfRooms: '2',
  complimentaryRooms: { bridalAcRooms: 1, guestRooms: 2 },
  startingPrice: '300000',
  baseRentalAmount: '300000',
  priceType: 'Per Day / Per Event',
  gstApplicable: { applicable: true, percentage: 18 },
  advancePaymentPercentage: '30%',
  additionalChargeName: '',
  additionalChargeAmount: '',
  baseRentalFee: '300000',
  cateringPolicy: 'In-House Only',
  decorationPolicy: 'Panel Decorators Only',
  djPolicy: { policy: 'Permitted up to specific time', timingLimit: '10:00 PM' },
  alcoholPolicy: '',
  eventTypes: ['Wedding', 'Reception', 'Engagement', 'Sangeet / Mehendi'],
  facilities: ['AC', 'Parking', 'Rooms', 'Power Backup', 'Changing Room'],
  generalAmenities: { powerBackup247: true, centralAc: true, changingRoomsWithLockers: true, wheelchairAccessible: true, securityCctv: true },
  coverImage: '',
  gallery: [],
  venueVideo: '',
  legalProof: '',
  cancellationPolicy: '100% refund if cancelled 60+ days before event. 50% refund between 30-60 days. Non-refundable within 30 days of event date.',
  advancePayment: '0',
  eventDuration: '8',
  termsAndConditions: 'Crackers permitted only outside the gate. Setup allowed from 6:00 AM on event day.',
  blockedDates: [],
  spaces: [],
  amenities: { changingRooms: 2, generatorBackup: true, valetParking: 1, acRooms: 1, wheelchairAccessible: true },
};

const formatPrice = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);
const getError = (error) => error.response?.data?.message || error.message || 'Something went wrong. Please try again.';

export default function VendorVenuesPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const editing = Boolean(id);
  const adding = location.pathname === '/vendor/venues/add';
  const showForm = adding || editing;
  const [venues, setVenues] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [coverFile, setCoverFile] = useState(null);
  const [legalProofFile, setLegalProofFile] = useState(null);
  const [legalProofPreview, setLegalProofPreview] = useState('');
  const [galleryFiles, setGalleryFiles] = useState([]);
  const [blockedDateInput, setBlockedDateInput] = useState('');
  const [coverPreview, setCoverPreview] = useState('');
  const [galleryPreviews, setGalleryPreviews] = useState([]);
  const previewUrls = useRef([]);
  const activeCoverPreview = useRef('');

  useEffect(() => {
    const urlsToRevoke = previewUrls.current;
    return () => {
      urlsToRevoke.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        if (editing) {
          const venue = await getVendorVenue(id);
          if (!active) return;
          setForm({
            ...emptyForm,
            ...venue,
            tagline: venue.tagline || '',
            establishmentYear: venue.establishmentYear ? String(venue.establishmentYear) : '',
            primaryContactName: venue.primaryContactName || '',
            contactPhone: venue.contactPhone || '',
            whatsappNumber: venue.whatsappNumber || '',
            contactEmail: venue.contactEmail || '',
            pincode: venue.pincode || '',
            googleMapsLink: venue.googleMapsLink || '',
            minimumGuests: String(venue.minimumGuests || 100),
            maximumGuests: String(venue.maximumGuests || 1000),
            floatingCapacity: venue.floatingCapacity ? String(venue.floatingCapacity) : '1500',
            diningSeatingCapacity: venue.diningSeatingCapacity ? String(venue.diningSeatingCapacity) : String(venue.seatingCapacity || 500),
            seatingCapacity: String(venue.seatingCapacity || 500),
            availableSpaces: venue.availableSpaces?.length ? venue.availableSpaces : ['Indoor AC Hall', 'Outdoor Lawn'],
            parking: venue.parking || { carCapacity: venue.parkingCapacity || 100, bikeCapacity: 200, valetService: 'Available' },
            parkingCapacity: String(venue.parking?.carCapacity ?? venue.parkingCapacity ?? 100),
            complimentaryRooms: venue.complimentaryRooms || { bridalAcRooms: 1, guestRooms: 2 },
            startingPrice: String(venue.baseRentalAmount || venue.startingPrice || 300000),
            baseRentalAmount: String(venue.baseRentalAmount || venue.startingPrice || 300000),
            baseRentalFee: String(venue.baseRentalAmount || venue.baseRentalFee || venue.startingPrice || 300000),
            priceType: venue.priceType || 'Per Day / Per Event',
            gstApplicable: venue.gstApplicable || { applicable: true, percentage: 18 },
            advancePaymentPercentage: venue.advancePaymentPercentage || '30%',
            cateringPolicy: venue.cateringPolicy || 'In-House Only',
            decorationPolicy: venue.decorationPolicy || 'Panel Decorators Only',
            djPolicy: venue.djPolicy || { policy: 'Permitted up to specific time', timingLimit: '10:00 PM' },
            generalAmenities: venue.generalAmenities || { powerBackup247: true, centralAc: true, changingRoomsWithLockers: true, wheelchairAccessible: true, securityCctv: true },
            facilities: venue.facilities || [],
            gallery: venue.gallery || [],
            legalProof: venue.legalProof || '',
            advancePayment: String(venue.advancePayment || 0),
            eventDuration: String(venue.eventDuration || 8),
            blockedDates: (venue.blockedDates || []).map((date) => new Date(date).toISOString().slice(0, 10)),
            additionalChargeName: venue.additionalCharges?.[0]?.name || '',
            additionalChargeAmount: venue.additionalCharges?.[0]?.amount !== undefined ? String(venue.additionalCharges[0].amount) : '',
          });
        } else if (adding) {
          setForm(emptyForm);
          setMessage('');
          setFieldErrors({});
          setCoverFile(null);
          setLegalProofFile(null);
          setLegalProofPreview('');
          setGalleryFiles([]);
          setBlockedDateInput('');
          setCoverPreview('');
          setGalleryPreviews([]);
          setBlockedDateInput('');
          setCoverPreview('');
          setGalleryPreviews([]);
        } else {
          const result = await getVendorVenues();
          if (active) setVenues(result);
        }
      } catch (apiError) {
        if (active) setError(getError(apiError));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [adding, editing, id]);

  const refreshList = async () => setVenues(await getVendorVenues());
  const change = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: '' }));
    setError('');
  };

  const changeFacilities = (facility) => {
    setForm((current) => ({
      ...current,
      facilities: current.facilities.includes(facility)
        ? current.facilities.filter((item) => item !== facility)
        : [...current.facilities, facility],
    }));
  };

  const selectCover = (event) => {
    const file = event.target.files?.[0] || null;
    try {
      if (file) validateVenueImages([file]);
      setCoverFile(file);
      if (activeCoverPreview.current) URL.revokeObjectURL(activeCoverPreview.current);
      const preview = file ? URL.createObjectURL(file) : '';
      activeCoverPreview.current = preview;
      if (preview) previewUrls.current.push(preview);
      setCoverPreview(preview);
      setError('');
    } catch (validationError) {
      setError(validationError.message);
      event.target.value = '';
    }
  };

  const selectGallery = (event) => {
    const files = [...(event.target.files || [])];
    try {
      validateVenueImages([...form.gallery, ...galleryFiles, ...files].filter((item) => typeof item !== 'string'));
      if (form.gallery.length + galleryFiles.length + files.length > 12) throw new Error('A venue can have up to 12 gallery images.');
      setGalleryFiles((current) => [...current, ...files]);
      const previewsForFiles = files.map((file) => URL.createObjectURL(file));
      previewUrls.current.push(...previewsForFiles);
      setGalleryPreviews((current) => [...current, ...previewsForFiles]);
      setError('');
    } catch (validationError) {
      setError(validationError.message);
      event.target.value = '';
    }
  };

  const selectLegalProof = (event) => {
    const file = event.target.files?.[0] || null;
    try {
      if (file) validateVenueImages([file]);
      setLegalProofFile(file);
      const preview = file ? URL.createObjectURL(file) : '';
      if (preview) previewUrls.current.push(preview);
      setLegalProofPreview(preview);
      setError('');
    } catch (validationError) {
      setError(validationError.message);
      event.target.value = '';
    }
  };

  const addBlockedDate = () => {
    if (!blockedDateInput) return;
    if (!form.blockedDates.includes(blockedDateInput)) {
      setForm((current) => ({ ...current, blockedDates: [...current.blockedDates, blockedDateInput].sort() }));
    }
    setBlockedDateInput('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    setFieldErrors({});
    try {
      if (Number(form.maximumGuests) < Number(form.minimumGuests)) {
        setFieldErrors({ maximumGuests: 'Maximum guests must be greater than or equal to minimum guests.' });
        return;
      }
      if (form.tagline && form.tagline.length > 150) {
        setFieldErrors({ tagline: 'Tagline must be at most 150 characters.' });
        return;
      }
      let coverImage = form.coverImage;
      if (coverFile) [coverImage] = await uploadVenueImages([coverFile]);
      if (!coverImage) {
        setFieldErrors({ coverImage: 'Add a primary cover image or enter an image URL.' });
        return;
      }
      const uploadedGallery = galleryFiles.length ? await uploadVenueImages(galleryFiles) : [];
      let legalProof = form.legalProof || '';
      if (legalProofFile) {
        [legalProof] = await uploadVenueImages([legalProofFile]);
      }

      const additionalCharges = form.additionalChargeName
        ? [{ name: form.additionalChargeName, amount: Number(form.additionalChargeAmount || 0) }]
        : [];
      const baseRental = Number(form.baseRentalAmount || form.startingPrice || 0);
      const seating = Number(form.diningSeatingCapacity || form.seatingCapacity || 100);

      const payload = {
        venueName: form.venueName.trim(),
        venueType: form.venueType,
        tagline: form.tagline ? form.tagline.trim() : '',
        establishmentYear: form.establishmentYear ? Number(form.establishmentYear) : undefined,
        description: form.description ? form.description.trim() : (form.tagline || form.venueName),
        primaryContactName: form.primaryContactName ? form.primaryContactName.trim() : '',
        contactPhone: form.contactPhone ? form.contactPhone.trim() : '',
        whatsappNumber: form.whatsappNumber ? form.whatsappNumber.trim() : '',
        contactEmail: form.contactEmail ? form.contactEmail.trim() : '',
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state ? form.state.trim() : 'Gujarat',
        area: form.area ? form.area.trim() : '',
        landmark: form.landmark ? form.landmark.trim() : '',
        location: form.location ? form.location.trim() : (form.area || form.city),
        pincode: form.pincode ? form.pincode.trim() : '',
        googleMapsLink: form.googleMapsLink ? form.googleMapsLink.trim() : '',
        minimumGuests: Number(form.minimumGuests || 50),
        maximumGuests: Number(form.maximumGuests || 1000),
        floatingCapacity: form.floatingCapacity ? Number(form.floatingCapacity) : undefined,
        diningSeatingCapacity: seating,
        seatingCapacity: seating,
        availableSpaces: form.availableSpaces || [],
        parking: form.parking || {
          carCapacity: Number(form.parkingCapacity || 0),
          bikeCapacity: 0,
          valetService: 'Not Available',
        },
        parkingCapacity: Number(form.parking?.carCapacity ?? form.parkingCapacity ?? 0),
        numberOfRooms: Number(form.complimentaryRooms?.guestRooms ?? form.numberOfRooms ?? 2),
        complimentaryRooms: form.complimentaryRooms || { bridalAcRooms: 1, guestRooms: 2 },
        baseRentalAmount: baseRental,
        startingPrice: baseRental,
        baseRentalFee: baseRental,
        priceType: form.priceType || 'Per Day / Per Event',
        gstApplicable: form.gstApplicable || { applicable: true, percentage: 18 },
        advancePaymentPercentage: form.advancePaymentPercentage ? form.advancePaymentPercentage.trim() : '30%',
        additionalCharges,
        cateringPolicy: form.cateringPolicy || 'In-House Only',
        decorationPolicy: form.decorationPolicy || 'Panel Decorators Only',
        djPolicy: form.djPolicy || { policy: 'Permitted up to specific time', timingLimit: '10:00 PM' },
        generalAmenities: form.generalAmenities || {},
        eventTypes: form.eventTypes || [],
        facilities: form.facilities || [],
        coverImage,
        gallery: [...form.gallery, ...uploadedGallery],
        venueVideo: form.venueVideo ? form.venueVideo.trim() : '',
        legalProof,
        cancellationPolicy: form.cancellationPolicy ? form.cancellationPolicy.trim() : '',
        advancePayment: Number(form.advancePayment || 0),
        eventDuration: Number(form.eventDuration || 8),
        termsAndConditions: form.termsAndConditions ? form.termsAndConditions.trim() : '',
        blockedDates: form.blockedDates || [],
      };
      const response = editing ? await updateVenue(id, payload) : await createVenue(payload);
      if (editing) {
        setMessage(response.message);
        setCoverFile(null);
        setLegalProofFile(null);
        setGalleryFiles([]);
        setForm((current) => ({ ...current, coverImage, gallery: payload.gallery, legalProof }));
      } else {
        navigate('/vendor/venues', { state: { notice: response.message } });
      }
    } catch (apiError) {
      setError(getError(apiError));
      setFieldErrors(apiError.response?.data?.errors || {});
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (venue) => {
    try {
      await setVenueActive(venue._id, !venue.isActive);
      await refreshList();
    } catch (apiError) {
      setError(getError(apiError));
    }
  };

  const removeVenue = async (venue) => {
    if (!window.confirm(`Delete "${venue.venueName}"? Venues with booking records must be deactivated instead.`)) return;
    try {
      await deleteVenue(venue._id);
      await refreshList();
    } catch (apiError) {
      setError(getError(apiError));
    }
  };

  // Interactive Availability Modal State
  const [managingAvailabilityVenue, setManagingAvailabilityVenue] = useState(null);
  const [blockedDetails, setBlockedDetails] = useState([]);
  const [addDateInput, setAddDateInput] = useState('');
  const [addReasonInput, setAddReasonInput] = useState('Manually blocked');

  const openAvailabilityModal = (venue) => {
    const details = (venue.blockedDateDetails && venue.blockedDateDetails.length > 0)
      ? venue.blockedDateDetails.map((d) => ({
          date: new Date(d.date).toISOString().slice(0, 10),
          reason: d.reason || 'Manually blocked',
        }))
      : (venue.blockedDates || []).map((date) => ({
          date: new Date(date).toISOString().slice(0, 10),
          reason: 'Manually blocked',
        }));

    setManagingAvailabilityVenue(venue);
    setBlockedDetails(details);
    setAddDateInput(new Date().toISOString().slice(0, 10));
    setAddReasonInput('Manually blocked');
  };

  const handleAddBlockedDate = () => {
    if (!addDateInput) return;
    if (blockedDetails.some((item) => item.date === addDateInput)) {
      alert('This date is already blocked.');
      return;
    }
    setBlockedDetails((prev) => [...prev, { date: addDateInput, reason: addReasonInput || 'Manually blocked' }]);
  };

  const handleRemoveBlockedDate = (targetDate) => {
    setBlockedDetails((prev) => prev.filter((item) => item.date !== targetDate));
  };

  const handleSaveAvailability = async () => {
    if (!managingAvailabilityVenue) return;
    try {
      const datesArray = blockedDetails.map((item) => item.date);
      await updateBlockedDates(managingAvailabilityVenue._id, datesArray, blockedDetails);
      setManagingAvailabilityVenue(null);
      await refreshList();
    } catch (apiError) {
      setError(getError(apiError));
    }
  };

  if (loading && !adding) return <main className="venue-state">Loading your venues…</main>;

  if (!showForm) {
    return (
      <main className="venue-management-page">
        <header className="venue-management-heading">
          <div><p className="eyebrow">Vendor workspace</p><h1>Wedding Venues</h1><p>Present your space beautifully and keep its availability up to date.</p></div>
          <Link className="primary-button" to="/vendor/venues/add">Add a venue</Link>
        </header>
        {error && <div className="venue-alert error" role="alert">{error}</div>}
        {loading ? <div className="venue-state">Loading venues…</div> : venues.length === 0 ? (
          <div className="venue-state"><h2>Your venue story starts here.</h2><p>Add your first wedding venue to submit it for platform review.</p><Link className="primary-button" to="/vendor/venues/add">Create a venue listing</Link></div>
        ) : (
          <div className="vendor-venue-grid">
            {venues.map((venue) => (
              <article className="vendor-venue-card" key={venue._id}>
                <VenueImage className="vendor-venue-cover" src={venue.coverImage} alt={`${venue.venueName} cover`} />
                <div className="vendor-venue-card-content">
                  <div className="venue-title-status"><div><h2>{venue.venueName}</h2><p>{venue.city}, {venue.state} · {venue.venueType}</p></div><span className={`moderation-badge ${venue.approvalStatus}`}>{venue.approvalStatus}</span></div>
                  <p className="vendor-venue-price">{formatPrice(venue.startingPrice)} <span>{venue.priceType}</span></p>
                  <p className="venue-capacity">{venue.minimumGuests}–{Math.min(venue.maximumGuests, venue.seatingCapacity)} guests · {venue.isActive ? 'Active listing' : 'Inactive listing'}</p>
                  <div className="vendor-venue-actions">
                    <Link to={`/vendor/venues/edit/${venue._id}`}>Edit</Link>
                    <Link to={`/vendor/venues/${venue._id}/bookings`}>Booking requests</Link>
                    <button type="button" onClick={() => toggleActive(venue)}>{venue.isActive ? 'Deactivate' : 'Activate'}</button>
                    <button type="button" onClick={() => openAvailabilityModal(venue)}>📅 Manage Availability & Blocked Dates ({venue.blockedDates?.length || 0})</button>
                    <button type="button" className="danger-link" onClick={() => removeVenue(venue)}>Delete</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* INTERACTIVE DATE AVAILABILITY MODAL */}
        {managingAvailabilityVenue && (
          <div className="modal-overlay position-fixed top-0 start-0 w-100 h-100 bg-dark bg-opacity-50 d-flex align-items-center justify-content-center p-3" style={{ zIndex: 1050 }}>
            <div className="card shadow-lg border-0 rounded-3 p-4 bg-white" style={{ maxWidth: '580px', width: '95%' }}>
              <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
                <h3 className="h5 fw-bold text-dark mb-0">📅 Manage Available & Blocked Dates</h3>
                <button type="button" className="btn-close" onClick={() => setManagingAvailabilityVenue(null)}></button>
              </div>

              <p className="text-muted small mb-3">
                Venue: <strong>{managingAvailabilityVenue.venueName}</strong> ({managingAvailabilityVenue.city})
              </p>

              {/* ADD NEW BLOCKED DATE */}
              <div className="p-3 bg-light rounded border mb-3">
                <h4 className="h6 fw-bold text-dark mb-2">Block a Date</h4>
                <div className="row g-2">
                  <div className="col-12 col-md-5">
                    <input
                      type="date"
                      className="form-control form-control-sm"
                      value={addDateInput}
                      onChange={(e) => setAddDateInput(e.target.value)}
                    />
                  </div>
                  <div className="col-12 col-md-5">
                    <select
                      className="form-select form-select-sm"
                      value={addReasonInput}
                      onChange={(e) => setAddReasonInput(e.target.value)}
                    >
                      <option value="Manually blocked">Manually Blocked</option>
                      <option value="Private Event">Private Event</option>
                      <option value="Maintenance">Maintenance & Renovation</option>
                      <option value="Already Confirmed Wedding">Already Confirmed Wedding</option>
                    </select>
                  </div>
                  <div className="col-12 col-md-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-primary w-100 fw-bold"
                      onClick={handleAddBlockedDate}
                    >
                      + Block
                    </button>
                  </div>
                </div>
              </div>

              {/* CURRENTLY BLOCKED DATES LIST */}
              <div className="mb-3">
                <h4 className="h6 fw-bold text-dark mb-2">Currently Blocked Dates ({blockedDetails.length})</h4>
                {blockedDetails.length === 0 ? (
                  <p className="text-muted small mb-0">No dates are currently blocked for this venue.</p>
                ) : (
                  <div className="list-group list-group-flush border rounded overflow-auto" style={{ maxHeight: '180px' }}>
                    {blockedDetails.map((item, idx) => (
                      <div className="list-group-item d-flex justify-content-between align-items-center py-2 px-3 small" key={idx}>
                        <div>
                          <strong className="text-danger">📆 {item.date}</strong> — <span className="text-muted">{item.reason}</span>
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-success py-0 px-2"
                          onClick={() => handleRemoveBlockedDate(item.date)}
                        >
                          ✓ Unblock / Make Available
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="d-flex justify-content-end gap-2 pt-2 border-top">
                <button type="button" className="btn btn-secondary" onClick={() => setManagingAvailabilityVenue(null)}>Cancel</button>
                <button type="button" className="btn btn-success fw-bold" onClick={handleSaveAvailability}>
                  💾 Save Availability Changes
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    );
  }

  return (
    <main className="venue-management-page venue-form-page">
      <Link className="back-link" to="/vendor/venues">← Back to Wedding Venues</Link>
      <header className="venue-management-heading"><div><p className="eyebrow">Venue listing</p><h1>{editing ? 'Edit your venue' : 'Add a wedding venue'}</h1><p>Complete the details couples need to plan with confidence.</p><p>New or edited listings are reviewed before appearing publicly.</p></div></header>
      {error && <div className="venue-alert error" role="alert">{error}</div>}
      {message && <div className="venue-alert success" role="status">{message}</div>}

      <form className="venue-edit-form" onSubmit={handleSubmit}>
        <VenueFields
          form={form}
          setForm={setForm}
          fieldErrors={fieldErrors}
          selectCover={selectCover}
          selectGallery={selectGallery}
          coverPreview={coverPreview}
          galleryPreviews={galleryPreviews}
          selectLegalProof={selectLegalProof}
          legalProofPreview={legalProofPreview}
        />

        {error && <div className="venue-alert error" role="alert">{error}</div>}
        {message && <div className="venue-alert success" role="status">{message}</div>}
        <div className="venue-form-submit-row">
          <p className="text-muted small mb-0">
            🔒 Submitted listings & legal proof are verified by Admin before becoming publicly visible to couples.
          </p>
          <button className="primary-button" type="submit" disabled={saving}>
            {saving ? 'Submitting Venue…' : editing ? 'Save & Submit Venue' : 'Submit Venue for Admin Approval'}
          </button>
        </div>
      </form>
    </main>
  );
}

function FieldError({ value }) {
  return value ? <small className="field-error">{value}</small> : null;
}
