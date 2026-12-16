import { useCallback, useEffect, useMemo, useState } from 'react';
import { getAdminReviews, moderateAdminReview } from '../services/adminService';
import FeatherIcon from '../components/adminkit/FeatherIcon';
import AdminStatusBadge from '../components/admin/AdminStatusBadge';
import {
  AdminEmptyState,
  AdminFeedbackBanner,
  AdminLoadingState,
} from '../components/admin/AdminPageStates';
import { formatDate, formatText } from '../components/admin/adminFormatters';

export default function AdminReviewsPage() {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState({ total: 0, approved: 0, hidden: 0 });
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getAdminReviews({ filter });
      setReviews(res.data || []);
      if (res.stats) setStats(res.stats);
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not load reviews.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    let active = true;
    getAdminReviews({ filter })
      .then((res) => {
        if (!active) return;
        setReviews(res.data || []);
        if (res.stats) setStats(res.stats);
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'Could not load reviews.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filter]);

  const filteredReviews = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return reviews;
    return reviews.filter(
      (rev) =>
        rev.user?.name?.toLowerCase().includes(q) ||
        rev.user?.email?.toLowerCase().includes(q) ||
        rev.vendor?.businessName?.toLowerCase().includes(q) ||
        rev.vendor?.name?.toLowerCase().includes(q) ||
        rev.serviceType?.toLowerCase().includes(q) ||
        rev.feedback?.toLowerCase().includes(q)
    );
  }, [reviews, search]);

  const handleToggleVisibility = async (review) => {
    setWorking(review._id);
    setError('');
    setNotice('');
    try {
      const res = await moderateAdminReview(review._id, !review.isApproved);
      setNotice(res.message || 'Review visibility updated.');
      await loadReviews();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not update review.');
    } finally {
      setWorking('');
    }
  };

  return (
    <div className="admin-overview">
      <header className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">
            <FeatherIcon name="star" size={13} />
            Community &amp; Trust
          </span>
          <h1 className="admin-page-title">Reviews Moderation</h1>
          <p className="admin-page-subtitle">
            Inspect verified customer ratings and feedback, and control public review visibility across vendors.
          </p>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="admin-btn admin-btn-primary" onClick={loadReviews} disabled={loading}>
            <FeatherIcon name="refresh-cw" size={15} />
            <span>{loading ? 'Refreshing…' : 'Refresh'}</span>
          </button>
        </div>
      </header>

      {/* Summary KPIs */}
      <div className="admin-kpi-grid cols-3">
        <div className="admin-kpi-card">
          <div>
            <div className="admin-kpi-label">Total Reviews</div>
            <div className="admin-kpi-value">{loading ? '—' : stats.total}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="star" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-green">
          <div>
            <div className="admin-kpi-label">Publicly Visible</div>
            <div className="admin-kpi-value">{loading ? '—' : stats.approved}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="check-circle" size={18} /></div>
        </div>
        <div className="admin-kpi-card">
          <div>
            <div className="admin-kpi-label">Hidden by Admin</div>
            <div className="admin-kpi-value">{loading ? '—' : stats.hidden}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="slash" size={18} /></div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="admin-toolbar">
        <div className="admin-segmented-tabs" role="group" aria-label="Filter reviews by visibility">
          <button
            type="button"
            className={`admin-segmented-tab ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            <span>All Reviews</span>
            <span className="admin-tab-count">{stats.total}</span>
          </button>
          <button
            type="button"
            className={`admin-segmented-tab ${filter === 'approved' ? 'active' : ''}`}
            onClick={() => setFilter('approved')}
          >
            <span>Approved</span>
            <span className="admin-tab-count">{stats.approved}</span>
          </button>
          <button
            type="button"
            className={`admin-segmented-tab ${filter === 'hidden' ? 'active' : ''}`}
            onClick={() => setFilter('hidden')}
          >
            <span>Hidden</span>
            <span className="admin-tab-count">{stats.hidden}</span>
          </button>
        </div>

        <div className="admin-toolbar-right">
          <div className="admin-search-input-wrap">
            <FeatherIcon name="search" size={15} />
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder="Search customer, vendor, or review text…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      <AdminFeedbackBanner type="error" message={error} onDismiss={() => setError('')} />
      <AdminFeedbackBanner type="success" message={notice} onDismiss={() => setNotice('')} />

      {loading ? (
        <AdminLoadingState message="Loading customer reviews…" />
      ) : filteredReviews.length === 0 ? (
        <AdminEmptyState
          icon="star"
          title="No reviews match this view"
          description={
            search
              ? 'Try clearing your search input to view all reviews in this category.'
              : 'Verified customer reviews submitted after completed bookings will appear here.'
          }
          action={
            search && (
              <button
                type="button"
                className="admin-btn admin-btn-secondary admin-btn-sm"
                onClick={() => setSearch('')}
              >
                Clear Search
              </button>
            )
          }
        />
      ) : (
        <div className="admin-entity-list">
          {filteredReviews.map((rev) => {
            const isBusy = working === rev._id;
            const ratingNum = Number(rev.rating || 0);

            return (
              <article key={rev._id} className="admin-entity-card">
                <div className="d-flex justify-content-between align-items-start flex-wrap gap-3">
                  <div className="min-w-0" style={{ flex: '1 1 360px' }}>
                    <div className="d-flex align-items-center flex-wrap gap-2 mb-2">
                      <span className={`admin-category-pill pill-${(rev.serviceType || 'venue').toLowerCase()}`}>
                        {rev.serviceType}
                      </span>

                      <div className="d-inline-flex align-items-center gap-1" aria-label={`Rating ${ratingNum} out of 5`}>
                        {[1, 2, 3, 4, 5].map((starIdx) => (
                          <FeatherIcon
                            key={starIdx}
                            name="star"
                            size={14}
                            color={starIdx <= ratingNum ? '#D97706' : '#D1D5DB'}
                            fill={starIdx <= ratingNum ? '#F59E0B' : 'none'}
                          />
                        ))}
                        <span className="small fw-bold text-dark ms-1">{ratingNum}/5</span>
                      </div>

                      <AdminStatusBadge
                        status={rev.isApproved ? 'publicly_visible' : 'hidden'}
                        label={rev.isApproved ? 'Approved' : 'Hidden'}
                      />

                      {rev.verifiedBooking && (
                        <span className="admin-tag-chip">
                          <FeatherIcon name="check-circle" size={12} />
                          Verified Booking
                        </span>
                      )}
                    </div>

                    <p className="mb-2 text-dark" style={{ whiteSpace: 'pre-line', lineHeight: 1.55 }}>
                      “{rev.feedback}”
                    </p>

                    <div className="admin-meta-grid cols-3 mb-0">
                      <div>
                        <span className="admin-meta-item-label">Customer</span>
                        <span className="admin-meta-item-value">{formatText(rev.user?.name, 'User')}</span>
                        <span className="small text-muted d-block">{formatText(rev.user?.email)}</span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Vendor / Service</span>
                        <span className="admin-meta-item-value">
                          {formatText(rev.vendor?.businessName || rev.vendor?.name, 'Vendor')}
                        </span>
                        <span className="small text-muted d-block">{formatText(rev.serviceType)}</span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Review Date</span>
                        <span className="admin-meta-item-value">{formatDate(rev.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="d-flex align-items-center flex-shrink-0">
                    <button
                      type="button"
                      className={`admin-btn admin-btn-sm ${
                        rev.isApproved ? 'admin-btn-danger-outline' : 'admin-btn-approve'
                      }`}
                      disabled={isBusy}
                      onClick={() => handleToggleVisibility(rev)}
                    >
                      <FeatherIcon name={rev.isApproved ? 'slash' : 'check-circle'} size={14} />
                      <span>
                        {isBusy
                          ? 'Updating…'
                          : rev.isApproved
                          ? 'Hide Review'
                          : 'Approve & Show'}
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
