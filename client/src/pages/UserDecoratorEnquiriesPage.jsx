import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import UserPortalLayout from '../components/user/UserPortalLayout';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import AdvancePaymentButton from '../components/AdvancePaymentButton';
import {
  getUserDecoratorEnquiries,
  respondDecoratorQuotationUser,
} from '../services/decoratorEnquiryService';
import { getUserVenueEnquiries } from '../services/venueEnquiryService';
import { getUserCateringInquiries } from '../services/cateringInquiryService';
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

const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0);

function EnquiryProgressTimeline({ status, hasQuotation, advancePaid }) {
  const normalized = (status || 'pending').toLowerCase();
  const isClosed = ['rejected', 'cancelled'].includes(normalized);
  const stepIndex = isClosed
    ? 1
    : advancePaid || ['advance_paid', 'in_progress', 'completed'].includes(normalized)
    ? 4
    : ['confirmed', 'accepted', 'advance_pending', 'booking_confirmed', 'tasting_ok'].includes(normalized)
    ? 3
    : hasQuotation || ['quotation_sent', 'revision_requested'].includes(normalized)
    ? 2
    : ['responded', 'visit_requested', 'visit_scheduled', 'tasting_requested', 'tasting_scheduled'].includes(normalized)
    ? 1
    : 0;

  const steps = ['Enquiry Sent', 'Vendor Reviewed', 'Quotation Received', 'Quote Accepted', 'Advance Paid'];

  return (
    <div className="vv-progress-steps my-3" aria-label="Enquiry progress timeline">
      {steps.map((label, idx) => {
        const stateClass = isClosed && idx === 1 ? 'current' : idx < stepIndex ? 'done' : idx === stepIndex ? 'current' : '';
        return (
          <div className={`vv-progress-step ${stateClass}`} key={label}>
            <span className="d-block" style={{ fontSize: '0.68rem', opacity: 0.8 }}>Step 0{idx + 1}</span>
            <span>{isClosed && idx === 1 ? normalized.replace('_', ' ') : label}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function UserDecoratorEnquiriesPage() {
  const [activeTab, setActiveTab] = useState('venue');
  const [decoratorEnquiries, setDecoratorEnquiries] = useState([]);
  const [venueEnquiries, setVenueEnquiries] = useState([]);
  const [cateringEnquiries, setCateringEnquiries] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successNotice, setSuccessNotice] = useState('');
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [actionInProgress, setActionInProgress] = useState('');
  const [unreadMap, setUnreadMap] = useState({});
  const [chatTarget, setChatTarget] = useState(null);

  const refreshAll = () => {
    return Promise.all([
      getUserDecoratorEnquiries().catch(() => []),
      getUserVenueEnquiries().catch(() => []),
      getUserCateringInquiries().catch(() => []),
      getChatUnreadCounts().catch(() => ({ byInquiry: {} })),
    ]).then(([decData, venData, catData, unreadData]) => {
      setDecoratorEnquiries(decData || []);
      setVenueEnquiries(venData || []);
      setCateringEnquiries(catData || []);
      setUnreadMap(unreadData?.byInquiry || {});
      return decData;
    });
  };

  useEffect(() => {
    let active = true;
    refreshAll()
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'Could not load your enquiries.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleUserQuotationResponse = async (enquiryId, action) => {
    setActionInProgress(enquiryId);
    setError('');
    setSuccessNotice('');
    try {
      const res = await respondDecoratorQuotationUser(enquiryId, { action });
      setSuccessNotice(res.message || `Quotation ${action === 'accept' ? 'accepted' : 'declined'}.`);
      const updatedList = await refreshAll();
      if (selectedEnquiry?.data?._id === enquiryId && updatedList) {
        const item = updatedList.find((d) => d._id === enquiryId);
        if (item) setSelectedEnquiry({ type: 'decorator', data: item });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit response.');
    } finally {
      setActionInProgress('');
    }
  };

  return (
    <UserPortalLayout pageTitle="My Enquiries">
      <WedoraPageBanner
        insideContainer
        theme="document"
        tone="duo"
        image="/images/indian-mehndi-artistry.jpg"
        imageAlt="Indian wedding planning and mehndi details"
        kicker="Service Requests & Progress"
        title="My Service Enquiries"
        subtitle="Follow every enquiry from initial request through vendor review, quotation, and booking confirmation."
        actions={
          <>
            <Link className="vv-btn-outline btn-sm" to="/venues">Venues</Link>
            <Link className="vv-btn-sky btn-sm" to="/catering">Catering</Link>
            <Link className="vv-btn-rose btn-sm" to="/decorators">Decorators</Link>
          </>
        }
      />

      <div className="d-flex flex-wrap gap-2 mb-4" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'venue'}
          className={activeTab === 'venue' ? 'vv-btn-rose btn-sm' : 'vv-btn-outline btn-sm'}
          onClick={() => setActiveTab('venue')}
        >
          Venues ({venueEnquiries.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'catering'}
          className={activeTab === 'catering' ? 'vv-btn-sky btn-sm' : 'vv-btn-outline btn-sm'}
          onClick={() => setActiveTab('catering')}
        >
          Catering ({cateringEnquiries.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'decorator'}
          className={activeTab === 'decorator' ? 'vv-btn-rose btn-sm' : 'vv-btn-outline btn-sm'}
          onClick={() => setActiveTab('decorator')}
        >
          Decor ({decoratorEnquiries.length})
        </button>
      </div>

      {error && <div className="alert alert-danger small mb-3" role="alert">{error}</div>}
      {successNotice && <div className="alert alert-success small mb-3" role="status">{successNotice}</div>}
      {loading && <div className="vv-card p-5 text-center" style={{ color: 'var(--vv-text-muted)' }}>Loading your enquiries…</div>}

      {/* DECORATOR TAB */}
      {!loading && activeTab === 'decorator' && (
        <>
          {decoratorEnquiries.length === 0 ? (
            <div className="vv-card p-5 text-center">
              <h2 className="h4 mb-2">No decorator enquiries sent yet</h2>
              <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
                Browse approved wedding decorators and send ceremony styling requirements.
              </p>
              <Link className="vv-btn-primary" to="/decorators">Find Decorators</Link>
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">
              {decoratorEnquiries.map((enquiry) => (
                <article
                  key={enquiry._id}
                  className={`vv-card p-4 ${['confirmed', 'advance_paid', 'in_progress', 'completed'].includes(enquiry.status) ? 'vv-booking-card--confirmed' : ''}`}
                >
                  <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
                    <div>
                      <span className="vv-kicker">Wedding Decorator</span>
                      <h2 className="h4 fw-bold mt-1 mb-0">{enquiry.decorator?.businessName || 'Decorator Service'}</h2>
                      <small style={{ color: 'var(--vv-text-muted)' }}>
                        {enquiry.eventSchedule?.length || 1} function{(enquiry.eventSchedule?.length || 1) === 1 ? '' : 's'} · {enquiry.city}
                      </small>
                    </div>
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <ChatTriggerButton
                        label="Chat with Vendor"
                        unreadCount={unreadMap[`decoration:${enquiry._id}`] || 0}
                        onClick={() =>
                          setChatTarget({
                            serviceType: 'decoration',
                            inquiryId: enquiry._id,
                            counterpartName: enquiry.decorator?.businessName || 'Decorator Service',
                          })
                        }
                      />
                      <span className={`vv-status-badge vv-status-${enquiry.status}`}>
                        {enquiry.status === 'quotation_sent'
                          ? 'Quotation Received'
                          : enquiry.status === 'responded'
                          ? 'Vendor Responded'
                          : ['confirmed', 'advance_paid'].includes(enquiry.status)
                          ? 'Booking Confirmed'
                          : enquiry.status.replace('_', ' ')}
                      </span>
                    </div>
                  </div>

                  <EnquiryProgressTimeline status={enquiry.status} hasQuotation={Boolean(enquiry.quotation)} advancePaid={enquiry.advancePaid} />

                  <div className="row g-2 mb-3">
                    {(enquiry.eventSchedule?.length
                      ? enquiry.eventSchedule
                      : [
                          {
                            eventType: enquiry.eventType,
                            eventDate: enquiry.eventDate,
                            guestCount: enquiry.guestCount,
                            decorationsRequired: enquiry.decorationsRequired,
                            style: enquiry.style,
                          },
                        ]
                    ).map((event, index) => (
                      <div className="col-12 col-md-4" key={`${event.eventDate}-${index}`}>
                        <div className="p-3 rounded-3 vv-surface-soft-pink small h-100">
                          <div className="d-flex justify-content-between mb-1">
                            <strong>{event.eventType}</strong>
                            <span>{dateLabel(event.eventDate)}</span>
                          </div>
                          <div style={{ color: 'var(--vv-text-muted)' }}>{event.guestCount} guests</div>
                          {event.decorationsRequired?.length > 0 && (
                            <div className="mt-1">Decor: {event.decorationsRequired.join(', ')}</div>
                          )}
                          {event.style && <div>Style: {event.style}</div>}
                        </div>
                      </div>
                    ))}
                  </div>

                  {enquiry.quotation && (
                    <div className="p-3 rounded-3 vv-surface-sky small mb-3">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <strong>Formal Price Quotation</strong>
                        {enquiry.quotation.validUntil && (
                          <span style={{ color: 'var(--vv-text-muted)' }}>Valid until: {dateLabel(enquiry.quotation.validUntil)}</span>
                        )}
                      </div>
                      <div className="row g-2 mb-2">
                        <div className="col-6 col-md-4">Base: <strong className="d-block">{formatCurrency(enquiry.quotation.baseDecorationPrice)}</strong></div>
                        <div className="col-6 col-md-4">GST: <strong className="d-block">{formatCurrency(enquiry.quotation.tax)}</strong></div>
                        <div className="col-6 col-md-4">Grand Total: <strong className="d-block">{formatCurrency(enquiry.quotation.grandTotalAmount ?? enquiry.quotation.estimatedTotal)}</strong></div>
                        <div className="col-6 col-md-4">Discount ({enquiry.quotation.discountPercentage || 0}%): <strong className="d-block text-success">-{formatCurrency(enquiry.quotation.discount)}</strong></div>
                        <div className="col-6 col-md-4">Final Payable: <strong className="d-block">{formatCurrency(enquiry.quotation.finalPayableAmountAfterDiscount ?? enquiry.quotation.estimatedTotal)}</strong></div>
                        <div className="col-6 col-md-4">Advance ({enquiry.quotation.advancePercentage || 30}%): <strong className="d-block">{formatCurrency(enquiry.quotation.advanceAmount)}</strong></div>
                      </div>
                      {(enquiry.quotation.paymentTerms || enquiry.quotation.cancellationTerms || enquiry.quotation.vendorNotes || enquiry.quotation.termsAndConditions) && (
                        <div className="border-top pt-2 mt-2">
                          {enquiry.quotation.paymentTerms && <p className="mb-1"><strong>Payment &amp; Cancellation Terms:</strong> {enquiry.quotation.paymentTerms}</p>}
                          {enquiry.quotation.cancellationTerms && <p className="mb-1"><strong>Cancellation Policy &amp; Rules:</strong> {enquiry.quotation.cancellationTerms}</p>}
                          {enquiry.quotation.vendorNotes && <p className="mb-1"><strong>Vendor Message:</strong> {enquiry.quotation.vendorNotes}</p>}
                          {enquiry.quotation.termsAndConditions && <p className="mb-0"><strong>Execution Terms:</strong> {enquiry.quotation.termsAndConditions}</p>}
                        </div>
                      )}
                      {enquiry.status === 'quotation_sent' && (
                        <div className="d-flex justify-content-end gap-2 mt-2">
                          <button
                            type="button"
                            className="vv-btn-danger-outline btn-sm"
                            onClick={() => handleUserQuotationResponse(enquiry._id, 'reject')}
                            disabled={actionInProgress === enquiry._id}
                          >
                            Decline
                          </button>
                          <button
                            type="button"
                            className="vv-btn-primary btn-sm"
                            onClick={() => handleUserQuotationResponse(enquiry._id, 'accept')}
                            disabled={actionInProgress === enquiry._id}
                          >
                            {actionInProgress === enquiry._id ? 'Processing…' : 'Accept Quotation & Book'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {enquiry.quotation?.quotationStatus === 'accepted' && ['accepted', 'confirmed', 'advance_pending'].includes(enquiry.status) && !enquiry.advancePaid && (
                    <div className="p-3 rounded-3 vv-surface-sage small mb-3">
                      <strong className="d-block">Advance deposit due: {formatCurrency(enquiry.quotation.advanceAmount)}</strong>
                      <p className="mb-2 mt-1">Pay the quoted advance to confirm your booking.</p>
                      <AdvancePaymentButton
                        serviceType="decorator"
                        inquiryId={enquiry._id}
                        amount={enquiry.quotation.advanceAmount}
                        paid={enquiry.advancePaid}
                        paidAmount={enquiry.advancePaidAmount}
                        onPaid={(payment) => {
                          setDecoratorEnquiries((current) =>
                            current.map((item) =>
                              item._id === enquiry._id
                                ? {
                                    ...item,
                                    status: 'confirmed',
                                    advancePaid: true,
                                    advancePaidAmount: Number(payment.paidAmount),
                                    advancePaidAt: payment.advancePaidAt,
                                    paymentReference: payment.paymentReference || payment.paymentId,
                                    paymentMethod: payment.paymentMethod || 'Razorpay',
                                  }
                                : item
                            )
                          );
                        }}
                      />
                    </div>
                  )}

                  {enquiry.advancePaid && (
                    <div className="p-3 rounded-3 vv-surface-sage small mb-3">
                      <strong className="d-block">
                        Payment Successful! Booking Confirmed.
                      </strong>
                      {Number(enquiry.advancePaidAmount || 0) > 0 && (
                        <p className="mb-1 mt-1">Advance paid: {formatCurrency(enquiry.advancePaidAmount)}</p>
                      )}
                      {enquiry.advancePaidAt && <span>{dateLabel(enquiry.advancePaidAt)}</span>}
                      {enquiry.paymentReference && <span> · Reference: {enquiry.paymentReference}</span>}
                    </div>
                  )}

                  {!enquiry.quotation && enquiry.status === 'responded' && enquiry.response && (
                    <div className="p-3 rounded-3 vv-surface-sage small mb-3">
                      <strong className="d-block">
                        Status: {enquiry.response.availabilityStatus === 'available' ? 'Available' : 'Not Available'}
                      </strong>
                      {enquiry.response.estimatedPrice > 0 && (
                        <div>Estimated Quote: <strong>{formatCurrency(enquiry.response.estimatedPrice)}</strong></div>
                      )}
                      {enquiry.response.vendorMessage && <p className="mb-0 mt-1">“{enquiry.response.vendorMessage}”</p>}
                    </div>
                  )}

                  <div className="d-flex justify-content-end">
                    <button
                      type="button"
                      className="vv-btn-outline btn-sm"
                      onClick={() => setSelectedEnquiry({ type: 'decorator', data: enquiry })}
                    >
                      View Details
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* VENUE TAB */}
      {!loading && activeTab === 'venue' && (
        <>
          {venueEnquiries.length === 0 ? (
            <div className="vv-card p-5 text-center">
              <h2 className="h4 mb-2">No venue enquiries sent yet</h2>
              <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
                Explore wedding venues and check date availability.
              </p>
              <Link className="vv-btn-primary" to="/venues">Find Venues</Link>
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">
              {venueEnquiries.map((enquiry) => (
                <article
                  key={enquiry._id}
                  className={`vv-card p-4 ${['confirmed', 'advance_paid', 'in_progress', 'completed'].includes(enquiry.status) ? 'vv-booking-card--confirmed' : ''}`}
                >
                  <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
                    <div>
                      <span className="vv-kicker">Venue Enquiry</span>
                      <h2 className="h4 fw-bold mt-1 mb-0">{enquiry.venue?.venueName || enquiry.venueName || 'Venue Partner'}</h2>
                      <small style={{ color: 'var(--vv-text-muted)' }}>
                        {enquiry.eventType} · {dateLabel(enquiry.eventDate)} · {enquiry.city} · {enquiry.guestCount} guests
                      </small>
                    </div>
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <ChatTriggerButton
                        label="Chat with Vendor"
                        unreadCount={unreadMap[`venue:${enquiry._id}`] || 0}
                        onClick={() =>
                          setChatTarget({
                            serviceType: 'venue',
                            inquiryId: enquiry._id,
                            counterpartName: enquiry.venue?.venueName || enquiry.venueName || 'Venue Partner',
                          })
                        }
                      />
                      <span className={`vv-status-badge vv-status-${enquiry.status}`}>
                        {enquiry.status === 'responded'
                          ? 'Vendor Responded'
                          : ['confirmed', 'advance_paid'].includes(enquiry.status)
                          ? 'Booking Confirmed'
                          : enquiry.status.replace('_', ' ')}
                      </span>
                    </div>
                  </div>

                  <EnquiryProgressTimeline status={enquiry.status} hasQuotation={Boolean(enquiry.quotation)} advancePaid={enquiry.advancePaid} />

                  {enquiry.response && (
                    <div className="p-3 rounded-3 vv-surface-sky small mb-3">
                      <strong className="d-block">
                        Availability: {enquiry.response.availabilityStatus === 'available' ? 'Available' : 'Check details'}
                      </strong>
                      {enquiry.response.estimatedPrice > 0 && (
                        <div>Estimated Quote: <strong>{formatCurrency(enquiry.response.estimatedPrice)}</strong></div>
                      )}
                      {enquiry.response.vendorMessage && <p className="mb-0 mt-1">“{enquiry.response.vendorMessage}”</p>}
                    </div>
                  )}

                  <div className="d-flex justify-content-end gap-2">
                    <Link to="/user/bookings" className="vv-btn-rose btn-sm">Open in Bookings</Link>
                    <button
                      type="button"
                      className="vv-btn-outline btn-sm"
                      onClick={() => setSelectedEnquiry({ type: 'venue', data: enquiry })}
                    >
                      View Details
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* CATERING TAB */}
      {!loading && activeTab === 'catering' && (
        <>
          {cateringEnquiries.length === 0 ? (
            <div className="vv-card p-5 text-center">
              <h2 className="h4 mb-2">No catering enquiries sent yet</h2>
              <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
                Explore wedding catering kitchens and schedule food tastings.
              </p>
              <Link className="vv-btn-primary" to="/catering">Find Caterers</Link>
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">
              {cateringEnquiries.map((enquiry) => (
                <article
                  key={enquiry._id}
                  className={`vv-card p-4 ${['confirmed', 'advance_paid', 'in_progress', 'completed'].includes(enquiry.status) ? 'vv-booking-card--confirmed' : ''}`}
                >
                  <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
                    <div>
                      <span className="vv-kicker vv-kicker-sky">Catering Enquiry</span>
                      <h2 className="h4 fw-bold mt-1 mb-0">{enquiry.catering?.companyName || 'Catering Partner'}</h2>
                      <small style={{ color: 'var(--vv-text-muted)' }}>
                        {enquiry.eventType} · {dateLabel(enquiry.eventDate)} · {enquiry.city} · {enquiry.guestCount || enquiry.totalGuestCount} guests
                      </small>
                    </div>
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <ChatTriggerButton
                        label="Chat with Vendor"
                        unreadCount={unreadMap[`catering:${enquiry._id}`] || 0}
                        onClick={() =>
                          setChatTarget({
                            serviceType: 'catering',
                            inquiryId: enquiry._id,
                            counterpartName: enquiry.catering?.companyName || 'Catering Partner',
                          })
                        }
                      />
                      <span className={`vv-status-badge vv-status-${enquiry.status}`}>
                        {enquiry.status === 'responded' ? 'Vendor Responded' : enquiry.status.replace('_', ' ')}
                      </span>
                    </div>
                  </div>

                  <EnquiryProgressTimeline status={enquiry.status} hasQuotation={Boolean(enquiry.quotation)} advancePaid={enquiry.advancePaid} />

                  <div className="d-flex justify-content-end gap-2">
                    <Link to={`/user/catering-bookings/${enquiry._id}`} className="vv-btn-sky btn-sm">
                      Tasting &amp; Quote Details
                    </Link>
                    <button
                      type="button"
                      className="vv-btn-outline btn-sm"
                      onClick={() => setSelectedEnquiry({ type: 'catering', data: enquiry })}
                    >
                      Quick Summary
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* Detail Modal */}
      {selectedEnquiry && (
        <div className="vv-modal-backdrop">
          <div className="vv-modal-dialog p-4" style={{ maxWidth: '540px' }}>
            <div className="d-flex justify-content-between align-items-center pb-2 mb-3 border-bottom" style={{ borderColor: 'var(--vv-border)' }}>
              <h3 className="h5 fw-bold mb-0">Enquiry Details ({selectedEnquiry.type.toUpperCase()})</h3>
              <button type="button" className="btn-close" onClick={() => setSelectedEnquiry(null)} aria-label="Close" />
            </div>

            <div className="overflow-auto small" style={{ maxHeight: '65vh' }}>
              {selectedEnquiry.type === 'decorator' && (
                <>
                  <p><strong>Decorator:</strong> {selectedEnquiry.data.decorator?.businessName}</p>
                  <p><strong>Location:</strong> {selectedEnquiry.data.city} ({selectedEnquiry.data.venueName || 'Venue TBD'})</p>
                  <p><strong>Decor Required:</strong> {(selectedEnquiry.data.decorationsRequired || []).join(', ')}</p>
                  <p><strong>Style:</strong> {selectedEnquiry.data.style || 'Standard'}</p>
                  <p><strong>Budget:</strong> {selectedEnquiry.data.budget}</p>
                  <p><strong>Message:</strong> {selectedEnquiry.data.message || 'None'}</p>
                </>
              )}

              {selectedEnquiry.type === 'venue' && (
                <>
                  <p><strong>Venue:</strong> {selectedEnquiry.data.venue?.venueName || selectedEnquiry.data.venueName}</p>
                  <p><strong>Event:</strong> {selectedEnquiry.data.eventType} on {dateLabel(selectedEnquiry.data.eventDate)}</p>
                  <p><strong>Location:</strong> {selectedEnquiry.data.city}</p>
                  <p><strong>Guest Count:</strong> {selectedEnquiry.data.guestCount}</p>
                  <p><strong>Budget:</strong> {selectedEnquiry.data.budget}</p>
                  <p><strong>Rooms Required:</strong> {selectedEnquiry.data.numberOfRooms || 0}</p>
                  <p><strong>Message:</strong> {selectedEnquiry.data.message || 'None'}</p>
                </>
              )}

              {selectedEnquiry.type === 'catering' && (
                <>
                  <p><strong>Caterer:</strong> {selectedEnquiry.data.catering?.companyName}</p>
                  <p><strong>Event:</strong> {selectedEnquiry.data.eventType} on {dateLabel(selectedEnquiry.data.eventDate)}</p>
                  <p><strong>Location:</strong> {selectedEnquiry.data.city} ({selectedEnquiry.data.venueName || 'Venue TBD'})</p>
                  <p><strong>Guest Count:</strong> {selectedEnquiry.data.guestCount || selectedEnquiry.data.totalGuestCount}</p>
                  <p><strong>Message:</strong> {selectedEnquiry.data.message || 'None'}</p>
                </>
              )}
            </div>

            <div className="text-end pt-3 mt-3 border-top" style={{ borderColor: 'var(--vv-border)' }}>
              <button type="button" className="vv-btn-outline btn-sm" onClick={() => setSelectedEnquiry(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      <InquiryChatDrawer
        isOpen={Boolean(chatTarget)}
        onClose={() => setChatTarget(null)}
        serviceType={chatTarget?.serviceType || 'decoration'}
        inquiryId={chatTarget?.inquiryId}
        counterpartName={chatTarget?.counterpartName}
        viewerRole="user"
        onMessagesRead={(type, id) =>
          setUnreadMap((prev) => {
            const key = `${type}:${id}`;
            if (!prev[key]) return prev;
            return { ...prev, [key]: 0 };
          })
        }
      />
    </UserPortalLayout>
  );
}
