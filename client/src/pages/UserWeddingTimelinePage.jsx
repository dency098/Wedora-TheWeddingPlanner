import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import UserPortalLayout from '../components/user/UserPortalLayout';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import { MarigoldAccent, OrnamentalDivider } from '../components/user/VivaahMotifs';
import { getUserVenueBookings } from '../services/bookingService';
import { getUserVenueEnquiries } from '../services/venueEnquiryService';
import { getUserCateringInquiries } from '../services/cateringInquiryService';
import { getUserDecoratorEnquiries } from '../services/decoratorEnquiryService';

const CEREMONY_DEFS = [
  {
    key: 'mehndi',
    title: 'Mehndi',
    subtitle: 'Intricate henna artistry, folk melodies & afternoon refreshments',
    accent: 'vv-ceremony-card--pink',
    matcher: (text) => /mehndi|mehendi/i.test(text),
  },
  {
    key: 'haldi',
    title: 'Haldi',
    subtitle: 'Sunlit marigold blessings, turmeric rituals & family traditions',
    accent: 'vv-ceremony-card--lavender',
    matcher: (text) => /haldi/i.test(text),
  },
  {
    key: 'sangeet',
    title: 'Sangeet',
    subtitle: 'Music, choreographed performances & celebratory evening feast',
    accent: 'vv-ceremony-card--sky',
    matcher: (text) => /sangeet|dj|cocktail|mocktail/i.test(text),
  },
  {
    key: 'wedding',
    title: 'Wedding',
    subtitle: 'Sacred pheras, floral mandap vows & cherished family moments',
    accent: 'vv-ceremony-card--pink',
    matcher: (text) => /wedding|ceremony|phera|engagement/i.test(text),
  },
  {
    key: 'reception',
    title: 'Reception',
    subtitle: 'Grand evening welcome, banquet dining & final farewell toast',
    accent: 'vv-ceremony-card--sky',
    matcher: (text) => /reception/i.test(text),
  },
];

