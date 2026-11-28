import { useEffect, useState } from 'react';
import UserPortalLayout from '../components/user/UserPortalLayout';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';

export default function UserNotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getNotifications()
      .then((items) => {
        if (active) setNotifications(Array.isArray(items) ? items : []);
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'Could not load notifications.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleMarkRead = async (notification) => {
    if (notification.readAt) return;
    try {
      const updated = await markNotificationRead(notification._id);
      setNotifications((prev) => prev.map((item) => (item._id === updated._id ? updated : item)));
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not update notification.');
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead();
      const readAt = new Date().toISOString();
      setNotifications((prev) => prev.map((item) => ({ ...item, readAt })));
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not mark notifications as read.');
    }
  };

  const unreadCount = notifications.filter((n) => !n.readAt).length;
  const visibleItems = filter === 'unread' ? notifications.filter((n) => !n.readAt) : notifications;

  return (
    <UserPortalLayout pageTitle="Notifications">
      <WedoraPageBanner
        insideContainer
        theme="bell"
        tone="blue"
        kicker="Updates & Vendor Replies"
        title="Notifications"
        subtitle="Stay informed on vendor responses, quotations, tasting schedules, and venue visit confirmations."
        actions={
          unreadCount > 0 ? (
            <button type="button" className="vv-btn-primary btn-sm" onClick={handleMarkAll}>
              Mark all as read ({unreadCount})
            </button>
          ) : null
        }
      />

      {error && <div className="alert alert-danger small mb-3">{error}</div>}

      <div className="d-flex gap-2 mb-3">
        <button
          type="button"
          className={filter === 'all' ? 'vv-btn-rose btn-sm' : 'vv-btn-outline btn-sm'}
          onClick={() => setFilter('all')}
        >
          All ({notifications.length})
        </button>
        <button
          type="button"
          className={filter === 'unread' ? 'vv-btn-sky btn-sm' : 'vv-btn-outline btn-sm'}
          onClick={() => setFilter('unread')}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {loading ? (
        <div className="vv-card p-4 text-center" style={{ color: 'var(--vv-text-muted)' }}>Loading notifications…</div>
      ) : visibleItems.length === 0 ? (
        <div className="vv-card p-5 text-center">
          <h2 className="h5 mb-1">No notifications to display</h2>
          <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
            {filter === 'unread' ? 'You are all caught up on every vendor update.' : 'Vendor replies and quotation alerts will appear here.'}
          </p>
        </div>
      ) : (
        <div className="vv-card overflow-hidden">
          {visibleItems.map((item) => (
            <div
              key={item._id}
              className="p-3 border-bottom d-flex justify-content-between align-items-start gap-3 flex-wrap"
              style={{
                borderColor: 'var(--vv-border)',
                backgroundColor: !item.readAt ? 'var(--vv-sky-light)' : '#FFFFFF',
              }}
            >
              <div>
                <div className="d-flex align-items-center gap-2 mb-1">
                  {!item.readAt && (
                    <span className="vv-status-badge vv-status-pending" style={{ fontSize: '0.68rem' }}>
                      New
                    </span>
                  )}
                  <small style={{ color: 'var(--vv-text-muted)' }}>
                    {new Date(item.createdAt).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </small>
                </div>
                <p className={`mb-0 small ${!item.readAt ? 'fw-semibold' : ''}`} style={{ color: 'var(--vv-text)' }}>
                  {item.message}
                </p>
              </div>
              {!item.readAt && (
                <button
                  type="button"
                  className="vv-btn-outline btn-sm py-1 px-2"
                  style={{ fontSize: '0.78rem' }}
                  onClick={() => handleMarkRead(item)}
                >
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </UserPortalLayout>
  );
}
