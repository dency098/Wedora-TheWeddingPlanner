import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getVendorVenues } from '../services/venueService';
import AdvancePaymentRecord from '../components/AdvancePaymentRecord';
import {
  createTestVenueEnquiry,
  getVendorVenueEnquiries,
  respondVenueEnquiry,
  respondVenueVisit,
  sendVenueQuotation,
} from '../services/venueEnquiryService';
import { getChatUnreadCounts } from '../services/chatService';
import ChatTriggerButton from '../components/ChatTriggerButton';
import InquiryChatDrawer from '../components/InquiryChatDrawer';
import FeatherIcon from '../components/adminkit/FeatherIcon';
import AdminStatusBadge from '../components/admin/AdminStatusBadge';
import {
  AdminEmptyState,
  AdminFeedbackBanner,
  AdminLoadingState,
  AdminModal,
} from '../components/admin/AdminPageStates';
import {
  formatDate,
  formatINR,
  formatShortId,
  formatText,
} from '../components/admin/adminFormatters';

const dateInputValue = (value) => (value ? new Date(value).toISOString().slice(0, 10) : '');

const STATUS_TABS = [
  { key: 'all', label: 'All Requests' },
  { key: 'pending', label: 'Pending / Visits' },
  { key: 'quotation_sent', label: 'Quotation Sent' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'completed', label: 'Completed' },
];

