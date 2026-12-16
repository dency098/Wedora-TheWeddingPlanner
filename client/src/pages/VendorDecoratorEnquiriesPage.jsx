import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AdvancePaymentRecord from '../components/AdvancePaymentRecord';
import {
  getVendorDecoratorEnquiries,
  sendDecoratorQuotation,
  confirmDecoratorBooking,
  updateDecoratorProgress,
  completeDecoratorBooking,
  cancelDecoratorEnquiry,
} from '../services/decoratorEnquiryService';
import FeatherIcon from '../components/adminkit/FeatherIcon';
import { getChatUnreadCounts } from '../services/chatService';
import ChatTriggerButton from '../components/ChatTriggerButton';
import InquiryChatDrawer from '../components/InquiryChatDrawer';
import AdminStatusBadge from '../components/admin/AdminStatusBadge';
import {
  AdminEmptyState,
  AdminFeedbackBanner,
  AdminLoadingState,
  AdminModal,
} from '../components/admin/AdminPageStates';
import {
  formatDate,
  formatDateTime,
  formatINR,
  formatShortId,
  formatText,
} from '../components/admin/adminFormatters';
import '../styles/DecoratorEnquiries.css';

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

export default function VendorDecoratorEnquiriesPage() {
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  // Quotation Respond / Edit Modal state
  const [quotationModalEnquiry, setQuotationModalEnquiry] = useState(null);
  const [quotationForm, setQuotationForm] = useState({
    selectedPackage: '',
    pricingType: 'Custom Quote',
    baseDecorationPrice: '',
    taxPercentage: '18',
    discountPercentage: '0',
    advancePercentage: 30,
    validUntil: '',
    paymentTerms: '',
    cancellationTerms: '',
    vendorNotes: '',
    termsAndConditions: '',
    availabilityStatus: 'available',
  });
  const [submittingQuotation, setSubmittingQuotation] = useState(false);

  // Review Quotation Modal state
  const [reviewModalEnquiry, setReviewModalEnquiry] = useState(null);

  // Confirm / Complete / Cancellation Modal states
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [completeTarget, setCompleteTarget] = useState(null);
  const [cancellationEnquiry, setCancellationEnquiry] = useState(null);
  const [cancellationReason, setCancellationReason] = useState('');
  const [submittingCancel, setSubmittingCancel] = useState(false);

  const [actionInProgress, setActionInProgress] = useState('');
  const [unreadMap, setUnreadMap] = useState({});
  const [chatTarget, setChatTarget] = useState(null);

  const fetchEnquiries = async () => {
    setLoading(true);
    setError('');
    try {
      const [data, unreadData] = await Promise.all([
        getVendorDecoratorEnquiries(),
        getChatUnreadCounts('decoration').catch(() => ({ byInquiry: {} })),
      ]);
      setEnquiries(data || []);
      setUnreadMap(unreadData?.byInquiry || {});
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not load received enquiries.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      getVendorDecoratorEnquiries(),
      getChatUnreadCounts('decoration').catch(() => ({ byInquiry: {} })),
    ])
      .then(([data, unreadData]) => {
        if (!active) return;
        setEnquiries(data || []);
        setUnreadMap(unreadData?.byInquiry || {});
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'Could not load received enquiries.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredEnquiries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enquiries.filter((e) => {
      if (statusFilter === 'pending' && !['sent', 'pending', 'viewed', 'responded'].includes(e.status)) return false;
      if (statusFilter === 'quotation_sent' && !['quotation_sent', 'revision_requested'].includes(e.status)) return false;
      if (statusFilter === 'accepted' && e.status !== 'accepted') return false;
      if (statusFilter === 'confirmed' && !['confirmed', 'advance_paid', 'in_progress'].includes(e.status)) return false;
      if (statusFilter === 'completed' && e.status !== 'completed') return false;
      if (statusFilter === 'cancelled' && !['cancelled', 'rejected'].includes(e.status)) return false;

      if (!q) return true;
      return (
        String(e._id || '').toLowerCase().includes(q) ||
        e.userName?.toLowerCase().includes(q) ||
        e.userEmail?.toLowerCase().includes(q) ||
        e.city?.toLowerCase().includes(q) ||
        e.venueName?.toLowerCase().includes(q) ||
        e.decorator?.businessName?.toLowerCase().includes(q)
      );
    });
  }, [enquiries, statusFilter, search]);

  const counts = useMemo(() => {
    const confirmedList = enquiries.filter((e) =>
      ['accepted', 'confirmed', 'advance_paid', 'in_progress', 'completed'].includes(e.status)
    );
    const pipelineValue = confirmedList.reduce((sum, e) => sum + getQuotationAmounts(e.quotation).total, 0);
    return {
      all: enquiries.length,
      pending: enquiries.filter((e) => ['sent', 'pending', 'viewed', 'responded'].includes(e.status)).length,
      quotation_sent: enquiries.filter((e) => ['quotation_sent', 'revision_requested'].includes(e.status)).length,
      accepted: enquiries.filter((e) => e.status === 'accepted').length,
      confirmed: enquiries.filter((e) => ['confirmed', 'advance_paid', 'in_progress'].includes(e.status)).length,
      completed: enquiries.filter((e) => e.status === 'completed').length,
      cancelled: enquiries.filter((e) => ['cancelled', 'rejected'].includes(e.status)).length,
      pipelineValue,
    };
  }, [enquiries]);

  const handleOpenQuotationModal = (enquiry) => {
    setError('');
    setSuccessMessage('');
    setReviewModalEnquiry(null);
    setQuotationModalEnquiry(enquiry);

    const defaultValid = new Date();
    defaultValid.setDate(defaultValid.getDate() + 14);
    const validUntilStr = defaultValid.toISOString().slice(0, 10);

    if (enquiry.quotation) {
      const q = enquiry.quotation;
      setQuotationForm({
        selectedPackage: q.selectedPackage || '',
        pricingType: q.pricingType || 'Custom Quote',
        baseDecorationPrice: q.baseDecorationPrice !== undefined ? String(q.baseDecorationPrice) : '',
        taxPercentage: String(q.gstPercentage ?? q.taxPercentage ?? 18),
        discountPercentage: String(q.discountPercentage ?? 0),
        advancePercentage: q.advancePercentage !== undefined ? Number(q.advancePercentage) : 30,
        validUntil: q.validUntil ? new Date(q.validUntil).toISOString().slice(0, 10) : validUntilStr,
        paymentTerms: q.paymentTerms || '30% Advance on booking confirmation, balance on event setup.',
        cancellationTerms: q.cancellationTerms || enquiry.decorator?.cancellationPolicy || '',
        vendorNotes: q.vendorNotes || '',
        termsAndConditions: q.termsAndConditions || 'Venue access required 4-6 hours prior to start time.',
        availabilityStatus: enquiry.response?.availabilityStatus || 'available',
      });
    } else {
      setQuotationForm({
        selectedPackage: '',
        pricingType: 'Custom Quote',
        baseDecorationPrice: enquiry.decorator?.startingPrice ? String(enquiry.decorator.startingPrice) : '',
        taxPercentage: '18',
        discountPercentage: '0',
        advancePercentage: 30,
        validUntil: validUntilStr,
        paymentTerms: '30% Advance on booking confirmation, balance on event setup.',
        cancellationTerms: enquiry.decorator?.cancellationPolicy || '',
        vendorNotes: '',
        termsAndConditions: 'Venue access required 4-6 hours prior to start time. Generator backup & power required.',
        availabilityStatus: 'available',
      });
    }
  };

  const calculatedQuotation = useMemo(() => {
    const base = Number(quotationForm.baseDecorationPrice || 0);
    const taxPercentage = Number(quotationForm.taxPercentage || 0);
    const discountPercentage = Number(quotationForm.discountPercentage || 0);
    const tax = Math.round(base * (taxPercentage / 100));
    const grandTotalBeforeDiscount = base + tax;
    const discount = Math.round(grandTotalBeforeDiscount * (discountPercentage / 100));
    const finalPayable = Math.max(0, grandTotalBeforeDiscount - discount);
    const advPct = Math.max(0, Math.min(100, Number(quotationForm.advancePercentage || 30)));
    const advanceAmount = Math.round((finalPayable * advPct) / 100);
    const remainingAmount = Math.max(0, finalPayable - advanceAmount);

    return {
      base,
      subtotal: base,
      taxPercentage,
      discountPercentage,
      discount,
      tax,
      grandTotalBeforeDiscount,
      finalPayable,
      grandTotal: finalPayable,
      advPct,
      advanceAmount,
      remainingAmount,
    };
  }, [quotationForm]);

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
        gstPercentage: calculatedQuotation.taxPercentage,
        discountPercentage: calculatedQuotation.discountPercentage,
        advancePercentage: calculatedQuotation.advPct,
        validUntil: quotationForm.validUntil ? new Date(quotationForm.validUntil) : undefined,
        paymentTerms: quotationForm.paymentTerms.trim(),
        cancellationTerms: quotationForm.cancellationTerms.trim(),
        vendorNotes: quotationForm.vendorNotes.trim(),
        termsAndConditions: quotationForm.termsAndConditions.trim(),
        availabilityStatus: quotationForm.availabilityStatus,
      };

      const res = await sendDecoratorQuotation(quotationModalEnquiry._id, payload);
      setSuccessMessage(res.message || 'Quotation sent successfully to customer.');
      setQuotationModalEnquiry(null);
      await fetchEnquiries();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to send decoration quotation.');
    } finally {
      setSubmittingQuotation(false);
    }
  };

  const handleConfirmBooking = async () => {
    if (!confirmTarget) return;
    setActionInProgress(confirmTarget._id);
    setError('');
    setSuccessMessage('');
    try {
      const res = await confirmDecoratorBooking(confirmTarget._id);
      setSuccessMessage(res.message || 'Booking confirmed successfully.');
      setConfirmTarget(null);
      setReviewModalEnquiry(null);
      await fetchEnquiries();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to confirm booking.');
    } finally {
      setActionInProgress('');
    }
  };

  const handleStartProgress = async (enquiry) => {
    setActionInProgress(enquiry._id);
    setError('');
    setSuccessMessage('');
    try {
      const res = await updateDecoratorProgress(enquiry._id, { status: 'in_progress' });
      setSuccessMessage(res.message || 'Decoration setup marked In Progress.');
      await fetchEnquiries();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to update progress.');
    } finally {
      setActionInProgress('');
    }
  };

  const handleCompleteBooking = async () => {
    if (!completeTarget) return;
    setActionInProgress(completeTarget._id);
    setError('');
    setSuccessMessage('');
    try {
      const res = await completeDecoratorBooking(completeTarget._id);
      setSuccessMessage(res.message || 'Booking marked as completed.');
      setCompleteTarget(null);
      await fetchEnquiries();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to mark as completed.');
    } finally {
      setActionInProgress('');
    }
  };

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

  const filterTabs = [
    { key: 'all', label: 'All Requests', count: counts.all },
    { key: 'pending', label: 'Pending Review', count: counts.pending },
    { key: 'quotation_sent', label: 'Quotation Sent', count: counts.quotation_sent },
    { key: 'accepted', label: 'Accepted', count: counts.accepted },
    { key: 'confirmed', label: 'Confirmed', count: counts.confirmed },
    { key: 'completed', label: 'Completed', count: counts.completed },
    { key: 'cancelled', label: 'Cancelled', count: counts.cancelled },
  ];

  return (
    <div className="vendor-decorator-page">
      <header className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">
            <FeatherIcon name="palette" size={13} />
            Vendor Workspace
          </span>
          <h1 className="admin-page-title">Decorator Enquiries &amp; Bookings</h1>
          <p className="admin-page-subtitle">
            Manage customer decoration requests, prepare itemized quotations, and track setup milestones.
          </p>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="admin-btn admin-btn-secondary" onClick={fetchEnquiries} disabled={loading}>
            <FeatherIcon name="refresh-cw" size={15} />
            <span>{loading ? 'Refreshing…' : 'Refresh'}</span>
          </button>
          <Link to="/vendor/services" className="admin-btn admin-btn-primary">
            <FeatherIcon name="briefcase" size={15} />
            <span>Manage Services</span>
          </Link>
        </div>
      </header>

      {/* KPI Summary Strip */}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div>
            <div className="admin-kpi-label">Total Enquiries</div>
            <div className="admin-kpi-value">{loading ? '—' : counts.all}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="message-square" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-amber">
          <div>
            <div className="admin-kpi-label">Pending Action</div>
            <div className="admin-kpi-value">{loading ? '—' : counts.pending}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="clock" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-blue">
          <div>
            <div className="admin-kpi-label">Quotations Sent</div>
            <div className="admin-kpi-value">{loading ? '—' : counts.quotation_sent}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="file-text" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-green">
          <div>
            <div className="admin-kpi-label">Accepted / Confirmed</div>
            <div className="admin-kpi-value">{loading ? '—' : counts.accepted + counts.confirmed + counts.completed}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="check-circle" size={18} /></div>
        </div>
        <div className="admin-kpi-card">
          <div>
            <div className="admin-kpi-label">Confirmed Pipeline</div>
            <div className="admin-kpi-value" style={{ fontSize: '1.25rem' }}>
              {loading ? '—' : formatINR(counts.pipelineValue, '₹0')}
            </div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="credit-card" size={18} /></div>
        </div>
      </div>

      <AdminFeedbackBanner type="error" message={error} onDismiss={() => setError('')} />
      <AdminFeedbackBanner type="success" message={successMessage} onDismiss={() => setSuccessMessage('')} />

      {/* Filter & Search Toolbar */}
      <div className="admin-toolbar">
        <div className="admin-segmented-tabs" role="group" aria-label="Filter decorator enquiries">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`admin-segmented-tab ${statusFilter === tab.key ? 'active' : ''}`}
              onClick={() => setStatusFilter(tab.key)}
            >
              <span>{tab.label}</span>
              <span className="admin-tab-count">{tab.count}</span>
            </button>
          ))}
        </div>

        <div className="admin-toolbar-right">
          <div className="admin-search-input-wrap">
            <FeatherIcon name="search" size={15} />
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder="Search couple, city, venue, or ID…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Content State */}
      {loading ? (
        <AdminLoadingState message="Loading decoration enquiries and booking records…" />
      ) : filteredEnquiries.length === 0 ? (
        <AdminEmptyState
          icon="palette"
          title="No decorator enquiries found"
          description={
            statusFilter === 'all' && !search
              ? 'You have not received any wedding decoration enquiries yet.'
              : 'No enquiries match your current search or status filter.'
          }
          action={
            (statusFilter !== 'all' || search) && (
              <button
                type="button"
                className="admin-btn admin-btn-secondary admin-btn-sm"
                onClick={() => {
                  setStatusFilter('all');
                  setSearch('');
                }}
              >
                Reset Filters
              </button>
            )
          }
        />
      ) : (
        <div className="admin-entity-list">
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
            const qAmounts = getQuotationAmounts(enquiry.quotation);
            const isPending = ['sent', 'pending', 'viewed', 'responded'].includes(enquiry.status);
            const isQuotationSent = ['quotation_sent', 'revision_requested'].includes(enquiry.status);
            const isAccepted = enquiry.status === 'accepted';
            const isConfirmed = ['confirmed', 'advance_paid'].includes(enquiry.status);
            const isInProgress = enquiry.status === 'in_progress';
            const isCompleted = enquiry.status === 'completed';
            const isCancelled = ['cancelled', 'rejected', 'closed'].includes(enquiry.status);

            return (
              <article className="admin-entity-card" key={enquiry._id}>
                <div className="admin-entity-head">
                  <div className="min-w-0">
                    <div className="admin-entity-subline mb-1">
                      <span className="admin-category-pill pill-decorator">
                        {enquiry.decorator?.businessName || 'Wedding Decorator'}
                      </span>
                      <span className="badge bg-light text-dark border font-monospace" title={`Enquiry ID: ${enquiry._id}`}>
                        ID {formatShortId(enquiry._id)}
                      </span>
                      <span className="d-inline-flex align-items-center gap-1">
                        <FeatherIcon name="clock" size={12} />
                        Received {formatDateTime(enquiry.createdAt)}
                      </span>
                    </div>
                    <h2 className="admin-entity-title">{formatText(enquiry.userName)}</h2>
                    <div className="admin-entity-subline">
                      <span className="d-inline-flex align-items-center gap-1">
                        <FeatherIcon name="mail" size={12} />
                        {formatText(enquiry.userEmail)}
                      </span>
                      <span className="d-inline-flex align-items-center gap-1">
                        <FeatherIcon name="phone" size={12} />
                        {formatText(enquiry.userPhone)}
                      </span>
                    </div>
                  </div>

                  <div className="d-flex align-items-center gap-2 flex-wrap flex-shrink-0">
                    <ChatTriggerButton
                      label="Chat with Client"
                      unreadCount={unreadMap[`decoration:${enquiry._id}`] || 0}
                      onClick={() =>
                        setChatTarget({
                          inquiryId: enquiry._id,
                          counterpartName: enquiry.userName || enquiry.user?.name || 'Client',
                        })
                      }
                    />
                    <AdminStatusBadge status={enquiry.status} />
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="admin-meta-grid">
                  <div>
                    <span className="admin-meta-item-label">City &amp; Venue</span>
                    <span className="admin-meta-item-value">
                      {formatText(enquiry.city)}
                      {enquiry.venueName ? ` · ${enquiry.venueName}` : ''}
                    </span>
                  </div>
                  <div>
                    <span className="admin-meta-item-label">Theme / Style</span>
                    <span className="admin-meta-item-value">{formatText(enquiry.style, 'Custom / Contemporary')}</span>
                  </div>
                  <div>
                    <span className="admin-meta-item-label">Client Target Budget</span>
                    <span className="admin-meta-item-value">
                      {enquiry.customBudget ? formatINR(enquiry.customBudget) : formatText(enquiry.budget, 'Custom Quote')}
                    </span>
                  </div>
                  <div>
                    <span className="admin-meta-item-label">Functions</span>
                    <span className="admin-meta-item-value">
                      {schedule.length} Event{schedule.length > 1 ? 's' : ''}
                    </span>
                  </div>
                </div>

                {/* Event Schedule */}
                <div className="admin-section-box">
                  <div className="admin-section-box-title">
                    <FeatherIcon name="calendar" size={14} />
                    Event Schedule &amp; Scope ({schedule.length} Function{schedule.length > 1 ? 's' : ''})
                  </div>
                  <div className="row g-2 mb-2">
                    {schedule.map((item, idx) => (
                      <div className="col-12 col-md-4" key={idx}>
                        <div className="p-2 bg-white border rounded small h-100">
                          <div className="d-flex justify-content-between align-items-start gap-2 fw-bold text-dark">
                            <span>{item.eventType}</span>
                            <span style={{ color: '#493449' }}>{formatDate(item.eventDate, { utc: true })}</span>
                          </div>
                          <div className="text-muted mt-1">
                            {item.guestCount} guests
                            {(item.startTime || item.endTime) && ` · ${item.startTime || ''}${item.endTime ? ` – ${item.endTime}` : ''}`}
                          </div>
                          {item.decorationsRequired?.length > 0 && (
                            <div className="text-secondary mt-1">Decor: {item.decorationsRequired.join(', ')}</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {enquiry.decorationsRequired?.length > 0 && (
                    <div className="admin-tag-list mt-2">
                      {enquiry.decorationsRequired.map((srv) => (
                        <span className="admin-tag-chip" key={srv}>{srv}</span>
                      ))}
                    </div>
                  )}
                </div>

                {enquiry.message && (
                  <div className="admin-callout">
                    <span><strong>Customer Message:</strong> “{enquiry.message}”</span>
                  </div>
                )}

                {/* Quotation Summary */}
                {hasQuotation && (
                  <div className="admin-section-box">
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                      <div className="admin-section-box-title mb-0">
                        <FeatherIcon name="file-text" size={14} />
                        Quotation Summary
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        {enquiry.quotation.validUntil && (
                          <span className="small text-muted">
                            Valid until <strong>{formatDate(enquiry.quotation.validUntil, { utc: true })}</strong>
                          </span>
                        )}
                        <button
                          type="button"
                          className="admin-btn admin-btn-view admin-btn-sm"
                          onClick={() => setReviewModalEnquiry(enquiry)}
                        >
                          <FeatherIcon name="eye" size={13} />
                          <span>Review Quotation</span>
                        </button>
                      </div>
                    </div>

                    <div className="admin-meta-grid cols-3 my-0">
                      <div>
                        <span className="admin-meta-item-label">Grand Total Quote</span>
                        <span className="admin-meta-item-value" style={{ color: '#493449' }}>
                          {formatINR(qAmounts.total)}
                        </span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Advance ({qAmounts.advancePct}%)</span>
                        <span className="admin-meta-item-value">{formatINR(qAmounts.advance)}</span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Remaining Balance</span>
                        <span className="admin-meta-item-value">{formatINR(qAmounts.remaining)}</span>
                      </div>
                    </div>

                    {enquiry.quotation.userRevisionNotes && (
                      <div className="admin-callout admin-callout-warning mt-2 mb-0">
                        <span><strong>Customer Revision Request:</strong> {enquiry.quotation.userRevisionNotes}</span>
                      </div>
                    )}
                  </div>
                )}

                {enquiry.advancePaid && (
                  <div className="mb-2">
                    <AdvancePaymentRecord
                      paid={enquiry.advancePaid}
                      paidAmount={enquiry.advancePaidAmount}
                      paymentReference={enquiry.paymentReference}
                      transactionId={enquiry.razorpayPaymentId}
                      paidAt={enquiry.advancePaidAt}
                      paymentMethod={enquiry.paymentMethod}
                    />
                  </div>
                )}

                {isCancelled && (
                  <div className="admin-callout admin-callout-danger">
                    <span><strong>Cancelled:</strong> {enquiry.cancellationReason || 'No reason specified'}</span>
                  </div>
                )}

                {/* Action Bar */}
                <div className="admin-entity-actions">
                  <div className="d-flex flex-wrap gap-2">
                    {!isCancelled && !isCompleted && (
                      <button
                        type="button"
                        className="admin-btn admin-btn-danger-outline admin-btn-sm"
                        onClick={() => handleOpenCancelModal(enquiry)}
                        disabled={actionInProgress === enquiry._id}
                      >
                        <FeatherIcon name="x-circle" size={14} />
                        <span>Cancel Enquiry</span>
                      </button>
                    )}
                    {hasQuotation && (
                      <button
                        type="button"
                        className="admin-btn admin-btn-view admin-btn-sm"
                        onClick={() => setReviewModalEnquiry(enquiry)}
                      >
                        <FeatherIcon name="eye" size={14} />
                        <span>Open Full Quotation</span>
                      </button>
                    )}
                  </div>

                  <div className="d-flex flex-wrap gap-2">
                    {isPending && (
                      <button
                        type="button"
                        className="admin-btn admin-btn-primary admin-btn-sm"
                        onClick={() => handleOpenQuotationModal(enquiry)}
                      >
                        <FeatherIcon name="file-text" size={14} />
                        <span>Prepare &amp; Send Quotation</span>
                      </button>
                    )}

                    {isQuotationSent && (
                      <button
                        type="button"
                        className="admin-btn admin-btn-edit admin-btn-sm"
                        onClick={() => handleOpenQuotationModal(enquiry)}
                      >
                        <FeatherIcon name="edit" size={14} />
                        <span>Edit / Resend Quotation</span>
                      </button>
                    )}

                    {isAccepted && (
                      <button
                        type="button"
                        className="admin-btn admin-btn-approve admin-btn-sm"
                        onClick={() => setConfirmTarget(enquiry)}
                        disabled={actionInProgress === enquiry._id}
                      >
                        <FeatherIcon name="check-circle" size={14} />
                        <span>{actionInProgress === enquiry._id ? 'Confirming…' : 'Confirm Booking'}</span>
                      </button>
                    )}

                    {isConfirmed && (
                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary admin-btn-sm"
                        onClick={() => handleStartProgress(enquiry)}
                        disabled={actionInProgress === enquiry._id}
                      >
                        <FeatherIcon name="palette" size={14} />
                        <span>{actionInProgress === enquiry._id ? 'Updating…' : 'Start Decor Setup'}</span>
                      </button>
                    )}

                    {(isConfirmed || isInProgress) && (
                      <button
                        type="button"
                        className="admin-btn admin-btn-approve admin-btn-sm"
                        onClick={() => setCompleteTarget(enquiry)}
                        disabled={actionInProgress === enquiry._id}
                      >
                        <FeatherIcon name="check-circle" size={14} />
                        <span>{actionInProgress === enquiry._id ? 'Updating…' : 'Mark Completed'}</span>
                      </button>
                    )}

                    {isCompleted && <AdminStatusBadge status="completed" label="Event Completed" />}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* RESPOND / SEND QUOTATION MODAL */}
      {quotationModalEnquiry && (
        <AdminModal
          title={quotationModalEnquiry.quotation ? 'Edit & Resend Decoration Quotation' : 'Prepare Decoration Quotation'}
          subtitle={`${quotationModalEnquiry.userName} · ${quotationModalEnquiry.city}`}
          size="xl"
          onClose={() => {
            if (!submittingQuotation) setQuotationModalEnquiry(null);
          }}
          footer={
            <>
              <span className="small text-muted me-auto">
                Final Quote: <strong style={{ color: '#493449' }}>{formatINR(calculatedQuotation.grandTotal)}</strong>
              </span>
              <button
                type="button"
                className="admin-btn admin-btn-cancel"
                onClick={() => setQuotationModalEnquiry(null)}
                disabled={submittingQuotation}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="decorator-quotation-form"
                className="admin-btn admin-btn-primary"
                disabled={submittingQuotation || calculatedQuotation.grandTotal <= 0}
              >
                <FeatherIcon name="check-circle" size={14} />
                <span>{submittingQuotation ? 'Sending Quotation…' : 'Send Formal Quotation'}</span>
              </button>
            </>
          }
        >
          <form id="decorator-quotation-form" onSubmit={handleSubmitQuotation}>
            <div className="admin-section-box">
              <div className="admin-section-box-title">
                <FeatherIcon name="user" size={14} />
                Enquiry Summary
              </div>
              <div className="admin-kv-grid small">
                <div>
                  <span className="admin-kv-label">Customer</span>
                  <span className="admin-kv-value">{quotationModalEnquiry.userName} ({quotationModalEnquiry.userEmail})</span>
                </div>
                <div>
                  <span className="admin-kv-label">City / Venue</span>
                  <span className="admin-kv-value">{quotationModalEnquiry.city} · {quotationModalEnquiry.venueName || 'Venue TBD'}</span>
                </div>
                <div>
                  <span className="admin-kv-label">Services Requested</span>
                  <span className="admin-kv-value">{quotationModalEnquiry.decorationsRequired?.join(', ') || 'Full wedding decor'}</span>
                </div>
                <div>
                  <span className="admin-kv-label">Customer Target Budget</span>
                  <span className="admin-kv-value">
                    {quotationModalEnquiry.customBudget ? formatINR(quotationModalEnquiry.customBudget) : quotationModalEnquiry.budget || 'Custom Quote'}
                  </span>
                </div>
              </div>
            </div>

            <div className="admin-section-box">
              <div className="admin-section-box-title">
                <FeatherIcon name="credit-card" size={14} />
                Decoration Pricing &amp; Totals
              </div>
              <div className="row g-3 mb-3">
                <div className="col-12 col-md-4">
                  <label className="form-label small fw-semibold">Package Name (Optional)</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={quotationForm.selectedPackage}
                    onChange={(e) => setQuotationForm({ ...quotationForm, selectedPackage: e.target.value })}
                    placeholder="e.g. Royal Floral Package"
                  />
                </div>
                <div className="col-12 col-md-4">
                  <label className="form-label small fw-semibold">Pricing Type</label>
                  <select
                    className="form-select form-select-sm"
                    value={quotationForm.pricingType}
                    onChange={(e) => setQuotationForm({ ...quotationForm, pricingType: e.target.value })}
                  >
                    <option value="Custom Quote">Custom Quote</option>
                    <option value="Decoration Package">Decoration Package</option>
                    <option value="Per Event">Per Event</option>
                  </select>
                </div>
                <div className="col-12 col-md-4">
                  <label className="form-label small fw-semibold">Base Decoration Fee (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    className="form-control form-control-sm"
                    value={quotationForm.baseDecorationPrice}
                    onChange={(e) => setQuotationForm({ ...quotationForm, baseDecorationPrice: e.target.value })}
                    placeholder="e.g. 50000"
                    required
                  />
                </div>
                <div className="col-12 col-md-4">
                  <label className="form-label small fw-semibold">GST / Taxes (%)</label>
                  <select
                    className="form-select form-select-sm"
                    value={quotationForm.taxPercentage}
                    onChange={(e) => setQuotationForm({ ...quotationForm, taxPercentage: e.target.value })}
                  >
                    <option value="0">0% (Exempt)</option>
                    <option value="5">5% GST</option>
                    <option value="12">12% GST</option>
                    <option value="18">18% GST (Standard)</option>
                    <option value="28">28% GST (Luxury)</option>
                  </select>
                  <small className="text-muted">Calculated GST: {formatINR(calculatedQuotation.tax)}</small>
                </div>
                <div className="col-12 col-md-4">
                  <label className="form-label small fw-semibold">Special Discount (%)</label>
                  <select
                    className="form-select form-select-sm"
                    value={quotationForm.discountPercentage}
                    onChange={(e) => setQuotationForm({ ...quotationForm, discountPercentage: e.target.value })}
                  >
                    {[0, 5, 10, 15, 20, 25, 30].map((rate) => (
                      <option key={rate} value={rate}>{rate}%{rate === 0 ? ' (None)' : ' Discount'}</option>
                    ))}
                  </select>
                </div>
                <div className="col-12 col-md-4">
                  <label className="form-label small fw-semibold">Advance Required (%)</label>
                  <div className="input-group input-group-sm">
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
                <div className="col-12 col-md-4">
                  <label className="form-label small fw-semibold">Quotation Valid Until *</label>
                  <input
                    type="date"
                    className="form-control form-control-sm"
                    value={quotationForm.validUntil}
                    onChange={(e) => setQuotationForm({ ...quotationForm, validUntil: e.target.value })}
                    required
                  />
                </div>
                <div className="col-12 col-md-8">
                  <label className="form-label small fw-semibold">Availability Status *</label>
                  <select
                    className="form-select form-select-sm"
                    value={quotationForm.availabilityStatus}
                    onChange={(e) => setQuotationForm({ ...quotationForm, availabilityStatus: e.target.value })}
                    required
                  >
                    <option value="available">Confirmed Available for Requested Dates</option>
                    <option value="not_available">Unavailable on Requested Dates</option>
                    <option value="need_more_details">Need Further Clarifications / Site Visit</option>
                  </select>
                </div>
              </div>

              <div className="p-3 rounded border bg-white small">
                <div className="d-flex justify-content-between mb-1">
                  <span className="text-muted">Setup Fee:</span>
                  <strong>{formatINR(calculatedQuotation.subtotal)}</strong>
                </div>
                {calculatedQuotation.tax > 0 && (
                  <div className="d-flex justify-content-between mb-1">
                    <span className="text-muted">GST ({calculatedQuotation.taxPercentage}%):</span>
                    <strong>+{formatINR(calculatedQuotation.tax)}</strong>
                  </div>
                )}
                {calculatedQuotation.discount > 0 && (
                  <div className="d-flex justify-content-between mb-1 text-danger">
                    <span>Discount ({calculatedQuotation.discountPercentage}%):</span>
                    <strong>-{formatINR(calculatedQuotation.discount)}</strong>
                  </div>
                )}
                <hr className="my-2" />
                <div className="d-flex justify-content-between align-items-center">
                  <strong className="text-dark">Final Payable Amount:</strong>
                  <strong className="fs-6" style={{ color: '#493449' }}>{formatINR(calculatedQuotation.finalPayable)}</strong>
                </div>
                <div className="d-flex justify-content-between text-muted mt-1">
                  <span>Advance ({calculatedQuotation.advPct}%): <strong>{formatINR(calculatedQuotation.advanceAmount)}</strong></span>
                  <span>Remaining: <strong>{formatINR(calculatedQuotation.remainingAmount)}</strong></span>
                </div>
              </div>
            </div>

            <div className="admin-section-box mb-0">
              <div className="admin-section-box-title">
                <FeatherIcon name="file-text" size={14} />
                Terms &amp; Notes
              </div>
              <div className="d-flex flex-column gap-2">
                <div>
                  <label className="form-label small fw-semibold mb-1">Payment Terms</label>
                  <textarea
                    className="form-control form-control-sm"
                    rows="2"
                    value={quotationForm.paymentTerms}
                    onChange={(e) => setQuotationForm({ ...quotationForm, paymentTerms: e.target.value })}
                  />
                </div>
                <div>
                  <label className="form-label small fw-semibold mb-1">Cancellation Policy &amp; Rules</label>
                  <textarea
                    className="form-control form-control-sm"
                    rows="2"
                    value={quotationForm.cancellationTerms}
                    onChange={(e) => setQuotationForm({ ...quotationForm, cancellationTerms: e.target.value })}
                  />
                </div>
                <div>
                  <label className="form-label small fw-semibold mb-1">Execution Requirements &amp; Terms</label>
                  <textarea
                    className="form-control form-control-sm"
                    rows="2"
                    value={quotationForm.termsAndConditions}
                    onChange={(e) => setQuotationForm({ ...quotationForm, termsAndConditions: e.target.value })}
                  />
                </div>
                <div>
                  <label className="form-label small fw-semibold mb-1">Vendor Message / Notes (Optional)</label>
                  <textarea
                    className="form-control form-control-sm"
                    rows="2"
                    value={quotationForm.vendorNotes}
                    onChange={(e) => setQuotationForm({ ...quotationForm, vendorNotes: e.target.value })}
                  />
                </div>
              </div>
            </div>
          </form>
        </AdminModal>
      )}

      {/* REVIEW QUOTATION MODAL */}
      {reviewModalEnquiry && reviewModalEnquiry.quotation && (() => {
        const q = reviewModalEnquiry.quotation;
        const amounts = getQuotationAmounts(q);
        const canEdit = ['sent', 'pending', 'viewed', 'responded', 'quotation_sent', 'revision_requested'].includes(
          reviewModalEnquiry.status
        );
        const canConfirm = reviewModalEnquiry.status === 'accepted';
        return (
          <AdminModal
            title="Formal Quotation Review"
            subtitle={`${reviewModalEnquiry.decorator?.businessName || 'Decoration Studio'} · ${reviewModalEnquiry.userName} (${reviewModalEnquiry.city})`}
            size="lg"
            onClose={() => setReviewModalEnquiry(null)}
            footer={
              <>
                <span className="small text-muted me-auto">
                  Total Quote: <strong style={{ color: '#493449' }}>{formatINR(amounts.total)}</strong>
                </span>
                <button type="button" className="admin-btn admin-btn-cancel" onClick={() => setReviewModalEnquiry(null)}>
                  Close
                </button>
                {canEdit && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-edit"
                    onClick={() => handleOpenQuotationModal(reviewModalEnquiry)}
                  >
                    <FeatherIcon name="edit" size={14} />
                    <span>Edit Quotation</span>
                  </button>
                )}
                {canConfirm && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-approve"
                    onClick={() => setConfirmTarget(reviewModalEnquiry)}
                    disabled={actionInProgress === reviewModalEnquiry._id}
                  >
                    <FeatherIcon name="check-circle" size={14} />
                    <span>{actionInProgress === reviewModalEnquiry._id ? 'Confirming…' : 'Confirm Booking'}</span>
                  </button>
                )}
              </>
            }
          >
            <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
              <AdminStatusBadge status={reviewModalEnquiry.status} />
              <span className="small text-muted">
                Valid until: <strong>{q.validUntil ? formatDate(q.validUntil, { utc: true }) : 'Standard'}</strong>
              </span>
            </div>

            <div className="admin-section-box">
              <div className="admin-section-box-title">
                <FeatherIcon name="credit-card" size={14} />
                Financial Summary
              </div>
              <div className="admin-kv-grid small">
                <div>
                  <span className="admin-kv-label">Package / Model</span>
                  <span className="admin-kv-value">{q.selectedPackage || 'Custom Quote'} ({q.pricingType || 'Custom Quote'})</span>
                </div>
                <div>
                  <span className="admin-kv-label">Base Setup Price</span>
                  <span className="admin-kv-value">{formatINR(q.baseDecorationPrice)}</span>
                </div>
                <div>
                  <span className="admin-kv-label">Functions Total</span>
                  <span className="admin-kv-value">{formatINR(q.perEventTotal)}</span>
                </div>
                <div>
                  <span className="admin-kv-label">Additional Charges</span>
                  <span className="admin-kv-value">{formatINR(q.additionalServiceCharges)}</span>
                </div>
                <div>
                  <span className="admin-kv-label">GST / Tax</span>
                  <span className="admin-kv-value">{formatINR(q.tax)}</span>
                </div>
                <div>
                  <span className="admin-kv-label">Discount ({Number(q.discountPercentage || 0)}%)</span>
                  <span className="admin-kv-value text-danger">-{formatINR(q.discount)}</span>
                </div>
                <div>
                  <span className="admin-kv-label">Final Payable Amount</span>
                  <span className="admin-kv-value" style={{ color: '#493449' }}>{formatINR(amounts.total)}</span>
                </div>
                <div>
                  <span className="admin-kv-label">Advance ({amounts.advancePct}%) / Balance</span>
                  <span className="admin-kv-value">{formatINR(amounts.advance)} / {formatINR(amounts.remaining)}</span>
                </div>
              </div>
            </div>

            {q.eventsBreakdown?.length > 0 && (
              <div className="admin-section-box">
                <div className="admin-section-box-title">
                  <FeatherIcon name="calendar" size={14} />
                  Function Breakdown ({q.eventsBreakdown.length})
                </div>
                <div className="table-responsive">
                  <table className="table table-sm mb-0">
                    <thead>
                      <tr>
                        <th>Function</th>
                        <th>Date</th>
                        <th>Guests</th>
                        <th className="text-end">Charge</th>
                      </tr>
                    </thead>
                    <tbody>
                      {q.eventsBreakdown.map((ev, idx) => (
                        <tr key={idx}>
                          <td className="fw-semibold">{ev.eventType}</td>
                          <td className="text-muted">{formatDate(ev.eventDate, { utc: true })}</td>
                          <td>{ev.guestCount}</td>
                          <td className="text-end fw-bold">{formatINR(ev.charge)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="admin-section-box mb-0 small d-flex flex-column gap-2">
              <div><strong>Payment Terms:</strong> {formatText(q.paymentTerms, 'Not specified')}</div>
              <div><strong>Cancellation Policy:</strong> {formatText(q.cancellationTerms, 'Not specified')}</div>
              <div><strong>Vendor Notes:</strong> {formatText(q.vendorNotes, 'No extra notes added.')}</div>
              <div><strong>Terms &amp; Conditions:</strong> {formatText(q.termsAndConditions, 'Standard terms apply.')}</div>
              {q.userRevisionNotes && (
                <div className="admin-callout admin-callout-warning mb-0">
                  <span><strong>Customer Revision Notes:</strong> {q.userRevisionNotes}</span>
                </div>
              )}
            </div>
          </AdminModal>
        );
      })()}

      {/* CONFIRM BOOKING MODAL */}
      {confirmTarget && (
        <AdminModal
          title="Confirm Decoration Booking"
          subtitle={confirmTarget.userName}
          onClose={() => {
            if (!actionInProgress) setConfirmTarget(null);
          }}
          footer={
            <>
              <button
                type="button"
                className="admin-btn admin-btn-cancel"
                disabled={Boolean(actionInProgress)}
                onClick={() => setConfirmTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-approve"
                disabled={Boolean(actionInProgress)}
                onClick={handleConfirmBooking}
              >
                <FeatherIcon name="check-circle" size={14} />
                <span>{actionInProgress ? 'Confirming…' : 'Confirm Booking'}</span>
              </button>
            </>
          }
        >
          <p className="small text-dark mb-0">
            Confirm the decoration booking for <strong>{confirmTarget.userName}</strong>? The customer will be notified.
          </p>
        </AdminModal>
      )}

      {/* MARK COMPLETED MODAL */}
      {completeTarget && (
        <AdminModal
          title="Mark Event Completed"
          subtitle={completeTarget.userName}
          onClose={() => {
            if (!actionInProgress) setCompleteTarget(null);
          }}
          footer={
            <>
              <button
                type="button"
                className="admin-btn admin-btn-cancel"
                disabled={Boolean(actionInProgress)}
                onClick={() => setCompleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-approve"
                disabled={Boolean(actionInProgress)}
                onClick={handleCompleteBooking}
              >
                <FeatherIcon name="check-circle" size={14} />
                <span>{actionInProgress ? 'Updating…' : 'Mark Completed'}</span>
              </button>
            </>
          }
        >
          <p className="small text-dark mb-0">
            Mark decoration services for <strong>{completeTarget.userName}</strong> as completed?
          </p>
        </AdminModal>
      )}

      {/* CANCELLATION REASON MODAL */}
      {cancellationEnquiry && (
        <AdminModal
          title="Cancel Decoration Enquiry"
          subtitle={`Enquiry from ${cancellationEnquiry.userName}`}
          tone="danger"
          onClose={() => {
            if (!submittingCancel) setCancellationEnquiry(null);
          }}
          footer={
            <>
              <button
                type="button"
                className="admin-btn admin-btn-cancel"
                onClick={() => setCancellationEnquiry(null)}
                disabled={submittingCancel}
              >
                Keep Enquiry
              </button>
              <button
                type="submit"
                form="decorator-cancel-form"
                className="admin-btn admin-btn-danger"
                disabled={submittingCancel}
              >
                <FeatherIcon name="x-circle" size={14} />
                <span>{submittingCancel ? 'Cancelling…' : 'Confirm Cancellation'}</span>
              </button>
            </>
          }
        >
          <form id="decorator-cancel-form" onSubmit={handleConfirmCancel}>
            <p className="text-muted small mb-3">
              Are you sure you want to cancel the enquiry from <strong>{cancellationEnquiry.userName}</strong>? The customer will be notified with your reason.
            </p>
            <label className="form-label small fw-semibold" htmlFor="dec-cancel-reason">
              Cancellation Reason *
            </label>
            <textarea
              id="dec-cancel-reason"
              className="form-control form-control-sm"
              rows="3"
              value={cancellationReason}
              onChange={(e) => setCancellationReason(e.target.value)}
              placeholder="e.g. Schedule already committed to another wedding on this date."
              required
            />
          </form>
        </AdminModal>
      )}

      <InquiryChatDrawer
        isOpen={Boolean(chatTarget)}
        onClose={() => setChatTarget(null)}
        serviceType="decoration"
        inquiryId={chatTarget?.inquiryId}
        counterpartName={chatTarget?.counterpartName}
        viewerRole="vendor"
        onMessagesRead={(type, id) =>
          setUnreadMap((prev) => {
            const key = `${type}:${id}`;
            if (!prev[key]) return prev;
            return { ...prev, [key]: 0 };
          })
        }
      />
    </div>
  );
}
