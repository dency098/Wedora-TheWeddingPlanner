import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  getVendorDecoratorEnquiries,
  sendDecoratorQuotation,
  confirmDecoratorBooking,
  rejectDecoratorBooking,
  updateDecoratorProgress,
  completeDecoratorBooking,
  cancelDecoratorEnquiry,
} from '../services/decoratorEnquiryService';
import FeatherIcon from '../components/adminkit/FeatherIcon';
import '../styles/DecoratorEnquiries.css';

const dateLabel = (value) => {
  if (!value) return 'TBD';
  const d = new Date(value);
  return isNaN(d.getTime())
    ? 'TBD'
    : d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      });
};

function getQuotationAmounts(q) {
  if (!q) return { total: 0, advance: 0, remaining: 0, advancePct: 30 };
  const total = Number(
    q.totalEstimatedAmount ||
    q.estimatedTotal ||
    q.grandTotalAmount ||
    q.finalPayableAmountAfterDiscount ||
    (q.advanceAmount && q.advancePercentage ? Math.round(q.advanceAmount / (q.advancePercentage / 100)) : 0)
  );
  const advancePct = Number(q.advancePercentage || 30);
  const advance = Number(q.advanceAmount || Math.round(total * (advancePct / 100)));
  const remaining = Number(q.remainingAmount ?? Math.max(0, total - advance));
  return { total, advance, remaining, advancePct };
}

const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0);

