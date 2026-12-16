import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  completeCateringInquiry,
  getVendorCateringInquiries,
  sendCateringQuotation,
  vendorTastingAction,
} from '../services/cateringInquiryService';
import { uploadFileToServer } from '../services/uploadService';
import { getChatUnreadCounts } from '../services/chatService';
import ChatTriggerButton from '../components/ChatTriggerButton';
import InquiryChatDrawer from '../components/InquiryChatDrawer';
import CateringImage from '../components/CateringImage';
import FeatherIcon from '../components/adminkit/FeatherIcon';
import AdminStatusBadge from '../components/admin/AdminStatusBadge';
import {
  AdminEmptyState,
  AdminFeedbackBanner,
  AdminLoadingState,
  AdminModal,
} from '../components/admin/AdminPageStates';
import { formatDate, formatINR, formatText } from '../components/admin/adminFormatters';

const buildDynamicPricingRows = (item, defaultGuests) => {
  const basePlate = Number(item?.catering?.pricePerPlate || 0);
  const rows = [];
  if (Array.isArray(item?.multiDaySchedule) && item.multiDaySchedule.length > 0) {
    item.multiDaySchedule.forEach((day, idx) => {
      const dayNum = day.dayNumber || idx + 1;
      const dayGuests = Number(day.guestCount || defaultGuests || 100);
      if (day.meals?.breakfast?.enabled) {
        rows.push({
          mealCategory: `Day ${dayNum} · Breakfast`,
          guestCount: dayGuests,
          pricePerPlate: basePlate > 0 ? Math.round(basePlate * 0.35) : 150,
          enabled: true,
        });
      }
      if (day.meals?.lunch?.enabled) {
        rows.push({
          mealCategory: `Day ${dayNum} · Lunch`,
          guestCount: dayGuests,
          pricePerPlate: basePlate > 0 ? basePlate : 450,
          enabled: true,
        });
      }
      if (day.meals?.dinner?.enabled) {
        rows.push({
          mealCategory: `Day ${dayNum} · Dinner`,
          guestCount: dayGuests,
          pricePerPlate: basePlate > 0 ? Math.round(basePlate * 1.2) : 650,
          enabled: true,
        });
      }
      if (Array.isArray(day.customSubEvents)) {
        day.customSubEvents.forEach((se) => {
          rows.push({
            mealCategory: `Day ${dayNum} · ${se.title || 'Custom Sub-Event'}`,
            guestCount: dayGuests,
            pricePerPlate: 200,
            enabled: true,
            isCustomEvent: true,
          });
        });
      }
    });
  }

  if (rows.length === 0) {
    return [
      { mealCategory: 'Breakfast / Refreshments', guestCount: defaultGuests, pricePerPlate: 150, enabled: true },
      { mealCategory: 'Lunch / Traditional Feast', guestCount: defaultGuests, pricePerPlate: basePlate || 450, enabled: true },
      { mealCategory: 'Dinner / Reception Banquet', guestCount: defaultGuests, pricePerPlate: basePlate ? Math.round(basePlate * 1.2) : 650, enabled: true },
      { mealCategory: 'Live Counters & Mocktails', guestCount: defaultGuests, pricePerPlate: 120, enabled: false },
    ];
  }

  return rows;
};

