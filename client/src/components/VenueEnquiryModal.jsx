import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { createVenueEnquiry } from '../services/venueEnquiryService';

export default function VenueEnquiryModal({ venue, initialDate = '', onClose, onSuccess }) {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  const [fullName, setFullName] = useState(user?.name || user?.fullName || '');
  const [phone, setPhone] = useState(user?.whatsappNumber || user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');

  const [eventType, setEventType] = useState('Wedding');
  const [days, setDays] = useState([{ dayNumber: 1, eventDate: initialDate || '', timeSlot: 'Full Day' }]);

  const [guestCount, setGuestCount] = useState(String(venue?.minimumGuests || 200));
  const [cateringRequired, setCateringRequired] = useState(true);
  const [decorationRequired, setDecorationRequired] = useState(true);
  const [roomsNeeded, setRoomsNeeded] = useState(String(venue?.complimentaryRooms?.guestRooms || 2));
  const [message, setMessage] = useState('');

  const [requestVisit, setRequestVisit] = useState(true);
  const [visitDate, setVisitDate] = useState('');
  const [visitTime, setVisitTime] = useState('16:00');
  const [visitVisitors, setVisitVisitors] = useState('2');
  const [visitNotes, setVisitNotes] = useState('');

  const addDay = () => {
    setDays((prev) => [...prev, { dayNumber: prev.length + 1, eventDate: '', timeSlot: 'Full Day' }]);
  };

  const removeDay = (indexToRemove) => {
    if (days.length <= 1) return;
    setDays((prev) =>
      prev.filter((_, idx) => idx !== indexToRemove).map((day, idx) => ({ ...day, dayNumber: idx + 1 }))
    );
  };

  const handleDayChange = (index, field, value) => {
    setDays((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const isDateBlocked = (dateStr) => {
    if (!dateStr) return false;
    return (venue?.blockedDates || []).some((blocked) => {
      const parsed = new Date(blocked);
      return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === dateStr;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    if (!user) {
      navigate('/login');
      return;
    }

    if (!fullName.trim() || !phone.trim() || !email.trim()) {
      setError('Please provide your complete contact information in Section 1.');
      return;
    }

    if (days.some((d) => !d.eventDate)) {
      setError('Please select an event date for all scheduled days in Section 2.');
      return;
    }

    const blockedDay = days.find((d) => isDateBlocked(d.eventDate));
    if (blockedDay) {
      setError(`${blockedDay.eventDate} is blocked/unavailable at this venue. Please select another date.`);
      return;
    }

    const gCount = Number(guestCount);
    if (!gCount || gCount < 1) {
      setError('Please enter a valid guest count in Section 3.');
      return;
    }

    if (requestVisit) {
      if (!visitDate || !visitTime) {
        setError('Please select your preferred Venue Visit Date and Time in Section 2 (or uncheck the visit request).');
        return;
      }
      const visitDateTime = new Date(`${visitDate}T${visitTime}:00`);
      if (Number.isNaN(visitDateTime.getTime()) || visitDateTime <= new Date()) {
        setError('Venue Visit Date and Time must be in the future.');
        return;
      }
    }

    setLoading(true);
    setError('');

    try {
      const eventSchedule = days.map((d, index) => ({
        dayNumber: d.dayNumber,
        eventType,
        eventDate: d.eventDate,
        timeSlot: d.timeSlot,
        guestCount: gCount,
        city: venue.city,
        venueName: venue.venueName,
        notes: index === 0 ? message : '',
      }));

      const primaryDay = days[0];

      const payload = {
        venueId: venue._id,
        eventType,
        eventDate: primaryDay.eventDate,
        timeSlot: primaryDay.timeSlot,
        eventSchedule,
        city: venue.city,
        guestCount: gCount,
        venueName: venue.venueName,
        preferredVenueType: venue.venueType,
        cateringRequired,
        decorationRequired,
        roomsNeeded: Number(roomsNeeded || 0),
        numberOfRooms: Number(roomsNeeded || 0),
        message: message.trim(),
        userName: fullName.trim(),
        userEmail: email.trim(),
        userPhone: phone.trim(),
        whatsappNumber: phone.trim(),
        ...(requestVisit
          ? {
              visitRequest: {
                requested: true,
                preferredDate: visitDate,
                preferredTime: visitTime,
                visitorCount: Number(visitVisitors || 2),
                message: visitNotes.trim(),
              },
            }
          : {}),
      };

      await createVenueEnquiry(payload);
      setIsSuccess(true);
      if (onSuccess) onSuccess();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to submit venue enquiry.');
    } finally {
      setLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="vv-modal-backdrop">
        <div className="vv-modal-dialog p-4 p-md-5 text-center" style={{ maxWidth: '520px' }}>
          <div className="fs-1 mb-2" style={{ color: 'var(--vv-sage-deep)' }}>✓</div>
          <h2 className="h4 fw-bold mb-2">Inquiry Successfully Submitted</h2>
          <p className="small mb-4" style={{ color: 'var(--vv-text-muted)' }}>
            Your {days.length}-day wedding enquiry for <strong>{venue.venueName}</strong> has been sent to the venue partner.
          </p>
          <div className="d-flex gap-2 justify-content-center flex-wrap">
            <button
              type="button"
              className="vv-btn-primary btn-sm"
              onClick={() => {
                onClose();
                navigate('/user/bookings');
              }}
            >
              Go to My Bookings &amp; Quotes
            </button>
            <button type="button" className="vv-btn-outline btn-sm" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="vv-modal-backdrop">
      <div className="vv-modal-dialog" style={{ maxWidth: '680px' }}>
        <div className="d-flex justify-content-between align-items-center p-3 px-4 border-bottom vv-surface-soft-pink" style={{ borderColor: 'var(--vv-border)' }}>
          <div>
            <span className="vv-kicker">Multi-Day Venue Enquiry</span>
            <h2 className="h5 fw-bold mt-1 mb-0">Request Availability &amp; Pricing</h2>
            <small style={{ color: 'var(--vv-text-muted)' }}>{venue.venueName} · {venue.city}</small>
          </div>
          <button type="button" className="btn-close" onClick={onClose} aria-label="Close" />
        </div>

        <div className="p-3 p-md-4 overflow-auto" style={{ flex: 1 }}>
          {error && <div className="alert alert-danger py-2 small mb-3">{error}</div>}

          <form onSubmit={handleSubmit} id="venueInquiryForm">
            <div className="p-3 rounded-3 vv-surface-soft-pink mb-3">
              <h3 className="h6 fw-bold mb-2">1. Contact Information</h3>
              <div className="row g-2">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Full Name *</label>
                  <input type="text" className="form-control form-control-sm" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Mobile / WhatsApp *</label>
                  <input type="tel" className="form-control form-control-sm" value={phone} onChange={(e) => setPhone(e.target.value)} required />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold">Email *</label>
                  <input type="email" className="form-control form-control-sm" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
              </div>
            </div>

            <div className="p-3 rounded-3 vv-surface-sky mb-3">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h3 className="h6 fw-bold mb-0">2. Ceremony Dates &amp; Timings</h3>
                <button type="button" className="vv-btn-outline btn-sm py-0 px-2" onClick={addDay}>+ Add Day</button>
              </div>
              <div className="mb-2">
                <label className="form-label small fw-semibold">Primary Event Type *</label>
                <select className="form-select form-select-sm" value={eventType} onChange={(e) => setEventType(e.target.value)} required>
                  <option value="Wedding">Wedding</option>
                  <option value="Reception">Reception</option>
                  <option value="Engagement">Engagement</option>
                  <option value="Sangeet / Mehendi">Sangeet / Mehendi</option>
                  <option value="Birthday / Anniversary">Birthday / Anniversary</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="d-flex flex-column gap-2">
                {days.map((day, idx) => (
                  <div key={idx} className="p-2 bg-white rounded-3 border" style={{ borderColor: 'var(--vv-border)' }}>
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="vv-tag" style={{ fontSize: '0.72rem' }}>
                        {idx === 0 ? 'Day 1 (Primary)' : `Day ${day.dayNumber}`}
                      </span>
                      {idx > 0 && (
                        <button type="button" className="btn btn-sm btn-link text-danger p-0" onClick={() => removeDay(idx)}>Remove</button>
                      )}
                    </div>
                    <div className="row g-2">
                      <div className="col-md-6">
                        <input
                          type="date"
                          className={`form-control form-control-sm ${isDateBlocked(day.eventDate) ? 'is-invalid' : ''}`}
                          value={day.eventDate}
                          min={new Date().toISOString().slice(0, 10)}
                          onChange={(e) => handleDayChange(idx, 'eventDate', e.target.value)}
                          required
                        />
                        {isDateBlocked(day.eventDate) && (
                          <small className="text-danger d-block mt-1">This date is blocked / unavailable.</small>
                        )}
                      </div>
                      <div className="col-md-6">
                        <select className="form-select form-select-sm" value={day.timeSlot} onChange={(e) => handleDayChange(idx, 'timeSlot', e.target.value)} required>
                          <option value="Full Day">Full Day</option>
                          <option value="Morning / Day Time">Morning / Day Time</option>
                          <option value="Evening / Night Time">Evening / Night Time</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

              <div className="p-3 rounded-3 vv-surface-sage mb-3 border" style={{ borderColor: 'var(--vv-border-sky)' }}>
                <label className="form-check-label d-flex align-items-center gap-2 fw-bold small mb-2" style={{ cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={requestVisit}
                    onChange={(e) => setRequestVisit(e.target.checked)}
                  />
                  <span>Request Venue Site Visit (Recommended before quotation)</span>
                </label>
                {requestVisit && (
                  <div className="row g-2">
                    <div className="col-md-4">
                      <label className="form-label small fw-semibold mb-1">Visit Date *</label>
                      <input
                        type="date"
                        className="form-control form-control-sm"
                        min={new Date().toISOString().slice(0, 10)}
                        value={visitDate}
                        onChange={(e) => setVisitDate(e.target.value)}
                        required={requestVisit}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small fw-semibold mb-1">Preferred Time *</label>
                      <input
                        type="time"
                        className="form-control form-control-sm"
                        value={visitTime}
                        onChange={(e) => setVisitTime(e.target.value)}
                        required={requestVisit}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small fw-semibold mb-1">Visitors</label>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        min="1"
                        max="20"
                        value={visitVisitors}
                        onChange={(e) => setVisitVisitors(e.target.value)}
                      />
                    </div>
                    <div className="col-12">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Optional visit notes (e.g. would like to inspect mandap lawn & bridal suite)…"
                        value={visitNotes}
                        onChange={(e) => setVisitNotes(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="p-3 rounded-3 border mb-3" style={{ borderColor: 'var(--vv-border)' }}>
              <h3 className="h6 fw-bold mb-2">3. Guests &amp; Add-ons</h3>
              <div className="row g-2">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Expected Guests *</label>
                  <input type="number" className="form-control form-control-sm" min="1" value={guestCount} onChange={(e) => setGuestCount(e.target.value)} required />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Rooms Needed</label>
                  <input type="number" className="form-control form-control-sm" min="0" value={roomsNeeded} onChange={(e) => setRoomsNeeded(e.target.value)} />
                </div>
                <div className="col-md-6 small">
                  <span className="fw-semibold d-block mb-1">Catering Required</span>
                  <label className="me-3"><input type="radio" name="cat" checked={cateringRequired === true} onChange={() => setCateringRequired(true)} /> Yes</label>
                  <label><input type="radio" name="cat" checked={cateringRequired === false} onChange={() => setCateringRequired(false)} /> No</label>
                </div>
                <div className="col-md-6 small">
                  <span className="fw-semibold d-block mb-1">Decoration Required</span>
                  <label className="me-3"><input type="radio" name="dec" checked={decorationRequired === true} onChange={() => setDecorationRequired(true)} /> Yes</label>
                  <label><input type="radio" name="dec" checked={decorationRequired === false} onChange={() => setDecorationRequired(false)} /> No</label>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-3 border" style={{ borderColor: 'var(--vv-border)' }}>
              <label className="form-label small fw-semibold">4. Special Notes</label>
              <textarea
                className="form-control form-control-sm"
                rows="3"
                placeholder="Ceremony timings, mandap setup, or special instructions…"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>
          </form>
        </div>

        <div className="d-flex justify-content-between align-items-center p-3 px-4 border-top vv-surface-soft-pink" style={{ borderColor: 'var(--vv-border)' }}>
          <button type="button" className="vv-btn-outline btn-sm" onClick={onClose} disabled={loading}>Cancel</button>
          <button type="submit" form="venueInquiryForm" className="vv-btn-primary btn-sm" disabled={loading}>
            {loading ? 'Submitting…' : 'Submit Venue Inquiry'}
          </button>
        </div>
      </div>
    </div>
  );
}
