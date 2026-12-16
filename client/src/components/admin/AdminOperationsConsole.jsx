import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getAdminEnquiries,
  getUpcomingAdminAppointments,
  runAdminRemindersNow,
} from '../../services/adminService';
import AdvancePaymentRecord from '../AdvancePaymentRecord';
import FeatherIcon from '../adminkit/FeatherIcon';
import AdminStatusBadge from './AdminStatusBadge';
import {
  AdminEmptyState,
  AdminFeedbackBanner,
  AdminLoadingState,
  AdminModal,
} from './AdminPageStates';
import {
  formatDate,
  formatDateTime,
  formatINR,
  formatList,
  formatShortId,
  formatText,
} from './adminFormatters';
import { downloadPdf, openPdfPreview } from '../../utils/pdfViewer';

const SERVICE_TABS = [
  { key: 'venue', label: 'Venues', icon: 'map-pin', manageLink: '/admin/venues', svcKey: 'venues' },
  { key: 'catering', label: 'Catering', icon: 'coffee', manageLink: '/admin/catering', svcKey: 'catering' },
  { key: 'decorator', label: 'Decorators', icon: 'palette', manageLink: '/admin/decorators', svcKey: 'decorators' },
];

const CATEGORY_LABELS = {
  venue: 'Wedding Venue',
  catering: 'Catering Service',
  decorator: 'Wedding Decorator',
};

const AVAILABILITY_LABELS = {
  available: 'Available',
  not_available: 'Not Available',
  need_more_details: 'Needs More Details',
};

const DEPOSIT_STATUS_MAP = {
  Paid: 'paid',
  'Due / Accepted': 'due',
  Pending: 'pending',
  'Not Quoted': 'not_quoted',
};

