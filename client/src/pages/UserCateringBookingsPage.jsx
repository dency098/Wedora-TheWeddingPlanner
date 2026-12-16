import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import UserPortalLayout from '../components/user/UserPortalLayout';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import { getUserCateringInquiries } from '../services/cateringInquiryService';
import { getChatUnreadCounts } from '../services/chatService';
import ChatTriggerButton from '../components/ChatTriggerButton';
import InquiryChatDrawer from '../components/InquiryChatDrawer';

export default function UserCateringBookingsPage() {
  const location = useLocation();
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice] = useState(location.state?.notice || '');
  const [unreadMap, setUnreadMap] = useState({});
  const [chatTarget, setChatTarget] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      getUserCateringInquiries(),
      getChatUnreadCounts('catering').catch(() => ({ byInquiry: {} })),
    ])
      .then(([result, unreadData]) => {
        if (!active) return;
        setInquiries(result || []);
        setUnreadMap(unreadData?.byInquiry || {});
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

  return (
    <UserPortalLayout pageTitle="My Catering Bookings">
      <WedoraPageBanner
        insideContainer
        theme="calendar"
        tone="blue"
        image="/images/indian-catering-feast.jpg"
        imageAlt="Indian wedding catering feast"
        kicker="Culinary & Tasting Reservations"
        title="My Catering Bookings & Tastings"
        subtitle="Review food tasting schedules, Tasting OK confirmations, and official per-plate quotations."
        actions={
          <>
            <Link className="vv-btn-outline btn-sm" to="/user/bookings">← Venue Bookings</Link>
            <Link className="vv-btn-primary btn-sm" to="/catering">Explore Catering</Link>
          </>
        }
      />

      {notice && <div className="alert alert-success small mb-3" role="status">{notice}</div>}
      {error && <div className="alert alert-danger small mb-3" role="alert">{error}</div>}
      {loading && <div className="vv-card p-5 text-center" style={{ color: 'var(--vv-text-muted)' }}>Refreshing your catering status…</div>}

      {!loading && !error && inquiries.length === 0 && (
        <div className="vv-card p-5 text-center">
          <h2 className="h4 mb-2">No catering inquiries yet</h2>
          <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
            Explore wedding catering services to request custom menus and food tasting visits.
          </p>
          <Link to="/catering" className="vv-btn-primary">Browse Catering Partners</Link>
        </div>
      )}

      {!loading && inquiries.length > 0 && (
        <div className="d-flex flex-column gap-3">
          {inquiries.map((inquiry) => (
            <article
              className={`vv-card p-4 ${['confirmed', 'advance_paid', 'tasting_ok', 'completed'].includes(inquiry.status) ? 'vv-booking-card--confirmed' : ''}`}
              key={inquiry._id}
            >
              <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                <div>
                  <span className="vv-kicker vv-kicker-sky">
                    {inquiry.venue?.venueName ? `Venue: ${inquiry.venue.venueName}` : 'Catering Partner'}
                  </span>
                  <h2 className="h4 fw-bold mt-1 mb-0">{inquiry.catering?.companyName || 'Catering Service'}</h2>
                  <small style={{ color: 'var(--vv-text-muted)' }}>
                    Vendor: {inquiry.vendor?.businessName || inquiry.vendor?.name || inquiry.catering?.companyName || 'Caterer'}
                  </small>
                </div>
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <ChatTriggerButton
                    label="Chat with Vendor"
                    unreadCount={unreadMap[`catering:${inquiry._id}`] || 0}
                    onClick={() =>
                      setChatTarget({
                        inquiryId: inquiry._id,
                        counterpartName: inquiry.catering?.companyName || inquiry.vendor?.businessName || 'Catering Vendor',
                      })
                    }
                  />
                  <span className={`vv-status-badge vv-status-${inquiry.status}`}>{inquiry.status.replace('_', ' ')}</span>
                </div>
              </div>

              <div className="d-flex flex-wrap gap-2 mb-3">
                <span className="vv-tag">{inquiry.events?.length || inquiry.multiDaySchedule?.length || 1} Event Day(s)</span>
                <span className="vv-tag vv-tag--sky">{inquiry.totalGuestCount || inquiry.guestCount} guests</span>
                {inquiry.quotation && (
                  <span className="vv-tag vv-tag--lavender">
                    ₹{Number(inquiry.quotation.estimatedTotal).toLocaleString('en-IN')} Official Quote
                  </span>
                )}
                {inquiry.tastingRequest?.requested && (
                  <span className={`vv-status-badge ${inquiry.status === 'tasting_ok' ? 'vv-status-tasting_ok' : 'vv-status-pending'}`}>
                    Tasting: {inquiry.status === 'tasting_ok' ? 'Testing OK' : inquiry.tastingRequest.status || 'Requested'}
                  </span>
                )}
              </div>

              <div className="d-flex justify-content-end">
                <Link className="vv-btn-primary btn-sm" to={`/user/catering-bookings/${inquiry._id}`}>
                  View Tasting &amp; Quotation →
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      <InquiryChatDrawer
        isOpen={Boolean(chatTarget)}
        onClose={() => setChatTarget(null)}
        serviceType="catering"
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
