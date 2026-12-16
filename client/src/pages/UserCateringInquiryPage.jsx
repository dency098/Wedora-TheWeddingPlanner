import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import UserPortalLayout from '../components/user/UserPortalLayout';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import { getPublicCatering } from '../services/cateringService';
import { createCateringInquiry } from '../services/cateringInquiryService';
import { useAuth } from '../context/useAuth';
import { openPdfPreview } from '../utils/pdfViewer';

const TIMING_SLOTS = ['Full Day', 'Morning', 'Afternoon', 'Evening', 'Night'];

export default function UserCateringInquiryPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const venueId = searchParams.get('venueId');
  const predefinedCateringId = searchParams.get('cateringId');

  const [caterings, setCaterings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [selectedCateringId, setSelectedCateringId] = useState(predefinedCateringId || '');
  const selectedCatering = caterings.find((c) => c._id === selectedCateringId) || null;

  const [eventType, setEventType] = useState('Wedding');
  const [eventDate, setEventDate] = useState('');
  const [generalTimingSlot, setGeneralTimingSlot] = useState('Full Day');
  const [guestCount, setGuestCount] = useState('300');
  const [city, setCity] = useState('Surat');
  const [venueName, setVenueName] = useState('');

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

  const [dietaryRequirements, setDietaryRequirements] = useState('Veg');
  const [specialNotes, setSpecialNotes] = useState('');

  const applyCateringDefaults = (cater) => {
    if (!cater) return;
    if (cater.city) setCity(cater.city);
    if (cater.dietaryType) setDietaryRequirements(cater.dietaryType);
    if (cater.minCapacity) setGuestCount(String(cater.minCapacity));
  };

  useEffect(() => {
    let active = true;
    getPublicCatering()
      .then((data) => {
        if (!active) return;
        const list = data || [];
        setCaterings(list);
        if (predefinedCateringId) {
          setSelectedCateringId(predefinedCateringId);
          applyCateringDefaults(list.find((c) => c._id === predefinedCateringId));
        } else if (list.length > 0) {
          setSelectedCateringId((currentId) => {
            const nextId = currentId || list[0]._id;
            applyCateringDefaults(list.find((c) => c._id === nextId));
            return nextId;
          });
        }
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'Could not load catering services.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [predefinedCateringId]);

  const addCustomEvent = () => {
    setCustomEvents((prev) => [
      ...prev,
      {
        id: Date.now(),
        title: 'Mocktail Party',
        timeSlot: '04:00 PM - 06:00 PM',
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
          dinner: { enabled: true, timeSlot: '07:30 PM - 11:00 PM', preferences: 'Banquet dinner feast' },
        },
        customSubEvents: [],
      },
    ]);
  };

  const removeAdditionalDay = (id) => setAdditionalDays((prev) => prev.filter((day) => day.id !== id));

  const updateAdditionalDay = (id, field, value) => {
    setAdditionalDays((prev) => prev.map((day) => (day.id === id ? { ...day, [field]: value } : day)));
  };

  const addAdditionalDaySubEvent = (dayId) => {
    setAdditionalDays((prev) =>
      prev.map((day) =>
        day.id !== dayId
          ? day
          : {
              ...day,
              customSubEvents: [
                ...(day.customSubEvents || []),
                { id: Date.now(), title: 'Haldi Snacks / High Tea', timeSlot: '11:00 AM - 01:00 PM', requirements: 'Live snacks & beverages' },
              ],
            }
      )
    );
  };

  const updateAdditionalDaySubEvent = (dayId, subId, field, value) => {
    setAdditionalDays((prev) =>
      prev.map((day) =>
        day.id !== dayId
          ? day
          : {
              ...day,
              customSubEvents: (day.customSubEvents || []).map((se) =>
                se.id === subId ? { ...se, [field]: value } : se
              ),
            }
      )
    );
  };

  const removeAdditionalDaySubEvent = (dayId, subId) => {
    setAdditionalDays((prev) =>
      prev.map((day) =>
        day.id !== dayId
          ? day
          : {
              ...day,
              customSubEvents: (day.customSubEvents || []).filter((se) => se.id !== subId),
            }
      )
    );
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
    if (saving) return;
    if (!user) {
      navigate('/login');
      return;
    }

    if (!selectedCateringId) {
      setError('Please select a catering vendor.');
      return;
    }

    if (!eventDate) {
      setError('Please select Day 1 Event Date.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const multiDaySchedule = [
        {
          dayNumber: 1,
          date: new Date(eventDate),
          generalTimingSlot,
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
          customSubEvents: (ad.customSubEvents || []).map((ce) => ({
            title: ce.title,
            timeSlot: ce.timeSlot,
            requirements: ce.requirements,
          })),
          guestCount: Number(ad.guestCount || guestCount),
          notes: '',
        })),
      ];

      const payload = {
        cateringId: selectedCateringId,
        eventType,
        eventDate,
        generalTimingSlot,
        city,
        venueName,
        guestCount: Number(guestCount),
        totalGuestCount: Number(guestCount),
        multiDaySchedule,
        tastingRequest: {
          requested: tastingRequest.requested,
          preferredDate: tastingRequest.requested && tastingRequest.preferredDate ? tastingRequest.preferredDate : undefined,
          preferredTime: tastingRequest.preferredTime,
          visitorCount: Number(tastingRequest.visitorCount || 3),
          message: tastingRequest.message,
        },
        dietaryRequirements,
        specialFoodRequirements: dietaryRequirements,
        message: specialNotes,
        userName: user?.name || user?.fullName || '',
        userEmail: user?.email || '',
        userPhone: user?.phone || '',
      };

      if (venueId) payload.venueId = venueId;

      await createCateringInquiry(payload);
      navigate('/user/catering-bookings', { state: { notice: 'Catering inquiry and food tasting request sent successfully!' } });
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to submit inquiry.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <UserPortalLayout pageTitle="Catering Inquiry">
        <div className="vv-card p-5 text-center" style={{ color: 'var(--vv-text-muted)' }}>Loading catering services…</div>
      </UserPortalLayout>
    );
  }

  const pdfMenus =
    selectedCatering?.pdfMenus?.length > 0
      ? selectedCatering.pdfMenus
      : selectedCatering?.menuPdf
      ? [{ category: 'Menu', title: 'Full Catering Menu PDF', fileUrl: selectedCatering.menuPdf }]
      : [];

  return (
    <UserPortalLayout pageTitle="Catering & Food Tasting Request">
      <WedoraPageBanner
        insideContainer
        theme="culinary"
        tone="blue"
        kicker="Service Inquiry"
        title="Catering & Food Tasting Request"
        subtitle="Plan multi-day meals, add mocktail or Sangeet sub-events, and book your tasting visit."
      />

      {error && <div className="alert alert-danger small mb-3" role="alert">{error}</div>}

      <form className="d-flex flex-column gap-4" onSubmit={handleSubmit}>
        <section className="vv-card p-4">
          <span className="vv-kicker">Step 01</span>
          <h2 className="h5 fw-bold mt-1 mb-3">Catering Vendor &amp; General Details</h2>

          <div className="row g-3">
            <div className="col-12">
              <label className="form-label small fw-semibold">Select Catering Vendor *</label>
              <select
                className="form-select"
                value={selectedCateringId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedCateringId(id);
                  applyCateringDefaults(caterings.find((c) => c._id === id));
                }}
                required
              >
                <option value="">-- Choose Catering Vendor --</option>
                {caterings.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.companyName} (₹{c.pricePerPlate}/plate · {c.dietaryType} · {c.city || 'Surat'})
                  </option>
                ))}
              </select>
            </div>

            {selectedCatering && (
              <div className="col-12">
                <div className="p-3 rounded-3 vv-surface-sage d-flex justify-content-between align-items-center flex-wrap gap-2 small">
                  <div>
                    <strong className="d-block">{selectedCatering.companyName}</strong>
                    <span>
                      FSSAI #{selectedCatering.fssaiLicense || 'Verified'} · {selectedCatering.yearsOfExperience || '10'}+ Yrs Exp ·{' '}
                      {selectedCatering.minCapacity}–{selectedCatering.maxCapacity} Guests
                    </span>
                  </div>
                  {pdfMenus.length > 0 && (
                    <button
                      type="button"
                      onClick={() => openPdfPreview(pdfMenus[0].fileUrl, pdfMenus[0].title || 'Menu.pdf')}
                      className="vv-btn-outline btn-sm"
                    >
                      View Menu PDF
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="col-md-6">
              <label className="form-label small fw-semibold">Event Type *</label>
              <select className="form-select" value={eventType} onChange={(e) => setEventType(e.target.value)} required>
                {['Wedding', 'Reception', 'Engagement', 'Sangeet / Mehendi', 'Haldi Ceremony', 'Birthday / Anniversary', 'Other'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div className="col-md-6">
              <label className="form-label small fw-semibold">Primary Event Date (Day 1) *</label>
              <input
                type="date"
                className="form-control"
                min={new Date().toISOString().slice(0, 10)}
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                required
              />
            </div>

            <div className="col-md-6">
              <label className="form-label small fw-semibold">General Timing Slot *</label>
              <select className="form-select" value={generalTimingSlot} onChange={(e) => setGeneralTimingSlot(e.target.value)}>
                {TIMING_SLOTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="col-md-6">
              <label className="form-label small fw-semibold">Expected Guest Count *</label>
              <input type="number" className="form-control" min="10" value={guestCount} onChange={(e) => setGuestCount(e.target.value)} required />
            </div>

            <div className="col-md-6">
              <label className="form-label small fw-semibold">Event City *</label>
              <input type="text" className="form-control" value={city} onChange={(e) => setCity(e.target.value)} required />
            </div>

            <div className="col-md-6">
              <label className="form-label small fw-semibold">Venue Name (if finalized)</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Royal Heritage Lawn / TBD"
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="vv-card p-4">
          <span className="vv-kicker vv-kicker-sky">Step 02</span>
          <h2 className="h5 fw-bold mt-1 mb-3">Meal Breakdown</h2>
          <div className="d-grid gap-3">
            {[
              ['breakfast', 'Breakfast / Morning Refreshments'],
              ['lunch', 'Lunch / Afternoon Meal'],
              ['dinner', 'Dinner / Evening Reception Feast'],
            ].map(([mealKey, label]) => (
              <div key={mealKey} className="p-3 rounded-3 vv-surface-soft-pink">
                <label className="form-check-label d-flex align-items-center gap-2 fw-semibold small" style={{ cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={day1Meals[mealKey].enabled}
                    onChange={(e) =>
                      setDay1Meals({ ...day1Meals, [mealKey]: { ...day1Meals[mealKey], enabled: e.target.checked } })
                    }
                  />
                  <span>{label}</span>
                </label>
                {day1Meals[mealKey].enabled && (
                  <div className="row g-2 mt-2">
                    <div className="col-md-4">
                      <input
                        className="form-control form-control-sm"
                        value={day1Meals[mealKey].timeSlot}
                        onChange={(e) =>
                          setDay1Meals({ ...day1Meals, [mealKey]: { ...day1Meals[mealKey], timeSlot: e.target.value } })
                        }
                      />
                    </div>
                    <div className="col-md-8">
                      <input
                        className="form-control form-control-sm"
                        value={day1Meals[mealKey].preferences}
                        onChange={(e) =>
                          setDay1Meals({ ...day1Meals, [mealKey]: { ...day1Meals[mealKey], preferences: e.target.value } })
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="vv-card p-4">
          <span className="vv-kicker">Step 03</span>
          <h2 className="h5 fw-bold mt-1 mb-3">Sub-Events &amp; Multi-Day Functions</h2>
          <div className="d-flex flex-wrap gap-2 mb-3">
            <button type="button" className="vv-btn-rose btn-sm" onClick={addCustomEvent}>+ Add Sub-Event</button>
            <button type="button" className="vv-btn-sky btn-sm" onClick={addAdditionalDay}>+ Add Celebration Day</button>
          </div>

          {customEvents.map((ce) => (
            <div key={ce.id} className="row g-2 align-items-center p-2 mb-2 rounded-3 border" style={{ borderColor: 'var(--vv-border)' }}>
              <div className="col-md-3">
                <input className="form-control form-control-sm" value={ce.title} onChange={(e) => updateCustomEvent(ce.id, 'title', e.target.value)} />
              </div>
              <div className="col-md-3">
                <input className="form-control form-control-sm" value={ce.timeSlot} onChange={(e) => updateCustomEvent(ce.id, 'timeSlot', e.target.value)} />
              </div>
              <div className="col-md-5">
                <input className="form-control form-control-sm" value={ce.requirements} onChange={(e) => updateCustomEvent(ce.id, 'requirements', e.target.value)} />
              </div>
              <div className="col-md-1 text-end">
                <button type="button" className="btn btn-sm text-danger" onClick={() => removeCustomEvent(ce.id)}>✕</button>
              </div>
            </div>
          ))}

          {additionalDays.map((ad) => (
            <div key={ad.id} className="p-3 rounded-3 vv-surface-sky mb-2">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <strong className="small">Day {ad.dayNumber}</strong>
                <button type="button" className="btn btn-sm btn-link text-danger p-0" onClick={() => removeAdditionalDay(ad.id)}>Remove</button>
              </div>
              <div className="row g-2 mb-2">
                <div className="col-md-4">
                  <input
                    type="date"
                    className="form-control form-control-sm"
                    min={new Date().toISOString().slice(0, 10)}
                    value={ad.date}
                    onChange={(e) => updateAdditionalDay(ad.id, 'date', e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-4">
                  <select className="form-select form-select-sm" value={ad.generalTimingSlot} onChange={(e) => updateAdditionalDay(ad.id, 'generalTimingSlot', e.target.value)}>
                    {TIMING_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div className="col-md-4">
                  <input type="number" className="form-control form-control-sm" value={ad.guestCount} onChange={(e) => updateAdditionalDay(ad.id, 'guestCount', e.target.value)} />
                </div>
              </div>
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 small">
                <div className="d-flex gap-3">
                  {['breakfast', 'lunch', 'dinner'].map((m) => (
                    <label key={m} className="form-check-label d-inline-flex align-items-center gap-1 text-capitalize">
                      <input
                        type="checkbox"
                        className="form-check-input"
                        checked={ad.meals[m].enabled}
                        onChange={(e) => updateAdditionalDayMeal(ad.id, m, 'enabled', e.target.checked)}
                      />
                      {m}
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary py-0 px-2"
                  onClick={() => addAdditionalDaySubEvent(ad.id)}
                >
                  + Add Sub-Event on Day {ad.dayNumber}
                </button>
              </div>
              {(ad.customSubEvents || []).map((ce) => (
                <div key={ce.id} className="row g-2 align-items-center p-2 mt-2 rounded-3 bg-white border" style={{ borderColor: 'var(--vv-border)' }}>
                  <div className="col-md-3">
                    <input className="form-control form-control-sm" value={ce.title} onChange={(e) => updateAdditionalDaySubEvent(ad.id, ce.id, 'title', e.target.value)} />
                  </div>
                  <div className="col-md-3">
                    <input className="form-control form-control-sm" value={ce.timeSlot} onChange={(e) => updateAdditionalDaySubEvent(ad.id, ce.id, 'timeSlot', e.target.value)} />
                  </div>
                  <div className="col-md-5">
                    <input className="form-control form-control-sm" value={ce.requirements} onChange={(e) => updateAdditionalDaySubEvent(ad.id, ce.id, 'requirements', e.target.value)} />
                  </div>
                  <div className="col-md-1 text-end">
                    <button type="button" className="btn btn-sm text-danger" onClick={() => removeAdditionalDaySubEvent(ad.id, ce.id)}>✕</button>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </section>

        <section className="vv-card p-4 vv-surface-sage">
          <label className="form-check-label d-flex align-items-center gap-2 fw-bold mb-3" style={{ cursor: 'pointer' }}>
            <input
              type="checkbox"
              className="form-check-input"
              checked={tastingRequest.requested}
              onChange={(e) => setTastingRequest({ ...tastingRequest, requested: e.target.checked })}
            />
            <span>Request In-Person Food Tasting Session</span>
          </label>
          {tastingRequest.requested && (
            <div className="row g-3">
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Preferred Tasting Date *</label>
                <input
                  type="date"
                  className="form-control form-control-sm"
                  min={new Date().toISOString().slice(0, 10)}
                  value={tastingRequest.preferredDate}
                  onChange={(e) => setTastingRequest({ ...tastingRequest, preferredDate: e.target.value })}
                  required={tastingRequest.requested}
                />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Preferred Time *</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={tastingRequest.preferredTime}
                  onChange={(e) => setTastingRequest({ ...tastingRequest, preferredTime: e.target.value })}
                  required={tastingRequest.requested}
                />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Visitors</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  min="1"
                  max="10"
                  value={tastingRequest.visitorCount}
                  onChange={(e) => setTastingRequest({ ...tastingRequest, visitorCount: e.target.value })}
                />
              </div>
              <div className="col-12">
                <label className="form-label small fw-semibold">Dishes to Sample</label>
                <input
                  className="form-control form-control-sm"
                  value={tastingRequest.message}
                  onChange={(e) => setTastingRequest({ ...tastingRequest, message: e.target.value })}
                />
              </div>
            </div>
          )}
        </section>

        <section className="vv-card p-4">
          <label className="form-label small fw-semibold">Dietary &amp; Special Instructions</label>
          <textarea
            className="form-control"
            rows="3"
            value={specialNotes}
            onChange={(e) => setSpecialNotes(e.target.value)}
            placeholder="Specify Jain preferences, live counters, or cutlery notes…"
          />
          <div className="d-flex justify-content-end mt-3">
            <button className="vv-btn-primary" type="submit" disabled={saving}>
              {saving ? 'Submitting Inquiry…' : 'Send Catering & Tasting Request'}
            </button>
          </div>
        </section>
      </form>
    </UserPortalLayout>
  );
}