export default function VendorDecoratorEnquiriesPage() {
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Quotation Modal state
  const [quotationModalEnquiry, setQuotationModalEnquiry] = useState(null);
  const [quotationForm, setQuotationForm] = useState({
    selectedPackage: '',
    pricingType: 'Custom Quote',
    baseDecorationPrice: '',
    eventsBreakdown: [],
    additionalServiceCharges: '',
    tax: '',
    discount: '',
    advancePercentage: 30,
    validUntil: '',
    paymentTerms: '',
    vendorNotes: '',
    termsAndConditions: '',
    availabilityStatus: 'available',
  });
  const [submittingQuotation, setSubmittingQuotation] = useState(false);

  // Cancellation Modal state
  const [cancellationEnquiry, setCancellationEnquiry] = useState(null);
  const [cancellationReason, setCancellationReason] = useState('');
  const [submittingCancel, setSubmittingCancel] = useState(false);

  // Action in progress (e.g. confirming, completing)
  const [actionInProgress, setActionInProgress] = useState('');

  const fetchEnquiries = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getVendorDecoratorEnquiries();
      setEnquiries(data || []);
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not load received enquiries.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEnquiries();
  }, []);

  // Filtered enquiries
  const filteredEnquiries = useMemo(() => {
    if (statusFilter === 'all') return enquiries;
    if (statusFilter === 'pending') {
      return enquiries.filter((e) => ['sent', 'pending', 'viewed'].includes(e.status));
    }
    return enquiries.filter((e) => e.status === statusFilter);
  }, [enquiries, statusFilter]);

  // Status counts for badge tabs
  const counts = useMemo(() => {
    return {
      all: enquiries.length,
      pending: enquiries.filter((e) => ['sent', 'pending', 'viewed'].includes(e.status)).length,
      quotation_sent: enquiries.filter((e) => e.status === 'quotation_sent').length,
      accepted: enquiries.filter((e) => e.status === 'accepted').length,
      confirmed: enquiries.filter((e) => e.status === 'confirmed').length,
      completed: enquiries.filter((e) => e.status === 'completed').length,
      cancelled: enquiries.filter((e) => ['cancelled', 'rejected'].includes(e.status)).length,
    };
  }, [enquiries]);

  // Open quotation modal and prefill data
  const handleOpenQuotationModal = (enquiry) => {
    setError('');
    setSuccessMessage('');
    setQuotationModalEnquiry(enquiry);

    const schedule = enquiry.eventSchedule?.length
      ? enquiry.eventSchedule
      : [
          {
            eventType: enquiry.eventType,
            eventDate: enquiry.eventDate,
            guestCount: enquiry.guestCount,
            decorationsRequired: enquiry.decorationsRequired,
            style: enquiry.style,
            notes: '',
          },
        ];

    // Set default valid date (14 days ahead)
    const defaultValid = new Date();
    defaultValid.setDate(defaultValid.getDate() + 14);
    const validUntilStr = defaultValid.toISOString().slice(0, 10);

    if (enquiry.quotation) {
      const q = enquiry.quotation;
      setQuotationForm({
        selectedPackage: q.selectedPackage || '',
        pricingType: q.pricingType || 'Custom Quote',
        baseDecorationPrice: q.baseDecorationPrice !== undefined ? String(q.baseDecorationPrice) : '',
        eventsBreakdown: q.eventsBreakdown?.length
          ? q.eventsBreakdown.map((item) => ({
              eventType: item.eventType || '',
              eventDate: item.eventDate ? new Date(item.eventDate).toISOString().slice(0, 10) : '',
              guestCount: item.guestCount || 0,
              charge: item.charge !== undefined ? String(item.charge) : '0',
              notes: item.notes || '',
            }))
          : schedule.map((ev) => ({
              eventType: ev.eventType || '',
              eventDate: ev.eventDate ? new Date(ev.eventDate).toISOString().slice(0, 10) : '',
              guestCount: ev.guestCount || 0,
              charge: '0',
              notes: '',
            })),
        additionalServiceCharges: q.additionalServiceCharges !== undefined ? String(q.additionalServiceCharges) : '',
        tax: q.tax !== undefined ? String(q.tax) : '',
        discount: q.discount !== undefined ? String(q.discount) : '',
        advancePercentage: q.advancePercentage !== undefined ? Number(q.advancePercentage) : 30,
        validUntil: q.validUntil ? new Date(q.validUntil).toISOString().slice(0, 10) : validUntilStr,
        paymentTerms: q.paymentTerms || '30% Advance on booking confirmation, balance on event setup.',
        vendorNotes: q.vendorNotes || '',
        termsAndConditions: q.termsAndConditions || 'Venue access required 4-6 hours prior to start time.',
        availabilityStatus: enquiry.response?.availabilityStatus || 'available',
      });
    } else {
      setQuotationForm({
        selectedPackage: '',
        pricingType: 'Custom Quote',
        baseDecorationPrice: '',
        eventsBreakdown: schedule.map((ev) => ({
          eventType: ev.eventType || '',
          eventDate: ev.eventDate ? new Date(ev.eventDate).toISOString().slice(0, 10) : '',
          guestCount: ev.guestCount || 0,
          charge: '',
          notes: '',
        })),
        additionalServiceCharges: '',
        tax: '',
        discount: '',
        advancePercentage: 30,
        validUntil: validUntilStr,
        paymentTerms: '30% Advance on booking confirmation, balance on event setup.',
        vendorNotes: '',
        termsAndConditions: 'Venue access required 4-6 hours prior to start time. Generator backup & power required.',
        availabilityStatus: 'available',
      });
    }
  };

  // Live calculation of quotation figures
  const calculatedQuotation = useMemo(() => {
    const base = Number(quotationForm.baseDecorationPrice || 0);
    const eventsSum = (quotationForm.eventsBreakdown || []).reduce(
      (sum, item) => sum + Number(item.charge || 0),
      0
    );
    const additional = Number(quotationForm.additionalServiceCharges || 0);
    const subtotal = base + eventsSum + additional;
    const discount = Number(quotationForm.discount || 0);
    const taxableAmount = Math.max(0, subtotal - discount);
    const tax = Number(quotationForm.tax || 0);
    const grandTotal = taxableAmount + tax;
    const advPct = Math.max(0, Math.min(100, Number(quotationForm.advancePercentage || 30)));
    const advanceAmount = Math.round((grandTotal * advPct) / 100);
    const remainingAmount = Math.max(0, grandTotal - advanceAmount);

    return {
      base,
      eventsSum,
      additional,
      subtotal,
      discount,
      taxableAmount,
      tax,
      grandTotal,
      advPct,
      advanceAmount,
      remainingAmount,
    };
  }, [quotationForm]);

  // Handle Event Breakdown Row input changes
  const handleEventChargeChange = (index, value) => {
    setQuotationForm((prev) => {
      const updated = [...prev.eventsBreakdown];
      updated[index] = { ...updated[index], charge: value };
      return { ...prev, eventsBreakdown: updated };
    });
  };

  const handleEventNotesChange = (index, value) => {
    setQuotationForm((prev) => {
      const updated = [...prev.eventsBreakdown];
      updated[index] = { ...updated[index], notes: value };
      return { ...prev, eventsBreakdown: updated };
    });
  };

  // Submit Quotation (Section A, B, C)
  const handleSubmitQuotation = async (e) => {
    e.preventDefault();
    if (!quotationModalEnquiry) return;
    setSubmittingQuotation(true);
    setError('');
    setSuccessMessage('');

    try {
      const payload = {
        selectedPackage: quotationForm.selectedPackage.trim(),
        pricingType: quotationForm.pricingType,
        baseDecorationPrice: calculatedQuotation.base,
        eventsBreakdown: quotationForm.eventsBreakdown.map((item) => ({
          eventType: item.eventType,
          eventDate: item.eventDate ? new Date(item.eventDate) : undefined,
          guestCount: Number(item.guestCount || 0),
          charge: Number(item.charge || 0),
          notes: item.notes ? item.notes.trim() : '',
        })),
        additionalServiceCharges: calculatedQuotation.additional,
        tax: calculatedQuotation.tax,
        discount: calculatedQuotation.discount,
        advancePercentage: calculatedQuotation.advPct,
        validUntil: quotationForm.validUntil ? new Date(quotationForm.validUntil) : undefined,
        paymentTerms: quotationForm.paymentTerms.trim(),
        vendorNotes: quotationForm.vendorNotes.trim(),
        termsAndConditions: quotationForm.termsAndConditions.trim(),
        availabilityStatus: quotationForm.availabilityStatus,
      };

      const res = await sendDecoratorQuotation(quotationModalEnquiry._id, payload);
      setSuccessMessage(res.message || 'Quotation sent successfully to customer!');
      setQuotationModalEnquiry(null);
      await fetchEnquiries();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to send decoration quotation.');
    } finally {
      setSubmittingQuotation(false);
    }
  };

  // Lifecycle action: Confirm Booking
  const handleConfirmBooking = async (enquiry) => {
    if (!window.confirm(`Confirm decoration booking for ${enquiry.userName}?`)) return;
    setActionInProgress(enquiry._id);
    setError('');
    setSuccessMessage('');
    try {
      const res = await confirmDecoratorBooking(enquiry._id);
      setSuccessMessage(res.message || 'Booking confirmed successfully!');
      await fetchEnquiries();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to confirm booking.');
    } finally {
      setActionInProgress('');
    }
  };

  // Lifecycle action: Mark Completed
  const handleCompleteBooking = async (enquiry) => {
    if (!window.confirm(`Mark decoration services for ${enquiry.userName} as Completed?`)) return;
    setActionInProgress(enquiry._id);
    setError('');
    setSuccessMessage('');
    try {
      const res = await completeDecoratorBooking(enquiry._id);
      setSuccessMessage(res.message || 'Booking marked as completed!');
      await fetchEnquiries();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to mark as completed.');
    } finally {
      setActionInProgress('');
    }
  };

  // Lifecycle action: Cancel Enquiry
  const handleOpenCancelModal = (enquiry) => {
    setCancellationEnquiry(enquiry);
    setCancellationReason('');
    setError('');
  };

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    if (!cancellationEnquiry) return;
    setSubmittingCancel(true);
    setError('');
    try {
      const res = await cancelDecoratorEnquiry(cancellationEnquiry._id, {
        reason: cancellationReason.trim() || 'Vendor unavailable or schedule conflict.',
      });
      setSuccessMessage(res.message || 'Enquiry cancelled.');
      setCancellationEnquiry(null);
      await fetchEnquiries();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to cancel enquiry.');
    } finally {
      setSubmittingCancel(false);
    }
  };

  // Status badge styling helper
  const getBadgeClass = (status) => {
    switch (status) {
      case 'accepted':
      case 'confirmed':
      case 'completed':
        return 'badge-confirmed';
      case 'quotation_sent':
      case 'responded':
        return 'badge-quotation_sent';
      case 'sent':
      case 'pending':
      case 'viewed':
        return 'badge-pending';
      case 'rejected':
      case 'cancelled':
        return 'badge-rejected';
      default:
        return 'badge-disabled';
    }
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case 'sent':
      case 'viewed':
        return 'Pending Enquiry';
      case 'quotation_sent':
        return 'Quotation Sent';
      case 'accepted':
        return 'Accepted by Customer';
      case 'confirmed':
        return 'Booking Confirmed';
      case 'completed':
        return 'Completed Event';
      case 'rejected':
        return 'Quotation Rejected';
      case 'cancelled':
        return 'Cancelled';
      default:
        return status;
    }
  };

  return (
    <div className="vendor-decorator-page">
      {/* Page Header */}
      <div className="content-heading d-flex justify-content-between align-items-center flex-wrap gap-3">
        <div>
          <h1 className="content-title">Decorator Enquiries & Bookings</h1>
          <p className="content-subtitle">
            Manage incoming customer requirements, send itemized price quotations, and track wedding event bookings.
          </p>
        </div>
        <div className="d-flex gap-2">
          <Link to="/vendor/services" className="btn-adminkit-secondary">
            <FeatherIcon name="grid" size={15} />
            <span>Manage Decoration Services</span>
          </Link>
          <button type="button" className="btn-adminkit-primary" onClick={fetchEnquiries} disabled={loading}>
            <FeatherIcon name="refresh-cw" size={15} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Notifications */}
      {error && <div className="alert alert-danger mb-4">{error}</div>}
      {successMessage && <div className="alert alert-success mb-4">{successMessage}</div>}

      {/* AdminKit Filter Tabs */}
      <div className="admin-filter-tabs mb-4">
        <button
          type="button"
          className={statusFilter === 'all' ? 'active' : ''}
          onClick={() => setStatusFilter('all')}
        >
          All Requests ({counts.all})
        </button>
        <button
          type="button"
          className={statusFilter === 'pending' ? 'active' : ''}
          onClick={() => setStatusFilter('pending')}
        >
          Pending Review ({counts.pending})
        </button>
        <button
          type="button"
          className={statusFilter === 'quotation_sent' ? 'active' : ''}
          onClick={() => setStatusFilter('quotation_sent')}
        >
          Quotation Sent ({counts.quotation_sent})
        </button>
        <button
          type="button"
          className={statusFilter === 'accepted' ? 'active' : ''}
          onClick={() => setStatusFilter('accepted')}
        >
          Accepted ({counts.accepted})
        </button>
        <button
          type="button"
          className={statusFilter === 'confirmed' ? 'active' : ''}
          onClick={() => setStatusFilter('confirmed')}
        >
          Confirmed Bookings ({counts.confirmed})
        </button>
        <button
          type="button"
          className={statusFilter === 'completed' ? 'active' : ''}
          onClick={() => setStatusFilter('completed')}
        >
          Completed ({counts.completed})
        </button>
        <button
          type="button"
          className={statusFilter === 'cancelled' ? 'active' : ''}
          onClick={() => setStatusFilter('cancelled')}
        >
          Cancelled / Declined ({counts.cancelled})
        </button>
      </div>

      {/* Content State */}
      {loading ? (
        <div className="card text-center py-5">
          <div className="spinner-border text-primary mx-auto mb-3" role="status" />
          <p className="text-muted mb-0">Loading decoration enquiries and booking records…</p>
        </div>
      ) : filteredEnquiries.length === 0 ? (
        <div className="card text-center py-5">
          <div className="avatar mx-auto mb-3" style={{ width: '56px', height: '56px', background: '#f1f5f9' }}>
            <FeatherIcon name="inbox" size={26} />
          </div>
          <h4 className="fw-bold mb-1">No enquiries found in this category</h4>
          <p className="text-muted small mb-3">
            {statusFilter === 'all'
              ? 'You have not received any wedding decoration enquiries yet.'
              : `No enquiries currently match the "${statusFilter.replace('_', ' ')}" status.`}
          </p>
          <button type="button" className="btn-adminkit-secondary mx-auto" onClick={() => setStatusFilter('all')}>
            View All Enquiries
          </button>
        </div>
      ) : (
        <div className="d-flex flex-column gap-4">
          {filteredEnquiries.map((enquiry) => {
            const schedule = enquiry.eventSchedule?.length
              ? enquiry.eventSchedule
              : [
                  {
                    eventType: enquiry.eventType,
                    eventDate: enquiry.eventDate,
                    guestCount: enquiry.guestCount,
                    decorationsRequired: enquiry.decorationsRequired,
                    style: enquiry.style,
                    notes: enquiry.message,
                  },
                ];

            const hasQuotation = Boolean(enquiry.quotation);
            const isPending = ['sent', 'pending', 'viewed'].includes(enquiry.status);
            const isQuotationSent = enquiry.status === 'quotation_sent';
            const isAccepted = enquiry.status === 'accepted';
            const isConfirmed = enquiry.status === 'confirmed';
            const isCompleted = enquiry.status === 'completed';
            const isCancelled = ['cancelled', 'rejected', 'closed'].includes(enquiry.status);

            return (
              <div className="card shadow-sm border-0 mb-0" key={enquiry._id}>
                {/* Card Header with Service Name, Created At, and Status Badge */}
                <div className="card-header bg-white d-flex justify-content-between align-items-center flex-wrap gap-2 py-3">
                  <div>
                    <span className="badge bg-primary-subtle text-primary fw-bold text-uppercase me-2" style={{ fontSize: '0.72rem' }}>
                      {enquiry.decorator?.businessName || 'Wedding Decorator'}
                    </span>
                    <span className="text-muted small">
                      Received {new Date(enquiry.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <span className={`badge ${getBadgeClass(enquiry.status)}`} style={{ fontSize: '0.82rem', padding: '0.45em 0.85em' }}>
                      {getStatusLabel(enquiry.status)}
                    </span>
                  </div>
                </div>

                <div className="card-body">
                  <div className="row g-4">
                    {/* SECTION 1: CUSTOMER INFORMATION */}
                    <div className="col-12 col-lg-4">
                      <div className="p-3 bg-light rounded h-100 border">
                        <div className="d-flex align-items-center gap-2 mb-2 text-primary fw-bold" style={{ fontSize: '0.85rem' }}>
                          <FeatherIcon name="user" size={16} />
                          <span>1. Customer Details</span>
                        </div>
                        <h5 className="fw-bold text-dark mb-1">{enquiry.userName}</h5>
                        <p className="text-muted small mb-1">
                          <FeatherIcon name="mail" size={13} className="me-1" />
                          <a href={`mailto:${enquiry.userEmail}`} className="text-decoration-none text-dark">
                            {enquiry.userEmail}
                          </a>
                        </p>
                        {enquiry.userPhone && (
                          <p className="text-muted small mb-2">
                            <FeatherIcon name="phone" size={13} className="me-1" />
                            <a href={`tel:${enquiry.userPhone}`} className="text-decoration-none text-dark">
                              {enquiry.userPhone}
                            </a>
                          </p>
                        )}
                        <hr className="my-2" />
                        <div className="small text-muted">
                          <strong>City / Base:</strong> {enquiry.city}
                        </div>
                      </div>
                    </div>

                    {/* SECTION 2: EVENT INFORMATION */}
                    <div className="col-12 col-lg-8">
                      <div className="p-3 bg-light rounded h-100 border">
                        <div className="d-flex align-items-center justify-content-between mb-2">
                          <div className="d-flex align-items-center gap-2 text-primary fw-bold" style={{ fontSize: '0.85rem' }}>
                            <FeatherIcon name="calendar" size={16} />
                            <span>2. Event Information & Schedule ({schedule.length} Function{schedule.length > 1 ? 's' : ''})</span>
                          </div>
                          {enquiry.venueName && (
                            <span className="small text-muted">
                              🏛️ Venue: <strong>{enquiry.venueName}</strong> {enquiry.venueType ? `(${enquiry.venueType})` : ''}
                            </span>
                          )}
                        </div>

                        {/* Event Schedule Grid */}
                        <div className="row g-2">
                          {schedule.map((item, idx) => (
                            <div className="col-12 col-md-6" key={idx}>
                              <div className="p-2 bg-white rounded border small">
                                <div className="d-flex justify-content-between fw-bold text-dark">
                                  <span>{item.eventType}</span>
                                  <span className="text-primary">{dateLabel(item.eventDate)}</span>
                                </div>
                                <div className="text-muted mt-1">
                                  👥 Guests: <strong>{item.guestCount}</strong>
                                  {(item.startTime || item.endTime) && ` · ⏰ ${item.startTime || ''}${item.endTime ? ` – ${item.endTime}` : ''}`}
                                </div>
                                {item.decorationsRequired?.length > 0 && (
                                  <div className="text-secondary mt-1">
                                    Decor: {item.decorationsRequired.join(', ')}
                                  </div>
                                )}
                                {item.style && (
                                  <div className="text-muted mt-1">
                                    Style: <em>{item.style}</em>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* SECTION 3: DECORATION REQUIREMENTS */}
                    <div className="col-12">
                      <div className="p-3 bg-white rounded border">
                        <div className="d-flex align-items-center gap-2 mb-2 text-primary fw-bold" style={{ fontSize: '0.85rem' }}>
                          <FeatherIcon name="sliders" size={16} />
                          <span>3. Decoration Scope & Customer Preferences</span>
                        </div>
                        <div className="row g-3">
                          <div className="col-md-4">
                            <span className="text-muted small d-block">Requested Services:</span>
                            <div className="d-flex flex-wrap gap-1 mt-1">
                              {enquiry.decorationsRequired?.length ? (
                                enquiry.decorationsRequired.map((srv) => (
                                  <span className="badge bg-light text-dark border" key={srv}>
                                    {srv}
                                  </span>
                                ))
                              ) : (
                                <span className="text-muted small">General decoration</span>
                              )}
                            </div>
                          </div>
                          <div className="col-md-3">
                            <span className="text-muted small d-block">Theme / Style:</span>
                            <strong className="text-dark">{enquiry.style || 'Custom / Contemporary'}</strong>
                          </div>
                          <div className="col-md-3">
                            <span className="text-muted small d-block">Customer Budget:</span>
                            <strong className="text-dark">
                              {enquiry.customBudget ? formatCurrency(enquiry.customBudget) : enquiry.budget || 'Custom Quote'}
                            </strong>
                          </div>
                          <div className="col-md-2">
                            <span className="text-muted small d-block">Total Functions:</span>
                            <strong className="text-dark">{schedule.length}</strong>
                          </div>

                          {enquiry.message && (
                            <div className="col-12">
                              <div className="p-2 bg-light rounded text-muted small fst-italic">
                                "{enquiry.message}"
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* SECTION 4: QUOTATION DETAILS (If already submitted) */}
                    {hasQuotation && (
                      <div className="col-12">
                        <div className="p-3 rounded border" style={{ background: '#f8fafc', borderColor: '#cbd5e1' }}>
                          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                            <div className="d-flex align-items-center gap-2 text-success fw-bold" style={{ fontSize: '0.85rem' }}>
                              <FeatherIcon name="dollar-sign" size={16} />
                              <span>4. Formal Quotation Sent</span>
                            </div>
                            {enquiry.quotation.validUntil && (
                              <span className="text-muted small">
                                Valid Until: <strong>{dateLabel(enquiry.quotation.validUntil)}</strong>
                              </span>
                            )}
                          </div>

                          <div className="row g-3 text-dark">
                            <div className="col-sm-6 col-md-3">
                              <span className="text-muted small d-block">Base Price:</span>
                              <strong>{formatCurrency(enquiry.quotation.baseDecorationPrice)}</strong>
                            </div>
                            <div className="col-sm-6 col-md-3">
                              <span className="text-muted small d-block">Event Breakdown Total:</span>
                              <strong>{formatCurrency(enquiry.quotation.perEventTotal)}</strong>
                            </div>
                            <div className="col-sm-6 col-md-3">
                              <span className="text-muted small d-block">Additional Charges:</span>
                              <strong>{formatCurrency(enquiry.quotation.additionalServiceCharges)}</strong>
                            </div>
                            <div className="col-sm-6 col-md-3">
                              <span className="text-muted small d-block">Discount / Tax:</span>
                              <span>
                                -{formatCurrency(enquiry.quotation.discount)} / +{formatCurrency(enquiry.quotation.tax)}
                              </span>
                            </div>

                            <div className="col-12">
                              <div className="p-2 bg-white rounded border d-flex justify-content-between align-items-center flex-wrap gap-2">
                                <div>
                                  <span className="text-muted small d-block">Grand Total Quote:</span>
                                  <h4 className="fw-bold text-primary mb-0">
                                    {formatCurrency(enquiry.quotation.estimatedTotal)}
                                  </h4>
                                </div>
                                <div>
                                  <span className="text-muted small d-block">
                                    Advance Required ({enquiry.quotation.advancePercentage || 30}%):
                                  </span>
                                  <strong className="text-success fs-5">
                                    {formatCurrency(enquiry.quotation.advanceAmount)}
                                  </strong>
                                </div>
                                <div>
                                  <span className="text-muted small d-block">Remaining Balance:</span>
                                  <strong className="text-secondary fs-5">
                                    {formatCurrency(enquiry.quotation.remainingAmount)}
                                  </strong>
                                </div>
                              </div>
                            </div>

                            {enquiry.quotation.paymentTerms && (
                              <div className="col-12 small text-muted">
                                <strong>Payment Terms:</strong> {enquiry.quotation.paymentTerms}
                              </div>
                            )}

                            {enquiry.quotation.vendorNotes && (
                              <div className="col-12 small text-muted">
                                <strong>Vendor Notes:</strong> {enquiry.quotation.vendorNotes}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* SECTION 4 / LIFECYCLE ACTION BUTTONS */}
                    <div className="col-12 d-flex justify-content-end align-items-center flex-wrap gap-2 pt-2 border-top">
                      {/* Cancellation button for non-finalized states */}
                      {!isCancelled && !isCompleted && (
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm"
                          onClick={() => handleOpenCancelModal(enquiry)}
                          disabled={actionInProgress === enquiry._id}
                        >
                          ✕ Cancel Enquiry
                        </button>
                      )}

                      {/* Pending or viewed -> Create & Send Quotation */}
                      {isPending && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm px-3 fw-bold"
                          onClick={() => handleOpenQuotationModal(enquiry)}
                        >
                          ✍️ Prepare & Send Quotation
                        </button>
                      )}

                      {/* Quotation sent -> Update Quotation */}
                      {isQuotationSent && (
                        <button
                          type="button"
                          className="btn btn-outline-primary btn-sm px-3"
                          onClick={() => handleOpenQuotationModal(enquiry)}
                        >
                          Edit / Resend Quotation
                        </button>
                      )}

                      {/* Accepted by customer -> Confirm Booking */}
                      {isAccepted && (
                        <>
                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm"
                            onClick={() => handleOpenQuotationModal(enquiry)}
                          >
                            Review Quotation
                          </button>
                          <button
                            type="button"
                            className="btn btn-success btn-sm px-3 fw-bold"
                            onClick={() => handleConfirmBooking(enquiry)}
                            disabled={actionInProgress === enquiry._id}
                          >
                            {actionInProgress === enquiry._id ? 'Confirming…' : '✓ Confirm Booking'}
                          </button>
                        </>
                      )}

                      {/* Confirmed booking -> Mark Completed */}
                      {isConfirmed && (
                        <button
                          type="button"
                          className="btn btn-success btn-sm px-3 fw-bold"
                          onClick={() => handleCompleteBooking(enquiry)}
                          disabled={actionInProgress === enquiry._id}
                        >
                          {actionInProgress === enquiry._id ? 'Updating…' : '✓ Mark Event Completed'}
                        </button>
                      )}

                      {isCompleted && (
                        <span className="badge bg-success-subtle text-success py-2 px-3 fw-bold">
                          ✓ Event Successfully Completed
                        </span>
                      )}

                      {isCancelled && (
                        <span className="badge bg-danger-subtle text-danger py-2 px-3">
                          Cancelled ({enquiry.cancellationReason || 'No reason specified'})
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* =========================================================================
          RESPOND / SEND QUOTATION MODAL (SECTIONS A, B, AND C)
         ========================================================================= */}
      {quotationModalEnquiry && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(3px)', zIndex: 1060 }}
          role="dialog"
        >
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
            <div className="modal-content shadow-lg border-0">
              <div className="modal-header bg-light">
                <div>
                  <h5 className="modal-title fw-bold text-dark mb-0">Formal Decoration Quotation</h5>
                  <small className="text-muted">
                    Issuing quotation for {quotationModalEnquiry.userName} · {quotationModalEnquiry.city}
                  </small>
                </div>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setQuotationModalEnquiry(null)}
                  disabled={submittingQuotation}
                />
              </div>

              <form onSubmit={handleSubmitQuotation}>
                <div className="modal-body p-4">
                  {/* SECTION A: ENQUIRY SUMMARY */}
                  <div className="card mb-4 border">
                    <div className="card-header bg-light py-2">
                      <strong className="text-primary small text-uppercase">
                        Section A: Enquiry Summary
                      </strong>
                    </div>
                    <div className="card-body p-3">
                      <div className="row g-2 small">
                        <div className="col-sm-6">
                          <span className="text-muted d-block">Customer:</span>
                          <strong>{quotationModalEnquiry.userName} ({quotationModalEnquiry.userEmail})</strong>
                        </div>
                        <div className="col-sm-6">
                          <span className="text-muted d-block">City / Venue:</span>
                          <strong>{quotationModalEnquiry.city} · {quotationModalEnquiry.venueName || 'Venue TBD'}</strong>
                        </div>
                        <div className="col-sm-6">
                          <span className="text-muted d-block">Services Requested:</span>
                          <span>{quotationModalEnquiry.decorationsRequired?.join(', ') || 'Full wedding decor'}</span>
                        </div>
                        <div className="col-sm-6">
                          <span className="text-muted d-block">Customer Target Budget:</span>
                          <strong>{quotationModalEnquiry.customBudget ? formatCurrency(quotationModalEnquiry.customBudget) : quotationModalEnquiry.budget || 'Custom Quote'}</strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* SECTION B: QUOTATION DETAILS */}
                  <div className="card mb-4 border">
                    <div className="card-header bg-light py-2">
                      <strong className="text-primary small text-uppercase">
                        Section B: Itemized Quotation & Charges
                      </strong>
                    </div>
                    <div className="card-body p-3">
                      <div className="row g-3">
                        <div className="col-md-6">
                          <label className="form-label small fw-semibold">Package Selection (Optional)</label>
                          <input
                            type="text"
                            className="form-control"
                            value={quotationForm.selectedPackage}
                            onChange={(e) => setQuotationForm({ ...quotationForm, selectedPackage: e.target.value })}
                            placeholder="e.g. Royal Heritage Floral Package"
                          />
                        </div>

                        <div className="col-md-6">
                          <label className="form-label small fw-semibold">Base Decoration Setup Fee (₹)</label>
                          <input
                            type="number"
                            min="0"
                            className="form-control"
                            value={quotationForm.baseDecorationPrice}
                            onChange={(e) => setQuotationForm({ ...quotationForm, baseDecorationPrice: e.target.value })}
                            placeholder="e.g. 50000"
                          />
                        </div>

                        {/* Per-Event Schedule Breakdown Table */}
                        <div className="col-12">
                          <label className="form-label small fw-bold text-dark mb-1">
                            Per-Function Itemized Pricing
                          </label>
                          <div className="table-responsive border rounded">
                            <table className="table table-sm table-hover mb-0">
                              <thead className="table-light">
                                <tr>
                                  <th>Function Type</th>
                                  <th>Date</th>
                                  <th>Guests</th>
                                  <th style={{ width: '150px' }}>Charge (₹)</th>
                                  <th>Execution Notes</th>
                                </tr>
                              </thead>
                              <tbody>
                                {quotationForm.eventsBreakdown.map((row, idx) => (
                                  <tr key={idx}>
                                    <td className="fw-semibold">{row.eventType}</td>
                                    <td className="text-muted">{dateLabel(row.eventDate)}</td>
                                    <td>{row.guestCount}</td>
                                    <td>
                                      <input
                                        type="number"
                                        min="0"
                                        className="form-control form-control-sm"
                                        value={row.charge}
                                        onChange={(e) => handleEventChargeChange(idx, e.target.value)}
                                        placeholder="0"
                                      />
                                    </td>
                                    <td>
                                      <input
                                        type="text"
                                        className="form-control form-control-sm"
                                        value={row.notes}
                                        onChange={(e) => handleEventNotesChange(idx, e.target.value)}
                                        placeholder="e.g. Mandap & photobooth setup"
                                      />
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* Additional Charges, Tax, Discount */}
                        <div className="col-md-4">
                          <label className="form-label small fw-semibold">Additional Charges (₹)</label>
                          <input
                            type="number"
                            min="0"
                            className="form-control"
                            value={quotationForm.additionalServiceCharges}
                            onChange={(e) => setQuotationForm({ ...quotationForm, additionalServiceCharges: e.target.value })}
                            placeholder="Transport, generator, etc."
                          />
                        </div>

                        <div className="col-md-4">
                          <label className="form-label small fw-semibold">Discount (₹)</label>
                          <input
                            type="number"
                            min="0"
                            className="form-control"
                            value={quotationForm.discount}
                            onChange={(e) => setQuotationForm({ ...quotationForm, discount: e.target.value })}
                            placeholder="e.g. 5000"
                          />
                        </div>

                        <div className="col-md-4">
                          <label className="form-label small fw-semibold">Tax (GST ₹)</label>
                          <input
                            type="number"
                            min="0"
                            className="form-control"
                            value={quotationForm.tax}
                            onChange={(e) => setQuotationForm({ ...quotationForm, tax: e.target.value })}
                            placeholder="e.g. 18% GST"
                          />
                        </div>

                        {/* Advance Percentage and Valid Until */}
                        <div className="col-md-6">
                          <label className="form-label small fw-semibold">Advance Payment Required (%)</label>
                          <div className="input-group">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              className="form-control"
                              value={quotationForm.advancePercentage}
                              onChange={(e) => setQuotationForm({ ...quotationForm, advancePercentage: e.target.value })}
                            />
                            <span className="input-group-text">%</span>
                          </div>
                        </div>

                        <div className="col-md-6">
                          <label className="form-label small fw-semibold">Quotation Valid Until</label>
                          <input
                            type="date"
                            className="form-control"
                            value={quotationForm.validUntil}
                            onChange={(e) => setQuotationForm({ ...quotationForm, validUntil: e.target.value })}
                            required
                          />
                        </div>

                        {/* LIVE CALCULATED QUOTATION BOX */}
                        <div className="col-12">
                          <div className="p-3 bg-light rounded border">
                            <div className="d-flex justify-content-between text-muted small mb-1">
                              <span>Subtotal (Base + Events + Additional):</span>
                              <strong>{formatCurrency(calculatedQuotation.subtotal)}</strong>
                            </div>
                            {calculatedQuotation.discount > 0 && (
                              <div className="d-flex justify-content-between text-success small mb-1">
                                <span>Discount:</span>
                                <strong>-{formatCurrency(calculatedQuotation.discount)}</strong>
                              </div>
                            )}
                            {calculatedQuotation.tax > 0 && (
                              <div className="d-flex justify-content-between text-muted small mb-1">
                                <span>Tax:</span>
                                <strong>+{formatCurrency(calculatedQuotation.tax)}</strong>
                              </div>
                            )}
                            <hr className="my-2" />
                            <div className="d-flex justify-content-between align-items-center">
                              <span className="fs-6 fw-bold text-dark">Grand Total Payable:</span>
                              <span className="fs-4 fw-bold text-primary">
                                {formatCurrency(calculatedQuotation.grandTotal)}
                              </span>
                            </div>
                            <div className="d-flex justify-content-between align-items-center mt-2 small">
                              <span className="text-success fw-bold">
                                Advance on Booking ({calculatedQuotation.advPct}%): {formatCurrency(calculatedQuotation.advanceAmount)}
                              </span>
                              <span className="text-secondary fw-bold">
                                Remaining Due on Setup: {formatCurrency(calculatedQuotation.remainingAmount)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* SECTION C: VENDOR RESPONSE & TERMS */}
                  <div className="card mb-0 border">
                    <div className="card-header bg-light py-2">
                      <strong className="text-primary small text-uppercase">
                        Section C: Vendor Response, Terms & Execution Plan
                      </strong>
                    </div>
                    <div className="card-body p-3">
                      <div className="row g-3">
                        <div className="col-md-6">
                          <label className="form-label small fw-semibold">Availability Status *</label>
                          <select
                            className="form-select"
                            value={quotationForm.availabilityStatus}
                            onChange={(e) => setQuotationForm({ ...quotationForm, availabilityStatus: e.target.value })}
                            required
                          >
                            <option value="available">✓ Confirmed Available for Requested Dates</option>
                            <option value="not_available">✗ Unavailable on Requested Dates</option>
                            <option value="need_more_details">⚠️ Need Further Clarifications / Site Visit</option>
                          </select>
                        </div>

                        <div className="col-md-6">
                          <label className="form-label small fw-semibold">Payment Milestones & Terms</label>
                          <input
                            type="text"
                            className="form-control"
                            value={quotationForm.paymentTerms}
                            onChange={(e) => setQuotationForm({ ...quotationForm, paymentTerms: e.target.value })}
                            placeholder="e.g. 30% advance on confirmation, 70% on event morning"
                          />
                        </div>

                        <div className="col-12">
                          <label className="form-label small fw-semibold">Vendor Message / Design Concept Notes</label>
                          <textarea
                            className="form-control"
                            rows="3"
                            value={quotationForm.vendorNotes}
                            onChange={(e) => setQuotationForm({ ...quotationForm, vendorNotes: e.target.value })}
                            placeholder="Provide design overview, flower freshness guarantees, lighting fixtures used, and execution timeline."
                          />
                        </div>

                        <div className="col-12">
                          <label className="form-label small fw-semibold">Terms & Conditions</label>
                          <textarea
                            className="form-control"
                            rows="2"
                            value={quotationForm.termsAndConditions}
                            onChange={(e) => setQuotationForm({ ...quotationForm, termsAndConditions: e.target.value })}
                            placeholder="Venue access requirements, electrical connection needs, damage policy, cancellation rules."
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="modal-footer bg-light">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setQuotationModalEnquiry(null)}
                    disabled={submittingQuotation}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm px-4 fw-bold"
                    disabled={submittingQuotation || calculatedQuotation.grandTotal <= 0}
                  >
                    {submittingQuotation ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                        Sending Quotation…
                      </>
                    ) : (
                      '✓ Send Formal Quotation'
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          CANCELLATION REASON MODAL
         ========================================================================= */}
      {cancellationEnquiry && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(3px)', zIndex: 1060 }}
          role="dialog"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow-lg border-0">
              <div className="modal-header bg-light">
                <h5 className="modal-title fw-bold text-danger">Cancel Decoration Enquiry</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setCancellationEnquiry(null)}
                  disabled={submittingCancel}
                />
              </div>
              <form onSubmit={handleConfirmCancel}>
                <div className="modal-body p-4">
                  <p className="text-muted small">
                    Are you sure you want to cancel the enquiry from <strong>{cancellationEnquiry.userName}</strong>?
                    The customer will be notified with your reason.
                  </p>
                  <label className="form-label small fw-semibold">Cancellation Reason</label>
                  <textarea
                    className="form-control"
                    rows="3"
                    value={cancellationReason}
                    onChange={(e) => setCancellationReason(e.target.value)}
                    placeholder="e.g. Schedule already committed to another wedding on this date."
                    required
                  />
                </div>
                <div className="modal-footer bg-light">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setCancellationEnquiry(null)}
                    disabled={submittingCancel}
                  >
                    Keep Enquiry
                  </button>
                  <button
                    type="submit"
                    className="btn btn-danger btn-sm px-3 fw-bold"
                    disabled={submittingCancel}
                  >
                    {submittingCancel ? 'Cancelling…' : 'Confirm Cancellation'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
