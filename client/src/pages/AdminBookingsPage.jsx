import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import CancelBookingDialog from '../components/CancelBookingDialog';
import VenueImage from '../components/VenueImage';
import AdvancePaymentRecord from '../components/AdvancePaymentRecord';
import {
  cancelAdminVenueBooking,
  completeAdminVenueBooking,
  getAdminVenueBookings,
} from '../services/bookingService';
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
  formatDateTime,
  formatINR,
  formatShortId,
  formatText,
} from '../components/admin/adminFormatters';

const STATUS_OPTIONS = [
  { key: '', label: 'All Statuses' },
  { key: 'pending', label: 'Pending' },
  { key: 'quotation_sent', label: 'Quotation Sent' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'completed', label: 'Completed' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'cancelled', label: 'Cancelled' },
];

function extractBookingFinancials(booking) {
  const q = booking.quotation || null;
  const totalQuotation =
    q?.finalPayableAmountAfterDiscount ??
    q?.totalEstimatedAmount ??
    q?.grandTotalAmount ??
    q?.estimatedTotal ??
    null;

  const advanceAmount = booking.advancePaid
    ? booking.advancePaidAmount
    : (q?.advanceAmount ?? null);

  const remainingAmount = q?.remainingAmount ?? null;

  const paymentStatus = booking.advancePaid
    ? 'paid'
    : Number(q?.advanceAmount || 0) > 0
    ? 'pending'
    : 'not_quoted';

  return {
    hasQuotation: totalQuotation !== null && totalQuotation !== undefined,
    totalQuotation,
    initialEstimate: booking.estimatedPrice ?? null,
    advanceAmount,
    remainingAmount,
    paymentStatus,
    advancePercentage: q?.advancePercentage,
  };
}

