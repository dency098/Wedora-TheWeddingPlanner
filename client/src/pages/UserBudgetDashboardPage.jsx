import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import UserPortalLayout from '../components/user/UserPortalLayout';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import { OrnamentalDivider } from '../components/user/VivaahMotifs';
import { getUserVenueEnquiries } from '../services/venueEnquiryService';
import { getUserCateringInquiries } from '../services/cateringInquiryService';
import { getUserDecoratorEnquiries } from '../services/decoratorEnquiryService';

const formatPrice = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);

export default function UserBudgetDashboardPage() {
  const [venueItems, setVenueItems] = useState([]);
  const [cateringInquiries, setCateringInquiries] = useState([]);
  const [decoratorEnquiries, setDecoratorEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      getUserVenueEnquiries().catch(() => []),
      getUserCateringInquiries().catch(() => []),
      getUserDecoratorEnquiries().catch(() => []),
    ])
      .then(([vEnq, caterings, decorators]) => {
        if (!active) return;
        setVenueItems(vEnq || []);
        setCateringInquiries(caterings || []);
        setDecoratorEnquiries(decorators || []);
      })
      .catch(() => {
        if (active) setError('Failed to load budget & quotation data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const activeVenues = venueItems.filter((b) => !['cancelled', 'rejected'].includes(b.status));
  const activeCatering = cateringInquiries.filter((c) => !['cancelled', 'rejected'].includes(c.status));
  const activeDecorators = decoratorEnquiries.filter((d) => !['cancelled', 'rejected'].includes(d.status));

  const venueTotal = activeVenues.reduce(
    (acc, curr) =>
      acc +
      Number(
        curr.quotation?.finalPayableAmountAfterDiscount ??
          curr.quotation?.finalPayableAmount ??
          curr.quotation?.totalEstimatedAmount ??
          curr.quotation?.estimatedTotal ??
          curr.estimatedPrice ??
          curr.response?.estimatedPrice ??
          0
      ),
    0
  );
  const cateringTotal = activeCatering.reduce(
    (acc, curr) => acc + Number(curr.quotation?.estimatedTotal || curr.response?.estimatedPrice || 0),
    0
  );
  const decoratorTotal = activeDecorators.reduce(
    (acc, curr) => acc + Number(curr.quotation?.estimatedTotal || curr.response?.estimatedPrice || 0),
    0
  );

  const totalEstimate = venueTotal + cateringTotal + decoratorTotal;

  const quotedCount =
    activeVenues.filter((v) => v.quotation).length +
    activeCatering.filter((c) => c.quotation).length +
    activeDecorators.filter((d) => d.quotation).length;

  return (
    <UserPortalLayout pageTitle="Budget & Quotations">
      <WedoraPageBanner
        insideContainer
        theme="document"
        tone="yellow"
        image="/images/indian-engagement-ceremony.jpg"
        imageAlt="Elegant Indian wedding arrangements"
        kicker="Wedding Finances"
        title="Budget & Quotations Hub"
        subtitle="Clear pricing breakdowns, advance payment requirements, and vendor quotations across all categories."
        actions={
          <Link to="/user/bookings" className="vv-btn-primary btn-sm">Review Venue Quotes</Link>
        }
      />

      {error && <div className="alert alert-danger small mb-4" role="alert">{error}</div>}
      {loading && <div className="vv-card p-5 text-center" style={{ color: 'var(--vv-text-muted)' }}>Loading budget overview…</div>}

      {!loading && (
        <>
          <section className="row g-3 mb-4">
            <div className="col-6 col-xl-3">
              <article className="vv-card p-3 h-100" style={{ borderTop: '3px solid var(--vv-plum)' }}>
                <span className="small d-block" style={{ color: 'var(--vv-text-muted)' }}>Total Estimated Budget</span>
                <strong className="fs-3 d-block my-1" style={{ fontFamily: 'var(--vv-font-display)' }}>
                  {formatPrice(totalEstimate)}
                </strong>
                <small style={{ color: 'var(--vv-text-muted)' }}>{quotedCount} formal quotation(s)</small>
              </article>
            </div>
            <div className="col-6 col-xl-3">
              <article className="vv-card p-3 h-100" style={{ borderTop: '3px solid var(--vv-rose)' }}>
                <span className="small d-block" style={{ color: 'var(--vv-text-muted)' }}>Venue Costs</span>
                <strong className="fs-3 d-block my-1" style={{ fontFamily: 'var(--vv-font-display)' }}>
                  {formatPrice(venueTotal)}
                </strong>
                <small style={{ color: 'var(--vv-text-muted)' }}>{activeVenues.length} active venue(s)</small>
              </article>
            </div>
            <div className="col-6 col-xl-3">
              <article className="vv-card p-3 h-100" style={{ borderTop: '3px solid var(--vv-border-sky)' }}>
                <span className="small d-block" style={{ color: 'var(--vv-text-muted)' }}>Catering Costs</span>
                <strong className="fs-3 d-block my-1" style={{ fontFamily: 'var(--vv-font-display)' }}>
                  {formatPrice(cateringTotal)}
                </strong>
                <small style={{ color: 'var(--vv-text-muted)' }}>{activeCatering.length} active caterer(s)</small>
              </article>
            </div>
            <div className="col-6 col-xl-3">
              <article className="vv-card p-3 h-100" style={{ borderTop: '3px solid var(--vv-rose)' }}>
                <span className="small d-block" style={{ color: 'var(--vv-text-muted)' }}>Decorator Costs</span>
                <strong className="fs-3 d-block my-1" style={{ fontFamily: 'var(--vv-font-display)' }}>
                  {formatPrice(decoratorTotal)}
                </strong>
                <small style={{ color: 'var(--vv-text-muted)' }}>{activeDecorators.length} active decorator(s)</small>
              </article>
            </div>
          </section>

          <OrnamentalDivider label="Itemized Category Quotations" />

          <div className="row g-4">
            {/* Venues */}
            <div className="col-lg-4">
              <section className="vv-card p-4 h-100">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h2 className="h5 fw-bold mb-0">Venue Quotations</h2>
                  <Link to="/user/bookings" className="small fw-semibold text-decoration-none" style={{ color: 'var(--vv-rose-deep)' }}>
                    Manage →
                  </Link>
                </div>
                {activeVenues.length === 0 ? (
                  <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>No active venue bookings.</p>
                ) : (
                  <div className="d-flex flex-column gap-2">
                    {activeVenues.map((booking) => {
                      const amount =
                        booking.quotation?.finalPayableAmountAfterDiscount ??
                        booking.quotation?.finalPayableAmount ??
                        booking.quotation?.totalEstimatedAmount ??
                        booking.quotation?.estimatedTotal ??
                        booking.estimatedPrice ??
                        booking.response?.estimatedPrice ??
                        0;
                      return (
                        <div className="p-3 rounded-3 vv-surface-soft-pink small" key={booking._id}>
                          <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                            <strong>{booking.venueName || booking.venue?.venueName}</strong>
                            <strong>{amount > 0 ? formatPrice(amount) : 'Pending'}</strong>
                          </div>
                          <div className="d-flex justify-content-between align-items-center">
                            <span style={{ color: 'var(--vv-text-muted)' }}>
                              {booking.eventDate ? new Date(booking.eventDate).toLocaleDateString('en-IN') : 'TBD'}
                            </span>
                            <span className={`vv-status-badge vv-status-${booking.status}`}>{booking.status.replace('_', ' ')}</span>
                          </div>
                          {booking.quotation?.advanceAmount > 0 && (
                            <div className="mt-1" style={{ color: 'var(--vv-text-muted)' }}>
                              Advance: {formatPrice(booking.quotation.advanceAmount)}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>

            {/* Catering */}
            <div className="col-lg-4">
              <section className="vv-card p-4 h-100">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h2 className="h5 fw-bold mb-0">Catering Quotations</h2>
                  <Link to="/user/catering-bookings" className="small fw-semibold text-decoration-none" style={{ color: 'var(--vv-sky-deep)' }}>
                    Manage →
                  </Link>
                </div>
                {activeCatering.length === 0 ? (
                  <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>No active catering inquiries.</p>
                ) : (
                  <div className="d-flex flex-column gap-2">
                    {activeCatering.map((inq) => (
                      <Link
                        to={`/user/catering-bookings/${inq._id}`}
                        className="p-3 rounded-3 vv-surface-sky small text-decoration-none d-block"
                        style={{ color: 'var(--vv-text)' }}
                        key={inq._id}
                      >
                        <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                          <strong>{inq.catering?.companyName || 'Catering Service'}</strong>
                          <strong>{inq.quotation?.estimatedTotal ? formatPrice(inq.quotation.estimatedTotal) : 'Pending'}</strong>
                        </div>
                        <div className="d-flex justify-content-between align-items-center">
                          <span style={{ color: 'var(--vv-text-muted)' }}>
                            {inq.totalGuestCount || inq.guestCount} guests
                          </span>
                          <span className={`vv-status-badge vv-status-${inq.status}`}>{inq.status.replace('_', ' ')}</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Decorators */}
            <div className="col-lg-4">
              <section className="vv-card p-4 h-100">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h2 className="h5 fw-bold mb-0">Decorator Quotations</h2>
                  <Link to="/user/enquiries" className="small fw-semibold text-decoration-none" style={{ color: 'var(--vv-rose-deep)' }}>
                    Manage →
                  </Link>
                </div>
                {activeDecorators.length === 0 ? (
                  <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>No active decorator enquiries.</p>
                ) : (
                  <div className="d-flex flex-column gap-2">
                    {activeDecorators.map((inq) => (
                      <div className="p-3 rounded-3 vv-surface-soft-pink small" key={inq._id}>
                        <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                          <strong>{inq.decorator?.businessName || 'Decorator Studio'}</strong>
                          <strong>{inq.quotation?.estimatedTotal ? formatPrice(inq.quotation.estimatedTotal) : 'Pending'}</strong>
                        </div>
                        <div className="d-flex justify-content-between align-items-center">
                          <span style={{ color: 'var(--vv-text-muted)' }}>{inq.city || 'City TBD'}</span>
                          <span className={`vv-status-badge vv-status-${inq.status}`}>{inq.status.replace('_', ' ')}</span>
                        </div>
                        {inq.quotation?.advanceAmount > 0 && (
                          <div className="mt-1" style={{ color: 'var(--vv-text-muted)' }}>
                            Advance: {formatPrice(inq.quotation.advanceAmount)}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </UserPortalLayout>
  );
}