export default function AdminOperationsConsole({ servicesStats = null, showHeader = false }) {
  const [activeServiceTab, setActiveServiceTab] = useState('venue');
  const [activeAdminView, setActiveAdminView] = useState('inquiries');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [enquiries, setEnquiries] = useState([]);
  const [stats, setStats] = useState({ total: 0, venue: 0, catering: 0, decorator: 0 });
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reminderNotice, setReminderNotice] = useState('');
  const [runningReminders, setRunningReminders] = useState(false);
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [enqRes, apptRes] = await Promise.all([
        getAdminEnquiries({ type: 'all' }),
        getUpcomingAdminAppointments(14).catch(() => []),
      ]);
      setEnquiries(enqRes?.data || []);
      if (enqRes?.stats) setStats(enqRes.stats);
      setAppointments(Array.isArray(apptRes) ? apptRes : []);
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not load enquiry tracking data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      getAdminEnquiries({ type: 'all' }),
      getUpcomingAdminAppointments(14).catch(() => []),
    ])
      .then(([enqRes, apptRes]) => {
        if (!active) return;
        setEnquiries(enqRes?.data || []);
        if (enqRes?.stats) setStats(enqRes.stats);
        setAppointments(Array.isArray(apptRes) ? apptRes : []);
        setError('');
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'Could not load enquiry tracking data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRunReminders = async () => {
    setRunningReminders(true);
    setReminderNotice('');
    setError('');
    try {
      const res = await runAdminRemindersNow();
      const venueCount = res?.data?.venueRemindersSent ?? res?.venueRemindersSent ?? 0;
      const cateringCount = res?.data?.cateringRemindersSent ?? res?.cateringRemindersSent ?? 0;
      const totalSent = venueCount + cateringCount;
      setReminderNotice(
        totalSent > 0
          ? `Dispatched ${totalSent} 2-day advance reminder(s) (${venueCount} Venue Visit, ${cateringCount} Food Tasting).`
          : 'No new appointments are currently inside the 2-day reminder window (or reminders were already sent).'
      );
      await loadData();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not execute appointment reminder job.');
    } finally {
      setRunningReminders(false);
    }
  };

  const tabRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enquiries.filter((item) => {
      if (item.enquiryType !== activeServiceTab) return false;
      if (statusFilter && item.status !== statusFilter && item.workflowStage !== statusFilter) return false;
      if (!q) return true;
      return (
        String(item._id || '').toLowerCase().includes(q) ||
        item.serviceName?.toLowerCase().includes(q) ||
        item.customerName?.toLowerCase().includes(q) ||
        item.customerEmail?.toLowerCase().includes(q) ||
        item.customerPhone?.toLowerCase().includes(q) ||
        item.vendorName?.toLowerCase().includes(q) ||
        item.vendorEmail?.toLowerCase().includes(q) ||
        item.workflowStage?.toLowerCase().includes(q) ||
        item.city?.toLowerCase().includes(q) ||
        item.eventType?.toLowerCase().includes(q)
      );
    });
  }, [enquiries, activeServiceTab, statusFilter, search]);

  const tabFinancialTotals = useMemo(() => {
    return tabRows.reduce(
      (acc, r) => {
        const fs = r.financialSummary || {};
        acc.totalValue += Number(fs.finalAmount || r.quoteAmount || 0);
        if (['accepted', 'confirmed', 'advance_paid', 'completed'].includes(r.status)) {
          acc.acceptedValue += Number(fs.finalAmount || r.quoteAmount || 0);
        }
        return acc;
      },
      { totalValue: 0, acceptedValue: 0 }
    );
  }, [tabRows]);

  const activeTabConfig = SERVICE_TABS.find((t) => t.key === activeServiceTab) || SERVICE_TABS[0];
  const pendingCountForTab = servicesStats?.[activeTabConfig.svcKey]?.pending || 0;

  return (
    <div className="mb-4">
      {showHeader && (
        <header className="admin-page-header">
          <div>
            <span className="admin-page-eyebrow">
              <FeatherIcon name="message-square" size={13} />
              Platform Operations
            </span>
            <h1 className="admin-page-title">Enquiries &amp; Operations Console</h1>
            <p className="admin-page-subtitle">
              Inspect couple enquiries, vendor responses, quotations, advance payments, and scheduled visits across all services.
            </p>
          </div>
          <div className="admin-page-actions">
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              onClick={loadData}
              disabled={loading}
              title="Reload enquiries and appointments"
            >
              <FeatherIcon name="refresh-cw" size={15} />
              <span>{loading ? 'Refreshing…' : 'Refresh'}</span>
            </button>
            <Link to="/admin/bookings" className="admin-btn admin-btn-primary">
              <FeatherIcon name="calendar" size={15} />
              <span>View Bookings</span>
            </Link>
          </div>
        </header>
      )}

      <AdminFeedbackBanner type="error" message={error} onDismiss={() => setError('')} />
      <AdminFeedbackBanner type="success" message={reminderNotice} onDismiss={() => setReminderNotice('')} />

      {/* Top View Switcher */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="admin-segmented-tabs" role="tablist" aria-label="Operations view mode">
          <button
            type="button"
            role="tab"
            aria-selected={activeAdminView === 'inquiries'}
            className={`admin-segmented-tab ${activeAdminView === 'inquiries' ? 'active' : ''}`}
            onClick={() => setActiveAdminView('inquiries')}
          >
            <FeatherIcon name="message-square" size={14} />
            <span>All Enquiries</span>
            <span className="admin-tab-count">{enquiries.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeAdminView === 'appointments'}
            className={`admin-segmented-tab ${activeAdminView === 'appointments' ? 'active' : ''}`}
            onClick={() => setActiveAdminView('appointments')}
          >
            <FeatherIcon name="clock" size={14} />
            <span>Scheduled Visits &amp; Tastings</span>
            <span className="admin-tab-count">{appointments.length}</span>
          </button>
        </div>

        {!showHeader && (
          <Link to="/admin/enquiries" className="admin-btn admin-btn-secondary admin-btn-sm">
            <FeatherIcon name="external-link" size={14} />
            <span>Open Full Enquiries Console</span>
          </Link>
        )}
      </div>

      {/* Enquiries View */}
      {activeAdminView === 'inquiries' && (
        <div className="card mb-0">
          <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-3">
            <div className="admin-segmented-tabs">
              {SERVICE_TABS.map((tab) => {
                const count = stats[tab.key] ?? enquiries.filter((e) => e.enquiryType === tab.key).length;
                const isActive = activeServiceTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setActiveServiceTab(tab.key);
                      setStatusFilter('');
                    }}
                    className={`admin-segmented-tab ${isActive ? 'active' : ''}`}
                  >
                    <FeatherIcon name={tab.icon} size={14} />
                    <span>{tab.label}</span>
                    <span className="admin-tab-count">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="d-flex align-items-center gap-2 flex-wrap">
              {pendingCountForTab > 0 && (
                <Link to={activeTabConfig.manageLink} className="admin-btn admin-btn-sm admin-btn-edit">
                  <FeatherIcon name="alert-circle" size={14} />
                  <span>{pendingCountForTab} Pending Listing{pendingCountForTab > 1 ? 's' : ''}</span>
                </Link>
              )}
              <Link to={activeTabConfig.manageLink} className="admin-btn admin-btn-sm admin-btn-secondary">
                <span>Manage {activeTabConfig.label}</span>
                <FeatherIcon name="chevron-right" size={14} />
              </Link>
            </div>
          </div>

          {/* Search, Filter & Pipeline Strip */}
          <div className="card-body border-bottom bg-light-subtle py-3">
            <div className="row g-3 align-items-center">
              <div className="col-lg-5">
                <div className="admin-search-input-wrap" style={{ maxWidth: '100%' }}>
                  <FeatherIcon name="search" size={15} />
                  <input
                    type="search"
                    className="form-control form-control-sm"
                    placeholder={`Search ${activeTabConfig.label.toLowerCase()} by ID, customer, vendor, city, or event…`}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>
              <div className="col-sm-6 col-lg-3">
                <div className="d-flex align-items-center gap-2">
                  <FeatherIcon name="filter" size={14} className="text-muted flex-shrink-0" />
                  <select
                    className="form-select form-select-sm"
                    aria-label="Filter enquiries by workflow stage"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="">All Workflow Stages</option>
                    <option value="Inquiry Sent">Enquiry Sent</option>
                    <option value="Visit Requested">Visit Requested</option>
                    <option value="Visit Scheduled">Visit Scheduled</option>
                    <option value="Visit Completed">Visit Completed</option>
                    <option value="Tasting Requested">Tasting Requested</option>
                    <option value="Tasting Scheduled">Tasting Scheduled</option>
                    <option value="Tasting Completed">Tasting Completed</option>
                    <option value="Quotation Sent">Quotation Sent</option>
                    <option value="Revision Requested">Revision Requested</option>
                    <option value="Accepted">Accepted</option>
                    <option value="Booking Confirmed">Booking Confirmed</option>
                    <option value="Advance Paid">Advance Paid</option>
                    <option value="Completed">Completed</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
              </div>
              <div className="col-sm-6 col-lg-4 d-flex justify-content-lg-end gap-3 small flex-wrap">
                <div>
                  <span className="text-muted">Quoted Total:</span>{' '}
                  <strong style={{ color: '#493449' }}>{formatINR(tabFinancialTotals.totalValue, '₹0')}</strong>
                </div>
                <div>
                  <span className="text-muted">Accepted Value:</span>{' '}
                  <strong className="text-success">{formatINR(tabFinancialTotals.acceptedValue, '₹0')}</strong>
                </div>
              </div>
            </div>
          </div>

          <div className="card-body p-0">
            {loading ? (
              <div className="p-3">
                <AdminLoadingState message={`Loading ${activeTabConfig.label.toLowerCase()} enquiries…`} />
              </div>
            ) : tabRows.length === 0 ? (
              <div className="p-3">
                <AdminEmptyState
                  icon="message-square"
                  title={`No ${activeTabConfig.label.toLowerCase()} enquiries match this view`}
                  description={
                    search || statusFilter
                      ? 'Try clearing your search text or changing the workflow stage filter.'
                      : 'Couple enquiries for this service category will appear here once submitted.'
                  }
                  action={
                    (search || statusFilter) && (
                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary admin-btn-sm"
                        onClick={() => {
                          setSearch('');
                          setStatusFilter('');
                        }}
                      >
                        Reset Filters
                      </button>
                    )
                  }
                />
              </div>
            ) : (
              <div className="admin-inquiry-list">
                {tabRows.map((item) => {
                  const fs = item.financialSummary || {};
                  const finalAmt = Number(fs.finalAmount || item.quoteAmount || 0);
                  const latestMsg = item.latestResponse?.vendorMessage;

                  return (
                    <article className="admin-inquiry-card" key={`${item.enquiryType}-${item._id}`}>
                      {/* Top Header: Enquiry ID, Category, Created Date, Status */}
                      <div className="admin-inquiry-card-header">
                        <div className="min-w-0">
                          <div className="d-flex align-items-center flex-wrap gap-2 mb-1">
                            <span className={`admin-category-pill pill-${item.enquiryType}`}>
                              {CATEGORY_LABELS[item.enquiryType] || item.enquiryType}
                            </span>
                            <span className="badge bg-light text-dark border font-monospace" title={`Full ID: ${item._id}`}>
                              ID {formatShortId(item._id)}
                            </span>
                            <span className="text-muted small d-inline-flex align-items-center gap-1">
                              <FeatherIcon name="clock" size={12} />
                              Created {formatDate(item.createdAt)}
                            </span>
                          </div>
                          <h3 className="admin-inquiry-customer">{formatText(item.serviceName, activeTabConfig.label)}</h3>
                        </div>
                        <div className="d-flex flex-column align-items-end gap-1 flex-shrink-0">
                          <AdminStatusBadge status={item.status} label={item.workflowStage} />
                          {finalAmt > 0 && (
                            <AdminStatusBadge
                              status={DEPOSIT_STATUS_MAP[fs.depositStatus] || 'pending'}
                              label={`Payment: ${fs.depositStatus || 'Pending'}`}
                            />
                          )}
                        </div>
                      </div>

                      {/* Customer vs Vendor Separation */}
                      <div className="row g-2 py-2 border-bottom">
                        <div className="col-md-6">
                          <div className="p-2 rounded border bg-light-subtle h-100">
                            <span className="admin-inquiry-label">Customer</span>
                            <div className="fw-semibold text-dark small mb-1">{formatText(item.customerName, 'Customer')}</div>
                            <div className="d-flex flex-wrap gap-2 small text-muted">
                              <span className="d-inline-flex align-items-center gap-1">
                                <FeatherIcon name="mail" size={12} />
                                {formatText(item.customerEmail)}
                              </span>
                              <span className="d-inline-flex align-items-center gap-1">
                                <FeatherIcon name="phone" size={12} />
                                {formatText(item.customerPhone)}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="col-md-6">
                          <div className="p-2 rounded border bg-light-subtle h-100">
                            <span className="admin-inquiry-label">Vendor Partner</span>
                            <div className="fw-semibold text-dark small mb-1">{formatText(item.vendorName, 'Not assigned')}</div>
                            <div className="d-flex flex-wrap gap-2 small text-muted">
                              <span className="d-inline-flex align-items-center gap-1">
                                <FeatherIcon name="mail" size={12} />
                                {formatText(item.vendorEmail)}
                              </span>
                              <span className="d-inline-flex align-items-center gap-1">
                                <FeatherIcon name="phone" size={12} />
                                {formatText(item.vendorPhone)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Core Event Metadata */}
                      <div className="admin-inquiry-details">
                        <div>
                          <span className="admin-inquiry-label">Event Type</span>
                          <strong>{formatText(item.eventType)}</strong>
                        </div>
                        <div>
                          <span className="admin-inquiry-label">Event Date &amp; Time</span>
                          <strong>{formatDate(item.eventDate, { utc: true })}</strong>
                          {item.eventTime && <span className="small text-muted d-block">{item.eventTime}</span>}
                        </div>
                        <div>
                          <span className="admin-inquiry-label">Guest Count</span>
                          <strong>{item.guestCount ? `${item.guestCount} guests` : 'Not provided'}</strong>
                        </div>
                        <div>
                          <span className="admin-inquiry-label">Location</span>
                          <strong>{formatText(item.city)}</strong>
                          {item.serviceDetails?.venueName && item.enquiryType !== 'venue' && (
                            <span className="small text-muted d-block">Venue: {item.serviceDetails.venueName}</span>
                          )}
                        </div>
                      </div>

                      {/* Customer Message Preview */}
                      {item.message && (
                        <div className="mt-2 p-2 rounded border bg-white small text-secondary">
                          <span className="admin-inquiry-label mb-1">Customer Message</span>
                          <p className="mb-0 text-dark" style={{ whiteSpace: 'pre-line', lineHeight: 1.45 }}>
                            {item.message.length > 220 ? `${item.message.slice(0, 220)}…` : item.message}
                          </p>
                        </div>
                      )}

                      {/* Appointment Summary (Visit / Tasting) */}
                      {item.appointmentSummary && (
                        <div className="admin-inquiry-appointment">
                          <span className="d-inline-flex align-items-center gap-2">
                            <FeatherIcon name="calendar" size={14} />
                            <strong>
                              {item.appointmentSummary.type}: {formatDate(item.appointmentSummary.date, { utc: true })}
                              {item.appointmentSummary.time ? ` at ${item.appointmentSummary.time}` : ''}
                            </strong>
                          </span>
                          <span className="d-inline-flex align-items-center gap-2">
                            <AdminStatusBadge status={item.appointmentSummary.status} />
                            {item.appointmentSummary.reminderSent && (
                              <span className="admin-tag-chip">2-Day Reminder Sent</span>
                            )}
                          </span>
                        </div>
                      )}

                      {/* Quotation & Action Footer */}
                      <div className="admin-inquiry-financial">
                        <div className="admin-inquiry-financial-summary">
                          <span className="admin-inquiry-label">Quotation &amp; Latest Response</span>
                          {finalAmt > 0 ? (
                            <div className="d-flex flex-wrap align-items-center gap-3 small">
                              <span>
                                Total: <strong className="admin-inquiry-total">{formatINR(finalAmt)}</strong>
                              </span>
                              <span className="text-muted">
                                Advance ({fs.advancePercentage || 30}%): <strong className="text-dark">{formatINR(fs.advanceAmount)}</strong>
                              </span>
                              <span className="text-muted">
                                Remaining: <strong className="text-dark">{formatINR(fs.remainingAmount)}</strong>
                              </span>
                            </div>
                          ) : (
                            <span className="small text-muted">
                              {item.budget ? `Client budget: ${item.budget}` : 'Awaiting quotation from vendor'}
                            </span>
                          )}
                          {latestMsg && (
                            <div className="w-100 small text-muted mt-1">
                              <strong>Vendor note:</strong> {latestMsg.length > 140 ? `${latestMsg.slice(0, 140)}…` : latestMsg}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          className="admin-btn admin-btn-view admin-btn-sm admin-inquiry-breakdown"
                          onClick={() => setSelectedEnquiry(item)}
                        >
                          <FeatherIcon name="eye" size={14} />
                          <span>View Details</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Scheduled Visits & Food Tastings View */}
      {activeAdminView === 'appointments' && (
        <div className="card mb-0">
          <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div>
              <h5 className="card-title mb-0">Scheduled Venue Visits &amp; Food Tastings</h5>
              <small className="text-muted">
                Automated 2-day advance alerts notify both customer and vendor 48 hours before confirmed appointments.
              </small>
            </div>
            <button
              type="button"
              className="admin-btn admin-btn-primary admin-btn-sm"
              onClick={handleRunReminders}
              disabled={runningReminders}
            >
              <FeatherIcon name="bell" size={14} />
              <span>{runningReminders ? 'Checking Window…' : 'Run 2-Day Reminders'}</span>
            </button>
          </div>
          <div className="card-body p-0">
            {loading ? (
              <div className="p-3">
                <AdminLoadingState message="Loading scheduled appointments…" />
              </div>
            ) : appointments.length === 0 ? (
              <div className="p-3">
                <AdminEmptyState
                  icon="calendar"
                  title="No scheduled appointments in the next 14 days"
                  description="Confirmed venue visits and catering food tastings will appear here automatically."
                />
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Appointment</th>
                      <th>Customer &amp; Vendor</th>
                      <th>Scheduled Date &amp; Time</th>
                      <th>Window</th>
                      <th className="text-end">Reminder Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {appointments.map((appt) => (
                      <tr key={`${appt.serviceType}-${appt.enquiryId}`}>
                        <td>
                          <span className={`admin-category-pill pill-${appt.serviceType === 'venue' ? 'venue' : 'catering'}`}>
                            {appt.appointmentType}
                          </span>
                          <div className="fw-semibold text-dark mt-1">{appt.serviceName}</div>
                        </td>
                        <td>
                          <div className="fw-semibold text-dark">{appt.userName}</div>
                          <div className="small text-muted">Vendor: {appt.vendorName}</div>
                        </td>
                        <td>
                          <div className="fw-semibold text-dark">{formatDate(appt.scheduledDate, { utc: true })}</div>
                          <div className="small text-muted">{appt.scheduledTime || 'Time not specified'}</div>
                        </td>
                        <td>
                          <span className="admin-tag-chip">
                            {appt.daysUntil === 0
                              ? 'Today'
                              : appt.daysUntil === 1
                              ? 'Tomorrow'
                              : `In ${appt.daysUntil} day(s)`}
                          </span>
                        </td>
                        <td className="text-end">
                          {appt.reminderSent ? (
                            <AdminStatusBadge status="approved" label="Reminder Sent" />
                          ) : appt.daysUntil <= 2 ? (
                            <AdminStatusBadge status="pending" label="In 2-Day Window" />
                          ) : (
                            <AdminStatusBadge status="quotation_sent" label="Scheduled (48h prior)" />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full Enquiry Details Modal */}
      {selectedEnquiry && (
        <AdminModal
          title={formatText(selectedEnquiry.serviceName, 'Enquiry Details')}
          subtitle={`${CATEGORY_LABELS[selectedEnquiry.enquiryType] || selectedEnquiry.enquiryType} · Enquiry ID ${selectedEnquiry._id}`}
          size="lg"
          onClose={() => setSelectedEnquiry(null)}
          footer={
            <button type="button" className="admin-btn admin-btn-cancel" onClick={() => setSelectedEnquiry(null)}>
              Close
            </button>
          }
        >
          {/* Status & Timestamps */}
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <AdminStatusBadge status={selectedEnquiry.status} label={selectedEnquiry.workflowStage} />
              {selectedEnquiry.financialSummary?.finalAmount > 0 && (
                <AdminStatusBadge
                  status={DEPOSIT_STATUS_MAP[selectedEnquiry.financialSummary.depositStatus] || 'pending'}
                  label={`Payment: ${selectedEnquiry.financialSummary.depositStatus}`}
                />
              )}
            </div>
            <span className="small text-muted">Submitted on {formatDateTime(selectedEnquiry.createdAt)}</span>
          </div>

          {/* Customer & Vendor Cards */}
          <div className="row g-3 mb-3">
            <div className="col-md-6">
              <div className="admin-section-box h-100 mb-0">
                <div className="admin-section-box-title">
                  <FeatherIcon name="user" size={14} />
                  Customer Details
                </div>
                <div className="d-flex flex-column gap-1 small">
                  <strong className="text-dark">{formatText(selectedEnquiry.customerName)}</strong>
                  <span className="text-muted d-inline-flex align-items-center gap-1">
                    <FeatherIcon name="mail" size={13} />
                    {formatText(selectedEnquiry.customerEmail)}
                  </span>
                  <span className="text-muted d-inline-flex align-items-center gap-1">
                    <FeatherIcon name="phone" size={13} />
                    {formatText(selectedEnquiry.customerPhone)}
                  </span>
                </div>
              </div>
            </div>
            <div className="col-md-6">
              <div className="admin-section-box h-100 mb-0">
                <div className="admin-section-box-title">
                  <FeatherIcon name="briefcase" size={14} />
                  Vendor Details
                </div>
                <div className="d-flex flex-column gap-1 small">
                  <strong className="text-dark">{formatText(selectedEnquiry.vendorName)}</strong>
                  {selectedEnquiry.vendorContactName && (
                    <span className="text-muted">Contact person: {selectedEnquiry.vendorContactName}</span>
                  )}
                  <span className="text-muted d-inline-flex align-items-center gap-1">
                    <FeatherIcon name="mail" size={13} />
                    {formatText(selectedEnquiry.vendorEmail)}
                  </span>
                  <span className="text-muted d-inline-flex align-items-center gap-1">
                    <FeatherIcon name="phone" size={13} />
                    {formatText(selectedEnquiry.vendorPhone)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Event & Service Requirements */}
          <div className="admin-section-box">
            <div className="admin-section-box-title">
              <FeatherIcon name="calendar" size={14} />
              Event &amp; Service Requirements
            </div>
            <div className="admin-kv-grid mb-2">
              <div>
                <span className="admin-kv-label">Event Type</span>
                <span className="admin-kv-value">{formatText(selectedEnquiry.eventType)}</span>
              </div>
              <div>
                <span className="admin-kv-label">Event Date &amp; Time</span>
                <span className="admin-kv-value">
                  {formatDate(selectedEnquiry.eventDate, { utc: true })}
                  {selectedEnquiry.eventTime ? ` (${selectedEnquiry.eventTime})` : ''}
                </span>
              </div>
              <div>
                <span className="admin-kv-label">Guest Count</span>
                <span className="admin-kv-value">
                  {selectedEnquiry.guestCount ? `${selectedEnquiry.guestCount} guests` : 'Not provided'}
                </span>
              </div>
              <div>
                <span className="admin-kv-label">Event Location</span>
                <span className="admin-kv-value">{formatText(selectedEnquiry.city)}</span>
              </div>
              {selectedEnquiry.serviceDetails?.venueName && (
                <div>
                  <span className="admin-kv-label">Venue</span>
                  <span className="admin-kv-value">{selectedEnquiry.serviceDetails.venueName}</span>
                </div>
              )}
              {selectedEnquiry.budget && (
                <div>
                  <span className="admin-kv-label">Client Budget</span>
                  <span className="admin-kv-value">{selectedEnquiry.budget}</span>
                </div>
              )}
            </div>

            {/* Category-specific fields */}
            {selectedEnquiry.enquiryType === 'venue' && selectedEnquiry.serviceDetails && (
              <div className="admin-tag-list mt-2">
                {selectedEnquiry.serviceDetails.preferredVenueType && (
                  <span className="admin-tag-chip">Preferred Type: {selectedEnquiry.serviceDetails.preferredVenueType}</span>
                )}
                {selectedEnquiry.serviceDetails.roomsNeeded > 0 && (
                  <span className="admin-tag-chip">Rooms Needed: {selectedEnquiry.serviceDetails.roomsNeeded}</span>
                )}
                {selectedEnquiry.serviceDetails.cateringRequired && <span className="admin-tag-chip">Catering Required</span>}
                {selectedEnquiry.serviceDetails.decorationRequired && <span className="admin-tag-chip">Decoration Required</span>}
                {selectedEnquiry.serviceDetails.djRequired && <span className="admin-tag-chip">DJ Required</span>}
              </div>
            )}

            {selectedEnquiry.enquiryType === 'catering' && selectedEnquiry.serviceDetails && (
              <div className="d-flex flex-column gap-1 small mt-2 pt-2 border-top">
                {selectedEnquiry.serviceDetails.foodPreference && (
                  <div><strong>Dietary Preference:</strong> {selectedEnquiry.serviceDetails.foodPreference}</div>
                )}
                {selectedEnquiry.serviceDetails.cuisines?.length > 0 && (
                  <div><strong>Cuisines:</strong> {formatList(selectedEnquiry.serviceDetails.cuisines)}</div>
                )}
                {selectedEnquiry.serviceDetails.mealTypes?.length > 0 && (
                  <div><strong>Meal Types:</strong> {formatList(selectedEnquiry.serviceDetails.mealTypes)}</div>
                )}
                {selectedEnquiry.serviceDetails.selectedPackage && (
                  <div><strong>Selected Package:</strong> {selectedEnquiry.serviceDetails.selectedPackage}</div>
                )}
                {selectedEnquiry.serviceDetails.liveCounters?.length > 0 && (
                  <div><strong>Live Counters:</strong> {formatList(selectedEnquiry.serviceDetails.liveCounters)}</div>
                )}
                {selectedEnquiry.serviceDetails.specialFoodRequirements && (
                  <div><strong>Special Requirements:</strong> {selectedEnquiry.serviceDetails.specialFoodRequirements}</div>
                )}
              </div>
            )}

            {selectedEnquiry.enquiryType === 'decorator' && selectedEnquiry.serviceDetails && (
              <div className="d-flex flex-column gap-1 small mt-2 pt-2 border-top">
                {selectedEnquiry.serviceDetails.style && (
                  <div><strong>Preferred Style:</strong> {selectedEnquiry.serviceDetails.style}</div>
                )}
                {selectedEnquiry.serviceDetails.decorationsRequired?.length > 0 && (
                  <div><strong>Decorations Requested:</strong> {formatList(selectedEnquiry.serviceDetails.decorationsRequired)}</div>
                )}
              </div>
            )}

            <div className="mt-3 pt-2 border-top small">
              <span className="admin-kv-label mb-1">Customer Message</span>
              <p className="mb-0 text-dark" style={{ whiteSpace: 'pre-line', lineHeight: 1.5 }}>
                {formatText(selectedEnquiry.message, 'No additional message provided by customer.')}
              </p>
            </div>
          </div>

          {/* Appointment / Tasting Details */}
          {selectedEnquiry.appointmentSummary && (
            <div className="admin-section-box">
              <div className="admin-section-box-title">
                <FeatherIcon name="clock" size={14} />
                {selectedEnquiry.appointmentSummary.type} Details
              </div>
              <div className="admin-kv-grid small">
                <div>
                  <span className="admin-kv-label">Scheduled Date &amp; Time</span>
                  <span className="admin-kv-value">
                    {formatDate(selectedEnquiry.appointmentSummary.date, { utc: true })}
                    {selectedEnquiry.appointmentSummary.time ? ` at ${selectedEnquiry.appointmentSummary.time}` : ''}
                  </span>
                </div>
                <div>
                  <span className="admin-kv-label">Appointment Status</span>
                  <AdminStatusBadge status={selectedEnquiry.appointmentSummary.status} />
                </div>
              </div>
              {selectedEnquiry.appointmentSummary.vendorResponseMessage && (
                <p className="small mb-1 mt-2">
                  <strong>Vendor response:</strong> {selectedEnquiry.appointmentSummary.vendorResponseMessage}
                </p>
              )}
              {selectedEnquiry.appointmentSummary.customMenuDetails && (
                <p className="small mb-1">
                  <strong>Custom menu notes:</strong> {selectedEnquiry.appointmentSummary.customMenuDetails}
                </p>
              )}
              {selectedEnquiry.appointmentSummary.customMenuPdfs?.length > 0 && (
                <div className="d-flex flex-wrap gap-2 mt-2">
                  {selectedEnquiry.appointmentSummary.customMenuPdfs.map((menu, idx) => (
                    <div key={menu._id || `${menu.fileName}-${idx}`} className="d-inline-flex gap-1">
                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary admin-btn-sm"
                        onClick={() => openPdfPreview(menu.fileUrl, menu.title || menu.fileName || 'Menu.pdf')}
                      >
                        <FeatherIcon name="file-text" size={13} />
                        <span>{menu.title || menu.fileName || 'Custom Menu PDF'}</span>
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary admin-btn-sm admin-btn-icon"
                        onClick={() => downloadPdf(menu.fileUrl, menu.fileName || 'Menu.pdf')}
                        title="Download Menu PDF"
                        aria-label="Download Menu PDF"
                      >
                        <FeatherIcon name="download" size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Latest Vendor Response & Quotation Breakdown */}
          <div className="admin-section-box mb-0">
            <div className="admin-section-box-title">
              <FeatherIcon name="credit-card" size={14} />
              Latest Response, Quotation &amp; Payment
            </div>

            {selectedEnquiry.latestResponse &&
              (selectedEnquiry.latestResponse.availabilityStatus ||
                selectedEnquiry.latestResponse.vendorMessage ||
                selectedEnquiry.latestResponse.userRevisionNotes ||
                selectedEnquiry.latestResponse.rejectionReason ||
                selectedEnquiry.latestResponse.cancellationReason) && (
                <div className="mb-3 pb-2 border-bottom small d-flex flex-column gap-1">
                  {selectedEnquiry.latestResponse.availabilityStatus && (
                    <div>
                      <strong>Availability:</strong>{' '}
                      {AVAILABILITY_LABELS[selectedEnquiry.latestResponse.availabilityStatus] ||
                        selectedEnquiry.latestResponse.availabilityStatus}
                      {selectedEnquiry.latestResponse.respondedAt && (
                        <span className="text-muted"> · Updated {formatDateTime(selectedEnquiry.latestResponse.respondedAt)}</span>
                      )}
                    </div>
                  )}
                  {selectedEnquiry.latestResponse.vendorMessage && (
                    <div>
                      <strong>Vendor Note:</strong>{' '}
                      <span style={{ whiteSpace: 'pre-line' }}>{selectedEnquiry.latestResponse.vendorMessage}</span>
                    </div>
                  )}
                  {selectedEnquiry.latestResponse.userRevisionNotes && (
                    <div className="text-warning-emphasis">
                      <strong>Customer Revision Note:</strong> {selectedEnquiry.latestResponse.userRevisionNotes}
                    </div>
                  )}
                  {selectedEnquiry.latestResponse.rejectionReason && (
                    <div className="text-danger">
                      <strong>Rejection Reason:</strong> {selectedEnquiry.latestResponse.rejectionReason}
                    </div>
                  )}
                  {selectedEnquiry.latestResponse.cancellationReason && (
                    <div className="text-danger">
                      <strong>Cancellation Reason:</strong> {selectedEnquiry.latestResponse.cancellationReason}
                    </div>
                  )}
                </div>
              )}

            {(() => {
              const fs = selectedEnquiry.financialSummary || {};
              const finalAmt = Number(fs.finalAmount || selectedEnquiry.quoteAmount || 0);
              if (finalAmt <= 0) {
                return <div className="small text-muted">No official quotation has been issued yet.</div>;
              }
              return (
                <>
                  <div className="admin-kv-grid small">
                    {fs.quotationNumber && (
                      <div>
                        <span className="admin-kv-label">Quotation Number</span>
                        <span className="admin-kv-value">{fs.quotationNumber}</span>
                      </div>
                    )}
                    <div>
                      <span className="admin-kv-label">Base Amount</span>
                      <span className="admin-kv-value">{formatINR(fs.baseAmount)}</span>
                    </div>
                    {fs.perEventTotal > 0 && (
                      <div>
                        <span className="admin-kv-label">Events Subtotal</span>
                        <span className="admin-kv-value">{formatINR(fs.perEventTotal)}</span>
                      </div>
                    )}
                    <div>
                      <span className="admin-kv-label">Extra Charges</span>
                      <span className="admin-kv-value">{formatINR(fs.extraCharges)}</span>
                    </div>
                    <div>
                      <span className="admin-kv-label">GST / Tax</span>
                      <span className="admin-kv-value">{formatINR(fs.taxAmount)}</span>
                    </div>
                    {fs.discountAmount > 0 && (
                      <div>
                        <span className="admin-kv-label">Discount</span>
                        <span className="admin-kv-value text-danger">-{formatINR(fs.discountAmount)}</span>
                      </div>
                    )}
                    <div>
                      <span className="admin-kv-label">Total Quotation</span>
                      <span className="admin-kv-value" style={{ color: '#493449' }}>{formatINR(finalAmt)}</span>
                    </div>
                    <div>
                      <span className="admin-kv-label">Advance ({fs.advancePercentage || 30}%)</span>
                      <span className="admin-kv-value">{formatINR(fs.advanceAmount)}</span>
                    </div>
                    <div>
                      <span className="admin-kv-label">Remaining Balance</span>
                      <span className="admin-kv-value">{formatINR(fs.remainingAmount)}</span>
                    </div>
                    <div>
                      <span className="admin-kv-label">Deposit Status</span>
                      <span className="admin-kv-value">{formatText(fs.depositStatus, 'Pending')}</span>
                    </div>
                    {fs.securityDeposit > 0 && (
                      <div>
                        <span className="admin-kv-label">Security Deposit</span>
                        <span className="admin-kv-value">{formatINR(fs.securityDeposit)}</span>
                      </div>
                    )}
                  </div>
                  {fs.advancePaid && (
                    <div className="mt-3">
                      <AdvancePaymentRecord
                        paid={fs.advancePaid}
                        paidAmount={fs.advancePaidAmount}
                        paymentReference={fs.paymentReference}
                        transactionId={fs.transactionId}
                        paidAt={fs.advancePaidAt}
                        paymentMethod={fs.paymentMethod}
                      />
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </AdminModal>
      )}
    </div>
  );
}
