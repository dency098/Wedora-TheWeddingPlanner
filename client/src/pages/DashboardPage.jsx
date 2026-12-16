import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { getAdminVenueBookings } from '../services/bookingService';
import { getAdminOverview } from '../services/adminService';
import { getVendorVenues } from '../services/venueService';
import { getUserVenueEnquiries, getVendorVenueEnquiries } from '../services/venueEnquiryService';
import { getUserCateringInquiries, getVendorCateringInquiries } from '../services/cateringInquiryService';
import { getUserDecoratorEnquiries, getVendorDecoratorEnquiries } from '../services/decoratorEnquiryService';
import { getVendorCatering } from '../services/cateringService';
import { getVendorDecorators } from '../services/decoratorService';
import { getVendorReviews } from '../services/vendorService';
import { getNotifications } from '../services/notificationService';
import UserPortalLayout from '../components/user/UserPortalLayout';
import { MandalaFiligree, OrnamentalDivider } from '../components/user/VivaahMotifs';
import VendorProfileEditor from '../components/VendorProfileEditor';
import FeatherIcon from '../components/adminkit/FeatherIcon';
import AdminOperationsConsole from '../components/admin/AdminOperationsConsole';
import AdminStatusBadge from '../components/admin/AdminStatusBadge';
import { AdminEmptyState, AdminFeedbackBanner, AdminLoadingState } from '../components/admin/AdminPageStates';

const dateLabel = (date) => {
  if (!date) return 'TBD';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return 'TBD';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount || 0);

