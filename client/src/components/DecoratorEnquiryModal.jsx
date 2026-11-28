import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { createDecoratorEnquiry } from '../services/decoratorEnquiryService';

const DECORATION_OPTIONS = [
  'Mandap',
  'Stage',
  'Entrance',
  'Floral Decoration',
  'Lighting',
  'Ceiling',
  'Table Decoration',
  'Backdrop',
  'Welcome Area',
  'Photo Booth',
];

const STYLES = ['Traditional', 'Modern', 'Luxury', 'Minimal', 'Royal', 'Floral', 'Pastel', 'Theme Based'];

const BUDGET_OPTIONS = [
  'Under ₹25,000',
  '₹25,000 – ₹50,000',
  '₹50,000 – ₹1,00,000',
  '₹1,00,000 – ₹2,00,000',
  '₹2,00,000+',
  'Custom Budget',
];

const todayInputValue = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
};

export default function DecoratorEnquiryModal({ decorator, onClose }) {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  const [form, setForm] = useState({
    eventSchedule: [
      {
        eventType: 'Wedding',
        eventDate: '',
        guestCount: '200',
        startTime: '',
        endTime: '',
        notes: '',
      },
    ],
    city: decorator.city || '',
    venueName: '',
    venueType: 'Banquet Hall',
    decorationsRequired: ['Mandap', 'Stage', 'Floral Decoration'],
    style: 'Pastel',
    budget: '₹50,000 – ₹1,00,000',
    customBudget: '',
    message: '',
  });

  const updateEvent = (index, field, value) => {
    setForm((previous) => ({
      ...previous,
      eventSchedule: previous.eventSchedule.map((event, eventIndex) =>
        eventIndex === index ? { ...event, [field]: value } : event
      ),
    }));
  };

  const addEvent = () => {
    setForm((previous) => ({
      ...previous,
      eventSchedule: [
        ...previous.eventSchedule,
        {
          eventType: 'Wedding',
          eventDate: '',
          guestCount: '200',
          startTime: '',
          endTime: '',
          notes: '',
        },
      ],
    }));
  };

  const removeEvent = (index) => {
    setForm((previous) => ({
      ...previous,
      eventSchedule: previous.eventSchedule.filter((_, eventIndex) => eventIndex !== index),
    }));
  };

  const toggleDecor = (item) => {
    setForm((prev) => {
      const current = prev.decorationsRequired;
      const updated = current.includes(item) ? current.filter((i) => i !== item) : [...current, item];
      return { ...prev, decorationsRequired: updated };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const userName = user?.name || user?.fullName || user?.username || '';
      const userEmail = user?.email || '';
      const userPhone = user?.phone || '';

      if (!userName || !userEmail) {
        setError('Please log in to send an enquiry.');
        setLoading(false);
        return;
      }

      const eventSchedule = form.eventSchedule.map((event) => ({
        ...event,
        guestCount: Number(event.guestCount),
        decorationsRequired: form.decorationsRequired,
        style: form.style,
        budget: form.budget === 'Custom Budget' ? `Custom: ₹${form.customBudget}` : form.budget,
      }));
      const primaryEvent = eventSchedule[0];
      const payload = {
        decorator: decorator._id,
        decoratorId: decorator._id,
        userName,
        userEmail,
        userPhone,
        eventType: primaryEvent.eventType,
        eventDate: primaryEvent.eventDate,
        eventSchedule,
        city: form.city,
        venueName: form.venueName,
        venueType: form.venueType,
        guestCount: primaryEvent.guestCount,
        decorationsRequired: form.decorationsRequired,
        decorationRequirements: form.decorationsRequired,
        style: form.style,
        decorationStyle: form.style,
        budget: form.budget === 'Custom Budget' ? `Custom: ₹${form.customBudget}` : form.budget,
        customBudget: form.customBudget ? Number(form.customBudget) : undefined,
        message: form.message,
      };

      await createDecoratorEnquiry(payload);
      setIsSuccess(true);
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to send enquiry. Please check required fields.');
    } finally {
      setLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="vv-modal-backdrop">
        <div className="vv-modal-dialog p-4 p-md-5 text-center" style={{ maxWidth: '500px' }}>
          <div className="fs-1 mb-2" style={{ color: 'var(--vv-sage-deep)' }}>✓</div>
          <h2 className="h4 fw-bold mb-2">Decoration Enquiry Sent</h2>
          <p className="small mb-4" style={{ color: 'var(--vv-text-muted)' }}>
            Your decoration requirement has been sent to <strong>{decorator.businessName}</strong>.
          </p>
          <div className="d-flex gap-2 justify-content-center flex-wrap">
            <button type="button" className="vv-btn-primary btn-sm" onClick={() => navigate('/user/enquiries')}>
              View My Enquiries
            </button>
            <button type="button" className="vv-btn-outline btn-sm" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="vv-modal-backdrop">
      <div className="vv-modal-dialog" style={{ maxWidth: '780px' }}>
        <div className="d-flex justify-content-between align-items-center p-3 px-4 border-bottom vv-surface-soft-pink" style={{ borderColor: 'var(--vv-border)' }}>
          <div>
            <span className="vv-kicker">Step {step} of 4</span>
            <h2 className="h5 fw-bold mt-1 mb-0">Send Decoration Enquiry</h2>
            <small style={{ color: 'var(--vv-text-muted)' }}>To {decorator.businessName} ({decorator.city})</small>
          </div>
          <button type="button" className="btn-close" onClick={onClose} aria-label="Close" />
        </div>

        <div className="p-3 p-md-4 overflow-auto" style={{ flex: 1 }}>
          {error && <div className="alert alert-danger py-2 small mb-3">{error}</div>}

          <form onSubmit={handleSubmit}>
            {step === 1 && (
              <div>
                <h3 className="h6 fw-bold mb-3">Step 1 — Event Details</h3>
                <div className="row g-2 mb-3">
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">City *</label>
                    <input className="form-control form-control-sm" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Venue Type</label>
                    <select className="form-select form-select-sm" value={form.venueType} onChange={(e) => setForm({ ...form, venueType: e.target.value })}>
                      {['Banquet Hall', 'Hotel', 'Resort', 'Farmhouse', 'Lawn', 'Home', 'Outdoor', 'Other'].map((vt) => (
                        <option key={vt} value={vt}>{vt}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-12">
                    <label className="form-label small fw-semibold">Venue Name / Location</label>
                    <input className="form-control form-control-sm" placeholder="e.g. Royal Palace Banquet" value={form.venueName} onChange={(e) => setForm({ ...form, venueName: e.target.value })} />
                  </div>
                </div>

                <div className="p-3 rounded-3 vv-surface-soft-pink">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <strong className="small">Ceremony Dates</strong>
                    <button type="button" className="vv-btn-outline btn-sm py-0 px-2" disabled={form.eventSchedule.length >= 20} onClick={addEvent}>
                      + Add Function
                    </button>
                  </div>
                  {form.eventSchedule.map((event, index) => (
                    <div key={index} className="p-2 bg-white rounded-3 border mb-2" style={{ borderColor: 'var(--vv-border)' }}>
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <strong className="small">Function {index + 1}</strong>
                        {form.eventSchedule.length > 1 && (
                          <button type="button" className="btn btn-sm btn-link text-danger p-0" onClick={() => removeEvent(index)}>Remove</button>
                        )}
                      </div>
                      <div className="row g-2">
                        <div className="col-md-4">
                          <select className="form-select form-select-sm" value={event.eventType} onChange={(e) => updateEvent(index, 'eventType', e.target.value)} required>
                            {['Wedding', 'Reception', 'Engagement', 'Mehendi', 'Haldi', 'Sangeet', 'Cocktail', 'Other'].map((t) => (
                              <option key={t} value={t}>{t}</option>
                            ))}
                          </select>
                        </div>
                        <div className="col-md-4">
                          <input className="form-control form-control-sm" type="date" min={todayInputValue()} value={event.eventDate} onChange={(e) => updateEvent(index, 'eventDate', e.target.value)} required />
                        </div>
                        <div className="col-md-4">
                          <input className="form-control form-control-sm" type="number" min="1" value={event.guestCount} onChange={(e) => updateEvent(index, 'guestCount', e.target.value)} required />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="d-flex justify-content-between mt-3 pt-3 border-top" style={{ borderColor: 'var(--vv-border)' }}>
                  <button type="button" className="vv-btn-outline btn-sm" onClick={onClose}>Cancel</button>
                  <button
                    type="button"
                    className="vv-btn-primary btn-sm"
                    onClick={() => {
                      if (!form.city.trim()) {
                        setError('Please enter the event city.');
                        return;
                      }
                      const today = todayInputValue();
                      if (
                        form.eventSchedule.some(
                          (event) =>
                            !event.eventDate ||
                            event.eventDate < today ||
                            !Number.isInteger(Number(event.guestCount)) ||
                            Number(event.guestCount) < 1
                        )
                      ) {
                        setError('Add a valid future date and guest count for every function.');
                        return;
                      }
                      setError('');
                      setStep(2);
                    }}
                  >
                    Next: Decor Items →
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <h3 className="h6 fw-bold mb-3">Step 2 — Decoration Requirements</h3>
                <div className="row g-2">
                  {DECORATION_OPTIONS.map((item) => {
                    const checked = form.decorationsRequired.includes(item);
                    return (
                      <div className="col-6 col-md-4" key={item}>
                        <label
                          className={`d-flex align-items-center gap-2 p-2 rounded-3 border small ${checked ? 'vv-surface-pink' : 'bg-white'}`}
                          style={{ cursor: 'pointer', borderColor: 'var(--vv-border)' }}
                        >
                          <input type="checkbox" className="form-check-input mt-0" checked={checked} onChange={() => toggleDecor(item)} />
                          <span>{item}</span>
                        </label>
                      </div>
                    );
                  })}
                </div>
                <div className="d-flex justify-content-between mt-3 pt-3 border-top" style={{ borderColor: 'var(--vv-border)' }}>
                  <button type="button" className="vv-btn-outline btn-sm" onClick={() => setStep(1)}>← Back</button>
                  <button type="button" className="vv-btn-primary btn-sm" onClick={() => setStep(3)}>Next: Style &amp; Budget →</button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div>
                <h3 className="h6 fw-bold mb-3">Step 3 — Preferred Style &amp; Budget</h3>
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Decoration Style</label>
                    <select className="form-select" value={form.style} onChange={(e) => setForm({ ...form, style: e.target.value })}>
                      {STYLES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Budget Range</label>
                    <select className="form-select" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })}>
                      {BUDGET_OPTIONS.map((b) => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </div>
                  {form.budget === 'Custom Budget' && (
                    <div className="col-12">
                      <label className="form-label small fw-semibold">Custom Budget Amount (₹)</label>
                      <input type="number" className="form-control" min="0" value={form.customBudget} onChange={(e) => setForm({ ...form, customBudget: e.target.value })} placeholder="e.g. 75000" />
                    </div>
                  )}
                </div>
                <div className="d-flex justify-content-between mt-3 pt-3 border-top" style={{ borderColor: 'var(--vv-border)' }}>
                  <button type="button" className="vv-btn-outline btn-sm" onClick={() => setStep(2)}>← Back</button>
                  <button type="button" className="vv-btn-primary btn-sm" onClick={() => setStep(4)}>Next: Message →</button>
                </div>
              </div>
            )}

            {step === 4 && (
              <div>
                <h3 className="h6 fw-bold mb-3">Step 4 — Message &amp; Contact</h3>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Tell the Decorator About Your Vision</label>
                  <textarea
                    className="form-control"
                    rows="3"
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder="Floral mandap colors, marigold Haldi setup, or warm evening lighting…"
                  />
                </div>
                <div className="p-3 rounded-3 vv-surface-sky small">
                  <strong className="d-block mb-1">Your Contact Details</strong>
                  <div>Name: {user?.name || 'Guest User'}</div>
                  <div>Email: {user?.email || 'N/A'}</div>
                  <div>Phone: {user?.phone || 'Not provided'}</div>
                </div>
                <div className="d-flex justify-content-between mt-3 pt-3 border-top" style={{ borderColor: 'var(--vv-border)' }}>
                  <button type="button" className="vv-btn-outline btn-sm" onClick={() => setStep(3)}>← Back</button>
                  <button type="submit" className="vv-btn-primary btn-sm" disabled={loading}>
                    {loading ? 'Sending Enquiry…' : 'Send Enquiry'}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