export default function AdminBookingsPage() {
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [inspectingBooking, setInspectingBooking] = useState(null);
  const [working, setWorking] = useState('');

  const refresh = async () => setBookings(await getAdminVenueBookings(status));

  useEffect(() => {
    let active = true;
    getAdminVenueBookings(status)
      .then((result) => {
        if (active) setBookings(result || []);
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'Could not load booking records.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status]);

  const changeStatus = (value) => {
    setLoading(true);
    setError('');
    setStatus(value);
  };

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return bookings;
    return bookings.filter((b) => {
      const serviceTitle = b.venue?.venueName || b.decorator?.businessName || b.catering?.companyName || '';
      return (
        String(b._id || '').toLowerCase().includes(q) ||
        serviceTitle.toLowerCase().includes(q) ||
        b.user?.name?.toLowerCase().includes(q) ||
        b.user?.email?.toLowerCase().includes(q) ||
        b.vendor?.businessName?.toLowerCase().includes(q) ||
        b.vendor?.name?.toLowerCase().includes(q) ||
        b.eventType?.toLowerCase().includes(q) ||
        b.serviceType?.toLowerCase().includes(q)
      );
    });
  }, [bookings, search]);

  const summary = useMemo(() => {
    return {
      total: bookings.length,
      confirmed: bookings.filter((b) => ['accepted', 'confirmed', 'advance_paid', 'in_progress'].includes(b.status)).length,
      completed: bookings.filter((b) => b.status === 'completed').length,
      pending: bookings.filter((b) => ['pending', 'quotation_sent'].includes(b.status)).length,
      cancelled: bookings.filter((b) => ['cancelled', 'rejected'].includes(b.status)).length,
    };
  }, [bookings]);

  const cancel = async (reason) => {
    setWorking(cancelTarget._id);
    setError('');
    try {
      const result = await cancelAdminVenueBooking(cancelTarget._id, reason);
      setNotice(result.message || 'Booking cancelled.');
      setCancelTarget(null);
      setInspectingBooking(null);
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Booking could not be cancelled.');
    } finally {
      setWorking('');
    }
  };

  const complete = async (booking) => {
    setWorking(booking._id);
    setError('');
    setNotice('');
    try {
      const result = await completeAdminVenueBooking(booking._id);
      setNotice(result.message || 'Booking marked as completed.');
      setInspectingBooking(null);
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Booking could not be completed.');
    } finally {
      setWorking('');
    }
  };

  return (
    <main className="venue-management-page">
      <header className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">
            <FeatherIcon name="calendar" size={13} />
            Platform Operations
          </span>
          <h1 className="admin-page-title">Bookings &amp; Payments</h1>
          <p className="admin-page-subtitle">
            Track wedding bookings, quotations, advance payments, and event completion statuses across the platform.
          </p>
        </div>
        <div className="admin-page-actions">
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={() => {
              setLoading(true);
              refresh().finally(() => setLoading(false));
            }}
            disabled={loading}
          >
            <FeatherIcon name="refresh-cw" size={15} />
            <span>Refresh</span>
          </button>
          <Link className="admin-btn admin-btn-secondary" to="/admin/enquiries">
            <FeatherIcon name="message-square" size={15} />
            <span>All Enquiries</span>
          </Link>
        </div>
      </header>

      {/* Summary KPIs */}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div>
            <div className="admin-kpi-label">Total Bookings</div>
            <div className="admin-kpi-value">{loading ? '—' : summary.total}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="calendar" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-amber">
          <div>
            <div className="admin-kpi-label">Pending / Quoted</div>
            <div className="admin-kpi-value">{loading ? '—' : summary.pending}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="clock" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-green">
          <div>
            <div className="admin-kpi-label">Confirmed</div>
            <div className="admin-kpi-value">{loading ? '—' : summary.confirmed}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="check-circle" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-blue">
          <div>
            <div className="admin-kpi-label">Completed</div>
            <div className="admin-kpi-value">{loading ? '—' : summary.completed}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="award" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-red">
          <div>
            <div className="admin-kpi-label">Cancelled / Rejected</div>
            <div className="admin-kpi-value">{loading ? '—' : summary.cancelled}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="x-circle" size={18} /></div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="admin-toolbar">
        <div className="admin-segmented-tabs" role="group" aria-label="Filter bookings by status">
          {STATUS_OPTIONS.map((item) => (
            <button
              key={item.key || 'all'}
              type="button"
              className={`admin-segmented-tab ${status === item.key ? 'active' : ''}`}
              onClick={() => changeStatus(item.key)}
            >
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <div className="admin-toolbar-right">
          <div className="admin-search-input-wrap">
            <FeatherIcon name="search" size={15} />
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder="Search booking ID, service, customer, vendor…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      <AdminFeedbackBanner type="error" message={error} onDismiss={() => setError('')} />
      <AdminFeedbackBanner type="success" message={notice} onDismiss={() => setNotice('')} />

      {loading && <AdminLoadingState message="Loading booking records…" />}

      {!loading && !error && filteredBookings.length === 0 && (
        <AdminEmptyState
          icon="calendar"
          title="No booking records found"
          description={
            search || status
              ? 'No bookings match the selected status or search term.'
              : 'Booking records created from couple requests will appear here.'
          }
          action={
            (search || status) && (
              <button
                type="button"
                className="admin-btn admin-btn-secondary admin-btn-sm"
                onClick={() => {
                  setSearch('');
                  if (status) changeStatus('');
                }}
              >
                Reset Filters
              </button>
            )
          }
        />
      )}

      {!loading && filteredBookings.length > 0 && (
        <div className="admin-entity-list">
          {filteredBookings.map((booking) => {
            const serviceType = booking.serviceType || 'venue';
            const serviceTitle =
              booking.venue?.venueName ||
              booking.decorator?.businessName ||
              booking.catering?.companyName ||
              'Service unavailable';
            const coverImage =
              booking.venue?.coverImage ||
              booking.decorator?.coverImage ||
              booking.catering?.coverImage ||
              '';
            const fin = extractBookingFinancials(booking);
            const isBusy = working === booking._id;
            const canComplete =
              ['accepted', 'confirmed'].includes(booking.status) &&
              new Date(booking.eventDate) <= new Date(new Date().setHours(0, 0, 0, 0));
            const canCancel = ['pending', 'quotation_sent', 'accepted', 'confirmed'].includes(booking.status);

            return (
              <article className="admin-entity-card" key={booking._id}>
                <div className="admin-entity-layout">
                  <VenueImage className="admin-entity-thumb" src={coverImage} alt={`${serviceTitle} cover`} />

                  <div className="min-w-0">
                    {/* Top Row: ID, Service, Statuses */}
                    <div className="admin-entity-head">
                      <div className="min-w-0">
                        <div className="admin-entity-subline mb-1">
                          <span className={`admin-category-pill pill-${serviceType}`}>{serviceType}</span>
                          <span className="badge bg-light text-dark border font-monospace" title={`Full ID: ${booking._id}`}>
                            Booking {formatShortId(booking._id)}
                          </span>
                          <span className="d-inline-flex align-items-center gap-1">
                            <FeatherIcon name="calendar" size={12} />
                            {formatText(booking.eventType)} · {formatDate(booking.eventDate, { utc: true })}
                          </span>
                        </div>
                        <h2 className="admin-entity-title">{serviceTitle}</h2>
                      </div>

                      <div className="d-flex flex-column align-items-end gap-1 flex-shrink-0">
                        <AdminStatusBadge status={booking.status} />
                        <AdminStatusBadge
                          status={fin.paymentStatus}
                          label={
                            fin.paymentStatus === 'paid'
                              ? 'Payment: Advance Paid'
                              : fin.paymentStatus === 'pending'
                              ? 'Payment: Pending'
                              : 'Payment: Not Quoted'
                          }
                        />
                      </div>
                    </div>

                    {/* Customer, Vendor & Event Info */}
                    <div className="admin-meta-grid">
                      <div>
                        <span className="admin-meta-item-label">Customer</span>
                        <span className="admin-meta-item-value">{formatText(booking.user?.name, 'Unavailable')}</span>
                        {booking.user?.email && <span className="small text-muted d-block">{booking.user.email}</span>}
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Vendor</span>
                        <span className="admin-meta-item-value">
                          {formatText(booking.vendor?.businessName || booking.vendor?.name, 'Unavailable')}
                        </span>
                        {booking.vendor?.email && <span className="small text-muted d-block">{booking.vendor.email}</span>}
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Event Date &amp; Guests</span>
                        <span className="admin-meta-item-value">{formatDate(booking.eventDate, { utc: true })}</span>
                        <span className="small text-muted d-block">
                          {booking.guestCount ? `${booking.guestCount} guests` : 'Guests not specified'}
                        </span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Created On</span>
                        <span className="admin-meta-item-value">{formatDate(booking.createdAt)}</span>
                      </div>
                    </div>

                    {/* Financial & Payment Breakdown */}
                    <div className="admin-meta-grid cols-3" style={{ background: '#F9FAFB', borderColor: '#E5E7EB' }}>
                      <div>
                        <span className="admin-meta-item-label">
                          {fin.hasQuotation ? 'Total Quotation' : 'Initial Estimate'}
                        </span>
                        <span className="admin-meta-item-value" style={{ color: '#493449' }}>
                          {fin.hasQuotation
                            ? formatINR(fin.totalQuotation)
                            : formatINR(fin.initialEstimate, 'Not quoted')}
                        </span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">
                          Advance Amount{fin.advancePercentage ? ` (${fin.advancePercentage}%)` : ''}
                        </span>
                        <span className="admin-meta-item-value">
                          {fin.advanceAmount !== null && fin.advanceAmount !== undefined
                            ? formatINR(fin.advanceAmount)
                            : 'Not available'}
                        </span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Remaining Amount</span>
                        <span className="admin-meta-item-value">
                          {fin.remainingAmount !== null && fin.remainingAmount !== undefined
                            ? formatINR(fin.remainingAmount)
                            : 'Not available'}
                        </span>
                      </div>
                    </div>

                    {booking.advancePaid && (
                      <div className="mt-2">
                        <AdvancePaymentRecord
                          paid={booking.advancePaid}
                          paidAmount={booking.advancePaidAmount}
                          paymentReference={booking.paymentReference}
                          transactionId={booking.razorpayPaymentId}
                          paidAt={booking.advancePaidAt}
                          paymentMethod={booking.paymentMethod}
                        />
                      </div>
                    )}

                    {booking.message && (
                      <div className="small text-muted mt-2">
                        <strong>Customer note:</strong> {booking.message}
                      </div>
                    )}

                    {booking.cancelledAt && (
                      <div className="admin-callout admin-callout-danger">
                        <span>
                          <strong>Cancelled by {formatText(booking.cancelledBy)}:</strong>{' '}
                          {formatText(booking.cancellationReason, 'No reason recorded')}
                        </span>
                        <span className="small">{formatDateTime(booking.cancelledAt)}</span>
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="admin-entity-actions">
                      <button
                        type="button"
                        className="admin-btn admin-btn-view admin-btn-sm"
                        onClick={() => setInspectingBooking(booking)}
                      >
                        <FeatherIcon name="eye" size={14} />
                        <span>View Details</span>
                      </button>

                      <div className="d-flex flex-wrap gap-2">
                        {canCancel && (
                          <button
                            className="admin-btn admin-btn-danger-outline admin-btn-sm"
                            type="button"
                            disabled={isBusy}
                            onClick={() => setCancelTarget(booking)}
                          >
                            <FeatherIcon name="x-circle" size={14} />
                            <span>Cancel Booking</span>
                          </button>
                        )}
                        {canComplete && (
                          <button
                            className="admin-btn admin-btn-approve admin-btn-sm"
                            type="button"
                            disabled={isBusy}
                            onClick={() => complete(booking)}
                          >
                            <FeatherIcon name="check-circle" size={14} />
                            <span>{isBusy ? 'Saving…' : 'Mark Completed'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* BOOKING DETAILS MODAL */}
      {inspectingBooking && (
        <AdminModal
          title={
            inspectingBooking.venue?.venueName ||
            inspectingBooking.decorator?.businessName ||
            inspectingBooking.catering?.companyName ||
            'Booking Details'
          }
          subtitle={`Booking ID ${inspectingBooking._id}`}
          size="lg"
          onClose={() => setInspectingBooking(null)}
          footer={
            <button type="button" className="admin-btn admin-btn-cancel" onClick={() => setInspectingBooking(null)}>
              Close
            </button>
          }
        >
          {(() => {
            const fin = extractBookingFinancials(inspectingBooking);
            const q = inspectingBooking.quotation;
            return (
              <>
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    <AdminStatusBadge status={inspectingBooking.status} />
                    <AdminStatusBadge
                      status={fin.paymentStatus}
                      label={
                        fin.paymentStatus === 'paid'
                          ? 'Advance Paid'
                          : fin.paymentStatus === 'pending'
                          ? 'Payment Pending'
                          : 'Not Quoted'
                      }
                    />
                  </div>
                  <span className="small text-muted">Created {formatDateTime(inspectingBooking.createdAt)}</span>
                </div>

                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <div className="admin-section-box h-100 mb-0">
                      <div className="admin-section-box-title">
                        <FeatherIcon name="user" size={14} />
                        Customer
                      </div>
                      <div className="small d-flex flex-column gap-1">
                        <strong>{formatText(inspectingBooking.user?.name)}</strong>
                        <span className="text-muted">{formatText(inspectingBooking.user?.email)}</span>
                        <span className="text-muted">{formatText(inspectingBooking.user?.phone)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="admin-section-box h-100 mb-0">
                      <div className="admin-section-box-title">
                        <FeatherIcon name="briefcase" size={14} />
                        Vendor
                      </div>
                      <div className="small d-flex flex-column gap-1">
                        <strong>{formatText(inspectingBooking.vendor?.businessName || inspectingBooking.vendor?.name)}</strong>
                        <span className="text-muted">{formatText(inspectingBooking.vendor?.email)}</span>
                        <span className="text-muted">{formatText(inspectingBooking.vendor?.phone)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="admin-section-box">
                  <div className="admin-section-box-title">
                    <FeatherIcon name="calendar" size={14} />
                    Event Summary
                  </div>
                  <div className="admin-kv-grid small">
                    <div>
                      <span className="admin-kv-label">Service Category</span>
                      <span className="admin-kv-value text-capitalize">{formatText(inspectingBooking.serviceType, 'venue')}</span>
                    </div>
                    <div>
                      <span className="admin-kv-label">Event Type</span>
                      <span className="admin-kv-value">{formatText(inspectingBooking.eventType)}</span>
                    </div>
                    <div>
                      <span className="admin-kv-label">Event Date</span>
                      <span className="admin-kv-value">{formatDate(inspectingBooking.eventDate, { utc: true })}</span>
                    </div>
                    <div>
                      <span className="admin-kv-label">Guest Count</span>
                      <span className="admin-kv-value">{inspectingBooking.guestCount ?? 'Not provided'}</span>
                    </div>
                  </div>
                  {inspectingBooking.message && (
                    <div className="mt-2 pt-2 border-top small">
                      <span className="admin-kv-label">Customer Message</span>
                      <p className="mb-0 text-dark">{inspectingBooking.message}</p>
                    </div>
                  )}
                </div>

                <div className="admin-section-box mb-0">
                  <div className="admin-section-box-title">
                    <FeatherIcon name="credit-card" size={14} />
                    Quotation &amp; Payment Details
                  </div>
                  <div className="admin-kv-grid small">
                    <div>
                      <span className="admin-kv-label">Initial Estimate</span>
                      <span className="admin-kv-value">{formatINR(fin.initialEstimate)}</span>
                    </div>
                    <div>
                      <span className="admin-kv-label">Total Quotation</span>
                      <span className="admin-kv-value">{formatINR(fin.totalQuotation, 'Not quoted')}</span>
                    </div>
                    <div>
                      <span className="admin-kv-label">Advance Amount</span>
                      <span className="admin-kv-value">{formatINR(fin.advanceAmount, 'Not available')}</span>
                    </div>
                    <div>
                      <span className="admin-kv-label">Remaining Amount</span>
                      <span className="admin-kv-value">{formatINR(fin.remainingAmount, 'Not available')}</span>
                    </div>
                    {q?.baseVenuePrice !== undefined && (
                      <div>
                        <span className="admin-kv-label">Base Venue Price</span>
                        <span className="admin-kv-value">{formatINR(q.baseVenuePrice)}</span>
                      </div>
                    )}
                    {q?.extraCharges > 0 && (
                      <div>
                        <span className="admin-kv-label">Extra Charges</span>
                        <span className="admin-kv-value">{formatINR(q.extraCharges)}</span>
                      </div>
                    )}
                    {q?.tax > 0 && (
                      <div>
                        <span className="admin-kv-label">Tax / GST</span>
                        <span className="admin-kv-value">{formatINR(q.tax)}</span>
                      </div>
                    )}
                    {q?.discount > 0 && (
                      <div>
                        <span className="admin-kv-label">Discount</span>
                        <span className="admin-kv-value text-danger">-{formatINR(q.discount)}</span>
                      </div>
                    )}
                  </div>
                  {inspectingBooking.advancePaid && (
                    <div className="mt-3">
                      <AdvancePaymentRecord
                        paid={inspectingBooking.advancePaid}
                        paidAmount={inspectingBooking.advancePaidAmount}
                        paymentReference={inspectingBooking.paymentReference}
                        transactionId={inspectingBooking.razorpayPaymentId}
                        paidAt={inspectingBooking.advancePaidAt}
                        paymentMethod={inspectingBooking.paymentMethod}
                      />
                    </div>
                  )}
                </div>
              </>
            );
          })()}
        </AdminModal>
      )}

      {cancelTarget && (
        <CancelBookingDialog
          booking={cancelTarget}
          onClose={() => setCancelTarget(null)}
          onConfirm={cancel}
          working={working === cancelTarget._id}
          requestError={error}
        />
      )}
    </main>
  );
}
