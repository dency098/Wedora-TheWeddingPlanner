import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import UserPortalLayout from '../components/user/UserPortalLayout';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import AdvancePaymentButton from '../components/AdvancePaymentButton';
import CancelBookingDialog from '../components/CancelBookingDialog';
import VenueImage from '../components/VenueImage';
import {
  cancelVenueBooking,
  getUserVenueBooking,
  respondToVenueBookingQuotation,
  confirmUserVenueVisit,
} from '../services/bookingService';

const eventLabels = {
  booking_requested: 'Booking requested',
  quotation_sent: 'Quotation sent',
  quotation_accepted: 'Quotation accepted',
  quotation_rejected: 'Quotation rejected',
  booking_confirmed: 'Booking confirmed',
  accepted: 'Booking accepted',
  rejected: 'Booking rejected',
  cancelled: 'Booking cancelled',
  completed: 'Booking completed',
};

const formatPrice = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value || 0);

export default function UserVenueBookingDetailsPage() {
  const { id } = useParams();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getUserVenueBooking(id)
      .then((result) => {
        if (active) setBooking(result);
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'Booking details could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const answerQuotation = async (status) => {
    setWorking(true);
    setError('');
    setNotice('');
    try {
      const response = await respondToVenueBookingQuotation(id, status);
      setBooking(response.data.data);
      setNotice(response.data.message);
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Your quotation response could not be saved.');
    } finally {
      setWorking(false);
    }
  };

  const cancel = async (reason) => {
    setWorking(true);
    setError('');
    try {
      const response = await cancelVenueBooking(id, reason);
      setBooking(response.data);
      setNotice(response.message);
      setCancelOpen(false);
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Booking could not be cancelled.');
    } finally {
      setWorking(false);
    }
  };

  const confirmVisit = async () => {
    setWorking(true);
    setError('');
    setNotice('');
    try {
      const response = await confirmUserVenueVisit(id);
      setBooking(response.data);
      setNotice(response.message);
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Visit could not be confirmed.');
    } finally {
      setWorking(false);
    }
  };

  if (loading) {
    return (
      <UserPortalLayout pageTitle="Booking Details">
        <div className="vv-card p-5 text-center" style={{ color: 'var(--vv-text-muted)' }}>Loading booking details…</div>
      </UserPortalLayout>
    );
  }

  if (!booking) {
    return (
      <UserPortalLayout pageTitle="Booking Details">
        <div className="vv-card p-5 text-center">
          <p className="text-danger small mb-3" role="alert">{error || 'Booking not found.'}</p>
          <Link to="/user/bookings" className="vv-btn-primary btn-sm">Back to My Bookings</Link>
        </div>
      </UserPortalLayout>
    );
  }

  return (
    <UserPortalLayout pageTitle={booking.venue?.venueName || 'Venue Booking Details'}>
      <WedoraPageBanner
        insideContainer
        compact
        theme="calendar"
        tone="peach"
        image={booking.venue?.coverImage || '/images/indian-wedding-pheras.jpg'}
        imageAlt={booking.venue?.venueName || 'Venue booking'}
        kicker="Venue Reservation Details"
        title={booking.venue?.venueName || 'Venue Booking'}
        titleAs="div"
        subtitle="Review booking status, ceremony dates, itemized quotation, and site visit confirmation."
        actions={
          <Link className="vv-btn-outline btn-sm" to="/user/bookings">
            ← Back to My Bookings
          </Link>
        }
      />

      {error && <div className="alert alert-danger small mb-3" role="alert">{error}</div>}
      {notice && <div className="alert alert-success small mb-3" role="status">{notice}</div>}

      <article className="vv-card overflow-hidden">
        <VenueImage
          src={booking.venue?.coverImage}
          alt={`${booking.venue?.venueName || 'Venue'} cover`}
          style={{ width: '100%', height: '280px', objectFit: 'cover' }}
        />

        <div className="p-4">
          <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
            <div>
              <span className="vv-kicker">Venue Booking</span>
              <h1 className="h2 fw-bold mt-1 mb-1">{booking.venue?.venueName || 'Venue unavailable'}</h1>
              <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
                {booking.venue?.city}, {booking.venue?.state} · {booking.venue?.venueType}
              </p>
            </div>
            <span className={`vv-status-badge vv-status-${booking.status}`}>
              {['confirmed', 'advance_paid'].includes(booking.status)
                ? 'Booking Confirmed'
                : booking.status.replace('_', ' ')}
            </span>
          </div>

          <div className="row g-3 p-3 rounded-3 vv-surface-soft-pink mb-4 small">
            <div className="col-6 col-md-4">
              <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Event Date</span>
              <strong>{new Date(booking.eventDate).toLocaleDateString('en-IN', { dateStyle: 'long', timeZone: 'UTC' })}</strong>
            </div>
            <div className="col-6 col-md-4">
              <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Guest Count</span>
              <strong>{booking.guestCount} guests</strong>
            </div>
            <div className="col-6 col-md-4">
              <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Event Type</span>
              <strong>{booking.eventType}</strong>
            </div>
            <div className="col-6 col-md-4">
              <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Estimated Price</span>
              <strong>₹{Number(booking.estimatedPrice).toLocaleString('en-IN')}</strong>
            </div>
            <div className="col-6 col-md-4">
              <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Vendor Partner</span>
              <strong>{booking.vendor?.businessName || booking.vendor?.name || 'Vendor'}</strong>
            </div>
            <div className="col-6 col-md-4">
              <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Status</span>
              <strong className="text-capitalize">
                {['confirmed', 'advance_paid'].includes(booking.status)
                  ? 'Booking Confirmed'
                  : booking.status.replace('_', ' ')}
              </strong>
            </div>
          </div>

          <div className="row g-3 mb-4">
            <div className="col-md-6">
              <div className="p-3 rounded-3 border h-100" style={{ borderColor: 'var(--vv-border)' }}>
                <h2 className="h6 fw-bold mb-1">Your Message</h2>
                <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
                  {booking.message || 'No message was added to this request.'}
                </p>
              </div>
            </div>
            <div className="col-md-6">
              <div className="p-3 rounded-3 border h-100" style={{ borderColor: 'var(--vv-border)' }}>
                <h2 className="h6 fw-bold mb-1">Vendor Response</h2>
                <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
                  {booking.vendorResponse || 'The venue has not responded yet.'}
                </p>
              </div>
            </div>
          </div>

          {booking.quotation && (() => {
            const q = booking.quotation;
            const basePrice = Number(q.baseVenuePrice || 0);
            const customCharges = Number(q.additionalCustomizationCharges || q.additionalServiceCharges || q.extraCharges || 0);
            const gstPct = Number(q.gstPercentage !== undefined ? q.gstPercentage : 18);
            const gstAmt = Number(q.tax || q.gstAmount || Math.round((basePrice + customCharges) * (gstPct / 100)));
            const grandTotal = Number(q.grandTotalAmount || q.totalEstimatedAmount || q.estimatedTotal || basePrice + customCharges + gstAmt);
            const discPct = Number(q.discountPercentage || 0);
            const discAmt = Number(q.discount || Math.round(grandTotal * (discPct / 100)));
            const finalAmount = Number(q.finalPayableAmount || Math.max(0, grandTotal - discAmt));
            const advPct = Number(q.advancePercentage || 30);
            const advAmt = Number(q.advanceAmount || Math.round(finalAmount * (advPct / 100)));
            const secDeposit = Number(q.securityDeposit || basePrice + 100000);
            const totalAtBooking = Number(q.totalPayableAtBooking || advAmt + secDeposit);
            const remainingAmt = Number(q.remainingAmount || Math.max(0, finalAmount - advAmt));

            return (
              <section className="p-4 rounded-3 vv-surface-sky mb-4">
                <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                  <div>
                    <h2 className="h5 fw-bold mb-0">Booking Quotation &amp; Pricing</h2>
                    {q.quotationNumber && <small style={{ color: 'var(--vv-text-muted)' }}>ID: {q.quotationNumber}</small>}
                  </div>
                  <span className={`vv-status-badge vv-status-${booking.quotationStatus || 'sent'}`}>
                    {booking.quotationStatus || 'sent'}
                  </span>
                </div>

                <div className="row g-3 small mb-3">
                  <div className="col-6 col-md-3">Base Rental: <strong className="d-block">{formatPrice(basePrice)}</strong></div>
                  {customCharges > 0 && <div className="col-6 col-md-3">Customization: <strong className="d-block">{formatPrice(customCharges)}</strong></div>}
                  <div className="col-6 col-md-3">GST ({gstPct}%): <strong className="d-block">{formatPrice(gstAmt)}</strong></div>
                  <div className="col-6 col-md-3">Grand Total: <strong className="d-block">{formatPrice(grandTotal)}</strong></div>
                  {discAmt > 0 && <div className="col-6 col-md-3">Discount ({discPct}%): <strong className="d-block text-danger">-{formatPrice(discAmt)}</strong></div>}
                  <div className="col-6 col-md-3">Advance ({advPct}%): <strong className="d-block">{formatPrice(advAmt)}</strong></div>
                  <div className="col-6 col-md-3">Security Deposit: <strong className="d-block">{formatPrice(secDeposit)}</strong></div>
                  <div className="col-6 col-md-3">Remaining Balance: <strong className="d-block">{formatPrice(remainingAmt)}</strong></div>
                </div>

                <div className="p-3 rounded-3 vv-surface-sage d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                  <div>
                    <strong className="d-block">Total Payable at Booking Time</strong>
                    <small>Advance ({formatPrice(advAmt)}) + Security Deposit ({formatPrice(secDeposit)})</small>
                  </div>
                  <strong className="fs-4">{formatPrice(totalAtBooking)}</strong>
                </div>

                {q.paymentTerms && <p className="small mb-1"><strong>Payment Terms:</strong> {q.paymentTerms}</p>}
                {q.cancellationTerms && <p className="small mb-1"><strong>Cancellation Policy:</strong> {q.cancellationTerms}</p>}
                {booking.quotation.vendorMessage && <blockquote className="small fst-italic mb-0">“{booking.quotation.vendorMessage}”</blockquote>}

                {booking.quotationStatus === 'sent' && booking.status === 'quotation_sent' && (
                  <div className="d-flex gap-2 mt-3">
                    <button className="vv-btn-outline btn-sm" type="button" disabled={working} onClick={() => answerQuotation('rejected')}>
                      Reject Quotation
                    </button>
                    <button className="vv-btn-primary btn-sm" type="button" disabled={working} onClick={() => answerQuotation('accepted')}>
                      {working ? 'Saving…' : 'Accept Quotation'}
                    </button>
                  </div>
                )}
              </section>
            );
          })()}

          {booking.quotation?.quotationStatus === 'accepted' && ['accepted', 'confirmed', 'advance_pending', 'advance_paid'].includes(booking.status) && (
            <section className="p-4 rounded-3 vv-surface-sage mb-4">
              <h2 className="h5 fw-bold mb-1">Advance Payment</h2>
              <p className="small mb-3">
                {booking.advancePaid
                  ? `Advance paid: ${formatPrice(booking.advancePaidAmount)}`
                  : `Pay the quoted ${booking.quotation.advancePercentage || 30}% initial advance of ${formatPrice(booking.quotation.advanceAmount)}. The venue security deposit is not included in this payment.`}
              </p>
              <AdvancePaymentButton
                serviceType="venue"
                inquiryId={booking._id}
                amount={booking.quotation.advanceAmount}
                paid={booking.advancePaid}
                paidAmount={booking.advancePaidAmount}
                onPaid={(payment) => {
                  setBooking((current) => ({
                    ...current,
                    status: 'confirmed',
                    advancePaid: true,
                    advancePaidAmount: Number(payment.paidAmount),
                    advancePaidAt: payment.advancePaidAt,
                    paymentReference: payment.paymentReference || payment.paymentId,
                    paymentMethod: payment.paymentMethod || 'Razorpay',
                  }));
                }}
              />
              {booking.advancePaidAt && (
                <p className="small mt-2 mb-0">Paid on {new Date(booking.advancePaidAt).toLocaleString('en-IN')} · Reference: {booking.paymentReference}</p>
              )}
            </section>
          )}

          {booking.status === 'visit_requested' && booking.visitDate && (
            <section className="p-3 rounded-3 vv-surface-sage mb-4 small">
              <h2 className="h6 fw-bold mb-1">Venue Visit Proposed</h2>
              <p className="mb-2">The vendor proposed a visit on <strong>{new Date(booking.visitDate).toLocaleString('en-IN')}</strong>.</p>
              <button className="vv-btn-primary btn-sm" type="button" disabled={working} onClick={confirmVisit}>
                {working ? 'Confirming…' : 'Confirm Visit'}
              </button>
            </section>
          )}

          {booking.status === 'visit_scheduled' && booking.visitDate && (
            <section className="p-3 rounded-3 vv-surface-sky mb-4 small">
              <h2 className="h6 fw-bold mb-1">Venue Visit Scheduled</h2>
              <p className="mb-0">Confirmed visit on <strong>{new Date(booking.visitDate).toLocaleString('en-IN')}</strong>.</p>
            </section>
          )}

          {booking.lifecycleEvents?.length > 0 && (
            <section className="mb-4">
              <h2 className="h5 fw-bold mb-3">Booking Timeline</h2>
              <div className="d-flex flex-column gap-2">
                {[...booking.lifecycleEvents]
                  .sort((a, b) => new Date(a.occurredAt) - new Date(b.occurredAt))
                  .map((event, index) => (
                    <div key={`${event.type}-${event.occurredAt}-${index}`} className="p-2 px-3 rounded-3 border d-flex justify-content-between align-items-center small" style={{ borderColor: 'var(--vv-border)' }}>
                      <strong>{eventLabels[event.type] || event.type.replaceAll('_', ' ')}</strong>
                      <time dateTime={event.occurredAt} style={{ color: 'var(--vv-text-muted)' }}>
                        {new Date(event.occurredAt).toLocaleString('en-IN')}
                      </time>
                    </div>
                  ))}
              </div>
            </section>
          )}

          {booking.cancelledAt && (
            <section className="p-3 rounded-3 border border-danger-subtle mb-4 small">
              <h2 className="h6 fw-bold text-danger">Cancellation Record</h2>
              <p className="mb-1"><strong>Cancelled by:</strong> {{ user: 'Customer', vendor: 'Vendor', admin: 'Administrator' }[booking.cancelledBy] || 'Unknown'}</p>
              <p className="mb-1"><strong>Reason:</strong> {booking.cancellationReason}</p>
              <p className="mb-0"><strong>Date:</strong> {new Date(booking.cancelledAt).toLocaleString('en-IN')}</p>
            </section>
          )}

          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 pt-3 border-top" style={{ borderColor: 'var(--vv-border)' }}>
            <div className="d-flex flex-wrap gap-2">
              {booking.venue?._id && (
                <Link className="vv-btn-outline btn-sm" to={`/venues/${booking.venue._id}`}>
                  View Venue
                </Link>
              )}
              {booking.venue?._id && (
                <Link className="vv-btn-rose btn-sm" to={`/user/catering-inquiry/new?venueId=${booking.venue._id}`}>
                  Add Catering Service
                </Link>
              )}
            </div>
            {['pending', 'quotation_sent', 'accepted', 'confirmed', 'visit_requested', 'visit_scheduled'].includes(booking.status) && (
              <button className="vv-btn-danger-outline btn-sm" type="button" onClick={() => setCancelOpen(true)}>
                Cancel Booking
              </button>
            )}
          </div>
        </div>
      </article>

      {cancelOpen && (
        <CancelBookingDialog
          booking={booking}
          onClose={() => setCancelOpen(false)}
          onConfirm={cancel}
          working={working}
          requestError={error}
        />
      )}
    </UserPortalLayout>
  );
}
