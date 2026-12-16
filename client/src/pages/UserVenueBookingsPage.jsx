import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import UserPortalLayout from '../components/user/UserPortalLayout';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import VenueImage from '../components/VenueImage';
import AdvancePaymentButton from '../components/AdvancePaymentButton';
import {
  confirmVenueVisitInterest,
  confirmVenueVisitProposal,
  getUserVenueEnquiries,
  requestVenueVisit,
  respondVenueQuotationUser,
} from '../services/venueEnquiryService';
import { getChatUnreadCounts } from '../services/chatService';
import ChatTriggerButton from '../components/ChatTriggerButton';
import InquiryChatDrawer from '../components/InquiryChatDrawer';

const dateLabel = (value) => {
  if (!value) return 'TBD';
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

const formatPrice = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);

const todayInputValue = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
};

export default function UserVenueBookingsPage() {
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState('');

  const [activeQuotationEnquiry, setActiveQuotationEnquiry] = useState(null);
  const [revisionMode, setRevisionMode] = useState(false);
  const [revisionNotes, setRevisionNotes] = useState('');
  const [visitEnquiryId, setVisitEnquiryId] = useState('');
  const [visitForm, setVisitForm] = useState({ preferredDate: '', preferredTime: '', visitorCount: 1, message: '' });
  const [chatTarget, setChatTarget] = useState(null);
  const [unreadCounts, setUnreadCounts] = useState({});

  const summary = enquiries.reduce(
    (counts, enquiry) => {
      counts.total += 1;
      if (['pending', 'booking_requested'].includes(enquiry.status)) counts.pending += 1;
      if (['accepted', 'confirmed', 'booking_confirmed', 'advance_paid'].includes(enquiry.status)) {
        counts.confirmed += 1;
      }
      if (enquiry.status === 'completed') counts.completed += 1;
      return counts;
    },
    { total: 0, pending: 0, confirmed: 0, completed: 0 }
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [data, unread] = await Promise.all([
        getUserVenueEnquiries(),
        getChatUnreadCounts('venue').catch(() => ({ counts: {} })),
      ]);
      setEnquiries(data || []);
      setUnreadCounts(unread?.counts || {});
    } catch (apiError) {
      setError(apiError.response?.data?.message || apiError.message || 'Could not load your venue bookings.');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleAdvancePaid = (enquiryId, payment) => {
    setEnquiries((current) =>
      current.map((enquiry) =>
        enquiry._id === enquiryId
          ? {
              ...enquiry,
              status: 'confirmed',
              advancePaid: true,
              advancePaidAmount: Number(payment.paidAmount),
              advancePaidAt: payment.advancePaidAt,
              paymentReference: payment.paymentReference || payment.paymentId,
              paymentMethod: payment.paymentMethod || 'Razorpay',
            }
          : enquiry
      )
    );
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      getUserVenueEnquiries(),
      getChatUnreadCounts('venue').catch(() => ({ counts: {} })),
    ])
      .then(([data, unread]) => {
        if (active) {
          setEnquiries(data || []);
          setUnreadCounts(unread?.counts || {});
        }
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || apiError.message || 'Could not load your venue bookings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleQuotationAction = async (enquiryId, action) => {
    setWorking(`${action}-${enquiryId}`);
    setError('');
    setNotice('');

    try {
      await respondVenueQuotationUser(enquiryId, { action, revisionNotes });
      setNotice(
        action === 'accept'
          ? 'Quotation accepted! The vendor will coordinate final booking arrangements.'
          : action === 'request_revision'
          ? 'Revision request sent to vendor with your notes.'
          : 'Quotation declined.'
      );
      setActiveQuotationEnquiry(null);
      setRevisionMode(false);
      setRevisionNotes('');
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to submit response.');
    } finally {
      setWorking('');
    }
  };

  const handleVisitRequest = async (event, enquiryId) => {
    event.preventDefault();
    setWorking(`visit-${enquiryId}`);
    setError('');
    setNotice('');
    try {
      await requestVenueVisit(enquiryId, {
        ...visitForm,
        visitorCount: Number(visitForm.visitorCount),
      });
      setNotice('Venue visit request submitted successfully.');
      setVisitEnquiryId('');
      setVisitForm({ preferredDate: '', preferredTime: '', visitorCount: 1, message: '' });
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not submit the venue visit request.');
    } finally {
      setWorking('');
    }
  };

  const handleConfirmProposedVisit = async (enquiryId) => {
    setWorking(`confirm-visit-${enquiryId}`);
    setError('');
    setNotice('');
    try {
      await confirmVenueVisitProposal(enquiryId);
      setNotice('Proposed venue visit time confirmed.');
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not confirm the proposed venue visit.');
    } finally {
      setWorking('');
    }
  };

  const handleConfirmVisitInterest = async (enquiryId, action = 'liked') => {
    setWorking(`interest-${enquiryId}`);
    setError('');
    setNotice('');
    try {
      const res = await confirmVenueVisitInterest(enquiryId, { action });
      setNotice(
        res.message ||
          (action === 'liked'
            ? 'Venue liked & interest confirmed! Vendor can now send your formal quotation.'
            : 'Visit feedback saved.')
      );
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not confirm post-visit interest.');
    } finally {
      setWorking('');
    }
  };

  return (
    <UserPortalLayout pageTitle="My Bookings">
      <WedoraPageBanner
        insideContainer
        theme="calendar"
        tone="pink"
        image="/images/indian-mandap-hero.jpg"
        imageAlt="Beautifully decorated Indian wedding venue"
        kicker="Venue & Event Reservations"
        title="My Bookings"
        subtitle="Track ceremony dates, quotation statuses, site visits, and next steps across your venue requests."
        actions={
          <>
            <Link className="vv-btn-primary btn-sm" to="/venues">Explore Venues</Link>
            <Link className="vv-btn-sky btn-sm" to="/user/catering-bookings">Catering Bookings</Link>
            <Link className="vv-btn-outline btn-sm" to="/user/visits">Visit Requests</Link>
          </>
        }
      />

      {notice && <div className="alert alert-success small mb-3">{notice}</div>}
      {error && (
        <div className="alert alert-danger d-flex justify-content-between align-items-center small mb-3" role="alert">
          <div><strong>Error:</strong> {error}</div>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={refresh}>Retry</button>
        </div>
      )}

      {loading && (
        <div className="vv-card p-5 text-center" style={{ color: 'var(--vv-text-muted)' }} role="status">
          Loading your bookings…
        </div>
      )}

      {!loading && !error && (
        <section className="row row-cols-2 row-cols-xl-4 g-3 mb-4" aria-label="Booking summary">
          <div className="col">
            <article className="vv-card p-3 h-100" style={{ borderTop: '3px solid var(--vv-rose)' }}>
              <span className="small d-block" style={{ color: 'var(--vv-text-muted)' }}>Total Requests</span>
              <strong className="fs-3 d-block my-1" style={{ fontFamily: 'var(--vv-font-display)' }}>{summary.total}</strong>
              <small style={{ color: 'var(--vv-text-muted)' }}>Venue enquiries &amp; bookings</small>
            </article>
          </div>
          <div className="col">
            <article className="vv-card p-3 h-100" style={{ borderTop: '3px solid var(--vv-border-sky)' }}>
              <span className="small d-block" style={{ color: 'var(--vv-text-muted)' }}>Pending</span>
              <strong className="fs-3 d-block my-1" style={{ fontFamily: 'var(--vv-font-display)' }}>{summary.pending}</strong>
              <small style={{ color: 'var(--vv-text-muted)' }}>Awaiting vendor reply</small>
            </article>
          </div>
          <div className="col">
            <article className="vv-card p-3 h-100" style={{ borderTop: '3px solid var(--vv-champagne)' }}>
              <span className="small d-block" style={{ color: 'var(--vv-text-muted)' }}>Confirmed</span>
              <strong className="fs-3 d-block my-1" style={{ fontFamily: 'var(--vv-font-display)' }}>{summary.confirmed}</strong>
              <small style={{ color: 'var(--vv-text-muted)' }}>Reserved dates</small>
            </article>
          </div>
          <div className="col">
            <article className="vv-card p-3 h-100" style={{ borderTop: '3px solid var(--vv-rose)' }}>
              <span className="small d-block" style={{ color: 'var(--vv-text-muted)' }}>Completed</span>
              <strong className="fs-3 d-block my-1" style={{ fontFamily: 'var(--vv-font-display)' }}>{summary.completed}</strong>
              <small style={{ color: 'var(--vv-text-muted)' }}>Past events</small>
            </article>
          </div>
        </section>
      )}

      {!loading && !error && enquiries.length === 0 && (
        <div className="vv-card p-5 text-center">
          <h2 className="h4 mb-2">No venue bookings or requests yet</h2>
          <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
            Browse curated Indian wedding venues and send enquiries for your ceremony dates.
          </p>
          <Link className="vv-btn-primary" to="/venues">Browse Wedding Venues</Link>
        </div>
      )}

      {!loading && enquiries.length > 0 && (
        <div className="d-flex flex-column gap-4">
          {enquiries.map((enquiry) => {
            const schedule =
              enquiry.eventSchedule && enquiry.eventSchedule.length > 0
                ? enquiry.eventSchedule
                : [{ eventType: enquiry.eventType, eventDate: enquiry.eventDate, guestCount: enquiry.guestCount, city: enquiry.city }];

            const q = enquiry.quotation;
            const bookingAmount =
              q?.finalPayableAmountAfterDiscount ??
              q?.finalPayableAmount ??
              q?.totalEstimatedAmount ??
              q?.estimatedTotal ??
              enquiry.response?.estimatedPrice ??
              enquiry.estimatedPrice;

            return (
              <article
                className={`vv-card p-4 ${['confirmed', 'advance_paid', 'in_progress', 'completed'].includes(enquiry.status) ? 'vv-booking-card--confirmed' : ''}`}
                key={enquiry._id}
              >
                <div className="row g-4">
                  {enquiry.venue?.coverImage && (
                    <div className="col-lg-3">
                      <VenueImage
                        src={enquiry.venue.coverImage}
                        alt={enquiry.venueName || enquiry.venue?.venueName || 'Venue'}
                        className="w-100 rounded-3 border"
                        style={{ height: '190px', objectFit: 'cover', borderColor: 'var(--vv-border)' }}
                      />
                    </div>
                  )}

                  <div className={enquiry.venue?.coverImage ? 'col-lg-9' : 'col-12'}>
                    <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                      <div>
                        <div className="d-flex flex-wrap gap-2 mb-1">
                          <span className="vv-tag">
                            {enquiry.isBookingRecord ? 'Venue Booking' : `Venue Request · ${schedule.length} Function${schedule.length > 1 ? 's' : ''}`}
                          </span>
                          {q?.quotationStatus && (
                            <span className={`vv-status-badge vv-status-${q.quotationStatus}`}>
                              Quote {q.quotationStatus.replace('_', ' ')}
                            </span>
                          )}
                        </div>
                        <h3 className="h4 fw-bold mb-1">{enquiry.venueName || enquiry.venue?.venueName || 'Venue'}</h3>
                        <small style={{ color: 'var(--vv-text-muted)' }}>
                          {enquiry.city || enquiry.venue?.city || 'City TBD'} · {enquiry.vendor?.businessName || enquiry.vendor?.name || 'Venue Partner'}
                        </small>
                      </div>

                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <ChatTriggerButton
                          label="Chat with Vendor"
                          unreadCount={unreadCounts[`venue:${enquiry._id}`] || 0}
                          onClick={() =>
                            setChatTarget({
                              serviceType: 'venue',
                              inquiryId: enquiry._id,
                              counterpartName: enquiry.venueName || enquiry.venue?.venueName || enquiry.vendor?.businessName || 'Venue Partner',
                            })
                          }
                        />
                        <span className={`vv-status-badge vv-status-${enquiry.status}`}>
                          {enquiry.status === 'quotation_sent'
                            ? 'Quotation Received'
                            : ['confirmed', 'advance_paid'].includes(enquiry.status)
                            ? 'Booking Confirmed'
                            : enquiry.status.replaceAll('_', ' ')}
                        </span>
                      </div>
                    </div>

                    {/* Ceremony Dates Grid */}
                    <div className="p-3 rounded-3 vv-surface-soft-pink mb-3">
                      <h4 className="small fw-bold text-uppercase mb-2" style={{ color: 'var(--vv-text-muted)', letterSpacing: '0.06em' }}>
                        Scheduled Ceremony Dates
                      </h4>
                      <div className="row g-2">
                        {schedule.map((item, idx) => (
                          <div className="col-12 col-md-4" key={idx}>
                            <div className="p-2 bg-white rounded-3 border small" style={{ borderColor: 'var(--vv-border)' }}>
                              <strong className="d-block" style={{ color: 'var(--vv-rose-deep)' }}>{item.eventType || 'Function'}</strong>
                              <div>Date: <strong>{dateLabel(item.eventDate)}</strong></div>
                              <div>Guests: <strong>{item.guestCount ?? '—'}</strong></div>
                              {(item.startTime || item.endTime) && (
                                <div>Time: <strong>{item.startTime || '—'}{item.endTime ? `–${item.endTime}` : ''}</strong></div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="row g-2 small mb-3">
                      <div className="col-sm-6">
                        <span style={{ color: 'var(--vv-text-muted)' }}>Estimated / Quoted Amount: </span>
                        <strong>{bookingAmount !== undefined && bookingAmount !== null ? formatPrice(bookingAmount) : 'Not quoted yet'}</strong>
                      </div>
                      <div className="col-sm-6 text-sm-end">
                        <span style={{ color: 'var(--vv-text-muted)' }}>Reference ID: </span>
                        <code>{enquiry._id.slice(-8).toUpperCase()}</code>
                      </div>
                    </div>

                    {enquiry.response && !q && (
                      <div className="p-3 rounded-3 vv-surface-sky small mb-3">
                        <strong className="d-block mb-1">
                          Vendor Availability: {enquiry.response.availabilityStatus === 'available' ? 'Dates Available' : 'Unavailable'}
                        </strong>
                        {enquiry.response.estimatedPrice > 0 && (
                          <div className="mb-1">Estimated Quote: <strong>{formatPrice(enquiry.response.estimatedPrice)}</strong></div>
                        )}
                        {enquiry.response.vendorMessage && <p className="mb-0">“{enquiry.response.vendorMessage}”</p>}
                      </div>
                    )}

                    {q && (
                      <div className="p-3 rounded-3 vv-surface-sky small mb-3">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <strong>Itemized Quotation Summary</strong>
                          <span className={`vv-status-badge vv-status-${q.quotationStatus}`}>{q.quotationStatus?.replace('_', ' ')}</span>
                        </div>
                        <div className="row g-2">
                          <div className="col-6 col-md-3">Base Price: <strong>{formatPrice(q.baseVenuePrice)}</strong></div>
                          <div className="col-6 col-md-3">Total: <strong>{formatPrice(q.totalEstimatedAmount)}</strong></div>
                          <div className="col-6 col-md-3">Advance ({q.advancePercentage}%): <strong>{formatPrice(q.advanceAmount)}</strong></div>
                          <div className="col-6 col-md-3">Remaining: <strong>{formatPrice(q.remainingAmount)}</strong></div>
                        </div>
                      </div>
                    )}

                    {q?.quotationStatus === 'accepted' && ['accepted', 'confirmed', 'advance_pending', 'advance_paid'].includes(enquiry.status) && (
                      <div className="p-3 rounded-3 vv-surface-sage small mb-3">
                        <strong className="d-block mb-2">
                          {enquiry.advancePaid
                            ? `Advance paid: ${formatPrice(enquiry.advancePaidAmount)}`
                            : `Initial advance due: ${formatPrice(q.advanceAmount)}`}
                        </strong>
                        <AdvancePaymentButton
                          serviceType="venue"
                          inquiryId={enquiry._id}
                          amount={q.advanceAmount}
                          paid={enquiry.advancePaid}
                          paidAmount={enquiry.advancePaidAmount}
                          onPaid={(payment) => handleAdvancePaid(enquiry._id, payment)}
                        />
                      </div>
                    )}

                    {/* Venue Visit Workflow (Before Quotation Acceptance) */}
                    {!enquiry.isBookingRecord && !['cancelled', 'rejected', 'closed'].includes(enquiry.status) && (
                      <section className="p-3 rounded-3 border mb-3 small" style={{ borderColor: 'var(--vv-border-sky)', backgroundColor: '#FFFFFF' }}>
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <strong>Venue Site Visit &amp; Post-Visit Confirmation</strong>
                          {enquiry.visit?.userInterestConfirmed ? (
                            <span className="vv-status-badge vv-status-accepted">Venue Liked · Interest Confirmed</span>
                          ) : enquiry.visit?.status ? (
                            <span className={`vv-status-badge vv-status-${enquiry.visit.status}`}>
                              {enquiry.visit.status.replaceAll('_', ' ')}
                            </span>
                          ) : (
                            <span className="vv-status-badge vv-status-pending">Optional Visit</span>
                          )}
                        </div>
                        {enquiry.visit && (enquiry.visit.requested || enquiry.visit.preferredDate) ? (
                          <div>
                            <p className="mb-1">
                              Visit Date &amp; Time: <strong>{dateLabel(enquiry.visit.preferredDate)} at {enquiry.visit.preferredTime}</strong> · {enquiry.visit.visitorCount || 2} visitor(s)
                            </p>
                            {enquiry.visit.proposedDate && enquiry.visit.status === 'proposed' && (
                              <p className="mb-1">
                                Vendor Proposed: <strong>{dateLabel(enquiry.visit.proposedDate)} at {enquiry.visit.proposedTime}</strong>
                              </p>
                            )}
                            {enquiry.visit.vendorMessage && <p className="mb-1">Vendor note: {enquiry.visit.vendorMessage}</p>}
                            {enquiry.visit.status === 'requested' && (
                              <p className="mb-0 text-muted">Awaiting vendor confirmation of your requested visit date &amp; time.</p>
                            )}
                            {enquiry.visit.status === 'proposed' && (
                              <button
                                type="button"
                                className="vv-btn-primary btn-sm mt-2"
                                disabled={working === `confirm-visit-${enquiry._id}`}
                                onClick={() => handleConfirmProposedVisit(enquiry._id)}
                              >
                                {working === `confirm-visit-${enquiry._id}` ? 'Confirming…' : 'Confirm Proposed Time'}
                              </button>
                            )}
                            {enquiry.visit.status === 'accepted' && !enquiry.visit.userInterestConfirmed && (
                              <div className="mt-2 p-2 rounded-3 vv-surface-sage d-flex justify-content-between align-items-center flex-wrap gap-2">
                                <span>Visit confirmed! After touring the venue, confirm whether you would like a formal quotation:</span>
                                <div className="d-flex gap-2">
                                  <button
                                    type="button"
                                    className="vv-btn-danger-outline btn-sm"
                                    disabled={working === `interest-${enquiry._id}`}
                                    onClick={() => handleConfirmVisitInterest(enquiry._id, 'not_interested')}
                                  >
                                    Not Interested
                                  </button>
                                  <button
                                    type="button"
                                    className="vv-btn-primary btn-sm"
                                    disabled={working === `interest-${enquiry._id}`}
                                    onClick={() => handleConfirmVisitInterest(enquiry._id, 'liked')}
                                  >
                                    {working === `interest-${enquiry._id}` ? 'Saving…' : 'Venue Liked / Confirm Interest'}
                                  </button>
                                </div>
                              </div>
                            )}
                            {enquiry.visit.userInterestConfirmed && (
                              <p className="mb-0 fw-semibold mt-1" style={{ color: 'var(--vv-sage-deep)' }}>
                                You confirmed interest after visiting the venue. {q ? 'Review your quotation below.' : 'Vendor can now send your formal quotation.'}
                              </p>
                            )}
                            {enquiry.visit.status === 'rejected' && (
                              <button
                                type="button"
                                className="vv-btn-rose btn-sm mt-2"
                                onClick={() => {
                                  setVisitEnquiryId(enquiry._id);
                                  setVisitForm({ preferredDate: '', preferredTime: '', visitorCount: 2, message: '' });
                                }}
                              >
                                Request Another Visit
                              </button>
                            )}
                          </div>
                        ) : (
                          !q && (
                            <button
                              type="button"
                              className="vv-btn-sky btn-sm"
                              onClick={() => {
                                setVisitEnquiryId(visitEnquiryId === enquiry._id ? '' : enquiry._id);
                                setVisitForm({ preferredDate: '', preferredTime: '', visitorCount: 2, message: '' });
                              }}
                            >
                              Schedule Venue Visit
                            </button>
                          )
                        )}

                        {visitEnquiryId === enquiry._id && (
                          <form className="mt-3 p-3 rounded-3 vv-surface-soft-pink" onSubmit={(event) => handleVisitRequest(event, enquiry._id)}>
                            <div className="row g-2">
                              <div className="col-md-4">
                                <label className="form-label small fw-semibold" htmlFor={`visit-date-${enquiry._id}`}>Preferred Date</label>
                                <input id={`visit-date-${enquiry._id}`} type="date" className="form-control form-control-sm" min={todayInputValue()} required value={visitForm.preferredDate} onChange={(e) => setVisitForm((p) => ({ ...p, preferredDate: e.target.value }))} />
                              </div>
                              <div className="col-md-4">
                                <label className="form-label small fw-semibold" htmlFor={`visit-time-${enquiry._id}`}>Preferred Time</label>
                                <input id={`visit-time-${enquiry._id}`} type="time" className="form-control form-control-sm" required value={visitForm.preferredTime} onChange={(e) => setVisitForm((p) => ({ ...p, preferredTime: e.target.value }))} />
                              </div>
                              <div className="col-md-4">
                                <label className="form-label small fw-semibold" htmlFor={`visit-count-${enquiry._id}`}>Visitors</label>
                                <input id={`visit-count-${enquiry._id}`} type="number" className="form-control form-control-sm" min="1" required value={visitForm.visitorCount} onChange={(e) => setVisitForm((p) => ({ ...p, visitorCount: e.target.value }))} />
                              </div>
                              <div className="col-12">
                                <label className="form-label small fw-semibold" htmlFor={`visit-message-${enquiry._id}`}>Message (optional)</label>
                                <textarea id={`visit-message-${enquiry._id}`} className="form-control form-control-sm" rows="2" value={visitForm.message} onChange={(e) => setVisitForm((p) => ({ ...p, message: e.target.value }))} />
                              </div>
                            </div>
                            <div className="d-flex justify-content-end gap-2 mt-2">
                              <button type="button" className="vv-btn-outline btn-sm" onClick={() => setVisitEnquiryId('')}>Cancel</button>
                              <button type="submit" className="vv-btn-primary btn-sm" disabled={working === `visit-${enquiry._id}`}>
                                {working === `visit-${enquiry._id}` ? 'Submitting…' : 'Send Visit Request'}
                              </button>
                            </div>
                          </form>
                        )}
                      </section>
                    )}

                    {/* Action Buttons */}
                    <div className="d-flex justify-content-end flex-wrap gap-2">
                      {enquiry.isBookingRecord && (
                        <Link to={`/user/bookings/${enquiry._id}`} className="vv-btn-outline btn-sm">
                          View Booking Timeline
                        </Link>
                      )}
                      {q && ['sent', 'viewed', 'revision_requested'].includes(q.quotationStatus) && (
                        <>
                          <button
                            type="button"
                            className="vv-btn-danger-outline btn-sm"
                            disabled={working.includes(enquiry._id)}
                            onClick={() => handleQuotationAction(enquiry._id, 'reject')}
                          >
                            {working === `reject-${enquiry._id}` ? 'Declining…' : 'Decline'}
                          </button>
                          <button
                            type="button"
                            className="vv-btn-rose btn-sm"
                            disabled={working.includes(enquiry._id) || (enquiry.visit?.requested && !enquiry.visit?.userInterestConfirmed)}
                            onClick={() => handleQuotationAction(enquiry._id, 'accept')}
                          >
                            {working === `accept-${enquiry._id}` ? 'Accepting…' : 'Accept Quotation'}
                          </button>
                        </>
                      )}
                      {q && (
                        <button
                          type="button"
                          className="vv-btn-primary btn-sm"
                          onClick={() => {
                            setActiveQuotationEnquiry(enquiry);
                            setRevisionMode(false);
                          }}
                        >
                          {['sent', 'viewed', 'revision_requested'].includes(q.quotationStatus)
                            ? 'Review Full Quotation & Respond'
                            : 'View Full Quotation'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Full Quotation Breakdown Modal */}
      {activeQuotationEnquiry && (
        <div className="vv-modal-backdrop">
          <div className="vv-modal-dialog p-4" style={{ maxWidth: '720px' }}>
            <div className="d-flex justify-content-between align-items-start pb-3 mb-3 border-bottom" style={{ borderColor: 'var(--vv-border)' }}>
              <div>
                <span className="vv-kicker">Official Price Quotation</span>
                <h3 className="h4 fw-bold mt-1 mb-0">
                  {activeQuotationEnquiry.quotation.quotationNumber || 'Formal Price Quotation'}
                </h3>
                <small style={{ color: 'var(--vv-text-muted)' }}>
                  Venue: <strong>{activeQuotationEnquiry.venueName}</strong> · Vendor: <strong>{activeQuotationEnquiry.vendor?.businessName || activeQuotationEnquiry.vendor?.name}</strong>
                </small>
              </div>
              <button type="button" className="btn-close" onClick={() => setActiveQuotationEnquiry(null)} aria-label="Close" />
            </div>

            {activeQuotationEnquiry.quotation && (() => {
              const q = activeQuotationEnquiry.quotation;
              const basePrice = Number(q.baseVenuePrice || 0);
              const perEventTotal = Number(q.perEventTotal || 0);
              const customCharges = Number(q.additionalCustomizationCharges || q.additionalServiceCharges || 0);
              const gstPct = Number(q.gstPercentage !== undefined ? q.gstPercentage : 18);
              const gstAmt = Number(q.tax ?? q.gstAmount ?? Math.round((basePrice + perEventTotal + customCharges) * (gstPct / 100)));
              const grandTotal = Number(q.grandTotalAmount ?? q.totalEstimatedAmount ?? (basePrice + perEventTotal + customCharges + gstAmt));
              const discPct = Number(q.discountPercentage || 0);
              const discAmt = Number(q.discount ?? q.discountAmount ?? Math.round(grandTotal * (discPct / 100)));
              const finalAmount = Number(q.finalPayableAmountAfterDiscount ?? q.finalPayableAmount ?? q.totalEstimatedAmount ?? Math.max(0, grandTotal - discAmt));
              const advPct = Number(q.advancePercentage !== undefined ? q.advancePercentage : 30);
              const advAmt = Number(q.advanceAmount ?? Math.round(finalAmount * (advPct / 100)));
              const secDeposit = Number(q.securityDeposit ?? basePrice + 100000);
              const totalAtBooking = Number(q.totalPayableAtBooking ?? advAmt + secDeposit);

              return (
                <div className="overflow-auto pe-1" style={{ maxHeight: '70vh' }}>
                  <div className="p-3 rounded-3 vv-surface-soft-pink mb-3 small">
                    <div className="row g-2">
                      <div className="col-md-4">
                        <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Quotation Number</span>
                        <strong>{q.quotationNumber || `QTN-${activeQuotationEnquiry._id.slice(-6).toUpperCase()}`}</strong>
                      </div>
                      <div className="col-md-4">
                        <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Issued Date</span>
                        <strong>{q.quotationDate ? dateLabel(q.quotationDate) : dateLabel(q.sentAt || new Date())}</strong>
                      </div>
                      <div className="col-md-4">
                        <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Valid Until</span>
                        <strong>{q.validUntil ? dateLabel(q.validUntil) : '14 days from issue'}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-3 border mb-3" style={{ borderColor: 'var(--vv-border)' }}>
                    <h4 className="h6 fw-bold mb-2">Pricing Breakdown</h4>
                    <table className="table table-sm mb-0 small">
                      <tbody>
                        <tr>
                          <td>Base Venue Rental</td>
                          <td className="text-end fw-bold">{formatPrice(basePrice)}</td>
                        </tr>
                        {perEventTotal > 0 && (
                          <tr>
                            <td>Function / Event Charges</td>
                            <td className="text-end fw-bold">{formatPrice(perEventTotal)}</td>
                          </tr>
                        )}
                        {customCharges > 0 && (
                          <tr>
                            <td>Customization Charges</td>
                            <td className="text-end fw-bold">{formatPrice(customCharges)}</td>
                          </tr>
                        )}
                        <tr>
                          <td>GST / Taxes ({gstPct}%)</td>
                          <td className="text-end fw-bold">{formatPrice(gstAmt)}</td>
                        </tr>
                        {discAmt > 0 && (
                          <tr>
                            <td>Discount ({discPct}%)</td>
                            <td className="text-end fw-bold text-danger">-{formatPrice(discAmt)}</td>
                          </tr>
                        )}
                        <tr style={{ backgroundColor: 'var(--vv-pink)' }}>
                          <td><strong>Final Payable Amount</strong></td>
                          <td className="text-end fw-bold">{formatPrice(finalAmount)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="p-3 rounded-3 vv-surface-sky mb-3 small">
                    <div className="row g-2 mb-2">
                      <div className="col-md-6">
                        <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Advance Amount ({advPct}%)</span>
                        <strong className="fs-6">{formatPrice(advAmt)}</strong>
                      </div>
                      <div className="col-md-6">
                        <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Security Deposit</span>
                        <strong className="fs-6">{formatPrice(secDeposit)}</strong>
                      </div>
                    </div>
                    <div className="p-2 rounded-3 vv-surface-sage d-flex justify-content-between align-items-center">
                      <strong>Total Payable at Booking Confirmation</strong>
                      <strong className="fs-5">{formatPrice(totalAtBooking)}</strong>
                    </div>
                  </div>

                  {(q.paymentTerms || q.cancellationTerms || q.vendorNotes) && (
                    <div className="p-3 rounded-3 border mb-3 small" style={{ borderColor: 'var(--vv-border)' }}>
                      <p className="mb-1"><strong>Payment Terms:</strong> {q.paymentTerms || '30% advance on confirmation.'}</p>
                      {q.cancellationTerms && <p className="mb-1"><strong>Cancellation Policy:</strong> {q.cancellationTerms}</p>}
                      {q.vendorNotes && <p className="mb-0"><strong>Vendor Notes:</strong> “{q.vendorNotes}”</p>}
                    </div>
                  )}

                  {revisionMode && (
                    <div className="p-3 rounded-3 vv-surface-pink mb-3">
                      <label className="form-label small fw-bold">Revision Notes for Vendor *</label>
                      <textarea
                        className="form-control form-control-sm mb-2"
                        rows="3"
                        placeholder="Specify requested pricing adjustments or ceremony date updates…"
                        value={revisionNotes}
                        onChange={(e) => setRevisionNotes(e.target.value)}
                      />
                      <div className="d-flex justify-content-end gap-2">
                        <button type="button" className="vv-btn-outline btn-sm" onClick={() => setRevisionMode(false)}>Cancel</button>
                        <button
                          type="button"
                          className="vv-btn-primary btn-sm"
                          disabled={!revisionNotes.trim() || working.includes(activeQuotationEnquiry._id)}
                          onClick={() => handleQuotationAction(activeQuotationEnquiry._id, 'request_revision')}
                        >
                          Submit Revision Request
                        </button>
                      </div>
                    </div>
                  )}

                  {!revisionMode && ['sent', 'viewed', 'revision_requested'].includes(q.quotationStatus) && (
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 pt-2 border-top" style={{ borderColor: 'var(--vv-border)' }}>
                      <button
                        type="button"
                        className="vv-btn-danger-outline btn-sm"
                        disabled={working.includes(activeQuotationEnquiry._id)}
                        onClick={() => handleQuotationAction(activeQuotationEnquiry._id, 'reject')}
                      >
                        Decline Quotation
                      </button>
                      <div className="d-flex gap-2 flex-wrap">
                        <button type="button" className="vv-btn-outline btn-sm" onClick={() => setRevisionMode(true)}>
                          Request Revision
                        </button>
                        <button
                          type="button"
                          className="vv-btn-primary btn-sm"
                          disabled={
                            working.includes(activeQuotationEnquiry._id) ||
                            (activeQuotationEnquiry.visit?.requested && !activeQuotationEnquiry.visit?.userInterestConfirmed)
                          }
                          onClick={() => handleQuotationAction(activeQuotationEnquiry._id, 'accept')}
                        >
                          Accept Quotation
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      <InquiryChatDrawer
        isOpen={Boolean(chatTarget)}
        onClose={() => setChatTarget(null)}
        serviceType={chatTarget?.serviceType || 'venue'}
        inquiryId={chatTarget?.inquiryId}
        counterpartName={chatTarget?.counterpartName}
        viewerRole="user"
        onMessagesRead={(type, id) =>
          setUnreadCounts((prev) => ({ ...prev, [`${type}:${id}`]: 0 }))
        }
      />
    </UserPortalLayout>
  );
}
