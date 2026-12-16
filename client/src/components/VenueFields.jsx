import { useState } from 'react';
import VenueImage from './VenueImage';

const VENUE_TYPES_OPTIONS = [
  'Banquet Hall',
  'Lawn / Farmhouse',
  'Resort / Hotel',
  'Open Terrace',
  'Destination Wedding Property',
];

const PRICING_TYPES_OPTIONS = [
  'Per Day / Per Event',
  'Per Plate',
  'Hourly Basis',
];

const AVAILABLE_SPACES_OPTIONS = [
  'Indoor AC Hall',
  'Outdoor Lawn',
  'Poolside Area',
  'Open Terrace',
];

const GENERAL_AMENITIES_OPTIONS = [
  { key: 'powerBackup247', label: '24/7 Power Backup', icon: '⚡' },
  { key: 'centralAc', label: 'Central AC', icon: '❄️' },
  { key: 'changingRoomsWithLockers', label: 'Changing Rooms with Lockers', icon: '🔐' },
  { key: 'wheelchairAccessible', label: 'Wheelchair Accessible', icon: '♿' },
  { key: 'securityCctv', label: 'Security Guards & CCTV', icon: '📹' },
];

export default function VenueFields({
  form = {},
  setForm,
  fieldErrors = {},
  selectCover,
  selectGallery,
  coverPreview,
  galleryPreviews = [],
  selectLegalProof,
  legalProofPreview,
}) {
  const [blockedDateInput, setBlockedDateInput] = useState('');

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleNestedChange = (parentKey, childKey, value) => {
    setForm((prev) => ({
      ...prev,
      [parentKey]: {
        ...(prev[parentKey] || {}),
        [childKey]: value,
      },
    }));
  };

  const toggleAvailableSpace = (space) => {
    setForm((prev) => {
      const current = Array.isArray(prev.availableSpaces) ? prev.availableSpaces : [];
      const updated = current.includes(space)
        ? current.filter((item) => item !== space)
        : [...current, space];
      return { ...prev, availableSpaces: updated };
    });
  };

  const toggleGeneralAmenity = (key) => {
    setForm((prev) => {
      const currentAmenities =
        prev.generalAmenities && typeof prev.generalAmenities === 'object' && !Array.isArray(prev.generalAmenities)
          ? prev.generalAmenities
          : {};
      return {
        ...prev,
        generalAmenities: {
          ...currentAmenities,
          [key]: !currentAmenities[key],
        },
      };
    });
  };

  const addBlockedDate = () => {
    if (!blockedDateInput) return;
    const current = form.blockedDates || [];
    if (!current.includes(blockedDateInput)) {
      setForm((prev) => ({
        ...prev,
        blockedDates: [...current, blockedDateInput].sort(),
      }));
    }
    setBlockedDateInput('');
  };

  const removeBlockedDate = (date) => {
    setForm((prev) => ({
      ...prev,
      blockedDates: (prev.blockedDates || []).filter((item) => item !== date),
    }));
  };

  const removeGalleryImage = (indexToRemove) => {
    setForm((prev) => ({
      ...prev,
      gallery: (prev.gallery || []).filter((_, idx) => idx !== indexToRemove),
    }));
  };

  const taglineLength = (form.tagline || '').length;

  return (
    <div className="venue-form-sections">
      {/* ========================================================
          SECTION 1: BASIC VENUE INFORMATION
         ======================================================== */}
      <section className="venue-form-section">
        <div className="venue-form-section-heading">
          <span>01</span>
          <div>
            <h2>Section 1: Basic Venue Information</h2>
            <p>Introduce your venue with its title, type, and heritage.</p>
          </div>
        </div>

        <div className="venue-form-grid">
          <label className="form-full">
            Venue Name *
            <input
              name="venueName"
              value={form.venueName || ''}
              onChange={handleChange}
              placeholder="e.g. Royal Palace Lawns & Banquet"
              required
            />
            {fieldErrors.venueName && <small className="field-error">{fieldErrors.venueName}</small>}
          </label>

          <label>
            Venue Type *
            <select
              name="venueType"
              value={form.venueType || ''}
              onChange={handleChange}
              required
            >
              <option value="">Select Venue Type</option>
              {VENUE_TYPES_OPTIONS.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
            {fieldErrors.venueType && <small className="field-error">{fieldErrors.venueType}</small>}
          </label>

          <label>
            Establishment Year
            <input
              type="number"
              name="establishmentYear"
              min="1800"
              max={new Date().getFullYear()}
              value={form.establishmentYear || ''}
              onChange={handleChange}
              placeholder="e.g. 2015"
            />
            {fieldErrors.establishmentYear && <small className="field-error">{fieldErrors.establishmentYear}</small>}
          </label>

          <label className="form-full">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Tagline / Short Description (Max 150 characters)</span>
              <small style={{ color: taglineLength > 150 ? '#ef4444' : '#64748b' }}>
                {taglineLength}/150
              </small>
            </div>
            <textarea
              name="tagline"
              value={form.tagline || ''}
              onChange={handleChange}
              maxLength="150"
              rows="2"
              placeholder="A lavish green paradise for unforgettable royal weddings and receptions..."
            />
            {fieldErrors.tagline && <small className="field-error">{fieldErrors.tagline}</small>}
          </label>

          <label className="form-full">
            Full Venue Description *
            <textarea
              name="description"
              value={form.description || ''}
              onChange={handleChange}
              rows="4"
              placeholder="Describe the venue architecture, ambient lighting, guest hospitality, dining setup, and overall wedding experience..."
              required
            />
            {fieldErrors.description && <small className="field-error">{fieldErrors.description}</small>}
          </label>
        </div>
      </section>

      {/* ========================================================
          SECTION 2: LOCATION & CONTACT DETAILS
         ======================================================== */}
      <section className="venue-form-section">
        <div className="venue-form-section-heading">
          <span>02</span>
          <div>
            <h2>Section 2: Location & Contact Details</h2>
            <p>Provide exact physical address and direct vendor points of contact.</p>
          </div>
        </div>

        <div className="venue-form-grid">
          <label className="form-full">
            Street Address *
            <textarea
              name="address"
              value={form.address || ''}
              onChange={handleChange}
              rows="2"
              placeholder="Plot No. 42, Opposite Grand Diamond Club, Dumas Road..."
              required
            />
            {fieldErrors.address && <small className="field-error">{fieldErrors.address}</small>}
          </label>

          <label>
            Area / Locality *
            <input
              name="area"
              value={form.area || ''}
              onChange={handleChange}
              placeholder="e.g. Piplod / Vesu, Surat"
              required
            />
            {fieldErrors.area && <small className="field-error">{fieldErrors.area}</small>}
          </label>

          <label>
            City *
            <input
              name="city"
              value={form.city || ''}
              onChange={handleChange}
              placeholder="e.g. Surat"
              required
            />
            {fieldErrors.city && <small className="field-error">{fieldErrors.city}</small>}
          </label>

          <label>
            Pincode *
            <input
              type="text"
              name="pincode"
              value={form.pincode || ''}
              onChange={handleChange}
              placeholder="e.g. 395007"
              required
            />
            {fieldErrors.pincode && <small className="field-error">{fieldErrors.pincode}</small>}
          </label>

          <label>
            Google Maps Location Link
            <input
              type="url"
              name="googleMapsLink"
              value={form.googleMapsLink || ''}
              onChange={handleChange}
              placeholder="https://maps.app.goo.gl/..."
            />
          </label>

          <label>
            Primary Contact Person Name *
            <input
              name="primaryContactName"
              value={form.primaryContactName || ''}
              onChange={handleChange}
              placeholder="e.g. Rajeshbhai Patel"
            />
          </label>

          <label>
            Contact Number (Phone) *
            <input
              type="tel"
              name="contactPhone"
              value={form.contactPhone || ''}
              onChange={handleChange}
              placeholder="e.g. +91 9876543210"
              required
            />
          </label>

          <label>
            WhatsApp Number *
            <input
              type="tel"
              name="whatsappNumber"
              value={form.whatsappNumber || ''}
              onChange={handleChange}
              placeholder="e.g. +91 9876543210"
            />
          </label>

          <label>
            Official Email Address *
            <input
              type="email"
              name="contactEmail"
              value={form.contactEmail || ''}
              onChange={handleChange}
              placeholder="info@royalpalace.com"
            />
          </label>
        </div>
      </section>

      {/* ========================================================
          SECTION 3: CAPACITY & INFRASTRUCTURE
         ======================================================== */}
      <section className="venue-form-section">
        <div className="venue-form-section-heading">
          <span>03</span>
          <div>
            <h2>Section 3: Capacity & Infrastructure</h2>
            <p>Define crowd capacity, seating limits, spaces, and parking arrangements.</p>
          </div>
        </div>

        <div className="venue-form-grid">
          <label>
            Floating Crowd Capacity (Max standing guests) *
            <input
              type="number"
              name="floatingCapacity"
              min="1"
              value={form.floatingCapacity || ''}
              onChange={handleChange}
              placeholder="e.g. 1500"
              required
            />
            {fieldErrors.floatingCapacity && <small className="field-error">{fieldErrors.floatingCapacity}</small>}
          </label>

          <label>
            Dining Seating Capacity (Guests who can dine at once) *
            <input
              type="number"
              name="diningSeatingCapacity"
              min="1"
              value={form.diningSeatingCapacity || form.seatingCapacity || ''}
              onChange={(e) => {
                const val = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  diningSeatingCapacity: val,
                  seatingCapacity: val,
                }));
              }}
              placeholder="e.g. 500"
              required
            />
            {fieldErrors.seatingCapacity && <small className="field-error">{fieldErrors.seatingCapacity}</small>}
          </label>

          <label>
            Minimum Guest Booking Threshold *
            <input
              type="number"
              name="minimumGuests"
              min="1"
              value={form.minimumGuests || ''}
              onChange={handleChange}
              placeholder="e.g. 200"
              required
            />
            {fieldErrors.minimumGuests && <small className="field-error">{fieldErrors.minimumGuests}</small>}
          </label>

          <label>
            Maximum Total Guest Capacity *
            <input
              type="number"
              name="maximumGuests"
              min="1"
              value={form.maximumGuests || ''}
              onChange={handleChange}
              placeholder="e.g. 2000"
              required
            />
            {fieldErrors.maximumGuests && <small className="field-error">{fieldErrors.maximumGuests}</small>}
          </label>
        </div>

        {/* Available Spaces Multi-select */}
        <div style={{ marginTop: '20px' }}>
          <label className="form-label" style={{ fontWeight: '600', marginBottom: '8px', display: 'block' }}>
            Available Spaces * (Multi-select)
          </label>
          <div className="facility-checkbox-grid">
            {AVAILABLE_SPACES_OPTIONS.map((space) => {
              const isChecked = Array.isArray(form.availableSpaces) && form.availableSpaces.includes(space);
              return (
                <label key={space} className={`facility-checkbox ${isChecked ? 'checked' : ''}`}>
                  <input
                    type="checkbox"
                    checked={Boolean(isChecked)}
                    onChange={() => toggleAvailableSpace(space)}
                  />
                  <span className="custom-check" aria-hidden="true">{isChecked ? '✓' : ''}</span>
                  {space}
                </label>
              );
            })}
          </div>
        </div>

        {/* Parking Space Availability */}
        <div style={{ marginTop: '20px', padding: '16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <h4 style={{ margin: '0 0 12px', fontSize: '0.95rem', fontWeight: 600, color: '#1e293b' }}>
            🚗 Parking Space Availability
          </h4>
          <div className="venue-form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
            <label>
              Car Capacity (Vehicles)
              <input
                type="number"
                min="0"
                value={form.parking?.carCapacity ?? form.parkingCapacity ?? '0'}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  handleNestedChange('parking', 'carCapacity', val);
                  setForm((p) => ({ ...p, parkingCapacity: val }));
                }}
                placeholder="e.g. 150"
              />
            </label>
            <label>
              Bike Capacity (Two-wheelers)
              <input
                type="number"
                min="0"
                value={form.parking?.bikeCapacity ?? '0'}
                onChange={(e) => handleNestedChange('parking', 'bikeCapacity', Number(e.target.value))}
                placeholder="e.g. 300"
              />
            </label>
            <label>
              Valet Service
              <select
                value={form.parking?.valetService || 'Not Available'}
                onChange={(e) => handleNestedChange('parking', 'valetService', e.target.value)}
              >
                <option value="Available">Available</option>
                <option value="Not Available">Not Available</option>
              </select>
            </label>
          </div>
        </div>
      </section>

      {/* ========================================================
          SECTION 4: PRICING & FINANCIAL POLICIES
         ======================================================== */}
      <section className="venue-form-section">
        <div className="venue-form-section-heading">
          <span>04</span>
          <div>
            <h2>Section 4: Pricing & Financial Policies</h2>
            <p>Configure pricing structure, tax rules, and booking advance percentages.</p>
          </div>
        </div>

        <div style={{ marginBottom: '18px' }}>
          <label style={{ fontWeight: '600', display: 'block', marginBottom: '8px' }}>
            Rental Pricing Type *
          </label>
          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
            {PRICING_TYPES_OPTIONS.map((pt) => (
              <label key={pt} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '500' }}>
                <input
                  type="radio"
                  name="priceType"
                  value={pt}
                  checked={form.priceType === pt || (!form.priceType && pt === 'Per Day / Per Event')}
                  onChange={handleChange}
                />
                {pt}
              </label>
            ))}
          </div>
        </div>

        <div className="venue-form-grid">
          <label>
            Base Rental Amount (INR ₹) *
            <input
              type="number"
              name="baseRentalAmount"
              min="0"
              value={form.baseRentalAmount || form.startingPrice || ''}
              onChange={(e) => {
                const val = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  baseRentalAmount: val,
                  startingPrice: val,
                  baseRentalFee: val,
                }));
              }}
              placeholder="e.g. 500000"
              required
            />
            {fieldErrors.startingPrice && <small className="field-error">{fieldErrors.startingPrice}</small>}
          </label>

          <label>
            GST Applicable *
            <select
              value={form.gstApplicable?.applicable === false ? 'No' : 'Yes'}
              onChange={(e) => {
                const isYes = e.target.value === 'Yes';
                setForm((prev) => ({
                  ...prev,
                  gstApplicable: {
                    applicable: isYes,
                    percentage: isYes ? (prev.gstApplicable?.percentage || 18) : 0,
                  },
                }));
              }}
            >
              <option value="Yes">Yes (GST Applicable)</option>
              <option value="No">No (GST Exempt / Inclusive)</option>
            </select>
          </label>

          {form.gstApplicable?.applicable !== false && (
            <label>
              GST Rate Percentage (%)
              <select
                value={form.gstApplicable?.percentage ?? 18}
                onChange={(e) => handleNestedChange('gstApplicable', 'percentage', Number(e.target.value))}
              >
                <option value="18">18% (Standard Wedding Venue GST)</option>
                <option value="12">12% (Hotel / Banquet Slab)</option>
                <option value="5">5% (Composite Slab)</option>
              </select>
            </label>
          )}

          <label>
            Advance Booking Payment Percentage (%) *
            <input
              type="number"
              name="advancePaymentPercentage"
              min="1"
              max="100"
              value={String(form.advancePaymentPercentage || '30').replace('%', '')}
              onChange={(e) => setForm((p) => ({ ...p, advancePaymentPercentage: `${e.target.value}%` }))}
              placeholder="e.g. 30"
              required
            />
          </label>

          <label className="form-full">
            Cancellation Policy Details *
            <textarea
              name="cancellationPolicy"
              value={form.cancellationPolicy || ''}
              onChange={handleChange}
              rows="3"
              placeholder="e.g. 100% refund if cancelled 60+ days before event. 50% refund between 30-60 days. Non-refundable within 30 days of event date."
              required
            />
          </label>
        </div>
      </section>

      {/* ========================================================
          SECTION 5: AMENITIES, RULES & RESTRICTIONS
         ======================================================== */}
      <section className="venue-form-section">
        <div className="venue-form-section-heading">
          <span>05</span>
          <div>
            <h2>Section 5: Amenities, Rules & Restrictions</h2>
            <p>Specify complimentary rooms, vendor policies, sound permissions, and general amenities.</p>
          </div>
        </div>

        {/* Complimentary Rooms Provided */}
        <div style={{ marginBottom: '20px', padding: '16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <h4 style={{ margin: '0 0 12px', fontSize: '0.95rem', fontWeight: 600, color: '#1e293b' }}>
            🛏️ Complimentary Rooms Provided
          </h4>
          <div className="venue-form-grid">
            <label>
              AC Rooms for Bride / Groom
              <input
                type="number"
                min="0"
                value={form.complimentaryRooms?.bridalAcRooms ?? 1}
                onChange={(e) => handleNestedChange('complimentaryRooms', 'bridalAcRooms', Number(e.target.value))}
                placeholder="e.g. 2"
              />
            </label>
            <label>
              Number of Guest Rooms
              <input
                type="number"
                min="0"
                value={form.complimentaryRooms?.guestRooms ?? form.numberOfRooms ?? 2}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  handleNestedChange('complimentaryRooms', 'guestRooms', val);
                  setForm((p) => ({ ...p, numberOfRooms: val }));
                }}
                placeholder="e.g. 5"
              />
            </label>
          </div>
        </div>

        {/* In-House vs Outside Policies */}
        <div style={{ marginBottom: '20px', padding: '16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <h4 style={{ margin: '0 0 12px', fontSize: '0.95rem', fontWeight: 600, color: '#1e293b' }}>
            📜 In-House vs Outside Policies
          </h4>
          <div className="venue-form-grid">
            <label>
              Catering Policy *
              <select
                name="cateringPolicy"
                value={form.cateringPolicy || 'In-House Only'}
                onChange={handleChange}
              >
                <option value="In-House Only">In-House Only</option>
                <option value="Outside Allowed">Outside Allowed</option>
              </select>
            </label>

            <label>
              Decoration Policy *
              <select
                name="decorationPolicy"
                value={form.decorationPolicy || 'Panel Decorators Only'}
                onChange={handleChange}
              >
                <option value="Panel Decorators Only">Panel Decorators Only</option>
                <option value="Outside Allowed">Outside Allowed</option>
              </select>
            </label>

            <label>
              DJ / Sound Policy *
              <select
                value={form.djPolicy?.policy || 'Permitted up to specific time'}
                onChange={(e) => handleNestedChange('djPolicy', 'policy', e.target.value)}
              >
                <option value="Permitted up to specific time">Permitted up to specific time</option>
                <option value="Not allowed">Not allowed</option>
              </select>
            </label>

            {form.djPolicy?.policy !== 'Not allowed' && (
              <label>
                DJ Cut-off Timing
                <input
                  type="text"
                  value={form.djPolicy?.timingLimit || '10:00 PM'}
                  onChange={(e) => handleNestedChange('djPolicy', 'timingLimit', e.target.value)}
                  placeholder="e.g. 10:00 PM"
                />
              </label>
            )}
          </div>
        </div>

        {/* General Amenities Checkboxes */}
        <div>
          <label style={{ fontWeight: '600', display: 'block', marginBottom: '8px' }}>
            General Amenities *
          </label>
          <div className="facility-checkbox-grid">
            {GENERAL_AMENITIES_OPTIONS.map((item) => {
              const isChecked = Boolean(form.generalAmenities?.[item.key]);
              return (
                <label key={item.key} className={`facility-checkbox ${isChecked ? 'checked' : ''}`}>
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => toggleGeneralAmenity(item.key)}
                  />
                  <span className="custom-check" aria-hidden="true">{isChecked ? '✓' : ''}</span>
                  <span>{item.icon} {item.label}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Additional Rules & Terms */}
        <div style={{ marginTop: '20px' }}>
          <label className="form-full">
            Venue Terms & Conditions / House Rules
            <textarea
              name="termsAndConditions"
              value={form.termsAndConditions || ''}
              onChange={handleChange}
              rows="3"
              placeholder="e.g. Crackers permitted only outside the gate. Alcohol consumption subject to state permit. Decoration setup allowed from 6:00 AM."
            />
          </label>
        </div>

        {/* Blocked Dates */}
        <div className="blocked-date-editor" style={{ marginTop: '20px' }}>
          <label htmlFor="blocked-date-input">Block Unavailable Dates (Maintenance / Private Events)</label>
          <div style={{ display: 'flex', gap: '10px' }}>
            <input
              id="blocked-date-input"
              type="date"
              value={blockedDateInput}
              onChange={(e) => setBlockedDateInput(e.target.value)}
            />
            <button type="button" className="secondary-button" onClick={addBlockedDate}>
              Block Date
            </button>
          </div>
        </div>

        <div className="blocked-date-tags" style={{ marginTop: '10px' }}>
          {form.blockedDates && form.blockedDates.length > 0 ? (
            form.blockedDates.map((date) => (
              <button key={date} type="button" onClick={() => removeBlockedDate(date)}>
                {date} ×
              </button>
            ))
          ) : (
            <p className="dashboard-empty" style={{ margin: '8px 0', fontSize: '0.85rem' }}>No dates blocked yet.</p>
          )}
        </div>
      </section>

      {/* ========================================================
          SECTION 6: MEDIA GALLERY & PROOFS
         ======================================================== */}
      <section className="venue-form-section">
        <div className="venue-form-section-heading">
          <span>06</span>
          <div>
            <h2>Section 6: Media Gallery & Proofs</h2>
            <p>Upload visual showcase images, virtual tour links, and official legal ownership proof.</p>
          </div>
        </div>

        <div className="venue-form-grid">
          {/* Primary Cover Image */}
          <div className="form-full" style={{ padding: '16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <label style={{ fontWeight: '600', display: 'block', marginBottom: '8px' }}>
              Primary Cover Image * (Upload or Image URL)
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
              <div>
                <small style={{ display: 'block', marginBottom: '4px', color: '#64748b' }}>Upload Cover File:</small>
                <input type="file" accept="image/*" onChange={selectCover} />
              </div>
              <div>
                <small style={{ display: 'block', marginBottom: '4px', color: '#64748b' }}>Or Image URL:</small>
                <input
                  type="text"
                  name="coverImage"
                  value={form.coverImage || ''}
                  onChange={handleChange}
                  placeholder="https://... or /uploads/demo/..."
                />
              </div>
            </div>

            {(coverPreview || form.coverImage) && (
              <div style={{ marginTop: '12px' }}>
                <small style={{ fontWeight: '600', color: '#0f172a' }}>Cover Preview:</small>
                <div style={{ maxHeight: '180px', overflow: 'hidden', borderRadius: '6px', marginTop: '6px', border: '1px solid #cbd5e1' }}>
                  <VenueImage src={coverPreview || form.coverImage} alt="Cover preview" style={{ width: '100%', maxHeight: '180px', objectFit: 'cover' }} />
                </div>
              </div>
            )}
            {fieldErrors.coverImage && <small className="field-error">{fieldErrors.coverImage}</small>}
          </div>

          {/* Gallery Images (Multiple 4 to 10 images) */}
          <div className="form-full" style={{ padding: '16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <label style={{ fontWeight: '600', margin: 0 }}>
                Gallery Images (Upload 4 to 10 photos) *
              </label>
              <span className="badge bg-primary" style={{ fontSize: '0.8rem' }}>
                Total: {(form.gallery?.length || 0) + galleryPreviews.length} images
              </span>
            </div>
            <p style={{ fontSize: '0.85rem', color: '#64748b', margin: '0 0 10px' }}>
              Upload high-resolution photographs of the lawns, dining halls, stage, bridal suites, and evening decor.
            </p>
            <input type="file" accept="image/*" multiple onChange={selectGallery} />

            {/* Existing and newly chosen gallery previews */}
            {((form.gallery && form.gallery.length > 0) || (galleryPreviews && galleryPreviews.length > 0)) && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: '10px', marginTop: '15px' }}>
                {(form.gallery || []).map((imgUrl, idx) => (
                  <div key={imgUrl} style={{ position: 'relative', height: '80px', borderRadius: '6px', overflow: 'hidden', border: '1px solid #cbd5e1' }}>
                    <VenueImage src={imgUrl} alt={`Gallery ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <button
                      type="button"
                      onClick={() => removeGalleryImage(idx)}
                      style={{ position: 'absolute', top: 2, right: 2, background: 'rgba(0,0,0,0.6)', color: '#fff', border: 'none', borderRadius: '50%', width: '20px', height: '20px', fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      title="Remove image"
                    >
                      ×
                    </button>
                  </div>
                ))}
                {galleryPreviews.map((previewUrl, idx) => (
                  <div key={previewUrl} style={{ position: 'relative', height: '80px', borderRadius: '6px', overflow: 'hidden', border: '2px solid #3b82f6' }}>
                    <img src={previewUrl} alt={`New upload ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <span style={{ position: 'absolute', bottom: 2, left: 2, background: '#3b82f6', color: '#fff', fontSize: '9px', padding: '1px 4px', borderRadius: '3px' }}>New</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Venue Video / 360 Tour Link */}
          <label className="form-full">
            Venue Video / 360 Tour Link (Optional)
            <input
              type="url"
              name="venueVideo"
              value={form.venueVideo || ''}
              onChange={handleChange}
              placeholder="e.g. https://www.youtube.com/watch?v=... or Matterport 360 tour URL"
            />
          </label>

          {/* Legal / Ownership Proof */}
          <div className="form-full" style={{ padding: '18px', background: '#f0fdf4', borderRadius: '8px', border: '1px solid #86efac' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
              <span style={{ fontSize: '1.2rem' }}>🔒</span>
              <strong style={{ color: '#166534', fontSize: '1rem' }}>
                Legal / Ownership Proof (For Admin verification only, hidden from users) *
              </strong>
            </div>
            <p style={{ fontSize: '0.85rem', color: '#15803d', margin: '0 0 12px' }}>
              Upload property deed, electricity bill, GST registration, or venue lease agreement. This document is kept strictly confidential and reviewed only by the Admin team for listing verification.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
              <div>
                <small style={{ display: 'block', marginBottom: '4px', color: '#166534', fontWeight: '500' }}>Upload Proof Document / Image:</small>
                <input type="file" accept="image/*,.pdf" onChange={selectLegalProof} />
              </div>
              <div>
                <small style={{ display: 'block', marginBottom: '4px', color: '#166534', fontWeight: '500' }}>Or Document URL / Reference:</small>
                <input
                  type="text"
                  name="legalProof"
                  value={form.legalProof || ''}
                  onChange={handleChange}
                  placeholder="https://... or doc reference"
                />
              </div>
            </div>

            {(legalProofPreview || form.legalProof) && (
              <div style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span className="badge bg-success">✓ Proof Document Attached</span>
                <span style={{ fontSize: '0.85rem', color: '#166534' }}>Verified for Admin Moderation</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Admin Approval Notice Banner */}
      <div style={{ padding: '16px', background: '#eff6ff', borderRadius: '8px', border: '1px solid #bfdbfe', marginTop: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '1.4rem' }}>ℹ️</span>
          <div>
            <strong style={{ color: '#1e40af' }}>Admin Review & Approval Process</strong>
            <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: '#1e3a8a' }}>
              Once you submit this venue, our Admin team verifies the legal ownership and infrastructure standards. Your listing will automatically go live across the Wedding Planner marketplace immediately upon Admin approval.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