export default function VendorCateringBookingDetailsPage() {
  const { id } = useParams();
  const [inquiry, setInquiry] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  // Modals
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [showDeclineTastingModal, setShowDeclineTastingModal] = useState(false);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [rescheduleForm, setRescheduleForm] = useState({
    rescheduleDate: '',
    rescheduleTime: '04:30 PM',
    rescheduleNote: '',
  });
  const [tastingResponse, setTastingResponse] = useState({
    message: '',
    customMenuDetails: '',
    files: [],
  });

  // Quotation Builder State
  const [finalizedGuestCount, setFinalizedGuestCount] = useState(100);
  const [mealCategoryPrices, setMealCategoryPrices] = useState([
    { mealCategory: 'Breakfast / Refreshments', pricePerPlate: 150, enabled: true },
    { mealCategory: 'Lunch / Traditional Feast', pricePerPlate: 450, enabled: true },
    { mealCategory: 'Dinner / Reception Banquet', pricePerPlate: 650, enabled: true },
    { mealCategory: 'Live Counters & Mocktails', pricePerPlate: 120, enabled: false },
  ]);
  const [customCharges, setCustomCharges] = useState('0');
  const [customChargeDetails, setCustomChargeDetails] = useState('');
  const [taxPercentage, setTaxPercentage] = useState('18');
  const [discount, setDiscount] = useState('0');
  const [paymentTerms, setPaymentTerms] = useState('30% Advance on confirmation, balance 7 days prior to event.');
  const [vendorMessage, setVendorMessage] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      getVendorCateringInquiries(),
      getChatUnreadCounts('catering').catch(() => ({ counts: {} })),
    ])
      .then(([result, unread]) => {
        if (!active) return;
        const item = (result || []).find((i) => i._id === id);
        if (item) {
          setInquiry(item);
          const gc = Number(item.totalGuestCount || item.guestCount || 100);
          setFinalizedGuestCount(gc);
          setUnreadCount(unread?.counts?.[`catering:${item._id}`] || 0);

          if (item.quotation) {
            if (Array.isArray(item.quotation.mealCategoryPrices) && item.quotation.mealCategoryPrices.length > 0) {
              setMealCategoryPrices(
                item.quotation.mealCategoryPrices.map((m) => ({
                  ...m,
                  guestCount: Number(m.guestCount || gc),
                  enabled: true,
                }))
              );
            } else {
              setMealCategoryPrices(buildDynamicPricingRows(item, gc));
            }
            setCustomCharges(String(item.quotation.customCharges || 0));
            setCustomChargeDetails(item.quotation.customChargeDetails || '');
            setDiscount(String(item.quotation.discount || 0));
            setPaymentTerms(item.quotation.paymentTerms || '30% Advance on confirmation');
            setVendorMessage(item.quotation.vendorMessage || '');
          } else {
            setMealCategoryPrices(buildDynamicPricingRows(item, gc));
          }
        } else {
          setError('Inquiry not found.');
        }
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'Could not load inquiry.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  // Calculations for official quotation
  const activeMealCategories = mealCategoryPrices.filter((m) => m.enabled);
  const mealsSubtotal = activeMealCategories.reduce(
    (sum, m) => sum + Number(m.pricePerPlate || 0) * Number(m.guestCount ?? finalizedGuestCount ?? 0),
    0
  );
  const extraChargesNum = Number(customCharges || 0);
  const discountNum = Number(discount || 0);
  const subtotalBeforeTax = Math.max(0, mealsSubtotal + extraChargesNum);
  const taxNum = Math.round(subtotalBeforeTax * (Number(taxPercentage || 0) / 100));
  const estimatedGrandTotal = Math.max(0, subtotalBeforeTax + taxNum - discountNum);

  // Tasting Actions
  const submitTastingResponse = async (action, extraPayload = {}, successMessage = '') => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const customMenuPdfs = await Promise.all(
        tastingResponse.files.map(async (file) => {
          const uploaded = await uploadFileToServer(file, 'catering-inquiry-menus');
          return {
            category: 'Custom Menu',
            title: file.name,
            fileName: file.name,
            fileUrl: uploaded.url,
          };
        })
      );
      const res = await vendorTastingAction(id, {
        action,
        ...extraPayload,
        vendorResponseMessage: tastingResponse.message.trim(),
        customMenuDetails: tastingResponse.customMenuDetails.trim(),
        customMenuPdfs,
      });
      setInquiry(res.data);
      setTastingResponse({ message: '', customMenuDetails: '', files: [] });
      setNotice(successMessage || res.message || 'Tasting response sent to the customer.');
      return true;
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to send tasting response.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleAcceptTasting = () =>
    submitTastingResponse('accept', {}, 'Tasting session confirmed. The customer has been notified.');

  const handleConfirmDeclineTasting = async () => {
    const ok = await submitTastingResponse(
      'reject',
      {},
      'Tasting request declined. The customer has been notified.'
    );
    if (ok) setShowDeclineTastingModal(false);
  };

  const handleRescheduleTasting = async (e) => {
    e.preventDefault();
    if (!rescheduleForm.rescheduleDate) {
      setError('Please choose a proposed reschedule date.');
      return;
    }
    const sent = await submitTastingResponse(
      'reschedule',
      {
        rescheduleDate: rescheduleForm.rescheduleDate,
        rescheduleTime: rescheduleForm.rescheduleTime,
        rescheduleNote: rescheduleForm.rescheduleNote,
      },
      'Rescheduled tasting session proposed to customer.'
    );
    if (sent) {
      setShowRescheduleModal(false);
    }
  };

  // Quotation Submission
  const handleSendQuote = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');

    try {
      const payload = {
        basePackagePrice: mealsSubtotal,
        finalizedGuestCount: Number(finalizedGuestCount),
        mealCategoryPrices: activeMealCategories.map((m) => {
          const rowGuests = Number(m.guestCount ?? finalizedGuestCount ?? 0);
          return {
            mealCategory: m.mealCategory,
            pricePerPlate: Number(m.pricePerPlate || 0),
            guestCount: rowGuests,
            total: Number(m.pricePerPlate || 0) * rowGuests,
          };
        }),
        customCharges: extraChargesNum,
        customChargeDetails: customChargeDetails.trim(),
        gstPercentage: Number(taxPercentage || 0),
        tax: taxNum,
        discount: discountNum,
        paymentTerms: paymentTerms.trim(),
        vendorMessage: vendorMessage.trim(),
      };
      const res = await sendCateringQuotation(id, payload);
      setInquiry(res.data);
      setNotice('Official custom price quotation submitted successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send quotation.');
    } finally {
      setSaving(false);
    }
  };

  const handleCompleteBooking = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await completeCateringInquiry(id);
      setInquiry(res.data);
      setShowCompleteModal(false);
      setNotice(res.message || 'Catering booking marked as completed.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to mark the catering booking as completed.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="venue-management-page">
        <AdminLoadingState message="Loading catering inquiry details…" />
      </main>
    );
  }

  if (!inquiry) {
    return (
      <main className="venue-management-page">
        <AdminEmptyState
          icon="coffee"
          title="Catering inquiry not found"
          description={error || 'The requested inquiry could not be located.'}
          action={
            <Link to="/vendor/catering-bookings" className="admin-btn admin-btn-secondary">
              <FeatherIcon name="arrow-left" size={14} />
              <span>Back to Catering Inquiries</span>
            </Link>
          }
        />
      </main>
    );
  }

  const tasting = inquiry.tastingRequest || {};
  const isTastingOk = tasting.status === 'tasting_ok' || (tasting.vendorTastingOk && tasting.userTastingOk);
  const canMarkCompleted = inquiry.advancePaid && ['confirmed', 'advance_paid'].includes(inquiry.status);

  return (
    <main className="venue-management-page venue-form-page">
      <header className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">
            <FeatherIcon name="coffee" size={13} />
            Catering Tasting &amp; Quotation
          </span>
          <h1 className="admin-page-title">Catering Inquiry Review</h1>
          <p className="admin-page-subtitle">
            Customer: <strong>{formatText(inquiry.userName || inquiry.user?.name, 'Customer')}</strong> ({formatText(inquiry.userEmail)}) · Phone: {formatText(inquiry.userPhone)}
          </p>
        </div>

        <div className="admin-page-actions">
          <Link className="admin-btn admin-btn-secondary" to="/vendor/catering-bookings">
            <FeatherIcon name="arrow-left" size={14} />
            <span>Back</span>
          </Link>
          <ChatTriggerButton
            label="Chat with Client"
            unreadCount={unreadCount}
            onClick={() => setChatOpen(true)}
          />
          {canMarkCompleted && (
            <button
              type="button"
              className="admin-btn admin-btn-approve"
              disabled={saving}
              onClick={() => setShowCompleteModal(true)}
            >
              <FeatherIcon name="check-circle" size={14} />
              <span>{saving ? 'Updating…' : 'Mark Completed'}</span>
            </button>
          )}
          <AdminStatusBadge status={inquiry.status} />
        </div>
      </header>

      <AdminFeedbackBanner type="error" message={error} onDismiss={() => setError('')} />
      <AdminFeedbackBanner type="success" message={notice} onDismiss={() => setNotice('')} />

      {inquiry.catering?.coverImage && (
        <div className="mb-4 rounded-3 overflow-hidden border" style={{ maxHeight: '220px' }}>
          <CateringImage
            className="w-100 h-100 object-fit-cover"
            src={inquiry.catering.coverImage}
            alt={`${inquiry.catering?.companyName || 'Catering service'} catering`}
          />
        </div>
      )}

      <div className="row g-4 align-items-start">
        {/* LEFT COLUMN: TASTING & EVENT REQUIREMENTS */}
        <div className="col-lg-5 d-flex flex-column gap-4">
          {/* Food Tasting Response Card */}
          <div className="card mb-0">
            <div className="card-header d-flex justify-content-between align-items-center">
              <h5 className="card-title d-flex align-items-center gap-2 mb-0">
                <FeatherIcon name="coffee" size={16} />
                <span>Food Tasting Response</span>
              </h5>
              <AdminStatusBadge
                status={isTastingOk ? 'tasting_ok' : `tasting_${tasting.status || 'requested'}`}
                label={isTastingOk ? 'Tasting OK' : tasting.requested ? formatText(tasting.status, 'Requested') : 'Not Requested'}
              />
            </div>

            <div className="card-body">
              {tasting.requested ? (
                <>
                  <div className="admin-section-box">
                    <div className="admin-kv-grid small">
                      <div>
                        <span className="admin-kv-label">Requested Date &amp; Time</span>
                        <span className="admin-kv-value">
                          {tasting.preferredDate ? formatDate(tasting.preferredDate, { utc: true }) : 'TBD'} at {tasting.preferredTime || 'TBD'}
                        </span>
                      </div>
                      <div>
                        <span className="admin-kv-label">Visitors</span>
                        <span className="admin-kv-value">{tasting.visitorCount || 2} people</span>
                      </div>
                    </div>
                    {tasting.message && <p className="small text-muted mt-2 mb-0">“{tasting.message}”</p>}
                    {tasting.status === 'rescheduled' && (
                      <div className="admin-callout admin-callout-warning mt-2 mb-0">
                        <span>
                          <strong>Proposed Reschedule:</strong> {formatDate(tasting.rescheduleDate, { utc: true })} at {tasting.rescheduleTime}
                          {tasting.rescheduleNote ? ` — ${tasting.rescheduleNote}` : ''}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="d-flex flex-column gap-2 mb-3">
                    <div>
                      <label className="form-label small fw-semibold mb-1" htmlFor="tasting-msg">
                        Response Message (optional)
                      </label>
                      <textarea
                        id="tasting-msg"
                        rows="2"
                        className="form-control form-control-sm"
                        value={tastingResponse.message}
                        onChange={(e) => setTastingResponse((prev) => ({ ...prev, message: e.target.value }))}
                        placeholder="Confirm availability or share tasting notes."
                      />
                    </div>
                    <div>
                      <label className="form-label small fw-semibold mb-1" htmlFor="tasting-menu-details">
                        Custom Menu Details (optional)
                      </label>
                      <textarea
                        id="tasting-menu-details"
                        rows="3"
                        className="form-control form-control-sm"
                        value={tastingResponse.customMenuDetails}
                        onChange={(e) => setTastingResponse((prev) => ({ ...prev, customMenuDetails: e.target.value }))}
                        placeholder="Share a tailored breakfast, lunch, dinner, or dietary menu."
                      />
                    </div>
                    <div>
                      <label className="form-label small fw-semibold mb-1" htmlFor="tasting-menu-pdfs">
                        Custom Menu PDFs (optional)
                      </label>
                      <input
                        id="tasting-menu-pdfs"
                        type="file"
                        accept="application/pdf,.pdf"
                        multiple
                        className="form-control form-control-sm"
                        onChange={(e) => {
                          const files = Array.from(e.target.files || []);
                          if (files.length > 10) {
                            setError('You can attach up to 10 custom menu PDFs.');
                            e.target.value = '';
                            return;
                          }
                          const invalidFile = files.find((file) => !file.name.toLowerCase().endsWith('.pdf'));
                          if (invalidFile) {
                            setError('Only PDF menu files can be attached.');
                            e.target.value = '';
                            return;
                          }
                          setError('');
                          setTastingResponse((prev) => ({ ...prev, files }));
                        }}
                      />
                      {tastingResponse.files.length > 0 && (
                        <small className="d-block mt-1 text-dark">{tastingResponse.files.map((file) => file.name).join(', ')}</small>
                      )}
                    </div>
                  </div>

                  {tasting.status === 'requested' && (
                    <div className="d-flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="admin-btn admin-btn-approve admin-btn-sm flex-grow-1"
                        disabled={saving}
                        onClick={handleAcceptTasting}
                      >
                        <FeatherIcon name="check-circle" size={14} />
                        <span>Accept Tasting</span>
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary admin-btn-sm flex-grow-1"
                        disabled={saving}
                        onClick={() => setShowRescheduleModal(true)}
                      >
                        <FeatherIcon name="clock" size={14} />
                        <span>Reschedule</span>
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn-danger-outline admin-btn-sm"
                        disabled={saving}
                        onClick={() => setShowDeclineTastingModal(true)}
                      >
                        <FeatherIcon name="x-circle" size={14} />
                        <span>Decline</span>
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <p className="small text-muted mb-0">The customer did not request a pre-event food tasting session.</p>
              )}
            </div>
          </div>

          {/* Event Requirements & Multi-Day Schedule */}
          <div className="card mb-0">
            <div className="card-header">
              <h5 className="card-title mb-0">Event Schedule &amp; Meal Choices</h5>
            </div>
            <div className="card-body">
              <div className="admin-kv-grid small mb-3">
                <div>
                  <span className="admin-kv-label">Event Type</span>
                  <span className="admin-kv-value">{formatText(inquiry.eventType)}</span>
                </div>
                <div>
                  <span className="admin-kv-label">Primary Date</span>
                  <span className="admin-kv-value">{formatDate(inquiry.eventDate, { utc: true })}</span>
                </div>
                <div>
                  <span className="admin-kv-label">City / Venue</span>
                  <span className="admin-kv-value">
                    {formatText(inquiry.city)}{inquiry.venueName ? ` (${inquiry.venueName})` : ''}
                  </span>
                </div>
                <div>
                  <span className="admin-kv-label">Total Guests</span>
                  <span className="admin-kv-value">{inquiry.totalGuestCount || inquiry.guestCount || 'Not provided'}</span>
                </div>
                <div>
                  <span className="admin-kv-label">Dietary Preference</span>
                  <span className="admin-kv-value">{formatText(inquiry.dietaryRequirements || inquiry.foodPreference, 'Veg')}</span>
                </div>
              </div>

              {Array.isArray(inquiry.multiDaySchedule) && inquiry.multiDaySchedule.length > 0 ? (
                <div className="d-flex flex-column gap-2">
                  {inquiry.multiDaySchedule.map((day, idx) => (
                    <div key={idx} className="admin-section-box mb-0">
                      <strong className="small d-block mb-1 text-dark">
                        Day {day.dayNumber || idx + 1}: {day.date ? formatDate(day.date, { utc: true }) : 'Date TBD'} ({day.generalTimingSlot || 'Full Day'})
                      </strong>
                      <div className="d-flex flex-column gap-1 small">
                        {day.meals?.breakfast?.enabled && (
                          <div><strong>Breakfast:</strong> {day.meals.breakfast.timeSlot} — {day.meals.breakfast.preferences || 'Standard menu'}</div>
                        )}
                        {day.meals?.lunch?.enabled && (
                          <div><strong>Lunch:</strong> {day.meals.lunch.timeSlot} — {day.meals.lunch.preferences || 'Standard lunch'}</div>
                        )}
                        {day.meals?.dinner?.enabled && (
                          <div><strong>Dinner:</strong> {day.meals.dinner.timeSlot} — {day.meals.dinner.preferences || 'Reception banquet'}</div>
                        )}
                        {day.customSubEvents?.map((ce, cIdx) => (
                          <div key={cIdx} className="text-dark">
                            <strong>Sub-Event ({ce.title}):</strong> {ce.timeSlot} {ce.requirements}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : inquiry.events?.length > 0 ? (
                inquiry.events.map((evt, idx) => (
                  <div key={idx} className="admin-section-box small mb-2">
                    <strong>{formatDate(evt.date, { utc: true })} ({evt.timing}):</strong>
                    {evt.meals?.map((m, mIdx) => (
                      <p key={mIdx} className="mb-0 mt-1">• {m.type}: {m.menuSelection}</p>
                    ))}
                  </div>
                ))
              ) : (
                <p className="small text-muted mb-0">Standard full-day catering request.</p>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: QUOTATION & FINAL PRICING BUILDER */}
        <div className="col-lg-7">
          {inquiry.finalQuotationRequestedAt && (
            <div className="admin-callout admin-callout-info mb-3">
              <span>
                <strong>Final Quotation Requested:</strong> The customer is ready for the itemized per-plate quotation below.
              </span>
            </div>
          )}

          <form onSubmit={handleSendQuote} className="card mb-0">
            <div className="card-header d-flex justify-content-between align-items-center">
              <div>
                <h5 className="card-title mb-0">Official Catering Quotation Builder</h5>
                <small className="text-muted">Set finalized guest count, per-plate rates, taxes, and payment terms.</small>
              </div>
              <span className="admin-tag-chip">Per-Plate Builder</span>
            </div>

            <div className="card-body">
              <div className="mb-3">
                <label className="form-label small fw-semibold mb-1" htmlFor="cat-final-guests">
                  Finalized Expected Guest Count *
                </label>
                <input
                  id="cat-final-guests"
                  type="number"
                  min="10"
                  className="form-control form-control-sm"
                  value={finalizedGuestCount}
                  onChange={(e) => setFinalizedGuestCount(e.target.value)}
                  required
                />
              </div>

              <div className="mb-3">
                <div className="d-flex justify-content-between align-items-center mb-2 gap-2 flex-wrap">
                  <label className="form-label small fw-semibold mb-0">
                    Itemized Per-Plate Pricing
                  </label>
                  <button
                    type="button"
                    className="admin-btn admin-btn-secondary admin-btn-sm"
                    onClick={() =>
                      setMealCategoryPrices((prev) => [
                        ...prev,
                        {
                          mealCategory: 'Custom Session / Event',
                          guestCount: Number(finalizedGuestCount || 100),
                          pricePerPlate: 200,
                          enabled: true,
                          isCustomEvent: true,
                        },
                      ])
                    }
                  >
                    <FeatherIcon name="plus" size={13} />
                    <span>Add Pricing Row</span>
                  </button>
                </div>

                <div className="d-flex flex-column gap-2">
                  {mealCategoryPrices.map((item, idx) => {
                    const rowGuests = Number(item.guestCount ?? finalizedGuestCount ?? 0);
                    const rowSubtotal = Number(item.pricePerPlate || 0) * rowGuests;
                    return (
                      <div
                        key={idx}
                        className="p-2 rounded border d-flex flex-wrap align-items-center gap-2"
                        style={{
                          background: item.enabled ? '#FFFFFF' : '#F3F4F6',
                          opacity: item.enabled ? 1 : 0.65,
                        }}
                      >
                        <input
                          type="checkbox"
                          className="form-check-input m-0"
                          checked={item.enabled}
                          onChange={(e) => {
                            const updated = [...mealCategoryPrices];
                            updated[idx] = { ...updated[idx], enabled: e.target.checked };
                            setMealCategoryPrices(updated);
                          }}
                        />
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          style={{ flex: '1 1 170px' }}
                          value={item.mealCategory}
                          disabled={!item.enabled}
                          onChange={(e) => {
                            const updated = [...mealCategoryPrices];
                            updated[idx] = { ...updated[idx], mealCategory: e.target.value };
                            setMealCategoryPrices(updated);
                          }}
                        />
                        <div className="input-group input-group-sm" style={{ width: '110px' }}>
                          <input
                            type="number"
                            min="1"
                            className="form-control"
                            value={rowGuests}
                            disabled={!item.enabled}
                            onChange={(e) => {
                              const updated = [...mealCategoryPrices];
                              updated[idx] = { ...updated[idx], guestCount: Number(e.target.value) };
                              setMealCategoryPrices(updated);
                            }}
                            title="Guest Count"
                          />
                          <span className="input-group-text">pax</span>
                        </div>
                        <div className="input-group input-group-sm" style={{ width: '120px' }}>
                          <span className="input-group-text">₹</span>
                          <input
                            type="number"
                            min="0"
                            className="form-control"
                            value={item.pricePerPlate}
                            disabled={!item.enabled}
                            onChange={(e) => {
                              const updated = [...mealCategoryPrices];
                              updated[idx] = { ...updated[idx], pricePerPlate: Number(e.target.value) };
                              setMealCategoryPrices(updated);
                            }}
                            title="Price Per Plate"
                          />
                        </div>
                        <div className="fw-bold small text-end ms-auto" style={{ minWidth: '85px', color: '#493449' }}>
                          {item.enabled ? formatINR(rowSubtotal) : '—'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="row g-3 mb-3">
                <div className="col-sm-5">
                  <label className="form-label small fw-semibold mb-1" htmlFor="cat-custom-charges">
                    Custom Charges (₹)
                  </label>
                  <input
                    id="cat-custom-charges"
                    type="number"
                    min="0"
                    className="form-control form-control-sm"
                    value={customCharges}
                    onChange={(e) => setCustomCharges(e.target.value)}
                  />
                </div>
                <div className="col-sm-7">
                  <label className="form-label small fw-semibold mb-1" htmlFor="cat-charge-details">
                    Charge Details
                  </label>
                  <input
                    id="cat-charge-details"
                    className="form-control form-control-sm"
                    value={customChargeDetails}
                    onChange={(e) => setCustomChargeDetails(e.target.value)}
                    placeholder="e.g. Extra live counter & setup"
                  />
                </div>
                <div className="col-sm-6">
                  <label className="form-label small fw-semibold mb-1" htmlFor="cat-gst">
                    GST / Taxes (%)
                  </label>
                  <select
                    id="cat-gst"
                    className="form-select form-select-sm"
                    value={taxPercentage}
                    onChange={(e) => setTaxPercentage(e.target.value)}
                  >
                    <option value="0">0% (Exempt)</option>
                    <option value="5">5% GST</option>
                    <option value="12">12% GST</option>
                    <option value="18">18% GST (Standard)</option>
                  </select>
                  <small className="text-muted">Tax Amount: {formatINR(taxNum)}</small>
                </div>
                <div className="col-sm-6">
                  <label className="form-label small fw-semibold mb-1" htmlFor="cat-discount">
                    Discount Amount (₹)
                  </label>
                  <input
                    id="cat-discount"
                    type="number"
                    min="0"
                    className="form-control form-control-sm"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                  />
                </div>
              </div>

              <div className="mb-3">
                <label className="form-label small fw-semibold mb-1" htmlFor="cat-payment-terms">
                  Payment &amp; Milestone Terms
                </label>
                <textarea
                  id="cat-payment-terms"
                  rows="2"
                  className="form-control form-control-sm"
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                />
              </div>

              <div className="mb-3">
                <label className="form-label small fw-semibold mb-1" htmlFor="cat-vendor-msg">
                  Vendor Message / Notes (Optional)
                </label>
                <textarea
                  id="cat-vendor-msg"
                  rows="2"
                  className="form-control form-control-sm"
                  value={vendorMessage}
                  onChange={(e) => setVendorMessage(e.target.value)}
                  placeholder="Share inclusions or tasting summary…"
                />
              </div>

              <div className="admin-section-box mb-3">
                <div className="d-flex justify-content-between small mb-1">
                  <span className="text-muted">Meals Base Subtotal</span>
                  <strong>{formatINR(mealsSubtotal)}</strong>
                </div>
                {extraChargesNum > 0 && (
                  <div className="d-flex justify-content-between small mb-1">
                    <span className="text-muted">Custom Add-ons</span>
                    <strong>{formatINR(extraChargesNum)}</strong>
                  </div>
                )}
                <div className="d-flex justify-content-between small mb-1">
                  <span className="text-muted">GST ({taxPercentage}%)</span>
                  <strong>{formatINR(taxNum)}</strong>
                </div>
                {discountNum > 0 && (
                  <div className="d-flex justify-content-between small mb-1 text-danger">
                    <span>Discount</span>
                    <strong>-{formatINR(discountNum)}</strong>
                  </div>
                )}
                <hr className="my-2" />
                <div className="d-flex justify-content-between align-items-center">
                  <strong className="text-dark">Final Quotation Total</strong>
                  <strong className="fs-5" style={{ color: '#493449' }}>{formatINR(estimatedGrandTotal)}</strong>
                </div>
                <div className="text-end small text-muted mt-1">
                  30% Booking Advance: <strong>{formatINR(Math.round(estimatedGrandTotal * 0.3))}</strong>
                </div>
              </div>

              <button type="submit" className="admin-btn admin-btn-primary w-100" disabled={saving}>
                <FeatherIcon name="file-text" size={15} />
                <span>{saving ? 'Sending Quotation…' : 'Submit Official Quotation to Customer'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* RESCHEDULE TASTING MODAL */}
      {showRescheduleModal && (
        <AdminModal
          title="Propose Tasting Reschedule"
          subtitle="Offer an alternative tasting slot if your kitchen is unavailable."
          onClose={() => {
            if (!saving) setShowRescheduleModal(false);
          }}
          footer={
            <>
              <button
                type="button"
                className="admin-btn admin-btn-cancel"
                disabled={saving}
                onClick={() => setShowRescheduleModal(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="catering-reschedule-form"
                className="admin-btn admin-btn-primary"
                disabled={saving}
              >
                <FeatherIcon name="clock" size={14} />
                <span>{saving ? 'Sending…' : 'Send Reschedule Proposal'}</span>
              </button>
            </>
          }
        >
          <form id="catering-reschedule-form" onSubmit={handleRescheduleTasting} className="d-flex flex-column gap-3">
            <div>
              <label className="form-label small fw-semibold mb-1" htmlFor="cat-resched-date">
                Proposed New Date *
              </label>
              <input
                id="cat-resched-date"
                type="date"
                className="form-control form-control-sm"
                min={new Date().toISOString().slice(0, 10)}
                value={rescheduleForm.rescheduleDate}
                onChange={(e) => setRescheduleForm({ ...rescheduleForm, rescheduleDate: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="form-label small fw-semibold mb-1" htmlFor="cat-resched-time">
                Proposed Time *
              </label>
              <input
                id="cat-resched-time"
                className="form-control form-control-sm"
                value={rescheduleForm.rescheduleTime}
                onChange={(e) => setRescheduleForm({ ...rescheduleForm, rescheduleTime: e.target.value })}
                placeholder="e.g. 05:00 PM"
                required
              />
            </div>
            <div>
              <label className="form-label small fw-semibold mb-1" htmlFor="cat-resched-note">
                Message / Venue Location Note
              </label>
              <textarea
                id="cat-resched-note"
                rows="2"
                className="form-control form-control-sm"
                value={rescheduleForm.rescheduleNote}
                onChange={(e) => setRescheduleForm({ ...rescheduleForm, rescheduleNote: e.target.value })}
                placeholder="e.g. Please visit our central tasting studio between 5-6 PM."
              />
            </div>
          </form>
        </AdminModal>
      )}

      {/* DECLINE TASTING CONFIRMATION MODAL */}
      {showDeclineTastingModal && (
        <AdminModal
          title="Decline Food Tasting Request"
          tone="danger"
          onClose={() => {
            if (!saving) setShowDeclineTastingModal(false);
          }}
          footer={
            <>
              <button
                type="button"
                className="admin-btn admin-btn-cancel"
                disabled={saving}
                onClick={() => setShowDeclineTastingModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-reject"
                disabled={saving}
                onClick={handleConfirmDeclineTasting}
              >
                <FeatherIcon name="x-circle" size={14} />
                <span>{saving ? 'Declining…' : 'Confirm Decline'}</span>
              </button>
            </>
          }
        >
          <p className="small text-dark mb-0">
            Are you sure you want to decline this food tasting request? The customer will be notified.
          </p>
        </AdminModal>
      )}

      {/* COMPLETE BOOKING CONFIRMATION MODAL */}
      {showCompleteModal && (
        <AdminModal
          title="Mark Catering Service Completed"
          onClose={() => {
            if (!saving) setShowCompleteModal(false);
          }}
          footer={
            <>
              <button
                type="button"
                className="admin-btn admin-btn-cancel"
                disabled={saving}
                onClick={() => setShowCompleteModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-approve"
                disabled={saving}
                onClick={handleCompleteBooking}
              >
                <FeatherIcon name="check-circle" size={14} />
                <span>{saving ? 'Updating…' : 'Confirm Completed'}</span>
              </button>
            </>
          }
        >
          <p className="small text-dark mb-0">
            Mark catering services for <strong>{inquiry.userName || 'this customer'}</strong> as completed?
          </p>
        </AdminModal>
      )}

      <InquiryChatDrawer
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        serviceType="catering"
        inquiryId={inquiry._id}
        counterpartName={inquiry.userName || inquiry.user?.name || 'Client'}
        viewerRole="vendor"
        onMessagesRead={() => setUnreadCount(0)}
      />
    </main>
  );
}
