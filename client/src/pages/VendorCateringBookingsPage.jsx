import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getVendorCatering } from '../services/cateringService';
import AdvancePaymentRecord from '../components/AdvancePaymentRecord';
import {
  createTestCateringInquiry,
  getVendorCateringInquiries,
} from '../services/cateringInquiryService';
import { getChatUnreadCounts } from '../services/chatService';
import ChatTriggerButton from '../components/ChatTriggerButton';
import InquiryChatDrawer from '../components/InquiryChatDrawer';
import FeatherIcon from '../components/adminkit/FeatherIcon';
import AdminStatusBadge from '../components/admin/AdminStatusBadge';
import {
  AdminEmptyState,
  AdminFeedbackBanner,
  AdminLoadingState,
} from '../components/admin/AdminPageStates';
import {
  formatDate,
  formatINR,
  formatList,
  formatShortId,
  formatText,
} from '../components/admin/adminFormatters';

const STATUS_TABS = [
  { key: 'all', label: 'All Inquiries' },
  { key: 'pending', label: 'Pending / Tasting' },
  { key: 'quoted', label: 'Quoted / Accepted' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'completed', label: 'Completed' },
];

export default function VendorCateringBookingsPage() {
  const [inquiries, setInquiries] = useState([]);
  const [vendorCatering, setVendorCatering] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState('');
  const [unreadMap, setUnreadMap] = useState({});
  const [chatTarget, setChatTarget] = useState(null);

  const refresh = useCallback(async () => {
    const [inqData, catData, unreadData] = await Promise.all([
      getVendorCateringInquiries(),
      getVendorCatering(),
      getChatUnreadCounts('catering').catch(() => ({ byInquiry: {} })),
    ]);
    setInquiries(inqData || []);
    setUnreadMap(unreadData?.byInquiry || {});
    if (catData && catData.length > 0) {
      setVendorCatering(catData[0]);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      getVendorCateringInquiries(),
      getVendorCatering(),
      getChatUnreadCounts('catering').catch(() => ({ byInquiry: {} })),
    ])
      .then(([inqData, catData, unreadData]) => {
        if (active) {
          setInquiries(inqData || []);
          setUnreadMap(unreadData?.byInquiry || {});
          if (catData && catData.length > 0) {
            setVendorCatering(catData[0]);
          }
        }
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'Could not load your catering inquiries.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const summary = useMemo(() => {
    return {
      total: inquiries.length,
      pending: inquiries.filter((i) =>
        ['pending', 'tasting_requested', 'tasting_scheduled', 'tasting_ok'].includes(i.status)
      ).length,
      quoted: inquiries.filter((i) => ['quotation_sent', 'revision_requested', 'accepted'].includes(i.status)).length,
      confirmed: inquiries.filter((i) => ['confirmed', 'advance_paid'].includes(i.status)).length,
    };
  }, [inquiries]);

  const filteredInquiries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inquiries.filter((item) => {
      if (statusFilter === 'pending') {
        if (!['pending', 'tasting_requested', 'tasting_scheduled', 'tasting_ok'].includes(item.status)) return false;
      } else if (statusFilter === 'quoted') {
        if (!['quotation_sent', 'revision_requested', 'accepted'].includes(item.status)) return false;
      } else if (statusFilter === 'confirmed') {
        if (!['confirmed', 'advance_paid'].includes(item.status)) return false;
      } else if (statusFilter === 'completed') {
        if (item.status !== 'completed') return false;
      }

      if (!q) return true;
      return (
        String(item._id || '').toLowerCase().includes(q) ||
        item.userName?.toLowerCase().includes(q) ||
        item.user?.name?.toLowerCase().includes(q) ||
        item.userEmail?.toLowerCase().includes(q) ||
        item.city?.toLowerCase().includes(q) ||
        item.venueName?.toLowerCase().includes(q) ||
        item.eventType?.toLowerCase().includes(q)
      );
    });
  }, [inquiries, statusFilter, search]);

  const handleCreateTestEnquiry = async () => {
    if (!vendorCatering) {
      setError('You need an active Catering service to generate a test enquiry. Please add a Catering service first.');
      return;
    }

    setWorking('test-enquiry');
    setError('');
    setNotice('');

    try {
      await createTestCateringInquiry(vendorCatering._id);
      setNotice('Test catering enquiry created successfully. Review it in the list below.');
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to create test catering enquiry.');
    } finally {
      setWorking('');
    }
  };

  return (
    <main className="venue-management-page">
      <header className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">
            <FeatherIcon name="coffee" size={13} />
            Vendor Workspace
          </span>
          <h1 className="admin-page-title">Catering Inquiries &amp; Food Requests</h1>
          <p className="admin-page-subtitle">
            Review couple meal preferences, manage tasting appointments, and issue per-plate quotations.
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
            <span>{working === 'test-enquiry' ? 'Generating…' : 'Send Test Food Enquiry'}</span>
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={() => {
              setLoading(true);
              refresh().finally(() => setLoading(false));
            }}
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
            <div className="admin-kpi-label">Total Inquiries</div>
            <div className="admin-kpi-value">{loading ? '—' : summary.total}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="message-square" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-amber">
          <div>
            <div className="admin-kpi-label">Pending / Tasting</div>
            <div className="admin-kpi-value">{loading ? '—' : summary.pending}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="clock" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-blue">
          <div>
            <div className="admin-kpi-label">Quoted / Accepted</div>
            <div className="admin-kpi-value">{loading ? '—' : summary.quoted}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="file-text" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-green">
          <div>
            <div className="admin-kpi-label">Confirmed Bookings</div>
            <div className="admin-kpi-value">{loading ? '—' : summary.confirmed}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="check-circle" size={18} /></div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="admin-toolbar">
        <div className="admin-segmented-tabs" role="group" aria-label="Filter catering inquiries">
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
              placeholder="Search customer, city, venue, or ID…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {loading && <AdminLoadingState message="Loading catering inquiries…" />}

      {!loading && !error && filteredInquiries.length === 0 && (
        <AdminEmptyState
          icon="coffee"
          title="No catering inquiries found"
          description={
            search || statusFilter !== 'all'
              ? 'Try clearing your search or changing the status filter.'
              : 'Customer catering requests will appear here, or you can send a test enquiry above.'
          }
          action={
            inquiries.length === 0 && (
              <button
                type="button"
                className="admin-btn admin-btn-primary admin-btn-sm"
                onClick={handleCreateTestEnquiry}
              >
                <FeatherIcon name="plus" size={14} />
                <span>Send Test Food Enquiry</span>
              </button>
            )
          }
        />
      )}

      {!loading && filteredInquiries.length > 0 && (
        <div className="admin-entity-list">
          {filteredInquiries.map((inquiry) => {
            const customerName =
              inquiry.userName ||
              (inquiry.user ? `${inquiry.user.name || inquiry.user.firstName || ''}`.trim() : '') ||
              'Customer';

            return (
              <article className="admin-entity-card" key={inquiry._id}>
                <div className="admin-entity-head">
                  <div className="min-w-0">
                    <div className="admin-entity-subline mb-1">
                      <span className="admin-category-pill pill-catering">Catering Enquiry</span>
                      <span className="badge bg-light text-dark border font-monospace" title={`Inquiry ID: ${inquiry._id}`}>
                        ID {formatShortId(inquiry._id)}
                      </span>
                      {inquiry.isTest && <span className="admin-tag-chip">Test Enquiry</span>}
                    </div>
                    <h2 className="admin-entity-title">{customerName}</h2>
                    <div className="admin-entity-subline">
                      <span className="d-inline-flex align-items-center gap-1">
                        <FeatherIcon name="mail" size={12} />
                        {formatText(inquiry.userEmail || inquiry.user?.email)}
                      </span>
                      <span className="d-inline-flex align-items-center gap-1">
                        <FeatherIcon name="phone" size={12} />
                        {formatText(inquiry.userPhone || inquiry.user?.phone)}
                      </span>
                    </div>
                  </div>

                  <div className="d-flex align-items-center gap-2 flex-wrap flex-shrink-0">
                    <ChatTriggerButton
                      label="Chat with Client"
                      unreadCount={unreadMap[`catering:${inquiry._id}`] || 0}
                      onClick={() =>
                        setChatTarget({
                          inquiryId: inquiry._id,
                          counterpartName: customerName,
                        })
                      }
                    />
                    <AdminStatusBadge status={inquiry.status} />
                  </div>
                </div>

                {/* Details Grid */}
                <div className="admin-meta-grid">
                  <div>
                    <span className="admin-meta-item-label">Event &amp; Date</span>
                    <span className="admin-meta-item-value">
                      {formatText(inquiry.eventType)} · {formatDate(inquiry.eventDate, { utc: true })}
                    </span>
                    <span className="small text-muted d-block">{inquiry.generalTimingSlot || 'Full Day'}</span>
                  </div>
                  <div>
                    <span className="admin-meta-item-label">City / Venue</span>
                    <span className="admin-meta-item-value">
                      {formatText(inquiry.city)}{inquiry.venueName ? ` (${inquiry.venueName})` : ''}
                    </span>
                  </div>
                  <div>
                    <span className="admin-meta-item-label">Guest Count</span>
                    <span className="admin-meta-item-value">
                      {inquiry.guestCount || inquiry.totalGuestCount || 0} guests
                    </span>
                  </div>
                  <div>
                    <span className="admin-meta-item-label">Food Preference</span>
                    <span className="admin-meta-item-value">
                      {formatText(inquiry.dietaryRequirements || inquiry.foodPreference, 'Veg')}
                    </span>
                  </div>
                </div>

                {inquiry.advancePaid && (
                  <div className="mb-2">
                    <AdvancePaymentRecord
                      paid={inquiry.advancePaid}
                      paidAmount={inquiry.advancePaidAmount}
                      paymentReference={inquiry.paymentReference}
                      transactionId={inquiry.razorpayPaymentId}
                      paidAt={inquiry.advancePaidAt}
                      paymentMethod={inquiry.paymentMethod}
                    />
                  </div>
                )}

                {/* Tasting Request Banner */}
                {inquiry.tastingRequest?.requested && (
                  <div className="admin-callout admin-callout-success">
                    <div>
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <FeatherIcon name="coffee" size={14} />
                        <strong>Food Tasting Requested</strong>
                        <span>
                          · {inquiry.tastingRequest.preferredDate ? formatDate(inquiry.tastingRequest.preferredDate, { utc: true }) : 'Date TBD'} at {inquiry.tastingRequest.preferredTime || 'Agreed Time'}
                          {inquiry.tastingRequest.visitorCount ? ` (${inquiry.tastingRequest.visitorCount} visitors)` : ''}
                        </span>
                      </div>
                      {inquiry.tastingRequest.status === 'rescheduled' && (
                        <div className="small mt-1">
                          <strong>Rescheduled to:</strong>{' '}
                          {inquiry.tastingRequest.rescheduleDate ? formatDate(inquiry.tastingRequest.rescheduleDate, { utc: true }) : ''} at {inquiry.tastingRequest.rescheduleTime}
                          {inquiry.tastingRequest.rescheduleNote ? ` — "${inquiry.tastingRequest.rescheduleNote}"` : ''}
                        </div>
                      )}
                    </div>
                    <AdminStatusBadge
                      status={inquiry.status === 'tasting_ok' ? 'tasting_ok' : `tasting_${inquiry.tastingRequest.status || 'requested'}`}
                      label={inquiry.status === 'tasting_ok' ? 'Tasting OK' : `Tasting: ${formatText(inquiry.tastingRequest.status, 'Requested')}`}
                    />
                  </div>
                )}

                {/* Multi-day Schedule Preview */}
                {inquiry.multiDaySchedule?.length > 0 && (
                  <div className="admin-section-box">
                    <div className="admin-section-box-title">
                      <FeatherIcon name="calendar" size={14} />
                      Multi-Day &amp; Meal Schedule ({inquiry.multiDaySchedule.length} Day(s))
                    </div>
                    <ul className="mb-0 ps-3 small text-dark">
                      {inquiry.multiDaySchedule.map((day, idx) => (
                        <li key={idx} className="mb-1">
                          <strong>Day {day.dayNumber || idx + 1}:</strong> {day.generalTimingSlot || 'Full Day'}
                          {day.meals?.breakfast?.enabled && ' · Breakfast'}
                          {day.meals?.lunch?.enabled && ' · Lunch'}
                          {day.meals?.dinner?.enabled && ' · Dinner'}
                          {day.customSubEvents?.length > 0 && ` (${day.customSubEvents.map((se) => se.title).join(', ')})`}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {inquiry.cuisines?.length > 0 && (
                  <p className="small text-muted mb-2">
                    <strong>Cuisines Requested:</strong> {formatList(inquiry.cuisines)}
                  </p>
                )}

                {inquiry.message && (
                  <div className="admin-callout">
                    <span><strong>Customer Message:</strong> “{inquiry.message}”</span>
                  </div>
                )}

                {/* Official Quotation Record */}
                {inquiry.quotation && (
                  <div className="admin-section-box mb-0">
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                      <div className="admin-section-box-title mb-0">
                        <FeatherIcon name="file-text" size={14} />
                        Official Quotation: {formatINR(inquiry.quotation.estimatedTotal)}
                      </div>
                      <span className="admin-tag-chip">
                        Final Guests: {inquiry.quotation.finalizedGuestCount || inquiry.totalGuestCount || inquiry.guestCount}
                      </span>
                    </div>
                    {Array.isArray(inquiry.quotation.mealCategoryPrices) && inquiry.quotation.mealCategoryPrices.length > 0 && (
                      <div className="d-flex flex-wrap gap-2 small text-muted">
                        {inquiry.quotation.mealCategoryPrices.map((item, idx) => (
                          <span key={`${item.categoryName || item.mealCategory || 'item'}-${idx}`} className="admin-tag-chip">
                            {item.categoryName || item.mealCategory}: {formatINR(item.pricePerPlate)}/plate × {Number(item.guestCount || 0)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="admin-entity-actions">
                  <div />
                  <Link to={`/vendor/catering-bookings/${inquiry._id}`} className="admin-btn admin-btn-primary admin-btn-sm">
                    <FeatherIcon name="eye" size={14} />
                    <span>Tasting &amp; Quotation Workflow</span>
                    <FeatherIcon name="arrow-right" size={13} />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <InquiryChatDrawer
        isOpen={Boolean(chatTarget)}
        onClose={() => setChatTarget(null)}
        serviceType="catering"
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
    </main>
  );
}
