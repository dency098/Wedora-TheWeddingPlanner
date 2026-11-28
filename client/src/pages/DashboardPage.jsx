import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { getAdminVenueBookings, getUserVenueBookings, getVendorVenueBookings } from '../services/bookingService';
import { getAdminVenues, getVendorVenues } from '../services/venueService';
import { getUserVenueEnquiries, getVendorVenueEnquiries } from '../services/venueEnquiryService';
import { getUserCateringInquiries, getVendorCateringInquiries } from '../services/cateringInquiryService';
import { getUserDecoratorEnquiries, getVendorDecoratorEnquiries } from '../services/decoratorEnquiryService';
import { getVendorCatering } from '../services/cateringService';
import { getVendorDecorators } from '../services/decoratorService';
import { getNotifications } from '../services/notificationService';
import UserPortalLayout from '../components/user/UserPortalLayout';
import { MandalaFiligree, OrnamentalDivider } from '../components/user/VivaahMotifs';
import VendorProfileEditor from '../components/VendorProfileEditor';
import FeatherIcon from '../components/adminkit/FeatherIcon';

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
  const [venues, setVenues] = useState([]);
  const [venueStats, setVenueStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0, disabled: 0 });
  const [vendorVenues, setVendorVenues] = useState([]);
  const [vendorCatering, setVendorCatering] = useState([]);
  const [vendorDecorators, setVendorDecorators] = useState([]);
  const [venueEnquiries, setVenueEnquiries] = useState([]);
  const [cateringInquiries, setCateringInquiries] = useState([]);
  const [decoratorEnquiries, setDecoratorEnquiries] = useState([]);
  const [activeEnquiryFilter, setActiveEnquiryFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (role === 'user') {
          const [vBookings, vEnquiries, cInquiries, dEnquiries, notifs] = await Promise.all([
            getUserVenueBookings().catch(() => []),
            getUserVenueEnquiries().catch(() => []),
            getUserCateringInquiries().catch(() => []),
            getUserDecoratorEnquiries().catch(() => []),
            getNotifications().catch(() => []),
          ]);
          if (active) {
            const mergedVenueList = Array.from(
              new Map([...(vBookings || []), ...(vEnquiries || [])].map((item) => [item._id, item])).values()
            );
            setBookings(vBookings || []);
            setUserVenueEnquiries(mergedVenueList);
            setUserCateringInquiries(cInquiries || []);
            setUserDecoratorInquiries(dEnquiries || []);
            setUserNotifications(Array.isArray(notifs) ? notifs : []);
          }
        } else if (role === 'vendor') {
          const [
            venBookRes,
            venEnqRes,
            catInqRes,
            decEnqRes,
            venListRes,
            catListRes,
            decListRes,
          ] = await Promise.all([
            getVendorVenueBookings().catch(() => []),
            getVendorVenueEnquiries().catch(() => []),
            getVendorCateringInquiries().catch(() => []),
            getVendorDecoratorEnquiries().catch(() => []),
            getVendorVenues().catch(() => []),
            getVendorCatering().catch(() => []),
            getVendorDecorators().catch(() => []),
          ]);
          if (active) {
            const rawVenues = [...(venBookRes || []), ...(venEnqRes || [])];
            const dedupedVenues = Array.from(
              new Map(rawVenues.map((item) => [item._id?.toString() || item.id, item])).values()
            );
            setVenueEnquiries(dedupedVenues);
            setCateringInquiries(catInqRes || []);
            setDecoratorEnquiries(decEnqRes || []);
            setVendorVenues(venListRes || []);
            setVendorCatering(catListRes || []);
            setVendorDecorators(decListRes || []);
            setBookings(dedupedVenues);
            setVenues(venListRes || []);
          }
        } else {
          const [bookingResult, venueResult] = await Promise.all([
            getAdminVenueBookings(),
            getAdminVenues(),
          ]);
          if (active) {
            setBookings(bookingResult || []);
            setVenues(venueResult?.data || []);
            if (venueResult?.stats) setVenueStats(venueResult.stats);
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
  }, [role]);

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
        quoteAmount: Number(item.quotation?.finalPayableAmount || item.quotation?.totalEstimatedAmount || item.quotation?.estimatedTotal || item.estimatedPrice || 0),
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
  // ADMIN DASHBOARD (AdminKit Template Design)
  // =========================================================================
  if (role === 'admin') {
    return (
      <div className="admin-overview">
        <div className="content-heading d-flex justify-content-between align-items-center">
          <div>
            <h1 className="content-title">Platform Overview</h1>
            <p className="content-subtitle">
              Monitor venue listings, booking requests, and service moderation activity.
            </p>
          </div>
          <div>
            <Link to="/admin/venues" className="btn-adminkit-primary">
              <FeatherIcon name="map-pin" size={15} />
              <span>Review Venues ({venueStats.pending})</span>
            </Link>
          </div>
        </div>

        {error && <div className="alert alert-danger mb-4">{error}</div>}

        {/* AdminKit Stat Cards */}
        <div className="row g-3 mb-4">
          <div className="col-sm-6 col-xl-3">
            <div className="stat-card">
              <div>
                <div className="stat-label">Total Venue Listings</div>
                <div className="stat-value">{loading ? '—' : venueStats.total}</div>
                <div className="small text-muted mt-1">Platform capacity</div>
              </div>
              <div className="stat-icon-circle">
                <FeatherIcon name="map-pin" size={22} />
              </div>
            </div>
          </div>

          <div className="col-sm-6 col-xl-3">
            <div className="stat-card stat-warning">
              <div>
                <div className="stat-label">Pending Reviews</div>
                <div className="stat-value text-warning">{loading ? '—' : venueStats.pending}</div>
                <div className="small text-muted mt-1">Requires approval</div>
              </div>
              <div className="stat-icon-circle">
                <FeatherIcon name="alert-circle" size={22} />
              </div>
            </div>
          </div>

          <div className="col-sm-6 col-xl-3">
            <div className="stat-card stat-success">
              <div>
                <div className="stat-label">Active Approved Venues</div>
                <div className="stat-value text-success">{loading ? '—' : venueStats.approved}</div>
                <div className="small text-muted mt-1">Live in marketplace</div>
              </div>
              <div className="stat-icon-circle">
                <FeatherIcon name="check-circle" size={22} />
              </div>
            </div>
          </div>

          <div className="col-sm-6 col-xl-3">
            <div className="stat-card stat-info">
              <div>
                <div className="stat-label">Total Bookings</div>
                <div className="stat-value text-info">{loading ? '—' : bookings.length}</div>
                <div className="small text-muted mt-1">Across all partners</div>
              </div>
              <div className="stat-icon-circle">
                <FeatherIcon name="calendar" size={22} />
              </div>
            </div>
          </div>
        </div>

        {/* Content Cards / Tables */}
        <div className="row g-4">
          <div className="col-lg-7">
            <div className="card">
              <div className="card-header">
                <h5 className="card-title">Recently Submitted Venues</h5>
                <Link to="/admin/venues" className="btn btn-sm btn-outline-primary fw-semibold">
                  Moderate Venues &rarr;
                </Link>
              </div>
              <div className="card-body p-0">
                {loading ? (
                  <div className="p-4 text-center text-muted">Loading venue listings…</div>
                ) : venues.length === 0 ? (
                  <div className="p-4 text-center text-muted">No venue listings have been submitted yet.</div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-hover mb-0">
                      <thead>
                        <tr>
                          <th>Venue Name</th>
                          <th>Vendor / City</th>
                          <th>Status</th>
                          <th className="text-end">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {venues.slice(0, 6).map((venue) => (
                          <tr key={venue._id}>
                            <td>
                              <div className="fw-bold text-dark">{venue.venueName}</div>
                              <div className="text-muted small">{venue.venueType}</div>
                            </td>
                            <td>
                              <div>{venue.vendor?.businessName || venue.vendor?.name || 'Vendor partner'}</div>
                              <div className="text-muted small">{venue.city}, {venue.state || 'Gujarat'}</div>
                            </td>
                            <td>
                              <span className={`badge badge-${venue.approvalStatus}`}>
                                {venue.approvalStatus}
                              </span>
                            </td>
                            <td className="text-end">
                              <Link to="/admin/venues" className="btn btn-sm btn-light border py-1 px-2 fw-semibold">
                                Review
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

          <div className="col-lg-5">
            <div className="card">
              <div className="card-header">
                <h5 className="card-title">Recent Venue Bookings</h5>
                <Link to="/admin/bookings" className="btn btn-sm btn-outline-primary fw-semibold">
                  View All &rarr;
                </Link>
              </div>
              <div className="card-body p-0">
                {loading ? (
                  <div className="p-4 text-center text-muted">Loading booking records…</div>
                ) : bookings.length === 0 ? (
                  <div className="p-4 text-center text-muted">No venue booking records recorded yet.</div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-hover mb-0">
                      <thead>
                        <tr>
                          <th>Customer</th>
                          <th>Event Date</th>
                          <th className="text-end">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookings.slice(0, 6).map((booking) => (
                          <tr key={booking._id}>
                            <td>
                              <div className="fw-bold text-dark">{booking.user?.name || 'Customer'}</div>
                              <div className="text-muted small">{booking.venue?.venueName || 'Venue'}</div>
                            </td>
                            <td>
                              <div>{dateLabel(booking.eventDate)}</div>
                              <div className="text-muted small">{booking.guestCount} guests</div>
                            </td>
                            <td className="text-end">
                              <span className={`badge badge-${booking.status}`}>
                                {booking.status}
                              </span>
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
      <div className="content-heading d-flex justify-content-between align-items-center flex-wrap gap-3">
        <div>
          <h1 className="content-title">Good morning, {user?.name || 'Partner'}</h1>
          <p className="content-subtitle">Here's how your wedding business is performing today across all services.</p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <Link to="/vendor/services/add" className="btn-adminkit-primary">
            <FeatherIcon name="plus" size={15} />
            <span>Add Service</span>
          </Link>
          <Link to="/vendor/bookings" className="btn-adminkit-secondary">
            <FeatherIcon name="calendar" size={15} />
            <span>View Enquiries</span>
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger mb-4">{error}</div>}

      {/* AdminKit Stat Cards */}
      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <div className="stat-card">
            <div>
              <div className="stat-label">Total Enquiries</div>
              <div className="stat-value">{loading ? '—' : totalVendorEnquiriesCount}</div>
              <div className="small text-muted mt-1">
                {loading
                  ? 'Loading…'
                  : `${venueEnquiries.length} Venues · ${cateringInquiries.length} Catering · ${decoratorEnquiries.length} Decor`}
              </div>
            </div>
            <div className="stat-icon-circle">
              <FeatherIcon name="calendar" size={22} />
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="stat-card stat-success">
            <div>
              <div className="stat-label">Upcoming Bookings</div>
              <div className="stat-value text-success">
                {loading ? '—' : upcomingVendorBookings.length}
              </div>
              <div className="small text-muted mt-1">Accepted & confirmed events</div>
            </div>
            <div className="stat-icon-circle">
              <FeatherIcon name="check-circle" size={22} />
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="stat-card stat-info">
            <div>
              <div className="stat-label">Confirmed Estimates</div>
              <div className="stat-value text-info" style={{ fontSize: '1.45rem' }}>
                {loading ? '—' : `₹${confirmedVendorEstimatesTotal.toLocaleString('en-IN')}`}
              </div>
              <div className="small text-muted mt-1">From accepted quotes & bookings</div>
            </div>
            <div className="stat-icon-circle">
              <FeatherIcon name="dollar-sign" size={22} />
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="stat-card stat-warning">
            <div>
              <div className="stat-label">Active Approved Services</div>
              <div className="stat-value text-warning">
                {loading ? '—' : totalActiveServicesCount}
              </div>
              <div className="small text-muted mt-1">
                {loading
                  ? 'Loading…'
                  : `${activeVenuesList.length} Venues · ${activeCateringList.length} Catering · ${activeDecoratorsList.length} Decor`}
              </div>
            </div>
            <div className="stat-icon-circle">
              <FeatherIcon name="map-pin" size={22} />
            </div>
          </div>
        </div>
      </div>

      {/* Booking Pipeline Stack & Profile Card */}
      <div className="row g-4 mb-4">
        <div className="col-lg-8">
          <div className="card h-100">
            <div className="card-header">
              <h5 className="card-title">Booking Pipeline Overview</h5>
              <Link to="/vendor/bookings" className="btn btn-sm btn-outline-primary fw-semibold">
                View Requests &rarr;
              </Link>
            </div>
            <div className="card-body">
              {loading ? (
                <div className="text-center text-muted py-4">Loading pipeline activity…</div>
              ) : allVendorEnquiries.length === 0 ? (
                <div className="text-center text-muted py-4">
                  No enquiry or booking activity yet. Customer requests across your services will appear here.
                </div>
              ) : (
                <div className="row g-3">
                  {[
                    ['pending', 'Pending Requests', 'warning', allVendorEnquiries.filter((i) => ['pending', 'sent'].includes(i.status)).length],
                    ['quotation_sent', 'Quotation Sent', 'info', allVendorEnquiries.filter((i) => ['quotation_sent', 'responded'].includes(i.status)).length],
                    ['accepted', 'Accepted by User', 'success', allVendorEnquiries.filter((i) => ['accepted', 'confirmed'].includes(i.status)).length],
                    ['completed', 'Completed Events', 'primary', allVendorEnquiries.filter((i) => i.status === 'completed').length],
                    ['declined', 'Declined / Closed', 'danger', allVendorEnquiries.filter((i) => ['rejected', 'cancelled', 'closed'].includes(i.status)).length],
                    ['total', 'Total In Pipeline', 'secondary', allVendorEnquiries.length],
                  ].map(([statusKey, label, color, count]) => (
                    <div className="col-sm-6 col-md-4" key={statusKey}>
                      <div className="p-3 border rounded bg-light d-flex align-items-center justify-content-between">
                        <div>
                          <div className="small text-muted fw-semibold">{label}</div>
                          <div className={`fs-4 fw-bold text-${color}`}>{count}</div>
                        </div>
                        <span className={`badge bg-${color}`}>{statusKey}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="card h-100">
            <div className="card-header">
              <h5 className="card-title">Business Profile</h5>
              <Link to="/vendor/services" className="btn btn-sm btn-light border">
                Services
              </Link>
            </div>
            <div className="card-body text-center d-flex flex-column justify-content-center align-items-center">
              <div
                className="avatar mb-3"
                style={{ width: '64px', height: '64px', fontSize: '1.5rem', background: '#e8f0fe' }}
              >
                {user?.name?.charAt(0) || 'V'}
              </div>
              <h5 className="fw-bold mb-1">{user?.businessName || user?.name || 'Vendor Business'}</h5>
              <p className="text-muted small mb-2">{user?.email}</p>
              {user?.phone && <p className="text-secondary small mb-3">📞 {user.phone}</p>}

              <div className="w-100 d-flex flex-column gap-2 mt-auto">
                <VendorProfileEditor />
                {user?.id && (
                  <Link
                    to={`/vendors/${user.id}`}
                    className="btn btn-outline-secondary btn-sm w-100"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View Public Profile ↗
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Requests Table & Quick Actions */}
      <div className="row g-4">
        <div className="col-lg-8">
          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
              <div className="d-flex align-items-center gap-2">
                <h5 className="card-title mb-0">Recent Customer Enquiries</h5>
                <div className="btn-group btn-group-sm ms-2" role="group">
                  <button
                    type="button"
                    className={`btn ${activeEnquiryFilter === 'all' ? 'btn-primary' : 'btn-outline-secondary'}`}
                    onClick={() => setActiveEnquiryFilter('all')}
                  >
                    All ({allVendorEnquiries.length})
                  </button>
                  <button
                    type="button"
                    className={`btn ${activeEnquiryFilter === 'venue' ? 'btn-primary' : 'btn-outline-secondary'}`}
                    onClick={() => setActiveEnquiryFilter('venue')}
                  >
                    Venues ({venueEnquiries.length})
                  </button>
                  <button
                    type="button"
                    className={`btn ${activeEnquiryFilter === 'catering' ? 'btn-primary' : 'btn-outline-secondary'}`}
                    onClick={() => setActiveEnquiryFilter('catering')}
                  >
                    Catering ({cateringInquiries.length})
                  </button>
                  <button
                    type="button"
                    className={`btn ${activeEnquiryFilter === 'decorator' ? 'btn-primary' : 'btn-outline-secondary'}`}
                    onClick={() => setActiveEnquiryFilter('decorator')}
                  >
                    Decor ({decoratorEnquiries.length})
                  </button>
                </div>
              </div>

              <Link to="/vendor/bookings" className="btn btn-sm btn-outline-primary fw-semibold">
                Manage All &rarr;
              </Link>
            </div>
            <div className="card-body p-0">
              {loading ? (
                <div className="p-4 text-center text-muted">Loading customer requests…</div>
              ) : filteredEnquiries.length === 0 ? (
                <div className="p-4 text-center text-muted">
                  No {activeEnquiryFilter !== 'all' ? activeEnquiryFilter : ''} customer enquiries received yet.
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover mb-0">
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Service / Type</th>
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
                            <div className="fw-semibold">{item.serviceName}</div>
                            <span
                              className="badge"
                              style={{
                                fontSize: '0.72rem',
                                backgroundColor:
                                  item.serviceCategory === 'venue'
                                    ? '#2563eb'
                                    : item.serviceCategory === 'catering'
                                    ? '#059669'
                                    : '#7c3aed',
                                color: '#ffffff',
                              }}
                            >
                              {item.serviceTypeLabel}
                            </span>
                          </td>
                          <td>
                            <div>{item.eventDate ? dateLabel(item.eventDate) : 'Date TBD'}</div>
                            <div className="text-muted small">{item.guestCount ? `${item.guestCount} guests` : ''}</div>
                          </td>
                          <td>
                            <span className={`badge badge-${item.status}`}>
                              {item.status}
                            </span>
                          </td>
                          <td className="text-end">
                            <Link to={item.manageUrl} className="btn btn-sm btn-primary py-1 px-2 fw-semibold">
                              Respond &rarr;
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
          <div className="card">
            <div className="card-header">
              <h5 className="card-title">Quick Workspace Actions</h5>
            </div>
            <div className="card-body d-flex flex-column gap-2">
              <Link to="/vendor/services/add" className="btn btn-primary fw-semibold text-start py-2 px-3">
                + Add Wedding Service (Venue / Catering / Decorator)
              </Link>
              <Link to="/vendor/services" className="btn btn-light border text-start py-2 px-3">
                🏢 Manage My Services & Status
              </Link>
              <Link to="/vendor/bookings" className="btn btn-light border text-start py-2 px-3">
                🏛️ Venue Enquiries ({venueEnquiries.length})
              </Link>
              <Link to="/vendor/catering-bookings" className="btn btn-light border text-start py-2 px-3">
                🍽️ Catering Enquiries ({cateringInquiries.length})
              </Link>
              <Link to="/vendor/decorator-enquiries" className="btn btn-light border text-start py-2 px-3">
                🎨 Decorator Enquiries ({decoratorEnquiries.length})
              </Link>
              <Link to="/vendor/portfolio" className="btn btn-light border text-start py-2 px-3">
                📷 Update Event Portfolio Album
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