export default function DashboardPage({ role }) {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [userVenueEnquiries, setUserVenueEnquiries] = useState([]);
  const [userCateringInquiries, setUserCateringInquiries] = useState([]);
  const [userDecoratorInquiries, setUserDecoratorInquiries] = useState([]);
  const [userNotifications, setUserNotifications] = useState([]);
  const [adminOverview, setAdminOverview] = useState(null);
  const [vendorVenues, setVendorVenues] = useState([]);
  const [vendorCatering, setVendorCatering] = useState([]);
  const [vendorDecorators, setVendorDecorators] = useState([]);
  const [venueEnquiries, setVenueEnquiries] = useState([]);
  const [cateringInquiries, setCateringInquiries] = useState([]);
  const [decoratorEnquiries, setDecoratorEnquiries] = useState([]);
  const [vendorReviews, setVendorReviews] = useState([]);
  const [activeEnquiryFilter, setActiveEnquiryFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (role === 'user') {
          const [vEnquiries, cInquiries, dEnquiries, notifs] = await Promise.all([
            getUserVenueEnquiries().catch(() => []),
            getUserCateringInquiries().catch(() => []),
            getUserDecoratorEnquiries().catch(() => []),
            getNotifications().catch(() => []),
          ]);
          if (active) {
            setUserVenueEnquiries(vEnquiries || []);
            setUserCateringInquiries(cInquiries || []);
            setUserDecoratorInquiries(dEnquiries || []);
            setUserNotifications(Array.isArray(notifs) ? notifs : []);
          }
        } else if (role === 'vendor') {
          const [
            venEnqRes,
            catInqRes,
            decEnqRes,
            venListRes,
            catListRes,
            decListRes,
            revListRes,
          ] = await Promise.all([
            getVendorVenueEnquiries().catch(() => []),
            getVendorCateringInquiries().catch(() => []),
            getVendorDecoratorEnquiries().catch(() => []),
            getVendorVenues().catch(() => []),
            getVendorCatering().catch(() => []),
            getVendorDecorators().catch(() => []),
            user?.id ? getVendorReviews(user.id).catch(() => []) : Promise.resolve([]),
          ]);
          if (active) {
            setVenueEnquiries(venEnqRes || []);
            setCateringInquiries(catInqRes || []);
            setDecoratorEnquiries(decEnqRes || []);
            setVendorVenues(venListRes || []);
            setVendorCatering(catListRes || []);
            setVendorDecorators(decListRes || []);
            setVendorReviews(Array.isArray(revListRes) ? revListRes : []);
          }
        } else {
          const [overviewResult, bookingResult] = await Promise.all([
            getAdminOverview(),
            getAdminVenueBookings().catch(() => []),
          ]);
          if (active) {
            setAdminOverview(overviewResult || null);
            setBookings(overviewResult?.recentBookings || bookingResult || []);
          }
        }
      } catch (apiError) {
        if (active) setError(apiError.response?.data?.message || 'Dashboard information could not be loaded.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [role, user?.id]);

  // =========================================================================
  // USER DASHBOARD (Wedora Indian Wedding Pastel Redesign)
  // =========================================================================
  if (role === 'user') {
    const allUserRequests = [
      ...userVenueEnquiries.map((item) => ({
        id: item._id,
        category: 'Venue',
        title: item.venueName || item.venue?.venueName || 'Wedding Venue',
        city: item.city || item.venue?.city || '',
        eventType: item.eventType || item.eventSchedule?.[0]?.eventType || 'Wedding',
        eventDate: item.eventDate || item.eventSchedule?.[0]?.eventDate,
        guestCount: item.guestCount || item.eventSchedule?.[0]?.guestCount || 0,
        status: item.status || 'pending',
        quoteAmount: Number(
          item.quotation?.finalPayableAmountAfterDiscount ??
            item.quotation?.finalPayableAmount ??
            item.quotation?.totalEstimatedAmount ??
            item.quotation?.estimatedTotal ??
            item.estimatedPrice ??
            item.response?.estimatedPrice ??
            0
        ),
        hasResponse: Boolean(item.quotation || item.response || item.vendorResponse),
        vendorNote: item.quotation?.vendorNotes || item.quotation?.vendorMessage || item.response?.vendorMessage || item.vendorResponse || '',
        link: item.isBookingRecord ? `/user/bookings/${item._id}` : '/user/bookings',
        updatedAt: item.updatedAt || item.createdAt,
      })),
      ...userCateringInquiries.map((item) => ({
        id: item._id,
        category: 'Catering',
        title: item.catering?.companyName || 'Catering Service',
        city: item.city || '',
        eventType: item.eventType || 'Wedding',
        eventDate: item.eventDate,
        guestCount: item.totalGuestCount || item.guestCount || 0,
        status: item.status || 'pending',
        quoteAmount: Number(item.quotation?.estimatedTotal || item.response?.estimatedPrice || 0),
        hasResponse: Boolean(item.quotation || item.response),
        vendorNote: item.quotation?.paymentTerms || item.response?.message || '',
        link: `/user/catering-bookings/${item._id}`,
        updatedAt: item.updatedAt || item.createdAt,
      })),
      ...userDecoratorInquiries.map((item) => ({
        id: item._id,
        category: 'Decorator',
        title: item.decorator?.businessName || 'Wedding Decorator',
        city: item.city || '',
        eventType: item.eventType || item.eventSchedule?.[0]?.eventType || 'Wedding',
        eventDate: item.eventDate || item.eventSchedule?.[0]?.eventDate,
        guestCount: item.guestCount || item.eventSchedule?.[0]?.guestCount || 0,
        status: item.status || 'pending',
        quoteAmount: Number(item.quotation?.estimatedTotal || item.response?.estimatedPrice || 0),
        hasResponse: Boolean(item.quotation || item.response),
        vendorNote: item.quotation?.vendorNotes || item.response?.vendorMessage || '',
        link: '/user/enquiries',
        updatedAt: item.updatedAt || item.createdAt,
      })),
    ].sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));

    const confirmedServicesCount = allUserRequests.filter((r) =>
      ['accepted', 'confirmed', 'booking_confirmed', 'tasting_ok'].includes(r.status)
    ).length;

    const quotationsReceivedCount = allUserRequests.filter((r) =>
      ['quotation_sent', 'accepted', 'confirmed', 'revision_requested'].includes(r.status) || r.quoteAmount > 0
    ).length;

    const totalEstimatedSpend = allUserRequests
      .filter((r) => !['cancelled', 'rejected'].includes(r.status))
      .reduce((sum, r) => sum + (r.quoteAmount || 0), 0);

    const upcomingEvents = [...allUserRequests]
      .filter((r) => r.eventDate && !['cancelled', 'rejected'].includes(r.status))
      .sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate));

    const earliestWeddingDate = upcomingEvents[0]?.eventDate;
    const recentResponses = allUserRequests.filter((r) => r.hasResponse).slice(0, 4);

    return (
      <UserPortalLayout pageTitle="Couple Overview">
        {/* Image-backed Pastel Welcome Banner */}
        <section className="vv-welcome-banner mb-4">
          <img
            src="/images/indian-bridal-celebration.jpg"
            alt="Indian wedding celebration"
            className="vv-welcome-banner-bg"
          />
          <div className="vv-welcome-banner-overlay" aria-hidden="true" />
          <MandalaFiligree size={170} className="vv-hero-mandala d-none d-md-block" />
          <div className="row align-items-center g-3 position-relative" style={{ zIndex: 2 }}>
            <div className="col-lg-8">
              <span className="vv-kicker">Wedora Planning Suite</span>
              <h1 className="h2 fw-bold mt-1 mb-2">
                Namaste, {user?.name || 'Couple'}
              </h1>
              <p className="mb-3" style={{ color: 'var(--vv-text-muted)', maxWidth: '580px' }}>
                {earliestWeddingDate
                  ? `Your next scheduled wedding celebration is on ${dateLabel(earliestWeddingDate)}. Track vendor quotes, visits, and ceremony dates in one place.`
                  : 'Plan every moment of your wedding journey—explore curated mandaps, tasting kitchens, and floral decorators.'}
              </p>
              <div className="d-flex flex-wrap gap-2">
                <Link to="/user/explore" className="vv-btn-primary">
                  Explore Wedding Services
                </Link>
                <Link to="/user/wedding" className="vv-btn-rose">
                  View Ceremony Timeline
                </Link>
                <Link to="/user/visits" className="vv-btn-sky">
                  Venue Visit Requests
                </Link>
              </div>
            </div>
            <div className="col-lg-4 d-flex justify-content-lg-end">
              <div className="vv-card p-3 w-100" style={{ maxWidth: '290px', backgroundColor: 'rgba(255,255,255,0.95)' }}>
                <span className="vv-kicker vv-kicker-rose">Next Ceremony</span>
                <strong className="d-block fs-5 mt-1" style={{ fontFamily: 'var(--vv-font-display)', color: 'var(--vv-plum)' }}>
                  {upcomingEvents[0]?.eventType || 'Plan Your First Event'}
                </strong>
                <span className="small d-block" style={{ color: 'var(--vv-text-muted)' }}>
                  {earliestWeddingDate ? dateLabel(earliestWeddingDate) : 'Select a venue or decorator to set dates'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {error && <div className="alert alert-danger small mb-4" role="alert">{error}</div>}

        {/* KPI Cards */}
        <section className="row g-3 mb-4" aria-label="Wedding planning summary">
          <div className="col-6 col-xl-3">
            <article className="vv-card p-3 h-100" style={{ borderTop: '3px solid var(--vv-rose)' }}>
              <span className="small d-block" style={{ color: 'var(--vv-text-muted)' }}>Active Enquiries</span>
              <strong className="fs-3 d-block my-1" style={{ fontFamily: 'var(--vv-font-display)', color: 'var(--vv-plum)' }}>
                {loading ? '—' : allUserRequests.length}
              </strong>
              <span className="vv-tag vv-tag--pink" style={{ fontSize: '0.72rem' }}>
                {userVenueEnquiries.length} Venue · {userCateringInquiries.length} Catering · {userDecoratorInquiries.length} Decor
              </span>
            </article>
          </div>
          <div className="col-6 col-xl-3">
            <article className="vv-card p-3 h-100" style={{ borderTop: '3px solid var(--vv-powder-blue)' }}>
              <span className="small d-block" style={{ color: 'var(--vv-text-muted)' }}>Confirmed Bookings</span>
              <strong className="fs-3 d-block my-1" style={{ fontFamily: 'var(--vv-font-display)', color: 'var(--vv-plum)' }}>
                {loading ? '—' : confirmedServicesCount}
              </strong>
              <span className="vv-tag vv-tag--sage" style={{ fontSize: '0.72rem' }}>
                Verified &amp; reserved
              </span>
            </article>
          </div>
          <div className="col-6 col-xl-3">
            <article className="vv-card p-3 h-100" style={{ borderTop: '3px solid var(--vv-plum)' }}>
              <span className="small d-block" style={{ color: 'var(--vv-text-muted)' }}>Quotations Received</span>
              <strong className="fs-3 d-block my-1" style={{ fontFamily: 'var(--vv-font-display)', color: 'var(--vv-plum)' }}>
                {loading ? '—' : quotationsReceivedCount}
              </strong>
              <Link to="/user/budget" className="small fw-semibold text-decoration-none" style={{ color: 'var(--vv-rose-deep)' }}>
                Review quotations →
              </Link>
            </article>
          </div>
          <div className="col-6 col-xl-3">
            <article className="vv-card p-3 h-100" style={{ borderTop: '3px solid var(--vv-dusty-rose)' }}>
              <span className="small d-block" style={{ color: 'var(--vv-text-muted)' }}>Estimated Total</span>
              <strong className="fs-3 d-block my-1" style={{ fontFamily: 'var(--vv-font-display)', color: 'var(--vv-plum)' }}>
                {loading ? '—' : formatCurrency(totalEstimatedSpend)}
              </strong>
              <Link to="/user/budget" className="small fw-semibold text-decoration-none" style={{ color: 'var(--vv-sky-deep)' }}>
                Open budget hub →
              </Link>
            </article>
          </div>
        </section>

        {/* Main Content Grid */}
        <div className="row g-4 mb-4">
          {/* Upcoming Wedding Events & Timeline */}
          <div className="col-lg-7">
            <section className="vv-card p-4 h-100">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div>
                  <span className="vv-kicker">Event Timeline</span>
                  <h2 className="h4 fw-bold mb-0">Upcoming Wedding Events</h2>
                </div>
                <Link to="/user/wedding" className="vv-btn-outline btn-sm py-1 px-3" style={{ fontSize: '0.82rem' }}>
                  Full Ceremony View
                </Link>
              </div>

              {loading ? (
                <p className="small py-3" style={{ color: 'var(--vv-text-muted)' }}>Loading your scheduled ceremonies…</p>
              ) : upcomingEvents.length === 0 ? (
                <div className="p-4 rounded-3 text-center vv-surface-soft-pink">
                  <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
                    No ceremony dates scheduled yet. Send an enquiry to a venue, caterer, or decorator to build your wedding timeline.
                  </p>
                  <Link to="/venues" className="vv-btn-primary btn-sm">Explore Wedding Venues</Link>
                </div>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {upcomingEvents.slice(0, 5).map((ev) => (
                    <Link
                      key={`${ev.category}-${ev.id}`}
                      to={ev.link}
                      className="p-3 rounded-3 border text-decoration-none d-flex justify-content-between align-items-center flex-wrap gap-2 vv-card-hover"
                      style={{ borderColor: 'var(--vv-border)', backgroundColor: '#FFFFFF' }}
                    >
                      <div className="d-flex align-items-center gap-3">
                        <div
                          className="rounded-3 px-2 py-1 text-center"
                          style={{ backgroundColor: 'var(--vv-pink)', minWidth: '72px' }}
                        >
                          <strong className="d-block small" style={{ color: 'var(--vv-text)' }}>
                            {dateLabel(ev.eventDate)}
                          </strong>
                        </div>
                        <div>
                          <div className="d-flex align-items-center gap-2 flex-wrap">
                            <strong className="small" style={{ color: 'var(--vv-text)' }}>{ev.eventType}</strong>
                            <span className="vv-tag vv-tag--sky" style={{ fontSize: '0.7rem' }}>{ev.category}</span>
                          </div>
                          <small style={{ color: 'var(--vv-text-muted)' }}>
                            {ev.title}{ev.city ? ` · ${ev.city}` : ''}{ev.guestCount ? ` · ${ev.guestCount} guests` : ''}
                          </small>
                        </div>
                      </div>
                      <span className={`vv-status-badge vv-status-${ev.status}`}>{ev.status.replace('_', ' ')}</span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Recent Vendor Responses & Notifications */}
          <div className="col-lg-5">
            <section className="vv-card p-4 h-100 d-flex flex-column">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div>
                  <span className="vv-kicker vv-kicker-sky">Vendor Activity</span>
                  <h2 className="h4 fw-bold mb-0">Recent Responses</h2>
                </div>
                <Link to="/user/notifications" className="small fw-semibold text-decoration-none" style={{ color: 'var(--vv-sky-deep)' }}>
                  All alerts →
                </Link>
              </div>

              {loading ? (
                <p className="small py-3" style={{ color: 'var(--vv-text-muted)' }}>Checking vendor updates…</p>
              ) : recentResponses.length > 0 ? (
                <div className="d-flex flex-column gap-2">
                  {recentResponses.map((item) => (
                    <Link
                      key={`resp-${item.category}-${item.id}`}
                      to={item.link}
                      className="p-3 rounded-3 text-decoration-none vv-surface-sky"
                    >
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <strong className="small" style={{ color: 'var(--vv-text)' }}>{item.title}</strong>
                        <span className={`vv-status-badge vv-status-${item.status}`}>{item.status.replace('_', ' ')}</span>
                      </div>
                      <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
                        {item.quoteAmount > 0
                          ? `Quotation: ${formatCurrency(item.quoteAmount)}`
                          : item.vendorNote || 'Vendor updated your enquiry status.'}
                      </p>
                    </Link>
                  ))}
                </div>
              ) : userNotifications.length > 0 ? (
                <div className="d-flex flex-column gap-2">
                  {userNotifications.slice(0, 4).map((notif) => (
                    <div key={notif._id} className="p-3 rounded-3 vv-surface-soft-pink">
                      <p className="small mb-1 fw-medium">{notif.message}</p>
                      <small style={{ color: 'var(--vv-text-muted)' }}>{dateLabel(notif.createdAt)}</small>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-3 text-center vv-surface-sky my-auto">
                  <p className="small mb-2" style={{ color: 'var(--vv-text-muted)' }}>
                    Vendor responses and official quotations will appear here as soon as partners reply.
                  </p>
                  <Link to="/user/enquiries" className="vv-btn-sky btn-sm">View My Enquiries</Link>
                </div>
              )}
            </section>
          </div>
        </div>

        <OrnamentalDivider label="Booking & Enquiry Statuses" />

        {/* Bookings & Enquiries Summary Row */}
        <div className="row g-4">
          <div className="col-lg-6">
            <section className="vv-card p-4 h-100">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h2 className="h5 fw-bold mb-0">Venue Bookings &amp; Requests</h2>
                <Link to="/user/bookings" className="small fw-semibold text-decoration-none" style={{ color: 'var(--vv-rose-deep)' }}>
                  Manage all →
                </Link>
              </div>
              {userVenueEnquiries.length === 0 ? (
                <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
                  No venue requests yet. <Link to="/venues" style={{ color: 'var(--vv-rose-deep)' }}>Explore venues</Link>
                </p>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {userVenueEnquiries.slice(0, 4).map((item) => (
                    <div key={item._id} className="d-flex justify-content-between align-items-center py-2 border-bottom" style={{ borderColor: 'var(--vv-border)' }}>
                      <div className="min-w-0">
                        <strong className="small d-block text-truncate">{item.venueName || item.venue?.venueName || 'Venue'}</strong>
                        <small style={{ color: 'var(--vv-text-muted)' }}>
                          {dateLabel(item.eventDate)} · {item.guestCount || 0} guests
                        </small>
                      </div>
                      <span className={`vv-status-badge vv-status-${item.status}`}>{item.status.replace('_', ' ')}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className="col-lg-6">
            <section className="vv-card p-4 h-100">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h2 className="h5 fw-bold mb-0">Catering &amp; Decorator Enquiries</h2>
                <Link to="/user/enquiries" className="small fw-semibold text-decoration-none" style={{ color: 'var(--vv-rose-deep)' }}>
                  View timeline →
                </Link>
              </div>
              {userCateringInquiries.length + userDecoratorInquiries.length === 0 ? (
                <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
                  No catering or decorator enquiries yet. <Link to="/catering" style={{ color: 'var(--vv-rose-deep)' }}>Browse catering</Link> ·{' '}
                  <Link to="/decorators" style={{ color: 'var(--vv-sky-deep)' }}>Browse decorators</Link>
                </p>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {[...userCateringInquiries.map((c) => ({
                    id: c._id,
                    kind: 'Catering',
                    name: c.catering?.companyName || 'Catering Service',
                    date: c.eventDate,
                    status: c.status,
                  })), ...userDecoratorInquiries.map((d) => ({
                    id: d._id,
                    kind: 'Decorator',
                    name: d.decorator?.businessName || 'Decorator Studio',
                    date: d.eventDate,
                    status: d.status,
                  }))].slice(0, 4).map((row) => (
                    <div key={`${row.kind}-${row.id}`} className="d-flex justify-content-between align-items-center py-2 border-bottom" style={{ borderColor: 'var(--vv-border)' }}>
                      <div className="min-w-0">
                        <strong className="small d-block text-truncate">{row.name}</strong>
                        <small style={{ color: 'var(--vv-text-muted)' }}>
                          {row.kind} · {dateLabel(row.date)}
                        </small>
                      </div>
                      <span className={`vv-status-badge vv-status-${row.status}`}>{row.status.replace('_', ' ')}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </UserPortalLayout>
    );
  }

  // =========================================================================
  // ADMIN DASHBOARD (Wedora Enterprise Platform Control Center)
  // =========================================================================
  if (role === 'admin') {
    const svc = adminOverview?.services || {
      venues: { total: 0, pending: 0, approved: 0, rejected: 0, disabled: 0 },
      catering: { total: 0, pending: 0, approved: 0, rejected: 0, disabled: 0 },
      decorators: { total: 0, pending: 0, approved: 0, rejected: 0, disabled: 0 },
      totalListings: 0,
      totalPending: 0,
      totalApproved: 0,
    };
    const people = adminOverview?.people || { usersCount: 0, verifiedUsersCount: 0, vendorsCount: 0, verifiedVendorsCount: 0 };
    const activity = adminOverview?.activity || {
      venueBookingsCount: 0,
      venueEnquiriesCount: 0,
      cateringInquiriesCount: 0,
      decoratorEnquiriesCount: 0,
      totalRequests: 0,
      confirmedBookingsCount: 0,
      completedBookingsCount: 0,
      estimatedPipelineValue: 0,
    };
    const reviewsStats = adminOverview?.reviews || { totalReviews: 0, approvedReviews: 0, hiddenReviews: 0, averageRating: 0 };
    const pendingQueue = adminOverview?.pendingQueue || [];
    const topCities = adminOverview?.topCities || [];

    const pct = (part, total) => (total > 0 ? Math.round((part / total) * 100) : 0);

    return (
      <div className="admin-overview">
        {/* Clean Enterprise Page Header */}
        <header className="admin-page-header">
          <div>
            <span className="admin-page-eyebrow">
              <FeatherIcon name="grid" size={13} />
              Wedora Admin Control Center
            </span>
            <h1 className="admin-page-title">Platform Operations &amp; Moderation</h1>
            <p className="admin-page-subtitle">
              Monitor service approvals, review live couple enquiries, track confirmed bookings, and oversee marketplace health.
            </p>
          </div>
          <div className="admin-page-actions">
            <Link to="/admin/venues" className="admin-btn admin-btn-secondary">
              <FeatherIcon name="map-pin" size={15} />
              <span>Venues ({svc.venues.pending} pending)</span>
            </Link>
            <Link to="/admin/catering" className="admin-btn admin-btn-secondary">
              <FeatherIcon name="coffee" size={15} />
              <span>Catering ({svc.catering.pending} pending)</span>
            </Link>
            <Link to="/admin/decorators" className="admin-btn admin-btn-secondary">
              <FeatherIcon name="palette" size={15} />
              <span>Decorators ({svc.decorators.pending} pending)</span>
            </Link>
          </div>
        </header>

        <AdminFeedbackBanner type="error" message={error} onDismiss={() => setError('')} />

        {/* Actionable Pending Moderation Alert */}
        {!loading && svc.totalPending > 0 && (
          <div className="admin-pending-alert">
            <div className="d-flex align-items-center gap-2">
              <FeatherIcon name="alert-circle" size={18} style={{ color: '#B45309' }} />
              <div className="small text-dark">
                <strong>{svc.totalPending} vendor listing{svc.totalPending > 1 ? 's' : ''}</strong> awaiting moderation review
                ({svc.venues.pending} Venue · {svc.catering.pending} Catering · {svc.decorators.pending} Decorator).
              </div>
            </div>
            <div className="d-flex gap-2 flex-wrap">
              {svc.venues.pending > 0 && (
                <Link to="/admin/venues" className="admin-btn admin-btn-primary admin-btn-sm">
                  <FeatherIcon name="map-pin" size={13} />
                  <span>Review Venues</span>
                </Link>
              )}
              {svc.catering.pending > 0 && (
                <Link to="/admin/catering" className="admin-btn admin-btn-primary admin-btn-sm">
                  <FeatherIcon name="coffee" size={13} />
                  <span>Review Catering</span>
                </Link>
              )}
              {svc.decorators.pending > 0 && (
                <Link to="/admin/decorators" className="admin-btn admin-btn-primary admin-btn-sm">
                  <FeatherIcon name="palette" size={13} />
                  <span>Review Decorators</span>
                </Link>
              )}
            </div>
          </div>
        )}

        {/* 5-Column KPI Grid */}
        <div className="admin-kpi-grid">
          <div className="admin-kpi-card tone-amber">
            <div>
              <div className="admin-kpi-label">Pending Moderation</div>
              <div className="admin-kpi-value">{loading ? '—' : svc.totalPending}</div>
              <div className="admin-kpi-meta">Across all 3 categories</div>
            </div>
            <div className="admin-kpi-icon">
              <FeatherIcon name="alert-circle" size={18} />
            </div>
          </div>

          <div className="admin-kpi-card tone-green">
            <div>
              <div className="admin-kpi-label">Approved Listings</div>
              <div className="admin-kpi-value">{loading ? '—' : svc.totalApproved}</div>
              <div className="admin-kpi-meta">of {svc.totalListings} total submitted</div>
            </div>
            <div className="admin-kpi-icon">
              <FeatherIcon name="check-circle" size={18} />
            </div>
          </div>

          <div className="admin-kpi-card tone-blue">
            <div>
              <div className="admin-kpi-label">Enquiries &amp; Bookings</div>
              <div className="admin-kpi-value">{loading ? '—' : activity.totalRequests}</div>
              <div className="admin-kpi-meta">{activity.confirmedBookingsCount} confirmed</div>
            </div>
            <div className="admin-kpi-icon">
              <FeatherIcon name="message-square" size={18} />
            </div>
          </div>

          <div className="admin-kpi-card">
            <div>
              <div className="admin-kpi-label">Confirmed Pipeline</div>
              <div className="admin-kpi-value" style={{ fontSize: '1.25rem' }}>
                {loading ? '—' : formatCurrency(activity.estimatedPipelineValue)}
              </div>
              <div className="admin-kpi-meta">Venue, catering &amp; decor</div>
            </div>
            <div className="admin-kpi-icon">
              <FeatherIcon name="credit-card" size={18} />
            </div>
          </div>

          <div className="admin-kpi-card">
            <div>
              <div className="admin-kpi-label">Users &amp; Vendors</div>
              <div className="admin-kpi-value">{loading ? '—' : people.usersCount + people.vendorsCount}</div>
              <div className="admin-kpi-meta">
                {people.usersCount} couples · {people.vendorsCount} vendors
              </div>
            </div>
            <div className="admin-kpi-icon">
              <FeatherIcon name="users" size={18} />
            </div>
          </div>
        </div>

        {/* Three Dedicated Service Tabs + 2-Day Advance Reminders */}
        <AdminOperationsConsole servicesStats={svc} />

        {/* Marketplace Supply Health & Demand Distribution */}
        <div className="row g-4 mb-4">
          <div className="col-lg-6">
            <div className="card h-100 mb-0">
              <div className="card-header">
                <h5 className="card-title">Marketplace Supply &amp; Moderation Health</h5>
                <span className="small text-muted">{svc.totalListings} listings</span>
              </div>
              <div className="card-body">
                {[
                  { label: 'Wedding Venues', data: svc.venues, link: '/admin/venues' },
                  { label: 'Catering Services', data: svc.catering, link: '/admin/catering' },
                  { label: 'Wedding Decorators', data: svc.decorators, link: '/admin/decorators' },
                ].map((row) => (
                  <div className="admin-metric-bar-row" key={row.label}>
                    <div className="admin-metric-bar-head">
                      <Link to={row.link} className="fw-semibold text-dark text-decoration-none">
                        {row.label}
                      </Link>
                      <span className="small text-muted">
                        <strong className="text-success">{row.data.approved}</strong> approved ·{' '}
                        <strong className="text-warning">{row.data.pending}</strong> pending ·{' '}
                        <span>{row.data.total} total</span>
                      </span>
                    </div>
                    <div className="admin-progress-track">
                      <div
                        className="admin-progress-seg-approved"
                        style={{ width: `${pct(row.data.approved, row.data.total)}%` }}
                        title={`Approved: ${row.data.approved}`}
                      />
                      <div
                        className="admin-progress-seg-pending"
                        style={{ width: `${pct(row.data.pending, row.data.total)}%` }}
                        title={`Pending: ${row.data.pending}`}
                      />
                      <div
                        className="admin-progress-seg-other"
                        style={{ width: `${pct(row.data.rejected + row.data.disabled, row.data.total)}%` }}
                        title={`Rejected/Disabled: ${row.data.rejected + row.data.disabled}`}
                      />
                    </div>
                  </div>
                ))}

                <hr className="my-3" />
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 small">
                  <div className="d-flex align-items-center gap-3">
                    <span><span className="d-inline-block rounded-circle me-1" style={{ width: 8, height: 8, background: '#1cbb8c' }} />Approved</span>
                    <span><span className="d-inline-block rounded-circle me-1" style={{ width: 8, height: 8, background: '#fcb92c' }} />Pending</span>
                    <span><span className="d-inline-block rounded-circle me-1" style={{ width: 8, height: 8, background: '#cbd5e1' }} />Rejected / Disabled</span>
                  </div>
                  <Link to="/admin/reviews" className="fw-semibold text-decoration-none d-inline-flex align-items-center gap-1" style={{ color: '#493449' }}>
                    <FeatherIcon name="star" size={13} />
                    <span>{reviewsStats.averageRating || '0'} avg ({reviewsStats.totalReviews} reviews)</span>
                    <FeatherIcon name="arrow-right" size={13} />
                  </Link>
                </div>
              </div>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="card h-100 mb-0">
              <div className="card-header">
                <h5 className="card-title">Demand Distribution &amp; Top Cities</h5>
                <Link to="/admin/enquiries" className="admin-btn admin-btn-secondary admin-btn-sm">
                  <span>All Enquiries</span>
                  <FeatherIcon name="arrow-right" size={13} />
                </Link>
              </div>
              <div className="card-body">
                <div className="row g-2 mb-3">
                  <div className="col-6 col-sm-3">
                    <div className="p-2 rounded border text-center" style={{ background: '#FAF8FA' }}>
                      <span className="d-block small text-muted">Venue Bookings</span>
                      <strong className="fs-5 text-dark">{activity.venueBookingsCount}</strong>
                    </div>
                  </div>
                  <div className="col-6 col-sm-3">
                    <div className="p-2 rounded border text-center" style={{ background: '#FAF8FA' }}>
                      <span className="d-block small text-muted">Venue Enq.</span>
                      <strong className="fs-5 text-dark">{activity.venueEnquiriesCount}</strong>
                    </div>
                  </div>
                  <div className="col-6 col-sm-3">
                    <div className="p-2 rounded border text-center" style={{ background: '#FAF8FA' }}>
                      <span className="d-block small text-muted">Catering Inq.</span>
                      <strong className="fs-5 text-dark">{activity.cateringInquiriesCount}</strong>
                    </div>
                  </div>
                  <div className="col-6 col-sm-3">
                    <div className="p-2 rounded border text-center" style={{ background: '#FAF8FA' }}>
                      <span className="d-block small text-muted">Decor Enq.</span>
                      <strong className="fs-5 text-dark">{activity.decoratorEnquiriesCount}</strong>
                    </div>
                  </div>
                </div>

                <div className="small fw-bold text-muted text-uppercase mb-2" style={{ letterSpacing: '0.04em' }}>
                  Top Active Marketplace Cities
                </div>
                {topCities.length === 0 ? (
                  <p className="small text-muted mb-0">Approved listings with cities will appear here.</p>
                ) : (
                  <div className="row g-2">
                    {topCities.map((c) => (
                      <div className="col-6 col-sm-4" key={c.city}>
                        <div className="admin-city-chip">
                          <span className="fw-semibold text-dark text-truncate d-inline-flex align-items-center gap-1">
                            <FeatherIcon name="map-pin" size={12} className="text-muted flex-shrink-0" />
                            <span>{c.city}</span>
                          </span>
                          <span className="badge bg-light text-dark border">{c.count}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Pending Queue & Recent Bookings */}
        <div className="row g-4">
          <div className="col-lg-6">
            <div className="card mb-0">
              <div className="card-header">
                <h5 className="card-title">Pending Moderation Queue</h5>
                <AdminStatusBadge status={pendingQueue.length > 0 ? 'pending' : 'approved'} label={`${pendingQueue.length} waiting`} />
              </div>
              <div className="card-body p-0">
                {loading ? (
                  <div className="p-3"><AdminLoadingState message="Loading pending submissions…" /></div>
                ) : pendingQueue.length === 0 ? (
                  <div className="p-3">
                    <AdminEmptyState
                      icon="check-circle"
                      title="Moderation queue is clear"
                      description="No pending Venue, Catering, or Decorator approvals at this moment."
                    />
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-hover mb-0">
                      <thead>
                        <tr>
                          <th>Service</th>
                          <th>Vendor &amp; City</th>
                          <th className="text-end">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pendingQueue.map((item) => (
                          <tr key={`${item.category}-${item._id}`}>
                            <td>
                              <span className={`admin-category-pill pill-${item.category}`}>{item.category}</span>
                              <div className="fw-bold text-dark mt-1">{item.title}</div>
                              <div className="text-muted small">{item.subTitle}</div>
                            </td>
                            <td>
                              <div className="fw-medium text-dark">{item.vendorName}</div>
                              <div className="text-muted small">{item.city}</div>
                            </td>
                            <td className="text-end">
                              <Link to={item.link} className="admin-btn admin-btn-view admin-btn-sm">
                                <FeatherIcon name="eye" size={13} />
                                <span>Review</span>
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="card mb-0">
              <div className="card-header">
                <h5 className="card-title">Recent Platform Bookings</h5>
                <Link to="/admin/bookings" className="admin-btn admin-btn-secondary admin-btn-sm">
                  <span>View All</span>
                  <FeatherIcon name="arrow-right" size={13} />
                </Link>
              </div>
              <div className="card-body p-0">
                {loading ? (
                  <div className="p-3"><AdminLoadingState message="Loading booking records…" /></div>
                ) : bookings.length === 0 ? (
                  <div className="p-3">
                    <AdminEmptyState
                      icon="calendar"
                      title="No bookings recorded yet"
                      description="Confirmed and pending platform bookings will appear here."
                    />
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-hover mb-0">
                      <thead>
                        <tr>
                          <th>Customer &amp; Service</th>
                          <th>Event Date</th>
                          <th className="text-end">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookings.slice(0, 8).map((booking) => {
                          const serviceTitle =
                            booking.venue?.venueName ||
                            booking.decorator?.businessName ||
                            booking.catering?.companyName ||
                            'Service Booking';
                          return (
                            <tr key={booking._id}>
                              <td>
                                <div className="fw-bold text-dark">{booking.user?.name || 'Customer'}</div>
                                <div className="text-muted small">
                                  <span className="text-capitalize">{booking.serviceType || 'venue'}</span> · {serviceTitle}
                                </div>
                              </td>
                              <td>
                                <div className="fw-medium text-dark">{dateLabel(booking.eventDate)}</div>
                                <div className="text-muted small">{booking.guestCount} guests</div>
                              </td>
                              <td className="text-end">
                                <AdminStatusBadge status={booking.status} />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VENDOR DASHBOARD (AdminKit Template Design)
  // =========================================================================
  // Combine all received vendor enquiries across services dynamically
  const normalizedVenueEnquiries = venueEnquiries.map((item) => ({
    _id: item._id,
    serviceCategory: 'venue',
    serviceTypeLabel: 'Venue',
    serviceName: item.venueName || item.venue?.venueName || 'Wedding Venue',
    customerName: item.userName || item.user?.name || (item.user?.firstName ? `${item.user.firstName || ''} ${item.user.lastName || ''}`.trim() : 'Customer'),
    customerEmail: item.userEmail || item.user?.email || '',
    customerPhone: item.userPhone || item.user?.phone || item.user?.phoneNumber || '',
    eventDate: item.eventDate || item.eventSchedule?.[0]?.eventDate,
    guestCount: item.guestCount || item.eventSchedule?.[0]?.guestCount || 0,
    status: item.status || 'pending',
    estimatedAmount: Number(
      item.quotation?.finalPayableAmountAfterDiscount ||
      item.quotation?.totalEstimatedAmount ||
      item.quotation?.grandTotalAmount ||
      item.quotation?.estimatedTotal ||
      item.estimatedPrice ||
      item.response?.estimatedPrice ||
      0
    ),
    rawBudget: item.budget,
    manageUrl: '/vendor/bookings',
    createdAt: item.createdAt,
  }));

  const normalizedCateringInquiries = cateringInquiries.map((item) => ({
    _id: item._id,
    serviceCategory: 'catering',
    serviceTypeLabel: 'Catering',
    serviceName: item.catering?.companyName || 'Catering Service',
    customerName: item.userName || item.user?.name || 'Customer',
    customerEmail: item.userEmail || item.user?.email || '',
    customerPhone: item.userPhone || item.user?.phone || '',
    eventDate: item.eventDate || item.events?.[0]?.date || item.eventSchedule?.[0]?.eventDate,
    guestCount: item.guestCount || item.totalGuestCount || 0,
    status: item.status || 'pending',
    estimatedAmount: Number(
      item.quotation?.estimatedTotal ||
      item.response?.estimatedPrice ||
      item.totalBudget ||
      0
    ),
    rawBudget: item.totalBudget ? `₹${item.totalBudget}` : '',
    manageUrl: '/vendor/catering-bookings',
    createdAt: item.createdAt,
  }));

  const normalizedDecoratorEnquiries = decoratorEnquiries.map((item) => {
    const effectiveStatus = item.status || item.quotation?.quotationStatus || 'pending';
    return {
      _id: item._id,
      serviceCategory: 'decorator',
      serviceTypeLabel: 'Decorator',
      serviceName: item.decorator?.businessName || 'Decoration Service',
      customerName: item.userName || item.user?.name || 'Customer',
      customerEmail: item.userEmail || item.user?.email || '',
      customerPhone: item.userPhone || item.user?.phone || '',
      eventDate: item.eventDate || item.eventSchedule?.[0]?.eventDate,
      guestCount: item.guestCount || 0,
      status: effectiveStatus,
      estimatedAmount: Number(
        item.quotation?.estimatedTotal ||
        item.response?.estimatedPrice ||
        item.customBudget ||
        0
      ),
      rawBudget: item.budget,
      manageUrl: '/vendor/decorator-enquiries',
      createdAt: item.createdAt,
    };
  });

  const allVendorEnquiries = [
    ...normalizedVenueEnquiries,
    ...normalizedCateringInquiries,
    ...normalizedDecoratorEnquiries,
  ].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  // 1. Total Enquiries
  const totalVendorEnquiriesCount = allVendorEnquiries.length;

  // 2. Upcoming Bookings (accepted / confirmed for today or future dates)
  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);

  const upcomingVendorBookings = allVendorEnquiries.filter((item) => {
    const isAccepted = ['accepted', 'confirmed', 'visit_scheduled', 'tasting_ok', 'tasting_scheduled'].includes(item.status);
    if (!isAccepted) return false;
    if (!item.eventDate) return true;
    const d = new Date(item.eventDate);
    return isNaN(d.getTime()) || d >= todayMidnight;
  });

  // 3. Confirmed Estimates
  const confirmedVendorEstimatesTotal = allVendorEnquiries
    .filter((item) => ['accepted', 'confirmed'].includes(item.status))
    .reduce((sum, item) => {
      let val = item.estimatedAmount || 0;
      if (val <= 0 && typeof item.rawBudget === 'string') {
        const parsed = Number(item.rawBudget.replace(/[^0-9]/g, ''));
        if (parsed > 0) val = parsed;
      }
      return sum + val;
    }, 0);

  // 4. Approved Active Services
  const activeVenuesList = vendorVenues.filter((v) => v.approvalStatus === 'approved' && v.isActive);
  const activeCateringList = vendorCatering.filter((c) => c.approvalStatus === 'approved' && c.isActive);
  const activeDecoratorsList = vendorDecorators.filter((d) => d.approvalStatus === 'approved' && d.isActive);
  const totalActiveServicesCount = activeVenuesList.length + activeCateringList.length + activeDecoratorsList.length;

  // Filtered requests for the table
  const filteredEnquiries = allVendorEnquiries.filter((item) => {
    if (activeEnquiryFilter === 'all') return true;
    return item.serviceCategory === activeEnquiryFilter;
  });

  return (
    <div className="vendor-overview">
      <header className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">
            <FeatherIcon name="grid" size={13} />
            Vendor Partner Workspace
          </span>
          <h1 className="admin-page-title">Welcome, {user?.name || 'Partner'}</h1>
          <p className="admin-page-subtitle">
            Monitor customer enquiries, manage quotations and bookings, and keep your services updated.
          </p>
        </div>
        <div className="admin-page-actions">
          <Link to="/vendor/services/add" className="admin-btn admin-btn-primary">
            <FeatherIcon name="plus" size={15} />
            <span>Add Service</span>
          </Link>
          <Link to="/vendor/bookings" className="admin-btn admin-btn-secondary">
            <FeatherIcon name="calendar" size={15} />
            <span>View Enquiries</span>
          </Link>
        </div>
      </header>

      <AdminFeedbackBanner type="error" message={error} onDismiss={() => setError('')} />

      {/* Enterprise KPI Strip */}
      <div className="admin-kpi-grid cols-4">
        <div className="admin-kpi-card tone-blue">
          <div>
            <div className="admin-kpi-label">Total Enquiries</div>
            <div className="admin-kpi-value">{loading ? '—' : totalVendorEnquiriesCount}</div>
            <div className="admin-kpi-meta">
              {loading
                ? 'Loading…'
                : `${venueEnquiries.length} Venue · ${cateringInquiries.length} Catering · ${decoratorEnquiries.length} Decor`}
            </div>
          </div>
          <div className="admin-kpi-icon">
            <FeatherIcon name="message-square" size={18} />
          </div>
        </div>

        <div className="admin-kpi-card tone-green">
          <div>
            <div className="admin-kpi-label">Upcoming Bookings</div>
            <div className="admin-kpi-value">{loading ? '—' : upcomingVendorBookings.length}</div>
            <div className="admin-kpi-meta">Accepted &amp; confirmed events</div>
          </div>
          <div className="admin-kpi-icon">
            <FeatherIcon name="check-circle" size={18} />
          </div>
        </div>

        <div className="admin-kpi-card">
          <div>
            <div className="admin-kpi-label">Confirmed Estimates</div>
            <div className="admin-kpi-value" style={{ fontSize: '1.25rem' }}>
              {loading ? '—' : formatCurrency(confirmedVendorEstimatesTotal)}
            </div>
            <div className="admin-kpi-meta">From accepted quotes &amp; bookings</div>
          </div>
          <div className="admin-kpi-icon">
            <FeatherIcon name="credit-card" size={18} />
          </div>
        </div>

        <div className="admin-kpi-card tone-amber">
          <div>
            <div className="admin-kpi-label">Active Services</div>
            <div className="admin-kpi-value">{loading ? '—' : totalActiveServicesCount}</div>
            <div className="admin-kpi-meta">
              {loading
                ? 'Loading…'
                : `${activeVenuesList.length} Venue · ${activeCateringList.length} Catering · ${activeDecoratorsList.length} Decor`}
            </div>
          </div>
          <div className="admin-kpi-icon">
            <FeatherIcon name="map-pin" size={18} />
          </div>
        </div>
      </div>

      {/* Booking Pipeline Stack & Profile Card */}
      <div className="row g-4 mb-4">
        <div className="col-lg-8">
          <div className="card h-100 mb-0">
            <div className="card-header">
              <h5 className="card-title">Booking Pipeline Overview</h5>
              <Link to="/vendor/bookings" className="admin-btn admin-btn-secondary admin-btn-sm">
                <span>View Requests</span>
                <FeatherIcon name="arrow-right" size={13} />
              </Link>
            </div>
            <div className="card-body">
              {loading ? (
                <AdminLoadingState message="Loading pipeline activity…" />
              ) : allVendorEnquiries.length === 0 ? (
                <AdminEmptyState
                  icon="calendar"
                  title="No enquiry activity yet"
                  description="Customer requests across your venues, catering, and decoration listings will appear here."
                />
              ) : (
                <div className="row g-2 vendor-pipeline-grid">
                  {[
                    ['pending', 'Pending Requests', allVendorEnquiries.filter((i) => ['pending', 'sent'].includes(i.status)).length],
                    ['quotation_sent', 'Quotation Sent', allVendorEnquiries.filter((i) => ['quotation_sent', 'responded'].includes(i.status)).length],
                    ['accepted', 'Accepted by Couple', allVendorEnquiries.filter((i) => ['accepted', 'confirmed'].includes(i.status)).length],
                    ['completed', 'Completed Events', allVendorEnquiries.filter((i) => i.status === 'completed').length],
                    ['declined', 'Declined / Closed', allVendorEnquiries.filter((i) => ['rejected', 'cancelled', 'closed'].includes(i.status)).length],
                    ['total', 'Total in Pipeline', allVendorEnquiries.length],
                  ].map(([statusKey, label, count]) => (
                    <div className="col-sm-6 col-md-4" key={statusKey}>
                      <div className="vendor-pipeline-stage">
                        <div>
                          <div className="vendor-pipeline-label">{label}</div>
                          <div className="vendor-pipeline-count">{count}</div>
                        </div>
                        <AdminStatusBadge
                          status={statusKey === 'total' ? 'viewed' : statusKey === 'declined' ? 'cancelled' : statusKey}
                          label={statusKey === 'total' ? 'All' : undefined}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Verified Customer Reviews Preview */}
              <div className="mt-4 pt-3 border-top">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <h6 className="fw-bold mb-0 d-inline-flex align-items-center gap-2 text-dark">
                    <FeatherIcon name="star" size={15} />
                    <span>Customer Reviews ({vendorReviews.length})</span>
                  </h6>
                  {user?.id && (
                    <Link
                      to={`/vendors/${user.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="small fw-semibold text-decoration-none d-inline-flex align-items-center gap-1"
                      style={{ color: '#493449' }}
                    >
                      <span>View on public profile</span>
                      <FeatherIcon name="external-link" size={12} />
                    </Link>
                  )}
                </div>
                {vendorReviews.length === 0 ? (
                  <p className="small text-muted mb-0">
                    Verified reviews from couples after completed bookings will appear here.
                  </p>
                ) : (
                  <div className="row g-2">
                    {vendorReviews.slice(0, 2).map((rev) => {
                      const reviewerName =
                        rev.user?.firstName || rev.user?.lastName
                          ? `${rev.user.firstName || ''} ${rev.user.lastName || ''}`.trim()
                          : rev.user?.name || 'Verified Couple';
                      return (
                        <div className="col-md-6" key={rev._id}>
                          <div className="admin-section-box mb-0 h-100">
                            <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                              <strong className="small text-dark">{reviewerName}</strong>
                              <span className="d-inline-flex align-items-center gap-1 small fw-semibold text-dark">
                                <FeatherIcon name="star" size={13} color="#D97706" fill="#F59E0B" />
                                <span>{rev.rating}/5</span>
                              </span>
                            </div>
                            <p className="small text-muted mb-1">“{rev.feedback}”</p>
                            <span className="admin-tag-chip">{rev.serviceType}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="card h-100 mb-0">
            <div className="card-header">
              <h5 className="card-title">Business Profile</h5>
              <Link to="/vendor/services" className="admin-btn admin-btn-secondary admin-btn-sm">
                <FeatherIcon name="briefcase" size={13} />
                <span>Services</span>
              </Link>
            </div>
            <div className="card-body d-flex flex-column">
              <div className="d-flex align-items-center gap-3 pb-3 mb-3 border-bottom">
                <div className="avatar flex-shrink-0" style={{ width: '48px', height: '48px', fontSize: '1.15rem' }}>
                  {user?.name?.charAt(0)?.toUpperCase() || 'V'}
                </div>
                <div className="min-w-0">
                  <div className="fw-bold text-dark text-truncate">{user?.businessName || user?.name || 'Vendor Business'}</div>
                  <div className="text-muted small text-truncate d-flex align-items-center gap-1">
                    <FeatherIcon name="mail" size={12} />
                    <span>{user?.email}</span>
                  </div>
                  {user?.phone && (
                    <div className="text-muted small d-flex align-items-center gap-1">
                      <FeatherIcon name="phone" size={12} />
                      <span>{user.phone}</span>
                    </div>
                  )}
                </div>
              </div>

              <VendorProfileEditor />

              {user?.id && (
                <Link
                  to={`/vendors/${user.id}`}
                  className="admin-btn admin-btn-secondary admin-btn-sm w-100 mt-2"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <FeatherIcon name="external-link" size={14} />
                  <span>View Public Profile</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Requests Table & Quick Actions */}
      <div className="row g-4">
        <div className="col-lg-8">
          <div className="card mb-0">
            <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
              <div className="d-flex align-items-center flex-wrap gap-2">
                <h5 className="card-title mb-0">Recent Customer Enquiries</h5>
                <div className="admin-segmented-tabs" role="group" aria-label="Filter recent enquiries">
                  <button
                    type="button"
                    className={`admin-segmented-tab ${activeEnquiryFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setActiveEnquiryFilter('all')}
                  >
                    <span>All</span>
                    <span className="admin-tab-count">{allVendorEnquiries.length}</span>
                  </button>
                  <button
                    type="button"
                    className={`admin-segmented-tab ${activeEnquiryFilter === 'venue' ? 'active' : ''}`}
                    onClick={() => setActiveEnquiryFilter('venue')}
                  >
                    <span>Venues</span>
                    <span className="admin-tab-count">{venueEnquiries.length}</span>
                  </button>
                  <button
                    type="button"
                    className={`admin-segmented-tab ${activeEnquiryFilter === 'catering' ? 'active' : ''}`}
                    onClick={() => setActiveEnquiryFilter('catering')}
                  >
                    <span>Catering</span>
                    <span className="admin-tab-count">{cateringInquiries.length}</span>
                  </button>
                  <button
                    type="button"
                    className={`admin-segmented-tab ${activeEnquiryFilter === 'decorator' ? 'active' : ''}`}
                    onClick={() => setActiveEnquiryFilter('decorator')}
                  >
                    <span>Decor</span>
                    <span className="admin-tab-count">{decoratorEnquiries.length}</span>
                  </button>
                </div>
              </div>

              <Link to="/vendor/bookings" className="admin-btn admin-btn-secondary admin-btn-sm">
                <span>Manage All</span>
                <FeatherIcon name="arrow-right" size={13} />
              </Link>
            </div>
            <div className="card-body p-0">
              {loading ? (
                <div className="p-3"><AdminLoadingState message="Loading customer enquiries…" /></div>
              ) : filteredEnquiries.length === 0 ? (
                <div className="p-3">
                  <AdminEmptyState
                    icon="message-square"
                    title={`No ${activeEnquiryFilter !== 'all' ? activeEnquiryFilter : ''} customer enquiries yet`}
                    description="Incoming enquiries from couples will appear here for quick response."
                  />
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Service &amp; Category</th>
                        <th>Event Date</th>
                        <th>Status</th>
                        <th className="text-end">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEnquiries.slice(0, 6).map((item) => (
                        <tr key={item._id}>
                          <td>
                            <div className="fw-bold text-dark">{item.customerName}</div>
                            <div className="text-muted small">{item.customerEmail || item.customerPhone || '—'}</div>
                          </td>
                          <td>
                            <div className="fw-semibold text-dark">{item.serviceName}</div>
                            <span className={`admin-category-pill pill-${item.serviceCategory} mt-1`}>
                              {item.serviceTypeLabel}
                            </span>
                          </td>
                          <td>
                            <div className="fw-medium text-dark">{item.eventDate ? dateLabel(item.eventDate) : 'Date TBD'}</div>
                            <div className="text-muted small">{item.guestCount ? `${item.guestCount} guests` : ''}</div>
                          </td>
                          <td>
                            <AdminStatusBadge status={item.status} />
                          </td>
                          <td className="text-end">
                            <Link to={item.manageUrl} className="admin-btn admin-btn-view admin-btn-sm">
                              <FeatherIcon name="eye" size={13} />
                              <span>Respond</span>
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="card mb-0">
            <div className="card-header">
              <h5 className="card-title">Quick Workspace Actions</h5>
            </div>
            <div className="card-body d-flex flex-column gap-2">
              <Link to="/vendor/services/add" className="vendor-quick-action vendor-quick-action-primary">
                <span className="d-flex align-items-center gap-2 text-white fw-semibold" style={{ fontSize: '0.875rem' }}>
                  <FeatherIcon name="plus" size={15} />
                  Add Wedding Service
                </span>
                <span>Venue, Catering or Decor</span>
              </Link>
              <Link to="/vendor/services" className="vendor-quick-action">
                <span className="d-flex align-items-center gap-2 fw-semibold" style={{ color: '#1F2937', fontSize: '0.85rem' }}>
                  <FeatherIcon name="briefcase" size={14} />
                  Manage My Services
                </span>
                <span>Review listings, status &amp; availability</span>
              </Link>
              <Link to="/vendor/bookings" className="vendor-quick-action">
                <span className="d-flex align-items-center gap-2 fw-semibold" style={{ color: '#1F2937', fontSize: '0.85rem' }}>
                  <FeatherIcon name="map-pin" size={14} />
                  Venue Enquiries
                </span>
                <span>{venueEnquiries.length} requests</span>
              </Link>
              <Link to="/vendor/catering-bookings" className="vendor-quick-action">
                <span className="d-flex align-items-center gap-2 fw-semibold" style={{ color: '#1F2937', fontSize: '0.85rem' }}>
                  <FeatherIcon name="coffee" size={14} />
                  Catering Enquiries
                </span>
                <span>{cateringInquiries.length} requests</span>
              </Link>
              <Link to="/vendor/decorator-enquiries" className="vendor-quick-action">
                <span className="d-flex align-items-center gap-2 fw-semibold" style={{ color: '#1F2937', fontSize: '0.85rem' }}>
                  <FeatherIcon name="palette" size={14} />
                  Decorator Enquiries
                </span>
                <span>{decoratorEnquiries.length} requests</span>
              </Link>
              <Link to="/vendor/portfolio" className="vendor-quick-action">
                <span className="d-flex align-items-center gap-2 fw-semibold" style={{ color: '#1F2937', fontSize: '0.85rem' }}>
                  <FeatherIcon name="image" size={14} />
                  Event Portfolio
                </span>
                <span>Manage your event gallery</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