const formatDate = (value) => {
  if (!value) return 'Date not scheduled yet';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'Date not scheduled yet';
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

export default function UserWeddingTimelinePage() {
  const [venueItems, setVenueItems] = useState([]);
  const [cateringItems, setCateringItems] = useState([]);
  const [decoratorItems, setDecoratorItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      getUserVenueBookings().catch(() => []),
      getUserVenueEnquiries().catch(() => []),
      getUserCateringInquiries().catch(() => []),
      getUserDecoratorEnquiries().catch(() => []),
    ])
      .then(([vBook, vEnq, cat, dec]) => {
        if (!active) return;
        const mergedVenues = Array.from(
          new Map([...(vBook || []), ...(vEnq || [])].map((item) => [item._id, item])).values()
        );
        setVenueItems(mergedVenues);
        setCateringItems(cat || []);
        setDecoratorItems(dec || []);
      })
      .catch(() => {
        if (active) setError('Could not load your wedding ceremonies.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const allScheduledEvents = useMemo(() => {
    const events = [];

    venueItems.forEach((item) => {
      const sched = item.eventSchedule?.length
        ? item.eventSchedule
        : [{ eventType: item.eventType, eventDate: item.eventDate, guestCount: item.guestCount, startTime: '', endTime: '' }];
      sched.forEach((ev) => {
        events.push({
          category: 'Venue',
          vendor: item.venueName || item.venue?.venueName || 'Venue Partner',
          city: item.city || item.venue?.city || '',
          eventType: ev.eventType || item.eventType || 'Wedding',
          eventDate: ev.eventDate || item.eventDate,
          guestCount: ev.guestCount || item.guestCount,
          timeSlot: ev.startTime ? `${ev.startTime}${ev.endTime ? ` – ${ev.endTime}` : ''}` : ev.timeSlot || '',
          status: item.status || 'pending',
          link: item.isBookingRecord ? `/user/bookings/${item._id}` : '/user/bookings',
        });
      });
    });

    cateringItems.forEach((item) => {
      if (Array.isArray(item.multiDaySchedule) && item.multiDaySchedule.length > 0) {
        item.multiDaySchedule.forEach((day, idx) => {
          events.push({
            category: 'Catering',
            vendor: item.catering?.companyName || 'Catering Partner',
            city: item.city || '',
            eventType: `${item.eventType || 'Wedding'} (Day ${day.dayNumber || idx + 1})`,
            eventDate: day.date || item.eventDate,
            guestCount: day.guestCount || item.totalGuestCount || item.guestCount,
            timeSlot: day.generalTimingSlot || item.generalTimingSlot || '',
            status: item.status || 'pending',
            link: `/user/catering-bookings/${item._id}`,
          });
        });
      } else {
        events.push({
          category: 'Catering',
          vendor: item.catering?.companyName || 'Catering Partner',
          city: item.city || '',
          eventType: item.eventType || 'Wedding',
          eventDate: item.eventDate,
          guestCount: item.totalGuestCount || item.guestCount,
          timeSlot: item.generalTimingSlot || '',
          status: item.status || 'pending',
          link: `/user/catering-bookings/${item._id}`,
        });
      }
    });

    decoratorItems.forEach((item) => {
      const sched = item.eventSchedule?.length
        ? item.eventSchedule
        : [{ eventType: item.eventType, eventDate: item.eventDate, guestCount: item.guestCount }];
      sched.forEach((ev) => {
        events.push({
          category: 'Decorator',
          vendor: item.decorator?.businessName || 'Decorator Partner',
          city: item.city || '',
          eventType: ev.eventType || item.eventType || 'Wedding',
          eventDate: ev.eventDate || item.eventDate,
          guestCount: ev.guestCount || item.guestCount,
          timeSlot: ev.startTime ? `${ev.startTime}${ev.endTime ? ` – ${ev.endTime}` : ''}` : '',
          status: item.status || 'pending',
          link: '/user/enquiries',
        });
      });
    });

    return events.sort((a, b) => new Date(a.eventDate || 0) - new Date(b.eventDate || 0));
  }, [venueItems, cateringItems, decoratorItems]);

  const ceremonyCards = useMemo(() => {
    return CEREMONY_DEFS.map((ceremony) => {
      const matches = allScheduledEvents.filter((ev) => ceremony.matcher(ev.eventType || ''));
      const primaryDate = matches.find((m) => m.eventDate)?.eventDate || null;
      return {
        ...ceremony,
        matches,
        primaryDate,
      };
    });
  }, [allScheduledEvents]);

  return (
    <UserPortalLayout pageTitle="My Wedding Ceremonies">
      <WedoraPageBanner
        insideContainer
        theme="floral"
        tone="peach"
        image="/images/indian-haldi-ceremony.jpg"
        imageAlt="Indian Haldi wedding ceremony"
        kicker="Ceremony Planner"
        title="Your Indian Wedding Journey"
        subtitle="View your Sangeet, Mehndi, Haldi, Wedding, and Reception ceremonies with their scheduled dates and linked vendors."
        actions={
          <>
            <Link to="/venues" className="vv-btn-primary btn-sm">Add Venue Event</Link>
            <Link to="/decorators" className="vv-btn-outline btn-sm">Plan Decor</Link>
          </>
        }
      />

      {error && <div className="alert alert-danger small">{error}</div>}
      {loading && <div className="vv-card p-4 text-center" style={{ color: 'var(--vv-text-muted)' }}>Loading your wedding timeline…</div>}

      {!loading && (
        <>
          <div className="row g-3 mb-4">
            {ceremonyCards.map((ceremony, idx) => (
              <div className={`col-12 ${idx >= 3 ? 'col-md-6' : 'col-md-6 col-xl-4'}`} key={ceremony.key}>
                <article className={`vv-ceremony-card ${ceremony.accent} h-100 d-flex flex-column`}>
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                    <div>
                      <span className="vv-kicker" style={{ fontSize: '0.68rem' }}>Ceremony 0{idx + 1}</span>
                      <h2 className="h4 fw-bold mt-1 mb-1">{ceremony.title}</h2>
                    </div>
                    <MarigoldAccent size={22} />
                  </div>
                  <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>{ceremony.subtitle}</p>

                  <div className="p-2 rounded-3 mb-3 vv-surface-soft-pink">
                    <small className="d-block" style={{ color: 'var(--vv-text-muted)', fontSize: '0.72rem' }}>
                      SCHEDULED DATE
                    </small>
                    <strong className="small" style={{ color: 'var(--vv-text)' }}>
                      {formatDate(ceremony.primaryDate)}
                    </strong>
                  </div>

                  {ceremony.matches.length === 0 ? (
                    <div className="mt-auto pt-2 border-top d-flex justify-content-between align-items-center" style={{ borderColor: 'var(--vv-border)' }}>
                      <span className="small" style={{ color: 'var(--vv-text-muted)' }}>No vendor booked yet</span>
                      <Link to="/user/explore" className="small fw-semibold text-decoration-none" style={{ color: 'var(--vv-rose-deep)' }}>
                        Find vendors →
                      </Link>
                    </div>
                  ) : (
                    <div className="d-flex flex-column gap-2 mt-auto">
                      {ceremony.matches.map((ev, mIdx) => (
                        <Link
                          key={`${ceremony.key}-${mIdx}`}
                          to={ev.link}
                          className="p-2 rounded-3 border text-decoration-none d-flex justify-content-between align-items-center gap-2"
                          style={{ borderColor: 'var(--vv-border)', backgroundColor: '#FFFFFF' }}
                        >
                          <div className="min-w-0">
                            <span className="vv-tag vv-tag--sky mb-1" style={{ fontSize: '0.68rem' }}>{ev.category}</span>
                            <div className="small fw-semibold text-truncate" style={{ color: 'var(--vv-text)' }}>{ev.vendor}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--vv-text-muted)' }}>
                              {formatDate(ev.eventDate)} {ev.guestCount ? `· ${ev.guestCount} guests` : ''}
                            </div>
                          </div>
                          <span className={`vv-status-badge vv-status-${ev.status}`}>{ev.status.replace('_', ' ')}</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </article>
              </div>
            ))}
          </div>

          <OrnamentalDivider label="Complete Chronological Schedule" />

          <section className="vv-card p-4">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <div>
                <h2 className="h5 fw-bold mb-1">All Scheduled Functions ({allScheduledEvents.length})</h2>
                <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
                  Every event date pulled from your venue, catering, and decorator enquiries &amp; bookings.
                </p>
              </div>
              <Link to="/user/bookings" className="vv-btn-outline btn-sm">Manage Bookings</Link>
            </div>

            {allScheduledEvents.length === 0 ? (
              <div className="text-center py-4">
                <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
                  You haven&apos;t scheduled any wedding functions yet. Send an enquiry to a venue, caterer, or decorator to populate your ceremony calendar.
                </p>
                <Link to="/venues" className="vv-btn-primary btn-sm">Start Exploring Venues</Link>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead>
                    <tr className="small text-uppercase" style={{ color: 'var(--vv-text-muted)' }}>
                      <th>Function</th>
                      <th>Date</th>
                      <th>Service &amp; Partner</th>
                      <th>Guests</th>
                      <th>Status</th>
                      <th className="text-end">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allScheduledEvents.map((ev, idx) => (
                      <tr key={idx}>
                        <td className="fw-semibold">{ev.eventType}</td>
                        <td className="small">{formatDate(ev.eventDate)}</td>
                        <td>
                          <span className="vv-tag me-2" style={{ fontSize: '0.7rem' }}>{ev.category}</span>
                          <span className="small fw-medium">{ev.vendor}</span>
                        </td>
                        <td className="small">{ev.guestCount || '—'}</td>
                        <td>
                          <span className={`vv-status-badge vv-status-${ev.status}`}>
                            {ev.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="text-end">
                          <Link to={ev.link} className="small fw-semibold text-decoration-none" style={{ color: 'var(--vv-rose-deep)' }}>
                            Open →
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </UserPortalLayout>
  );
}
