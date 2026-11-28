import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import UserPortalLayout from '../components/user/UserPortalLayout';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import {
  getUserCateringInquiries,
  updateCateringInquiryStatus,
  userTastingAction,
  markUserTastingOk,
} from '../services/cateringInquiryService';

const formatPrice = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);

export default function UserCateringBookingDetailsPage() {
  const { id } = useParams();
  const [inquiry, setInquiry] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState(false);

  useEffect(() => {
    let active = true;
    getUserCateringInquiries()
      .then((result) => {
        if (!active) return;
        const item = result.find((i) => i._id === id);
        if (item) setInquiry(item);
        else setError('Inquiry not found.');
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'Inquiry details could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const respond = async (status, reason = '') => {
    if (status === 'cancelled' && !window.confirm('Are you sure you want to cancel this inquiry?')) return;
    setWorking(true);
    setError('');
    setNotice('');
    try {
      const response = await updateCateringInquiryStatus(id, { status, reason });
      setInquiry(response.data);
      setNotice(response.message);
    } catch (apiError) {
      setError(apiError.response?.data?.message || `Failed to ${status} the inquiry.`);
    } finally {
      setWorking(false);
    }
  };

  const handleAcceptRescheduledTasting = async () => {
    setWorking(true);
    setError('');
    setNotice('');
    try {
      const res = await userTastingAction(id, { action: 'accept' });
      setInquiry(res.data);
      setNotice('✓ Rescheduled food tasting accepted and confirmed!');
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to accept rescheduled tasting.');
    } finally {
      setWorking(false);
    }
  };

  const handleDeclineRescheduledTasting = async () => {
    if (!window.confirm('Decline this proposed tasting date?')) return;
    setWorking(true);
    setError('');
    setNotice('');
    try {
      const res = await userTastingAction(id, { action: 'reject' });
      setInquiry(res.data);
      setNotice('Rescheduled tasting declined.');
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to decline tasting.');
    } finally {
      setWorking(false);
    }
  };

  const handleMarkTestingOk = async () => {
    setWorking(true);
    setError('');
    setNotice('');
    try {
      const res = await markUserTastingOk(id);
      setInquiry(res.data);
      setNotice(
        res.bothOk
          ? 'Mutual Tasting Confirmed! Both you and the caterer marked Testing OK.'
          : '✓ You marked Testing OK! Waiting for vendor confirmation.'
      );
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to mark Testing OK.');
    } finally {
      setWorking(false);
    }
  };

  if (loading) {
    return (
      <UserPortalLayout pageTitle="Catering Details">
        <div className="vv-card p-5 text-center" style={{ color: 'var(--vv-text-muted)' }}>Loading inquiry details…</div>
      </UserPortalLayout>
    );
  }

  if (!inquiry) {
    return (
      <UserPortalLayout pageTitle="Catering Details">
        <div className="vv-card p-5 text-center">
          <p className="text-danger small mb-3" role="alert">{error}</p>
          <Link to="/user/catering-bookings" className="vv-btn-primary btn-sm">Back to Catering Bookings</Link>
        </div>
      </UserPortalLayout>
    );
  }

  const tasting = inquiry.tastingRequest || {};
  const isTastingOk = tasting.status === 'tasting_ok' || (tasting.vendorTastingOk && tasting.userTastingOk);
  const q = inquiry.quotation;

  return (
    <UserPortalLayout pageTitle={inquiry.catering?.companyName || 'Catering Details'}>
      <WedoraPageBanner
        insideContainer
        compact
        theme="culinary"
        tone="yellow"
        image="/images/indian-catering-feast.jpg"
        imageAlt="Indian wedding catering arrangements"
        kicker="Catering & Tasting Details"
        title={inquiry.catering?.companyName || 'Catering Inquiry'}
        titleAs="div"
        subtitle="Manage multi-day meal plans, tasting visit approvals, and official per-plate quotations."
        actions={
          <Link className="vv-btn-outline btn-sm" to="/user/catering-bookings">
            ← Back to Catering Bookings
          </Link>
        }
      />

      {error && <div className="alert alert-danger small mb-3" role="alert">{error}</div>}
      {notice && <div className="alert alert-success small mb-3" role="status">{notice}</div>}

      <article className="vv-card p-4">
        <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
          <div>
            <span className="vv-kicker vv-kicker-sky">Catering Inquiry Details</span>
            <h1 className="h2 fw-bold mt-1 mb-1">{inquiry.catering?.companyName || 'Catering Service'}</h1>
            <small style={{ color: 'var(--vv-text-muted)' }}>
              Vendor: <strong>{inquiry.vendor?.businessName || inquiry.vendor?.name || 'Caterer'}</strong>
              {inquiry.vendor?.email ? ` (${inquiry.vendor.email})` : ''}
              {inquiry.vendor?.phone ? ` · ${inquiry.vendor.phone}` : ''}
            </small>
          </div>
          <span className={`vv-status-badge vv-status-${inquiry.status}`}>{inquiry.status.replace('_', ' ')}</span>
        </div>

        <div className="row g-3 p-3 rounded-3 vv-surface-soft-pink small mb-4">
          <div className="col-6 col-md-3">
            <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Primary Date</span>
            <strong>{new Date(inquiry.eventDate).toLocaleDateString('en-IN')}</strong>
          </div>
          <div className="col-6 col-md-3">
            <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Expected Guests</span>
            <strong>{inquiry.totalGuestCount || inquiry.guestCount} guests</strong>
          </div>
          <div className="col-6 col-md-3">
            <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>City / Venue</span>
            <strong>{inquiry.city} {inquiry.venueName ? `(${inquiry.venueName})` : ''}</strong>
          </div>
          <div className="col-6 col-md-3">
            <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Dietary Preference</span>
            <strong>{inquiry.dietaryRequirements || inquiry.foodPreference || 'Veg'}</strong>
          </div>
        </div>

        {/* Food Tasting Workflow */}
        {tasting.requested && (
          <section className="p-4 rounded-3 vv-surface-sage mb-4">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
              <h2 className="h5 fw-bold mb-0">Food Tasting &amp; Tasting OK Status</h2>
              <span className={`vv-status-badge ${isTastingOk ? 'vv-status-tasting_ok' : 'vv-status-pending'}`}>
                {isTastingOk ? 'Testing OK Confirmed' : tasting.status || 'Requested'}
              </span>
            </div>

            {tasting.status === 'rescheduled' && tasting.rescheduleDate && (
              <div className="p-3 rounded-3 bg-white border mb-3 small" style={{ borderColor: 'var(--vv-champagne)' }}>
                <strong className="d-block mb-1">Caterer Proposed a Rescheduled Tasting:</strong>
                <p className="mb-1">
                  <strong>{new Date(tasting.rescheduleDate).toLocaleDateString('en-IN')}</strong> at <strong>{tasting.rescheduleTime || 'TBD'}</strong>
                </p>
                {tasting.rescheduleNote && <p className="fst-italic mb-2">“{tasting.rescheduleNote}”</p>}
                <div className="d-flex gap-2">
                  <button type="button" className="vv-btn-primary btn-sm" disabled={working} onClick={handleAcceptRescheduledTasting}>
                    ✓ Accept Proposed Date
                  </button>
                  <button type="button" className="vv-btn-outline btn-sm" disabled={working} onClick={handleDeclineRescheduledTasting}>
                    Decline
                  </button>
                </div>
              </div>
            )}

            {(tasting.status === 'accepted' || tasting.status === 'tasting_ok') && (
              <p className="small mb-2">
                Scheduled for <strong>{tasting.preferredDate ? new Date(tasting.preferredDate).toLocaleDateString('en-IN') : 'Confirmed date'}</strong> at{' '}
                <strong>{tasting.preferredTime || 'Scheduled time'}</strong> ({tasting.visitorCount || 2} visitors).
              </p>
            )}

            <div className="p-3 rounded-3 bg-white border small" style={{ borderColor: 'var(--vv-border)' }}>
              <strong className="d-block mb-2">Mutual Tasting Confirmation</strong>
              <div className="d-flex flex-wrap gap-2 mb-3">
                <span className={`vv-status-badge ${tasting.userTastingOk ? 'vv-status-tasting_ok' : 'vv-status-pending'}`}>
                  You: {tasting.userTastingOk ? '✓ Marked OK' : 'Pending'}
                </span>
                <span className={`vv-status-badge ${tasting.vendorTastingOk ? 'vv-status-tasting_ok' : 'vv-status-pending'}`}>
                  Caterer: {tasting.vendorTastingOk ? '✓ Marked OK' : 'Pending'}
                </span>
              </div>
              {!tasting.userTastingOk ? (
                <button type="button" className="vv-btn-primary btn-sm" disabled={working} onClick={handleMarkTestingOk}>
                  ✓ Mark &ldquo;Testing OK&rdquo;
                </button>
              ) : (
                <p className="mb-0 fw-semibold" style={{ color: 'var(--vv-sage-deep)' }}>
                  ✓ You have confirmed Testing OK. {tasting.vendorTastingOk ? 'Mutual tasting approval complete.' : 'Awaiting caterer confirmation.'}
                </p>
              )}
            </div>
          </section>
        )}

        {/* Event Schedule & Meal Breakdown */}
        <section className="mb-4">
          <h2 className="h5 fw-bold mb-3">Event Schedule &amp; Meal Breakdown</h2>
          {Array.isArray(inquiry.multiDaySchedule) && inquiry.multiDaySchedule.length > 0 ? (
            <div className="d-grid gap-3">
              {inquiry.multiDaySchedule.map((day, idx) => (
                <div key={idx} className="p-3 rounded-3 border small" style={{ borderColor: 'var(--vv-border)', backgroundColor: 'var(--vv-bg-soft)' }}>
                  <strong className="d-block mb-2">
                    Day {day.dayNumber || idx + 1}: {day.date ? new Date(day.date).toLocaleDateString('en-IN') : 'TBD'} ({day.generalTimingSlot || 'Full Day'})
                  </strong>
                  <div className="d-grid gap-1">
                    {day.meals?.breakfast?.enabled && (
                      <div><strong>Breakfast:</strong> {day.meals.breakfast.timeSlot} — <em>{day.meals.breakfast.preferences}</em></div>
                    )}
                    {day.meals?.lunch?.enabled && (
                      <div><strong>Lunch:</strong> {day.meals.lunch.timeSlot} — <em>{day.meals.lunch.preferences}</em></div>
                    )}
                    {day.meals?.dinner?.enabled && (
                      <div><strong>Dinner:</strong> {day.meals.dinner.timeSlot} — <em>{day.meals.dinner.preferences}</em></div>
                    )}
                    {day.customSubEvents?.map((ce, cIdx) => (
                      <div key={cIdx}><strong>Sub-Event ({ce.title}):</strong> {ce.timeSlot} — {ce.requirements}</div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : inquiry.events?.length > 0 ? (
            inquiry.events.map((evt, idx) => (
              <div key={idx} className="p-3 rounded-3 border mb-2 small" style={{ borderColor: 'var(--vv-border)' }}>
                <p className="mb-1"><strong>Date:</strong> {new Date(evt.date).toLocaleDateString()} | <strong>Timings:</strong> {evt.timing}</p>
                {evt.meals?.map((meal, mIdx) => (
                  <div key={mIdx} className="ms-2">
                    <strong>{meal.type}</strong> ({meal.timings}) — {meal.menuSelection}
                  </div>
                ))}
              </div>
            ))
          ) : null}
        </section>

        {/* Official Quotation */}
        {q && (
          <section className="p-4 rounded-3 vv-surface-sky mb-4">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 pb-2 mb-3 border-bottom" style={{ borderColor: 'var(--vv-border-sky)' }}>
              <div>
                <span className="vv-kicker vv-kicker-sky">Official Quotation</span>
                <h2 className="h4 fw-bold mt-1 mb-0">Catering Price Breakdown</h2>
              </div>
              <strong className="fs-4">{formatPrice(q.estimatedTotal || q.totalEstimatedAmount)}</strong>
            </div>

            {Array.isArray(q.mealCategoryPrices) && q.mealCategoryPrices.length > 0 && (
              <div className="mb-3">
                <strong className="small d-block mb-2">
                  Per-Plate Breakdown ({q.finalizedGuestCount || inquiry.totalGuestCount} Guests)
                </strong>
                <div className="d-grid gap-2">
                  {q.mealCategoryPrices.map((m, mIdx) => (
                    <div key={mIdx} className="p-2 px-3 bg-white rounded-3 border d-flex justify-content-between small" style={{ borderColor: 'var(--vv-border)' }}>
                      <span><strong>{m.mealCategory}:</strong> ₹{m.pricePerPlate}/plate × {m.guestCount} guests</span>
                      <strong>{formatPrice(m.total || m.pricePerPlate * m.guestCount)}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="row g-2 p-3 bg-white rounded-3 border small mb-3" style={{ borderColor: 'var(--vv-border)' }}>
              <div className="col-6 col-md-3">Meals Subtotal: <strong className="d-block">{formatPrice(q.basePackagePrice)}</strong></div>
              {q.customCharges > 0 && <div className="col-6 col-md-3">Custom Charges: <strong className="d-block">{formatPrice(q.customCharges)}</strong></div>}
              {q.tax > 0 && <div className="col-6 col-md-3">GST / Taxes: <strong className="d-block">{formatPrice(q.tax)}</strong></div>}
              {q.discount > 0 && <div className="col-6 col-md-3">Discount: <strong className="d-block text-danger">-{formatPrice(q.discount)}</strong></div>}
            </div>

            {q.paymentTerms && <p className="small mb-2"><strong>Payment Terms:</strong> {q.paymentTerms}</p>}

            {inquiry.status === 'quotation_sent' && (
              <div className="d-flex gap-2 flex-wrap mt-3">
                <button className="vv-btn-outline btn-sm" type="button" disabled={working} onClick={() => respond('rejected')}>
                  Decline Quote
                </button>
                <button className="vv-btn-primary btn-sm" type="button" disabled={working} onClick={() => respond('accepted')}>
                  {working ? 'Saving…' : '✓ Accept Quotation & Confirm Catering'}
                </button>
              </div>
            )}
          </section>
        )}

        {inquiry.status === 'cancelled' && (
          <div className="p-3 rounded-3 border border-danger-subtle small mb-3">
            <strong>Cancelled by {inquiry.cancelledBy}:</strong> {inquiry.cancellationReason || 'User request'}
          </div>
        )}

        {['pending', 'quotation_sent', 'accepted', 'tasting_requested', 'tasting_scheduled'].includes(inquiry.status) && (
          <div className="pt-2">
            <button className="vv-btn-danger-outline btn-sm" type="button" disabled={working} onClick={() => respond('cancelled', 'User cancelled')}>
              Cancel Inquiry
            </button>
          </div>
        )}
      </article>
    </UserPortalLayout>
  );
}