export default function VendorBookingsPage() {
  const [enquiries, setEnquiries] = useState([]);
  const [vendorVenues, setVendorVenues] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState('');

  const [visitResponseEnquiry, setVisitResponseEnquiry] = useState(null);
  const [visitResponseForm, setVisitResponseForm] = useState({
    action: 'proposed',
    proposedDate: '',
    proposedTime: '',
    vendorMessage: '',
  });
  const [chatTarget, setChatTarget] = useState(null);
  const [unreadCounts, setUnreadCounts] = useState({});

  // Unified Availability Confirmation + Quotation Builder Modal State
  const [quotingEnquiry, setQuotingEnquiry] = useState(null);
  const [availabilityMode, setAvailabilityMode] = useState('available');
  const [availabilityConfirmed, setAvailabilityConfirmed] = useState(true);
  const [unavailableReason, setUnavailableReason] = useState('');
  const [alternativeDate, setAlternativeDate] = useState('');
  const [quoteForm, setQuoteForm] = useState({
    baseVenuePrice: 0,
    eventsBreakdown: [],
    additionalCustomizationCharges: 0,
    gstPercentage: 18,
    advancePercentage: 30,
    discountPercentage: 0,
    validUntil: '',
    paymentTerms: '30% Advance on confirmation, balance 7 days before event.',
    cancellationTerms: '',
    vendorNotes: '',
    termsAndConditions: '',
  });

  const summary = useMemo(() => {
    return enquiries.reduce(
      (counts, enquiry) => {
        counts.total += 1;
        if (['pending', 'booking_requested', 'visit_requested', 'visit_scheduled', 'visit_completed'].includes(enquiry.status)) {
          counts.pending += 1;
        }
        if (['accepted', 'confirmed', 'booking_confirmed', 'advance_paid'].includes(enquiry.status)) {
          counts.confirmed += 1;
        }
        if (enquiry.status === 'completed') counts.completed += 1;
        return counts;
      },
      { total: 0, pending: 0, confirmed: 0, completed: 0 }
    );
  }, [enquiries]);

  const filteredEnquiries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enquiries.filter((item) => {
      if (statusFilter === 'pending') {
        if (!['pending', 'booking_requested', 'visit_requested', 'visit_scheduled', 'visit_completed'].includes(item.status)) {
          return false;
        }
      } else if (statusFilter === 'quotation_sent') {
        if (!['quotation_sent', 'revision_requested'].includes(item.status)) return false;
      } else if (statusFilter === 'confirmed') {
        if (!['accepted', 'confirmed', 'booking_confirmed', 'advance_paid'].includes(item.status)) return false;
      } else if (statusFilter === 'completed') {
        if (item.status !== 'completed') return false;
      }

      if (!q) return true;
      return (
        String(item._id || '').toLowerCase().includes(q) ||
        item.userName?.toLowerCase().includes(q) ||
        item.user?.name?.toLowerCase().includes(q) ||
        item.userEmail?.toLowerCase().includes(q) ||
        item.venueName?.toLowerCase().includes(q) ||
        item.venue?.venueName?.toLowerCase().includes(q) ||
        item.city?.toLowerCase().includes(q)
      );
    });
  }, [enquiries, statusFilter, search]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [enqData, venueList, unread] = await Promise.all([
        getVendorVenueEnquiries(),
        getVendorVenues().catch(() => []),
        getChatUnreadCounts('venue').catch(() => ({ counts: {} })),
      ]);
      setEnquiries(enqData || []);
      setVendorVenues(venueList || []);
      setUnreadCounts(unread?.counts || {});
    } catch (apiError) {
      setError(apiError.response?.data?.message || apiError.message || 'Could not load your venue enquiries. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      getVendorVenueEnquiries(),
      getVendorVenues().catch(() => []),
      getChatUnreadCounts('venue').catch(() => ({ counts: {} })),
    ])
      .then(([enqData, venueList, unread]) => {
        if (!active) return;
        setEnquiries(enqData || []);
        setVendorVenues(venueList || []);
        setUnreadCounts(unread?.counts || {});
      })
      .catch((apiError) => {
        if (active) {
          setError(apiError.response?.data?.message || apiError.message || 'Could not load your venue enquiries. Please try again.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreateTestEnquiry = async () => {
    if (!vendorVenues || vendorVenues.length === 0) {
      setError('You need at least one active Venue listing to generate a test enquiry. Please add a Venue service first.');
      return;
    }

    setWorking('test-enquiry');
    setError('');
    setNotice('');

    try {
      await createTestVenueEnquiry(vendorVenues[0]._id);
      setNotice('Test venue enquiry created successfully. Review it in the list below.');
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to create test venue enquiry.');
    } finally {
      setWorking('');
    }
  };

  const handleVisitResponse = async (event) => {
    event.preventDefault();
    if (!visitResponseEnquiry) return;
    setWorking(`visit-${visitResponseEnquiry._id}`);
    setError('');
    setNotice('');
    try {
      await respondVenueVisit(visitResponseEnquiry._id, visitResponseForm);
      setNotice(
        visitResponseForm.action === 'proposed'
          ? 'Alternative venue visit time proposed.'
          : `Venue visit ${visitResponseForm.action}.`
      );
      setVisitResponseEnquiry(null);
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not update the venue visit request.');
    } finally {
      setWorking('');
    }
  };

  const openQuotationModal = (enquiry) => {
    const schedule = enquiry.eventSchedule?.length
      ? enquiry.eventSchedule
      : [
          {
            dayNumber: 1,
            eventType: enquiry.eventType || 'Wedding',
            eventDate: enquiry.eventDate,
            timeSlot: enquiry.timeSlot || 'Full Day',
            guestCount: enquiry.guestCount || 100,
          },
        ];

    const initialBreakdown = schedule.map((item, idx) => ({
      dayNumber: item.dayNumber || idx + 1,
      eventType: item.eventType || 'Wedding Function',
      eventDate: item.eventDate ? new Date(item.eventDate).toISOString().slice(0, 10) : '',
      timeSlot: item.timeSlot || 'Full Day',
      guestCount: item.guestCount || 100,
      charge: item.charge !== undefined ? item.charge : 0,
      notes: item.notes || '',
    }));

    const basePrice = enquiry.quotation?.baseVenuePrice || enquiry.venue?.baseRentalAmount || enquiry.venue?.startingPrice || 500000;
    const defaultValid = new Date();
    defaultValid.setDate(defaultValid.getDate() + 14);

    setQuotingEnquiry(enquiry);
    setAvailabilityMode('available');
    setAvailabilityConfirmed(true);
    setUnavailableReason('');
    setAlternativeDate('');
    setQuoteForm({
      quotationNumber: enquiry.quotation?.quotationNumber || `QTN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      quotationDate: enquiry.quotation?.quotationDate
        ? new Date(enquiry.quotation.quotationDate).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10),
      validUntil: enquiry.quotation?.validUntil
        ? new Date(enquiry.quotation.validUntil).toISOString().slice(0, 10)
        : defaultValid.toISOString().slice(0, 10),
      baseVenuePrice: Number(basePrice),
      eventsBreakdown: initialBreakdown,
      additionalCustomizationCharges: enquiry.quotation?.additionalCustomizationCharges || enquiry.quotation?.additionalServiceCharges || 0,
      gstPercentage: enquiry.quotation?.gstPercentage !== undefined ? enquiry.quotation.gstPercentage : (enquiry.venue?.gstApplicable?.percentage ?? 18),
      advancePercentage: enquiry.quotation?.advancePercentage !== undefined ? enquiry.quotation.advancePercentage : 30,
      discountPercentage: enquiry.quotation?.discountPercentage || 0,
      paymentTerms: enquiry.quotation?.paymentTerms || '30% Advance + ₹1,00,000 security surplus deposit due at booking confirmation. Balance payable 7 days prior to event date. Security deposit is 100% refundable within 48 hours post-event inspection.',
      cancellationTerms: enquiry.quotation?.cancellationTerms || '100% refund of advance if cancelled 60+ days before event. 50% refund between 30-60 days. Non-refundable within 30 days of event date.',
      vendorNotes: enquiry.quotation?.vendorNotes || '',
      termsAndConditions: enquiry.quotation?.termsAndConditions || 'Sound permits allowed up to designated timings. Standard security guidelines apply.',
    });
  };

  const handleBreakdownChange = (index, field, value) => {
    const updated = quoteForm.eventsBreakdown.map((item, i) => {
      if (i === index) return { ...item, [field]: value };
      return item;
    });
    setQuoteForm((prev) => ({ ...prev, eventsBreakdown: updated }));
  };

  const calculateSmartPricing = () => {
    const base = Number(quoteForm.baseVenuePrice || 0);
    const eventCharges = (quoteForm.eventsBreakdown || []).reduce((sum, item) => sum + Number(item.charge || 0), 0);
    const additional = Number(quoteForm.additionalCustomizationCharges || 0);
    const subtotal = base + eventCharges + additional;

    const gstPct = Number(quoteForm.gstPercentage || 18);
    const gstAmount = Math.round(subtotal * (gstPct / 100));
    const grandTotal = subtotal + gstAmount;

    const discPct = Number(quoteForm.discountPercentage || 0);
    const discountAmount = Math.round(grandTotal * (discPct / 100));
    const finalPayable = Math.max(0, grandTotal - discountAmount);

    const advPct = Number(quoteForm.advancePercentage || 30);
    const advanceAmount = Math.round(finalPayable * (advPct / 100));

    const securityDeposit = base + 100000;
    const totalPayableAtBooking = advanceAmount + securityDeposit;
    const remainingBalance = Math.max(0, finalPayable - advanceAmount);

    return {
      subtotal,
      gstAmount,
      grandTotal,
      discountAmount,
      finalPayable,
      advanceAmount,
      securityDeposit,
      totalPayableAtBooking,
      remainingBalance,
    };
  };

  const handleSendQuotationSubmit = async (e) => {
    e.preventDefault();
    if (!quotingEnquiry) return;

    setWorking(`quote-${quotingEnquiry._id}`);
    setError('');
    setNotice('');

    try {
      if (availabilityMode === 'not_available') {
        const schedule = quotingEnquiry.eventSchedule?.length
          ? quotingEnquiry.eventSchedule
          : [{ eventType: quotingEnquiry.eventType, eventDate: quotingEnquiry.eventDate }];
        await respondVenueEnquiry(quotingEnquiry._id, {
          eventAvailabilities: schedule.map((item, eventIndex) => ({
            eventIndex,
            eventDate: dateInputValue(item.eventDate),
            status: 'not_available',
            reason: unavailableReason.trim() || 'Requested date is unavailable.',
            ...(eventIndex === 0 && alternativeDate ? { alternativeDate } : {}),
          })),
          estimatedPrice: 0,
          vendorMessage: quoteForm.vendorNotes || unavailableReason.trim() || 'Requested dates are unavailable.',
          edit: Boolean(quotingEnquiry.response?.eventAvailabilities?.length),
        });
        setNotice('Availability decline response sent to the customer.');
        setQuotingEnquiry(null);
        await refresh();
        return;
      }

      if (!availabilityConfirmed) {
        setError('Please confirm that the requested date(s) and venue are available before submitting the quotation.');
        setWorking('');
        return;
      }

      const computed = calculateSmartPricing();
      await sendVenueQuotation(quotingEnquiry._id, {
        customQuotationNumber: quoteForm.quotationNumber,
        quotationNumber: quoteForm.quotationNumber,
        baseVenuePrice: Number(quoteForm.baseVenuePrice),
        eventsBreakdown: quoteForm.eventsBreakdown,
        additionalCustomizationCharges: Number(quoteForm.additionalCustomizationCharges),
        additionalServiceCharges: Number(quoteForm.additionalCustomizationCharges),
        gstPercentage: Number(quoteForm.gstPercentage),
        tax: computed.gstAmount,
        advancePercentage: Number(quoteForm.advancePercentage),
        discountPercentage: Number(quoteForm.discountPercentage),
        discount: computed.discountAmount,
        securityDeposit: computed.securityDeposit,
        totalPayableAtBooking: computed.totalPayableAtBooking,
        grandTotalAmount: computed.grandTotal,
        finalPayableAmount: computed.finalPayable,
        validUntil: quoteForm.validUntil,
        paymentTerms: quoteForm.paymentTerms,
        cancellationTerms: quoteForm.cancellationTerms,
        vendorNotes: quoteForm.vendorNotes,
        termsAndConditions: quoteForm.termsAndConditions,
        availabilityConfirmed: true,
        revise: Boolean(quotingEnquiry.quotation),
      });
      setNotice('Availability confirmed and formal quotation sent to the customer.');
      setQuotingEnquiry(null);
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to submit response with quotation.');
    } finally {
      setWorking('');
    }
  };

  return (
    <main className="venue-management-page vendor-bookings-page">
      <header className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">
            <FeatherIcon name="map-pin" size={13} />
            Vendor Workspace
          </span>
          <h1 className="admin-page-title">Venue Enquiries &amp; Bookings</h1>
          <p className="admin-page-subtitle">
            Review couple enquiries, confirm site visits, and issue itemized venue quotations.
          </p>
        </div>
        <div className="admin-page-actions">
          <button
            type="button"
            className="admin-btn admin-btn-approve"
            disabled={working === 'test-enquiry'}
            onClick={handleCreateTestEnquiry}
          >
            <FeatherIcon name="plus" size={14} />
            <span>{working === 'test-enquiry' ? 'Generating…' : 'Send Test Venue Enquiry'}</span>
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={refresh}
            disabled={loading}
          >
            <FeatherIcon name="refresh-cw" size={14} />
            <span>Refresh</span>
          </button>
          <Link className="admin-btn admin-btn-secondary" to="/vendor/services">
            <FeatherIcon name="briefcase" size={14} />
            <span>Manage Services</span>
          </Link>
        </div>
      </header>

      <AdminFeedbackBanner type="success" message={notice} onDismiss={() => setNotice('')} />
      <AdminFeedbackBanner type="error" message={error} onDismiss={() => setError('')} />

      {/* Summary KPIs */}
      <div className="admin-kpi-grid cols-4">
        <div className="admin-kpi-card">
          <div>
            <div className="admin-kpi-label">Total Requests</div>
            <div className="admin-kpi-value">{loading ? '—' : summary.total}</div>
            <div className="admin-kpi-meta">Venue bookings &amp; enquiries</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="message-square" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-amber">
          <div>
            <div className="admin-kpi-label">Pending / Visits</div>
            <div className="admin-kpi-value">{loading ? '—' : summary.pending}</div>
            <div className="admin-kpi-meta">Awaiting action or visit</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="clock" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-green">
          <div>
            <div className="admin-kpi-label">Confirmed</div>
            <div className="admin-kpi-value">{loading ? '—' : summary.confirmed}</div>
            <div className="admin-kpi-meta">Accepted &amp; advance paid</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="check-circle" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-blue">
          <div>
            <div className="admin-kpi-label">Completed</div>
            <div className="admin-kpi-value">{loading ? '—' : summary.completed}</div>
            <div className="admin-kpi-meta">Finished events</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="award" size={18} /></div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="admin-toolbar">
        <div className="admin-segmented-tabs" role="group" aria-label="Filter venue enquiries">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`admin-segmented-tab ${statusFilter === tab.key ? 'active' : ''}`}
              onClick={() => setStatusFilter(tab.key)}
            >
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="admin-toolbar-right">
          <div className="admin-search-input-wrap">
            <FeatherIcon name="search" size={15} />
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder="Search couple, venue, city, or ID…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {loading && <AdminLoadingState message="Loading venue bookings and enquiries…" />}

      {!loading && !error && filteredEnquiries.length === 0 && (
        <AdminEmptyState
          icon="map-pin"
          title="No venue enquiries found"
          description={
            search || statusFilter !== 'all'
              ? 'Try clearing your search or status filter.'
              : 'Incoming couple enquiries for your venues will appear here, or you can generate a test enquiry above.'
          }
          action={
            enquiries.length === 0 && (
              <button
                type="button"
                className="admin-btn admin-btn-primary admin-btn-sm"
                onClick={handleCreateTestEnquiry}
              >
                <FeatherIcon name="plus" size={14} />
                <span>Generate Test Enquiry</span>
              </button>
            )
          }
        />
      )}

      {!loading && filteredEnquiries.length > 0 && (
        <div className="admin-entity-list">
          {filteredEnquiries.map((enquiry) => {
            const schedule =
              enquiry.eventSchedule && enquiry.eventSchedule.length > 0
                ? enquiry.eventSchedule
                : [
                    {
                      eventType: enquiry.eventType,
                      eventDate: enquiry.eventDate,
                      guestCount: enquiry.guestCount,
                      city: enquiry.city,
                    },
                  ];

            const q = enquiry.quotation;
            const bookingAmount =
              q?.finalPayableAmountAfterDiscount ??
              q?.totalEstimatedAmount ??
              q?.estimatedTotal ??
              enquiry.response?.estimatedPrice ??
              enquiry.estimatedPrice;

            return (
              <article
                className="admin-entity-card"
                key={enquiry._id}
                data-test-enquiry={enquiry.isTest ? 'true' : undefined}
              >
                <div className="admin-entity-head">
                  <div className="min-w-0">
                    <div className="admin-entity-subline mb-1">
                      <span className="admin-category-pill pill-venue">
                        {enquiry.isBookingRecord ? 'Venue Booking' : 'Venue Enquiry'} · {schedule.length} function{schedule.length > 1 ? 's' : ''}
                      </span>
                      <span className="badge bg-light text-dark border font-monospace" title={`Record ID: ${enquiry._id}`}>
                        ID {formatShortId(enquiry._id)}
                      </span>
                      {enquiry.isTest && <span className="admin-tag-chip">Test Enquiry</span>}
                    </div>
                    <h2 className="admin-entity-title">{formatText(enquiry.userName || enquiry.user?.name, 'Customer')}</h2>
                    <div className="admin-entity-subline">
                      <span className="d-inline-flex align-items-center gap-1">
                        <FeatherIcon name="mail" size={12} />
                        {formatText(enquiry.userEmail || enquiry.user?.email)}
                      </span>
                      <span className="d-inline-flex align-items-center gap-1">
                        <FeatherIcon name="phone" size={12} />
                        {formatText(enquiry.userPhone || enquiry.user?.phone)}
                      </span>
                    </div>
                  </div>

                  <div className="d-flex align-items-center gap-2 flex-wrap flex-shrink-0">
                    <ChatTriggerButton
                      label="Chat with Client"
                      unreadCount={unreadCounts[`venue:${enquiry._id}`] || 0}
                      onClick={() =>
                        setChatTarget({
                          serviceType: 'venue',
                          inquiryId: enquiry._id,
                          counterpartName: enquiry.userName || enquiry.user?.name || 'Client',
                        })
                      }
                    />
                    <AdminStatusBadge status={enquiry.status} />
                    {q?.quotationStatus && (
                      <AdminStatusBadge status={q.quotationStatus} label={`Quote: ${q.quotationStatus.replaceAll('_', ' ')}`} />
                    )}
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="admin-meta-grid">
                  <div>
                    <span className="admin-meta-item-label">Requested Venue</span>
                    <span className="admin-meta-item-value">
                      {formatText(enquiry.venueName || enquiry.venue?.venueName)}
                    </span>
                  </div>
                  <div>
                    <span className="admin-meta-item-label">City / Location</span>
                    <span className="admin-meta-item-value">{formatText(enquiry.city)}</span>
                  </div>
                  <div>
                    <span className="admin-meta-item-label">Client Budget</span>
                    <span className="admin-meta-item-value">{formatText(enquiry.budget, 'Not specified')}</span>
                  </div>
                  <div>
                    <span className="admin-meta-item-label">Booking / Quoted Amount</span>
                    <span className="admin-meta-item-value" style={{ color: '#493449' }}>
                      {bookingAmount !== undefined && bookingAmount !== null ? formatINR(bookingAmount) : 'Not quoted yet'}
                    </span>
                  </div>
                </div>

                {/* Event Schedule */}
                <div className="admin-section-box">
                  <div className="admin-section-box-title">
                    <FeatherIcon name="calendar" size={14} />
                    Event Schedule ({schedule.length} Function{schedule.length > 1 ? 's' : ''})
                  </div>
                  <div className="row g-2">
                    {schedule.map((item, idx) => (
                      <div className="col-12 col-md-4" key={idx}>
                        <div className="p-2 bg-white border rounded small h-100">
                          <strong className="d-block text-dark">{item.eventType || 'Function'}</strong>
                          <div className="text-muted mt-1">Date: <strong className="text-dark">{formatDate(item.eventDate, { utc: true })}</strong></div>
                          <div className="text-muted">Guests: <strong className="text-dark">{item.guestCount || '—'}</strong></div>
                          {(item.startTime || item.endTime) && (
                            <div className="text-muted">
                              Time: <strong className="text-dark">{item.startTime || '—'}{item.endTime ? `–${item.endTime}` : ''}</strong>
                            </div>
                          )}
                          {item.requirements && <div className="text-secondary mt-1">{item.requirements}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 small text-muted">
                    <strong>Services Needed:</strong>{' '}
                    {[
                      enquiry.cateringRequired && 'Catering',
                      enquiry.decorationRequired && 'Decoration',
                      enquiry.djRequired && 'DJ',
                    ]
                      .filter(Boolean)
                      .join(', ') || 'Venue Only'}
                  </div>
                </div>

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

                {enquiry.message && (
                  <div className="admin-callout">
                    <span>
                      <strong>Customer Message:</strong> “{enquiry.message}”
                    </span>
                  </div>
                )}

                {/* Saved Availability Response */}
                {enquiry.response?.eventAvailabilities?.length > 0 && (
                  <div className="admin-section-box">
                    <div className="admin-section-box-title">
                      <FeatherIcon name="check-circle" size={14} />
                      Saved Availability Response
                    </div>
                    <div className="row g-2">
                      {enquiry.response.eventAvailabilities.map((ev) => (
                        <div className="col-12 col-md-6" key={ev.eventIndex}>
                          <div className="p-2 bg-white border rounded small">
                            <div className="d-flex justify-content-between align-items-center gap-2">
                              <strong>{ev.eventType} · {formatDate(ev.eventDate, { utc: true })}</strong>
                              <AdminStatusBadge status={ev.status === 'available' ? 'approved' : ev.status === 'not_available' ? 'rejected' : 'pending'} label={ev.status.replaceAll('_', ' ')} />
                            </div>
                            {ev.reason && <p className="mb-0 mt-1 text-muted">{ev.reason}</p>}
                            {ev.alternativeDate && (
                              <p className="mb-0 mt-1 text-dark">Alternative: <strong>{formatDate(ev.alternativeDate, { utc: true })}</strong></p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Venue Visit Request */}
                {enquiry.visit && (
                  <div className="admin-section-box">
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                      <div className="admin-section-box-title mb-0">
                        <FeatherIcon name="clock" size={14} />
                        Venue Visit Request
                      </div>
                      <AdminStatusBadge status={`visit_${enquiry.visit.status || 'requested'}`} label={enquiry.visit.status?.replaceAll('_', ' ')} />
                    </div>
                    <div className="admin-kv-grid small">
                      <div>
                        <span className="admin-kv-label">Requested Slot</span>
                        <span className="admin-kv-value">
                          {formatDate(enquiry.visit.preferredDate, { utc: true })} at {enquiry.visit.preferredTime}
                        </span>
                      </div>
                      <div>
                        <span className="admin-kv-label">Visitors</span>
                        <span className="admin-kv-value">{enquiry.visit.visitorCount}</span>
                      </div>
                    </div>
                    {enquiry.visit.message && <p className="small text-muted mt-2 mb-0">Customer note: {enquiry.visit.message}</p>}
                    {enquiry.visit.proposedDate && (
                      <p className="small text-dark mt-1 mb-0">
                        Proposed slot: <strong>{formatDate(enquiry.visit.proposedDate, { utc: true })} at {enquiry.visit.proposedTime}</strong>
                      </p>
                    )}
                    {enquiry.visit.userInterestConfirmed && (
                      <div className="admin-callout admin-callout-success mt-2 mb-0">
                        <span>Client visited and confirmed interest — quotation unlocked.</span>
                      </div>
                    )}
                    {enquiry.visit.status === 'accepted' && !enquiry.visit.userInterestConfirmed && (
                      <div className="small text-muted mt-2">
                        Visit confirmed. Awaiting client&apos;s post-visit interest confirmation before sending quotation.
                      </div>
                    )}
                    {['requested', 'proposed'].includes(enquiry.visit.status) && (
                      <div className="d-flex flex-wrap gap-2 mt-3">
                        {enquiry.visit.status === 'requested' && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-approve admin-btn-sm"
                            disabled={working === `visit-${enquiry._id}`}
                            onClick={async () => {
                              setWorking(`visit-${enquiry._id}`);
                              setError('');
                              try {
                                await respondVenueVisit(enquiry._id, { action: 'accepted' });
                                setNotice('Venue visit accepted.');
                                await refresh();
                              } catch (apiError) {
                                setError(apiError.response?.data?.message || 'Could not accept the venue visit.');
                              } finally {
                                setWorking('');
                              }
                            }}
                          >
                            <FeatherIcon name="check-circle" size={13} />
                            <span>Accept Visit Time</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="admin-btn admin-btn-danger-outline admin-btn-sm"
                          disabled={working === `visit-${enquiry._id}`}
                          onClick={async () => {
                            setWorking(`visit-${enquiry._id}`);
                            setError('');
                            try {
                              await respondVenueVisit(enquiry._id, { action: 'rejected' });
                              setNotice('Venue visit declined.');
                              await refresh();
                            } catch (apiError) {
                              setError(apiError.response?.data?.message || 'Could not decline the venue visit.');
                            } finally {
                              setWorking('');
                            }
                          }}
                        >
                          <FeatherIcon name="x-circle" size={13} />
                          <span>Decline</span>
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn-secondary admin-btn-sm"
                          onClick={() => {
                            setVisitResponseEnquiry(enquiry);
                            setVisitResponseForm({ action: 'proposed', proposedDate: '', proposedTime: '', vendorMessage: '' });
                          }}
                        >
                          <FeatherIcon name="clock" size={13} />
                          <span>Propose Another Time</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Formal Quotation Summary */}
                {q && (
                  <div className="admin-section-box mb-0">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <div className="admin-section-box-title mb-0">
                        <FeatherIcon name="file-text" size={14} />
                        Formal Quotation
                      </div>
                      <AdminStatusBadge status={q.quotationStatus || 'sent'} />
                    </div>
                    <div className="admin-meta-grid cols-3 my-0">
                      <div>
                        <span className="admin-meta-item-label">Base Rental</span>
                        <span className="admin-meta-item-value">{formatINR(q.baseVenuePrice)}</span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Per-Event Total</span>
                        <span className="admin-meta-item-value">{formatINR(q.perEventTotal)}</span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Grand Total</span>
                        <span className="admin-meta-item-value" style={{ color: '#493449' }}>
                          {formatINR(q.totalEstimatedAmount)}
                        </span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Advance ({q.advancePercentage}%)</span>
                        <span className="admin-meta-item-value">{formatINR(q.advanceAmount)}</span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Remaining Balance</span>
                        <span className="admin-meta-item-value">{formatINR(q.remainingAmount)}</span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Discount</span>
                        <span className="admin-meta-item-value text-danger">-{formatINR(q.discount, '₹0')}</span>
                      </div>
                    </div>
                    {q.userRevisionNotes && (
                      <div className="admin-callout admin-callout-warning mt-2 mb-0">
                        <span><strong>Customer Revision Feedback:</strong> “{q.userRevisionNotes}”</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Action Bar */}
                <div className="admin-entity-actions">
                  <div>
                    {enquiry.visit?.requested && !enquiry.visit?.userInterestConfirmed && !q && (
                      <small className="text-muted">
                        Confirm the venue visit and await client&apos;s post-visit interest to unlock quotation.
                      </small>
                    )}
                  </div>
                  {!['rejected', 'cancelled', 'completed', 'closed'].includes(enquiry.status) && (
                    <button
                      type="button"
                      className={`admin-btn ${q?.quotationStatus === 'accepted' ? 'admin-btn-approve' : 'admin-btn-primary'}`}
                      disabled={
                        working === `quote-${enquiry._id}` ||
                        q?.quotationStatus === 'accepted' ||
                        (Boolean(enquiry.visit?.requested) && !enquiry.visit?.userInterestConfirmed && !q)
                      }
                      onClick={() => openQuotationModal(enquiry)}
                    >
                      <FeatherIcon name={q?.quotationStatus === 'accepted' ? 'check-circle' : q ? 'edit' : 'file-text'} size={14} />
                      <span>
                        {q?.quotationStatus === 'accepted'
                          ? 'Quotation Accepted'
                          : q
                          ? 'Revise Quotation'
                          : 'Respond with Quotation'}
                      </span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* PROPOSE VISIT TIME MODAL */}
      {visitResponseEnquiry && (
        <AdminModal
          title="Propose Another Visit Time"
          subtitle={`${visitResponseEnquiry.userName || 'Customer'} · ${visitResponseEnquiry.venueName || visitResponseEnquiry.venue?.venueName || ''}`}
          onClose={() => setVisitResponseEnquiry(null)}
          footer={
            <>
              <button
                type="button"
                className="admin-btn admin-btn-cancel"
                onClick={() => setVisitResponseEnquiry(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="visit-propose-form"
                className="admin-btn admin-btn-primary"
                disabled={working === `visit-${visitResponseEnquiry._id}`}
              >
                <FeatherIcon name="clock" size={14} />
                <span>{working === `visit-${visitResponseEnquiry._id}` ? 'Sending…' : 'Send Proposed Time'}</span>
              </button>
            </>
          }
        >
          <form id="visit-propose-form" onSubmit={handleVisitResponse}>
            <div className="row g-3">
              <div className="col-12 col-md-6">
                <label className="form-label small fw-semibold" htmlFor={`proposed-date-${visitResponseEnquiry._id}`}>
                  Proposed Date
                </label>
                <input
                  id={`proposed-date-${visitResponseEnquiry._id}`}
                  type="date"
                  className="form-control form-control-sm"
                  min={dateInputValue(new Date())}
                  required
                  value={visitResponseForm.proposedDate}
                  onChange={(event) => setVisitResponseForm((previous) => ({ ...previous, proposedDate: event.target.value }))}
                />
              </div>
              <div className="col-12 col-md-6">
                <label className="form-label small fw-semibold" htmlFor={`proposed-time-${visitResponseEnquiry._id}`}>
                  Proposed Time
                </label>
                <input
                  id={`proposed-time-${visitResponseEnquiry._id}`}
                  type="time"
                  className="form-control form-control-sm"
                  required
                  value={visitResponseForm.proposedTime}
                  onChange={(event) => setVisitResponseForm((previous) => ({ ...previous, proposedTime: event.target.value }))}
                />
              </div>
              <div className="col-12">
                <label className="form-label small fw-semibold" htmlFor={`proposed-message-${visitResponseEnquiry._id}`}>
                  Message to Customer (optional)
                </label>
                <textarea
                  id={`proposed-message-${visitResponseEnquiry._id}`}
                  className="form-control form-control-sm"
                  rows="3"
                  maxLength="2000"
                  value={visitResponseForm.vendorMessage}
                  onChange={(event) => setVisitResponseForm((previous) => ({ ...previous, vendorMessage: event.target.value }))}
                />
              </div>
            </div>
          </form>
        </AdminModal>
      )}

      {/* UNIFIED RESPOND WITH QUOTATION MODAL */}
      {quotingEnquiry && (() => {
        const smart = calculateSmartPricing();
        return (
          <AdminModal
            title={quotingEnquiry.quotation ? 'Revise Venue Quotation' : 'Confirm Availability & Send Quotation'}
            subtitle={`Enquiry by ${quotingEnquiry.userName} (${quotingEnquiry.userEmail})`}
            size="xl"
            onClose={() => {
              if (working !== `quote-${quotingEnquiry._id}`) setQuotingEnquiry(null);
            }}
            footer={
              <>
                <button
                  type="button"
                  className="admin-btn admin-btn-cancel"
                  onClick={() => setQuotingEnquiry(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="venue-quotation-form"
                  className={`admin-btn ${availabilityMode === 'not_available' ? 'admin-btn-reject' : 'admin-btn-approve'}`}
                  disabled={working === `quote-${quotingEnquiry._id}`}
                >
                  <FeatherIcon name={availabilityMode === 'not_available' ? 'x-circle' : 'check-circle'} size={15} />
                  <span>
                    {working === `quote-${quotingEnquiry._id}`
                      ? 'Submitting…'
                      : availabilityMode === 'not_available'
                      ? 'Send Unavailability Response'
                      : quotingEnquiry.quotation
                      ? 'Send Revised Quotation'
                      : 'Confirm Availability & Send Quotation'}
                  </span>
                </button>
              </>
            }
          >
            <form id="venue-quotation-form" onSubmit={handleSendQuotationSubmit}>
              {/* Availability & Interest Confirmation */}
              <div className="admin-section-box">
                <div className="admin-section-box-title">
                  <FeatherIcon name="check-circle" size={14} />
                  1. Date &amp; Venue Availability Confirmation
                </div>
                <div className="d-flex flex-wrap gap-3 mb-2 small">
                  <label className="form-check-label d-inline-flex align-items-center gap-2 fw-semibold">
                    <input
                      type="radio"
                      className="form-check-input"
                      name="availabilityMode"
                      checked={availabilityMode === 'available'}
                      onChange={() => setAvailabilityMode('available')}
                    />
                    Available &amp; Interested (Send Quotation)
                  </label>
                  {!quotingEnquiry.quotation && (
                    <label className="form-check-label d-inline-flex align-items-center gap-2 text-danger fw-semibold">
                      <input
                        type="radio"
                        className="form-check-input"
                        name="availabilityMode"
                        checked={availabilityMode === 'not_available'}
                        onChange={() => setAvailabilityMode('not_available')}
                      />
                      Dates Unavailable (Decline)
                    </label>
                  )}
                </div>

                {availabilityMode === 'available' ? (
                  <label className="form-check-label d-flex align-items-start gap-2 small p-2 bg-white rounded border">
                    <input
                      type="checkbox"
                      className="form-check-input mt-1"
                      checked={availabilityConfirmed}
                      onChange={(e) => setAvailabilityConfirmed(e.target.checked)}
                      required
                    />
                    <span>
                      I confirm that <strong>{quotingEnquiry.venueName || quotingEnquiry.venue?.venueName}</strong> is available on the requested ceremony date(s).
                    </span>
                  </label>
                ) : (
                  <div className="row g-2 mt-1">
                    <div className="col-12 col-md-7">
                      <label className="form-label small fw-semibold">Reason for Unavailability *</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="e.g. Already booked for a private event"
                        value={unavailableReason}
                        onChange={(e) => setUnavailableReason(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-12 col-md-5">
                      <label className="form-label small fw-semibold">Alternative Date (Optional)</label>
                      <input
                        type="date"
                        className="form-control form-control-sm"
                        min={dateInputValue(new Date())}
                        value={alternativeDate}
                        onChange={(e) => setAlternativeDate(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>

              {availabilityMode === 'available' && (
                <>
                  {/* Quotation Metadata */}
                  <div className="admin-section-box">
                    <div className="admin-section-box-title">
                      <FeatherIcon name="file-text" size={14} />
                      2. Quotation Metadata
                    </div>
                    <div className="row g-2">
                      <div className="col-12 col-md-4">
                        <label className="form-label small fw-semibold">Quotation Number</label>
                        <input
                          type="text"
                          className="form-control form-control-sm bg-white"
                          value={quoteForm.quotationNumber}
                          readOnly
                        />
                      </div>
                      <div className="col-12 col-md-4">
                        <label className="form-label small fw-semibold">Quotation Date</label>
                        <input
                          type="text"
                          className="form-control form-control-sm bg-white"
                          value={quoteForm.quotationDate}
                          readOnly
                        />
                      </div>
                      <div className="col-12 col-md-4">
                        <label className="form-label small fw-semibold">Valid Until *</label>
                        <input
                          type="date"
                          className="form-control form-control-sm"
                          min={dateInputValue(new Date())}
                          value={quoteForm.validUntil}
                          onChange={(e) => setQuoteForm((prev) => ({ ...prev, validUntil: e.target.value }))}
                          required
                        />
                      </div>
                    </div>
                  </div>

                  {/* Pricing Breakdown */}
                  <div className="admin-section-box">
                    <div className="admin-section-box-title">
                      <FeatherIcon name="credit-card" size={14} />
                      3. Event Functions &amp; Pricing Breakdown
                    </div>

                    <div className="d-flex flex-wrap gap-2 mb-3">
                      {quoteForm.eventsBreakdown.map((item, idx) => (
                        <div key={idx} className="p-2 bg-white rounded border small d-flex flex-column gap-1" style={{ minWidth: '210px', flex: '1 1 210px' }}>
                          <strong className="text-dark">{item.dayNumber ? `Day ${item.dayNumber}: ` : ''}{item.eventType}</strong>
                          <span className="text-muted">
                            {formatDate(item.eventDate, { utc: true })} · {item.timeSlot || 'Full Day'} · {item.guestCount} guests
                          </span>
                          <div className="mt-1">
                            <label className="form-label mb-0 text-muted" style={{ fontSize: '0.72rem' }}>Function Charge (INR)</label>
                            <input
                              type="number"
                              className="form-control form-control-sm"
                              min="0"
                              value={item.charge}
                              onChange={(e) => handleBreakdownChange(idx, 'charge', Number(e.target.value))}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="row g-3">
                      <div className="col-12 col-md-6">
                        <label className="form-label small fw-semibold">Base Venue Rental (INR) *</label>
                        <input
                          type="number"
                          className="form-control form-control-sm"
                          min="0"
                          value={quoteForm.baseVenuePrice}
                          onChange={(e) => setQuoteForm((prev) => ({ ...prev, baseVenuePrice: Number(e.target.value) }))}
                          required
                        />
                      </div>
                      <div className="col-12 col-md-6">
                        <label className="form-label small fw-semibold">Additional Customization Charges (INR)</label>
                        <input
                          type="number"
                          className="form-control form-control-sm"
                          min="0"
                          value={quoteForm.additionalCustomizationCharges}
                          onChange={(e) => setQuoteForm((prev) => ({ ...prev, additionalCustomizationCharges: Number(e.target.value) }))}
                        />
                      </div>
                      <div className="col-12 col-md-6">
                        <label className="form-label small fw-semibold">GST / Taxes (%)</label>
                        <select
                          className="form-select form-select-sm"
                          value={quoteForm.gstPercentage}
                          onChange={(e) => setQuoteForm((prev) => ({ ...prev, gstPercentage: Number(e.target.value) }))}
                        >
                          <option value="0">0% (Exempt)</option>
                          <option value="5">5% GST</option>
                          <option value="12">12% GST</option>
                          <option value="18">18% GST (Standard)</option>
                          <option value="28">28% GST (Luxury)</option>
                        </select>
                        <small className="text-muted">Calculated GST: {formatINR(smart.gstAmount)}</small>
                      </div>
                      <div className="col-12 col-md-6">
                        <label className="form-label small fw-semibold">Grand Total Amount</label>
                        <div className="form-control form-control-sm bg-white fw-bold" style={{ color: '#493449' }}>
                          {formatINR(smart.grandTotal)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Advance & Security Deposit */}
                  <div className="admin-section-box">
                    <div className="admin-section-box-title">
                      <FeatherIcon name="shield" size={14} />
                      4. Advance Payment &amp; Security Deposit
                    </div>
                    <div className="row g-3">
                      <div className="col-12 col-md-6">
                        <label className="form-label small fw-semibold">Advance Booking Amount (%)</label>
                        <div className="input-group input-group-sm">
                          <input
                            type="number"
                            className="form-control"
                            min="0"
                            max="100"
                            value={quoteForm.advancePercentage}
                            onChange={(e) => setQuoteForm((prev) => ({ ...prev, advancePercentage: Number(e.target.value) }))}
                          />
                          <span className="input-group-text">%</span>
                        </div>
                        <small className="text-muted">Advance Amount: <strong>{formatINR(smart.advanceAmount)}</strong></small>
                      </div>
                      <div className="col-12 col-md-6">
                        <label className="form-label small fw-semibold">Security Deposit (Base + ₹1,00,000)</label>
                        <div className="form-control form-control-sm bg-white fw-bold text-danger">
                          {formatINR(smart.securityDeposit)}
                        </div>
                      </div>
                      <div className="col-12">
                        <div className="admin-callout admin-callout-success mb-0">
                          <div>
                            <strong>Total Payable at Booking Time:</strong>{' '}
                            <span>Advance ({formatINR(smart.advanceAmount)}) + Security Deposit ({formatINR(smart.securityDeposit)})</span>
                          </div>
                          <strong className="fs-6">{formatINR(smart.totalPayableAtBooking)}</strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Discounts & Terms */}
                  <div className="admin-section-box mb-0">
                    <div className="admin-section-box-title">
                      <FeatherIcon name="tag" size={14} />
                      5. Discounts &amp; Terms
                    </div>
                    <div className="row g-3 mb-2">
                      <div className="col-12 col-md-6">
                        <label className="form-label small fw-semibold">Special Discount (%)</label>
                        <div className="input-group input-group-sm">
                          <input
                            type="number"
                            className="form-control"
                            min="0"
                            max="100"
                            value={quoteForm.discountPercentage}
                            onChange={(e) => setQuoteForm((prev) => ({ ...prev, discountPercentage: Number(e.target.value) }))}
                          />
                          <span className="input-group-text">%</span>
                        </div>
                        <small className="text-muted">Discount: <span className="text-danger">-{formatINR(smart.discountAmount)}</span></small>
                      </div>
                      <div className="col-12 col-md-6">
                        <label className="form-label small fw-semibold">Final Payable After Discount</label>
                        <div className="form-control form-control-sm bg-white fw-bold text-success">
                          {formatINR(smart.finalPayable)}
                        </div>
                      </div>
                    </div>
                    <div className="mb-2">
                      <label className="form-label small fw-semibold">Payment Terms</label>
                      <textarea
                        className="form-control form-control-sm"
                        rows="2"
                        value={quoteForm.paymentTerms}
                        onChange={(e) => setQuoteForm((prev) => ({ ...prev, paymentTerms: e.target.value }))}
                      />
                    </div>
                    <div className="mb-2">
                      <label className="form-label small fw-semibold">Cancellation Policy &amp; Rules</label>
                      <textarea
                        className="form-control form-control-sm"
                        rows="2"
                        value={quoteForm.cancellationTerms}
                        onChange={(e) => setQuoteForm((prev) => ({ ...prev, cancellationTerms: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label className="form-label small fw-semibold">Vendor Message / Notes (Optional)</label>
                      <textarea
                        className="form-control form-control-sm"
                        rows="2"
                        value={quoteForm.vendorNotes}
                        onChange={(e) => setQuoteForm((prev) => ({ ...prev, vendorNotes: e.target.value }))}
                      />
                    </div>
                  </div>
                </>
              )}
            </form>
          </AdminModal>
        );
      })()}

      <InquiryChatDrawer
        isOpen={Boolean(chatTarget)}
        onClose={() => setChatTarget(null)}
        serviceType={chatTarget?.serviceType || 'venue'}
        inquiryId={chatTarget?.inquiryId}
        counterpartName={chatTarget?.counterpartName}
        viewerRole="vendor"
        onMessagesRead={(type, id) =>
          setUnreadCounts((prev) => ({ ...prev, [`${type}:${id}`]: 0 }))
        }
      />
    </main>
  );
}
