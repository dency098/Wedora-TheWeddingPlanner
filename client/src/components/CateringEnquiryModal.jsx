import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { createCateringInquiry } from '../services/cateringInquiryService';
import PdfPreviewModal from './PdfPreviewModal';
import { downloadPdf } from '../utils/pdfViewer';

const TIMING_SLOTS = ['Full Day', 'Morning', 'Afternoon', 'Evening', 'Night'];

export default function CateringEnquiryModal({ catering, onClose }) {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [activePdfPreview, setActivePdfPreview] = useState(null);

  const [generalDetails, setGeneralDetails] = useState({
    eventType: 'Wedding',
    eventDate: '',
    generalTimingSlot: 'Full Day',
    city: catering.city || 'Surat',
    venueName: '',
  });

  const [day1Meals, setDay1Meals] = useState({
    breakfast: { enabled: false, timeSlot: '08:30 AM - 10:30 AM', preferences: 'South Indian live counters, Idli, Dosa, Tea/Coffee' },
    lunch: { enabled: true, timeSlot: '12:30 PM - 03:00 PM', preferences: 'Traditional Gujarati Thali with 2 Farsan & 2 Sweets' },
    dinner: { enabled: true, timeSlot: '07:30 PM - 11:00 PM', preferences: 'Grand Reception Buffet, North Indian & Continental' },
  });

  const [customEvents, setCustomEvents] = useState([]);
  const [additionalDays, setAdditionalDays] = useState([]);

  const [tastingRequest, setTastingRequest] = useState({
    requested: true,
    preferredDate: '',
    preferredTime: '04:30 PM',
    visitorCount: 3,
    message: 'We would like to sample your Gujarati sweets and paneer preparations.',
  });

  const [guestCount, setGuestCount] = useState(catering.minCapacity || '300');
  const [specialNotes, setSpecialNotes] = useState('');
  const [dietaryRequirements] = useState(catering.dietaryType || 'Veg');

  const addCustomEvent = () => {
    setCustomEvents((prev) => [
      ...prev,
      {
        id: Date.now(),
        title: 'Mocktail Party',
        timeSlot: '04:30 PM - 06:30 PM',
        requirements: 'Live mocktail bar counter with 4 refreshing flavours & finger starters',
      },
    ]);
  };

  const removeCustomEvent = (id) => setCustomEvents((prev) => prev.filter((ev) => ev.id !== id));

  const updateCustomEvent = (id, field, value) => {
    setCustomEvents((prev) => prev.map((ev) => (ev.id === id ? { ...ev, [field]: value } : ev)));
  };

  const addAdditionalDay = () => {
    const nextDayNum = additionalDays.length + 2;
    setAdditionalDays((prev) => [
      ...prev,
      {
        id: Date.now(),
        dayNumber: nextDayNum,
        date: '',
        generalTimingSlot: 'Evening',
        guestCount,
        meals: {
          breakfast: { enabled: false, timeSlot: '08:30 AM - 10:30 AM', preferences: '' },
          lunch: { enabled: false, timeSlot: '12:30 PM - 03:00 PM', preferences: '' },
          dinner: { enabled: true, timeSlot: '07:30 PM - 11:00 PM', preferences: 'Sangeet / Dinner banquet feast' },
        },
      },
    ]);
  };

  const removeAdditionalDay = (id) => setAdditionalDays((prev) => prev.filter((day) => day.id !== id));

  const updateAdditionalDay = (id, field, value) => {
    setAdditionalDays((prev) => prev.map((day) => (day.id === id ? { ...day, [field]: value } : day)));
  };

  const updateAdditionalDayMeal = (dayId, mealType, field, value) => {
    setAdditionalDays((prev) =>
      prev.map((day) => {
        if (day.id !== dayId) return day;
        return {
          ...day,
          meals: {
            ...day.meals,
            [mealType]: {
              ...day.meals[mealType],
              [field]: value,
            },
          },
        };
      })
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }

    if (!generalDetails.eventDate) {
      setError('Please select Day 1 Event Date.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const multiDaySchedule = [
        {
          dayNumber: 1,
          date: new Date(generalDetails.eventDate),
          generalTimingSlot: generalDetails.generalTimingSlot,
          meals: day1Meals,
          customSubEvents: customEvents.map((ce) => ({
            title: ce.title,
            timeSlot: ce.timeSlot,
            requirements: ce.requirements,
          })),
          guestCount: Number(guestCount),
          notes: specialNotes,
        },
        ...additionalDays.map((ad, idx) => ({
          dayNumber: idx + 2,
          date: ad.date ? new Date(ad.date) : new Date(Date.now() + (idx + 1) * 86400000),
          generalTimingSlot: ad.generalTimingSlot,
          meals: ad.meals,
          guestCount: Number(ad.guestCount || guestCount),
          notes: '',
        })),
      ];

      const payload = {
        cateringId: catering._id,
        eventType: generalDetails.eventType,
        eventDate: generalDetails.eventDate,
        generalTimingSlot: generalDetails.generalTimingSlot,
        city: generalDetails.city,
        venueName: generalDetails.venueName,
        guestCount: Number(guestCount),
        totalGuestCount: Number(guestCount),
        multiDaySchedule,
        tastingRequest: {
          requested: tastingRequest.requested,
          preferredDate: tastingRequest.requested && tastingRequest.preferredDate ? tastingRequest.preferredDate : undefined,
          preferredTime: tastingRequest.preferredTime,
          visitorCount: Number(tastingRequest.visitorCount || 2),
          message: tastingRequest.message,
        },
        dietaryRequirements,
        specialFoodRequirements: dietaryRequirements,
        message: specialNotes,
        userName: user?.name || user?.fullName || '',
        userEmail: user?.email || '',
        userPhone: user?.phone || '',
      };

      await createCateringInquiry(payload);
      setIsSuccess(true);
    } catch (apiError) {
      setError(apiError.response?.data?.message || apiError.message || 'Failed to submit catering inquiry.');
    } finally {
      setLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="vv-modal-backdrop">
        <div className="vv-modal-dialog p-4 p-md-5 text-center" style={{ maxWidth: '520px' }}>
          <div className="fs-1 mb-2" style={{ color: 'var(--vv-sage-deep)' }}>✓</div>
          <h2 className="h4 fw-bold mb-2">Inquiry &amp; Food Tasting Submitted</h2>
          <p className="small mb-4" style={{ color: 'var(--vv-text-muted)' }}>
            Your catering requirements and tasting request have been sent to <strong>{catering.companyName}</strong>.
          </p>
          <div className="d-flex gap-2 justify-content-center flex-wrap">
            <button type="button" className="vv-btn-primary btn-sm" onClick={() => navigate('/user/catering-bookings')}>
              View My Catering Bookings
            </button>
            <button type="button" className="vv-btn-outline btn-sm" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    );
  }

  const pdfMenus =
    Array.isArray(catering.pdfMenus) && catering.pdfMenus.length > 0
      ? catering.pdfMenus
      : catering.menuPdf
      ? [{ category: 'General Menu', title: 'Full Catering Menu PDF', fileUrl: catering.menuPdf }]
      : [];

  return (
    <div className="vv-modal-backdrop">
      <div className="vv-modal-dialog" style={{ maxWidth: '1040px' }}>
        <div className="d-flex justify-content-between align-items-center p-3 px-4 border-bottom vv-surface-sky" style={{ borderColor: 'var(--vv-border-sky)' }}>
          <div>
            <span className="vv-kicker vv-kicker-sky">Catering Exploration &amp; Inquiry</span>
            <h2 className="h5 fw-bold mt-1 mb-0">{catering.companyName}</h2>
          </div>
          <button type="button" className="btn-close" onClick={onClose} aria-label="Close" />
        </div>

        <div className="p-3 p-md-4 overflow-auto" style={{ flex: 1 }}>
          {error && <div className="alert alert-danger py-2 small mb-3">{error}</div>}

          <div className="row g-4">
            {/* Left Column: Profile & PDF Menus */}
            <div className="col-lg-5 d-flex flex-column gap-3">
              <div className="p-3 rounded-3 vv-surface-soft-pink small">
                <h3 className="h6 fw-bold mb-1">{catering.companyName}</h3>
                <p className="mb-2" style={{ color: 'var(--vv-text-muted)' }}>
                  {catering.area ? `${catering.area}, ` : ''}{catering.city || 'Surat'}
                </p>
                <div className="d-flex flex-wrap gap-1 mb-2">
                  <span className="vv-tag vv-tag--sage">FSSAI #{catering.fssaiLicense || 'Verified'}</span>
                  <span className="vv-tag vv-tag--champagne">{catering.yearsOfExperience || 0}+ Yrs Exp</span>
                </div>
                {catering.fssaiValidityDate && (
                  <p className="mb-2"><strong>FSSAI valid until:</strong> {new Date(catering.fssaiValidityDate).toLocaleDateString('en-IN')}</p>
                )}
                <p className="mb-2"><strong>Guest capacity:</strong> {catering.minCapacity || '—'}–{catering.maxCapacity || '—'}</p>
                {catering.cuisines?.length > 0 && <p className="mb-2"><strong>Cuisines:</strong> {catering.cuisines.join(', ')}</p>}
                {catering.awards?.length > 0 && <p className="mb-2"><strong>Awards:</strong> {catering.awards.join(', ')}</p>}
                <p className="mb-2">{catering.description}</p>
                <div className="d-flex justify-content-between pt-2 border-top" style={{ borderColor: 'var(--vv-border)' }}>
                  <span>Starting Base Price</span>
                  <strong>₹{Number(catering.pricePerPlate || 500).toLocaleString('en-IN')} / plate</strong>
                </div>
              </div>

              <div className="p-3 rounded-3 vv-surface-sky small">
                <h4 className="h6 fw-bold mb-2">PDF Menu Explorer</h4>
                {pdfMenus.length > 0 ? (
                  <div className="d-grid gap-2">
                    {pdfMenus.map((pm, idx) => (
                      <div key={idx} className="p-2 bg-white rounded-3 border d-flex justify-content-between align-items-center" style={{ borderColor: 'var(--vv-border)' }}>
                        <div>
                          <span className="vv-tag vv-tag--sky" style={{ fontSize: '0.68rem' }}>{pm.category || 'Menu'}</span>
                          <div className="fw-semibold mt-1">{pm.title}</div>
                        </div>
                        <button type="button" onClick={() => setActivePdfPreview(pm)} className="vv-btn-outline btn-sm py-1 px-2">
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadPdf(pm.fileUrl, pm.fileName || pm.title || 'catering-menu.pdf')}
                          className="vv-btn-outline btn-sm py-1 px-2"
                        >
                          Download
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mb-0" style={{ color: 'var(--vv-text-muted)' }}>Custom quotation will be shared upon inquiry.</p>
                )}
              </div>
            </div>

            {/* Right Column: Form */}
            <div className="col-lg-7">
              <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
                <div className="p-3 rounded-3 border" style={{ borderColor: 'var(--vv-border)' }}>
                  <h4 className="h6 fw-bold mb-2">1. General Event Details</h4>
                  <div className="row g-2">
                    <div className="col-md-6">
                      <label className="form-label small fw-semibold">Event Type *</label>
                      <select className="form-select form-select-sm" value={generalDetails.eventType} onChange={(e) => setGeneralDetails({ ...generalDetails, eventType: e.target.value })} required>
                        {['Wedding', 'Reception', 'Engagement', 'Sangeet / Mehendi', 'Haldi Ceremony', 'Birthday / Anniversary', 'Other'].map((ev) => (
                          <option key={ev} value={ev}>{ev}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small fw-semibold">Primary Date *</label>
                      <input type="date" className="form-control form-control-sm" min={new Date().toISOString().slice(0, 10)} value={generalDetails.eventDate} onChange={(e) => setGeneralDetails({ ...generalDetails, eventDate: e.target.value })} required />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small fw-semibold">Timing Slot *</label>
                      <select className="form-select form-select-sm" value={generalDetails.generalTimingSlot} onChange={(e) => setGeneralDetails({ ...generalDetails, generalTimingSlot: e.target.value })}>
                        {TIMING_SLOTS.map((slot) => <option key={slot} value={slot}>{slot}</option>)}
                      </select>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small fw-semibold">Expected Guests *</label>
                      <input type="number" className="form-control form-control-sm" min="10" value={guestCount} onChange={(e) => setGuestCount(e.target.value)} required />
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-3 vv-surface-soft-pink">
                  <h4 className="h6 fw-bold mb-2">2. Meal Breakdown</h4>
                  <div className="d-grid gap-2 small">
                    {[
                      ['breakfast', 'Breakfast / Morning'],
                      ['lunch', 'Lunch / Afternoon'],
                      ['dinner', 'Dinner / Reception'],
                    ].map(([mealKey, label]) => (
                      <div key={mealKey} className="p-2 bg-white rounded-3 border" style={{ borderColor: 'var(--vv-border)' }}>
                        <label className="d-flex align-items-center gap-2 fw-semibold">
                          <input type="checkbox" checked={day1Meals[mealKey].enabled} onChange={(e) => setDay1Meals({ ...day1Meals, [mealKey]: { ...day1Meals[mealKey], enabled: e.target.checked } })} />
                          <span>{label}</span>
                        </label>
                        {day1Meals[mealKey].enabled && (
                          <div className="row g-2 mt-1">
                            <div className="col-md-4">
                              <input className="form-control form-control-sm" value={day1Meals[mealKey].timeSlot} onChange={(e) => setDay1Meals({ ...day1Meals, [mealKey]: { ...day1Meals[mealKey], timeSlot: e.target.value } })} />
                            </div>
                            <div className="col-md-8">
                              <input className="form-control form-control-sm" value={day1Meals[mealKey].preferences} onChange={(e) => setDay1Meals({ ...day1Meals, [mealKey]: { ...day1Meals[mealKey], preferences: e.target.value } })} />
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-3 rounded-3 border" style={{ borderColor: 'var(--vv-border)' }}>
                  <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
                    <h4 className="h6 fw-bold mb-0">3. Sub-Events &amp; Multi-Day</h4>
                    <div className="d-flex gap-2">
                      <button type="button" onClick={addCustomEvent} className="vv-btn-outline btn-sm py-0 px-2">+ Event</button>
                      <button type="button" onClick={addAdditionalDay} className="vv-btn-outline btn-sm py-0 px-2">+ Day</button>
                    </div>
                  </div>
                  {customEvents.map((ce) => (
                    <div key={ce.id} className="row g-1 align-items-center mb-2">
                      <div className="col-4"><input className="form-control form-control-sm" value={ce.title} onChange={(e) => updateCustomEvent(ce.id, 'title', e.target.value)} /></div>
                      <div className="col-3"><input className="form-control form-control-sm" value={ce.timeSlot} onChange={(e) => updateCustomEvent(ce.id, 'timeSlot', e.target.value)} /></div>
                      <div className="col-4"><input className="form-control form-control-sm" value={ce.requirements} onChange={(e) => updateCustomEvent(ce.id, 'requirements', e.target.value)} /></div>
                      <div className="col-1 text-end"><button type="button" className="btn btn-sm text-danger p-0" onClick={() => removeCustomEvent(ce.id)}>✕</button></div>
                    </div>
                  ))}
                  {additionalDays.map((ad) => (
                    <div key={ad.id} className="p-2 rounded-3 vv-surface-sky mb-2 small">
                      <div className="d-flex justify-content-between mb-1">
                        <strong>Day {ad.dayNumber}</strong>
                        <button type="button" className="btn btn-sm btn-link text-danger p-0" onClick={() => removeAdditionalDay(ad.id)}>Remove</button>
                      </div>
                      <div className="row g-2 mb-1">
                        <div className="col-6"><input type="date" className="form-control form-control-sm" value={ad.date} onChange={(e) => updateAdditionalDay(ad.id, 'date', e.target.value)} required /></div>
                        <div className="col-6"><select className="form-select form-select-sm" value={ad.generalTimingSlot} onChange={(e) => updateAdditionalDay(ad.id, 'generalTimingSlot', e.target.value)}>{TIMING_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
                      </div>
                      <div className="d-flex gap-3">
                        {['breakfast', 'lunch', 'dinner'].map((m) => (
                          <label key={m}><input type="checkbox" checked={ad.meals[m].enabled} onChange={(e) => updateAdditionalDayMeal(ad.id, m, 'enabled', e.target.checked)} /> {m}</label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-3 rounded-3 vv-surface-sage">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <strong className="small">4. Food Tasting Request</strong>
                    <label className="small fw-semibold">
                      <input type="checkbox" checked={tastingRequest.requested} onChange={(e) => setTastingRequest({ ...tastingRequest, requested: e.target.checked })} /> Include Tasting
                    </label>
                  </div>
                  {tastingRequest.requested && (
                    <div className="row g-2">
                      <div className="col-md-4"><input type="date" className="form-control form-control-sm" min={new Date().toISOString().slice(0, 10)} value={tastingRequest.preferredDate} onChange={(e) => setTastingRequest({ ...tastingRequest, preferredDate: e.target.value })} required /></div>
                      <div className="col-md-4"><input type="text" className="form-control form-control-sm" value={tastingRequest.preferredTime} onChange={(e) => setTastingRequest({ ...tastingRequest, preferredTime: e.target.value })} required /></div>
                      <div className="col-md-4"><input type="number" className="form-control form-control-sm" min="1" max="10" value={tastingRequest.visitorCount} onChange={(e) => setTastingRequest({ ...tastingRequest, visitorCount: e.target.value })} /></div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="form-label small fw-semibold">Dietary &amp; Special Instructions</label>
                  <textarea className="form-control form-control-sm" rows="2" value={specialNotes} onChange={(e) => setSpecialNotes(e.target.value)} placeholder="Jain counters, Swaminarayan preferences, or service notes…" />
                </div>

                <div className="d-flex justify-content-end gap-2 pt-2">
                  <button type="button" className="vv-btn-outline btn-sm" onClick={onClose}>Cancel</button>
                  <button type="submit" className="vv-btn-primary btn-sm" disabled={loading}>
                    {loading ? 'Submitting…' : 'Send Inquiry & Tasting Request'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>

      <PdfPreviewModal
        isOpen={Boolean(activePdfPreview)}
        onClose={() => setActivePdfPreview(null)}
        pdfUrl={activePdfPreview?.fileUrl}
        title={activePdfPreview?.title}
        category={activePdfPreview?.category}
        fileName={activePdfPreview?.fileName}
      />
    </div>
  );
}
