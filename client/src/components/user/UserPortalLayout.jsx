import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/notificationService';
import FeatherIcon from '../adminkit/FeatherIcon';
import VivaahLogo from './VivaahLogo';
import '../../styles/vivaahvow.css';

export default function UserPortalLayout({ children, pageTitle = '' }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const notifRef = useRef(null);

  useEffect(() => {
    document.title = pageTitle ? `${pageTitle} | Wedora` : 'Wedora — Indian Wedding Planning';
    return () => {
      document.title = 'Wedora — Indian Wedding Planning';
    };
  }, [pageTitle]);

  useEffect(() => {
    let active = true;
    getNotifications()
      .then((items) => {
        if (active && Array.isArray(items)) setNotifications(items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setShowNotifMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleMarkOne = async (notification) => {
    if (notification.readAt) return;
    try {
      const updated = await markNotificationRead(notification._id);
      setNotifications((prev) => prev.map((item) => (item._id === updated._id ? updated : item)));
    } catch {
      // Ignore silent failure
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead();
      const readAt = new Date().toISOString();
      setNotifications((prev) => prev.map((item) => ({ ...item, readAt })));
    } catch {
      // Ignore silent failure
    }
  };

  const unreadCount = notifications.filter((n) => !n.readAt).length;
  const userInitial = user?.name?.charAt(0)?.toUpperCase() || 'V';

  return (
    <div className="vv-portal">
      {mobileOpen && (
        <div
          className="vv-sidebar-backdrop d-lg-none"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`vv-sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Couple Planning Navigation">
        <div className="vv-sidebar-inner">
          <div className="vv-sidebar-brand-wrap">
            <Link to="/" className="vv-sidebar-brand-link">
              <VivaahLogo placement="sidebar" />
              <span className="vv-sidebar-brand-tagline">
                Couple Workspace
              </span>
            </Link>
            <button
              type="button"
              className="btn btn-sm d-lg-none vv-sidebar-close-btn"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
            >
              ✕
            </button>
          </div>

          <nav
            className="d-flex flex-column flex-grow-1"
            aria-label="User sidebar navigation"
            onClick={(e) => {
              if (e.target.closest('a')) setMobileOpen(false);
            }}
          >
            <div className="vv-nav-group-label">PLAN</div>
            <NavLink
              to="/user/dashboard"
              end
              className={({ isActive }) => `vv-sidebar-link ${isActive ? 'active' : ''}`}
            >
              <span className="d-inline-flex align-items-center gap-2">
                <FeatherIcon name="sliders" size={16} />
                <span>Overview</span>
              </span>
            </NavLink>
            <NavLink
              to="/user/explore"
              className={({ isActive }) => `vv-sidebar-link ${isActive ? 'active' : ''}`}
            >
              <span className="d-inline-flex align-items-center gap-2">
                <FeatherIcon name="grid" size={16} />
                <span>Explore Services</span>
              </span>
            </NavLink>
            <NavLink
              to="/user/wedding"
              className={({ isActive }) => `vv-sidebar-link ${isActive ? 'active' : ''}`}
            >
              <span className="d-inline-flex align-items-center gap-2">
                <FeatherIcon name="heart" size={16} />
                <span>My Wedding</span>
              </span>
            </NavLink>

            <div className="vv-nav-group-label">MANAGE</div>
            <NavLink
              to="/user/bookings"
              className={({ isActive }) =>
                `vv-sidebar-link ${
                  isActive ||
                  location.pathname.startsWith('/user/catering-bookings') ||
                  location.pathname.startsWith('/user/visits')
                    ? 'active'
                    : ''
                }`
              }
            >
              <span className="d-inline-flex align-items-center gap-2">
                <FeatherIcon name="calendar" size={16} />
                <span>My Bookings</span>
              </span>
            </NavLink>
            <NavLink
              to="/user/enquiries"
              className={({ isActive }) =>
                `vv-sidebar-link ${
                  isActive || location.pathname.startsWith('/user/decorator-enquiries') ? 'active' : ''
                }`
              }
            >
              <span className="d-inline-flex align-items-center gap-2">
                <FeatherIcon name="inbox" size={16} />
                <span>My Enquiries</span>
              </span>
            </NavLink>
            <NavLink
              to="/user/budget"
              className={({ isActive }) => `vv-sidebar-link ${isActive ? 'active' : ''}`}
            >
              <span className="d-inline-flex align-items-center gap-2">
                <FeatherIcon name="file-text" size={16} />
                <span>Budget &amp; Quotations</span>
              </span>
            </NavLink>
            <NavLink
              to="/user/notifications"
              className={({ isActive }) => `vv-sidebar-link ${isActive ? 'active' : ''}`}
            >
              <span className="d-inline-flex align-items-center gap-2">
                <FeatherIcon name="bell" size={16} />
                <span>Notifications</span>
              </span>
              {unreadCount > 0 && <span className="vv-sidebar-pill">{unreadCount}</span>}
            </NavLink>

            <div className="vv-nav-group-label">ACCOUNT</div>
            <NavLink
              to="/user/profile"
              className={({ isActive }) => `vv-sidebar-link ${isActive ? 'active' : ''}`}
            >
              <span className="d-inline-flex align-items-center gap-2">
                <FeatherIcon name="user" size={16} />
                <span>My Profile</span>
              </span>
            </NavLink>
            <NavLink
              to="/user/settings"
              className={({ isActive }) => `vv-sidebar-link ${isActive ? 'active' : ''}`}
            >
              <span className="d-inline-flex align-items-center gap-2">
                <FeatherIcon name="settings" size={16} />
                <span>Settings</span>
              </span>
            </NavLink>

            <div className="mt-auto pt-3 border-top" style={{ borderColor: 'rgba(217, 164, 184, 0.2)' }}>
              <button type="button" className="vv-sidebar-link vv-sidebar-link--logout" onClick={handleLogout}>
                <span className="d-inline-flex align-items-center gap-2">
                  <FeatherIcon name="log-out" size={16} />
                  <span>Logout</span>
                </span>
              </button>
            </div>
          </nav>
        </div>
      </aside>

      <div className="vv-portal-main">
        <header className="vv-portal-topbar">
          <div className="d-flex align-items-center gap-2 min-w-0">
            <button
              type="button"
              className="btn btn-sm d-lg-none vv-btn-outline px-2 py-1"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation sidebar"
            >
              ☰
            </button>
            <div className="min-w-0">
              <span className="vv-kicker d-block" style={{ fontSize: '0.66rem' }}>
                Wedora Wedding Suite
              </span>
              {pageTitle && (
                <div className="fw-semibold text-truncate" style={{ fontSize: '0.95rem', color: 'var(--vv-text)' }}>
                  {pageTitle}
                </div>
              )}
            </div>
          </div>

          <div className="d-flex align-items-center gap-2 gap-md-3">
            <Link to="/venues" className="vv-btn-sky btn-sm d-none d-md-inline-flex py-1 px-3" style={{ fontSize: '0.84rem' }}>
              Explore Venues
            </Link>

            <div className="position-relative" ref={notifRef}>
              <button
                type="button"
                className="vv-btn-outline position-relative p-2"
                style={{ borderRadius: '999px', width: '38px', height: '38px' }}
                aria-label="Notifications"
                onClick={() => setShowNotifMenu((prev) => !prev)}
              >
                <FeatherIcon name="bell" size={16} />
                {unreadCount > 0 && (
                  <span
                    className="position-absolute top-0 start-100 translate-middle badge rounded-pill"
                    style={{ backgroundColor: 'var(--vv-rose-deep)', color: '#fff', fontSize: '0.65rem' }}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifMenu && (
                <div className="vv-notif-popover">
                  <div
                    className="d-flex justify-content-between align-items-center px-3 py-2 border-bottom"
                    style={{ backgroundColor: 'var(--vv-bg-soft)', borderColor: 'var(--vv-border)' }}
                  >
                    <strong className="small">Notifications ({unreadCount} unread)</strong>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        className="btn btn-link btn-sm p-0 text-decoration-none"
                        style={{ color: 'var(--vv-rose-deep)', fontSize: '0.78rem' }}
                        onClick={handleMarkAll}
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div style={{ maxHeight: '280px', overflowY: 'auto' }}>
                    {notifications.length === 0 ? (
                      <div className="p-3 text-center small" style={{ color: 'var(--vv-text-muted)' }}>
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.slice(0, 6).map((item) => (
                        <button
                          key={item._id}
                          type="button"
                          className={`vv-notif-item ${!item.readAt ? 'unread' : ''}`}
                          onClick={() => handleMarkOne(item)}
                        >
                          <div className={`small ${!item.readAt ? 'fw-semibold' : ''}`} style={{ color: 'var(--vv-text)' }}>
                            {item.message}
                          </div>
                          <div className="mt-1" style={{ fontSize: '0.72rem', color: 'var(--vv-text-muted)' }}>
                            {new Date(item.createdAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                  <div
                    className="px-3 py-2 text-center border-top"
                    style={{ backgroundColor: 'var(--vv-bg-soft)', borderColor: 'var(--vv-border)' }}
                  >
                    <Link
                      to="/user/notifications"
                      className="small fw-semibold text-decoration-none"
                      style={{ color: 'var(--vv-rose-deep)' }}
                      onClick={() => setShowNotifMenu(false)}
                    >
                      Open Notification Center →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/user/profile"
              className="d-inline-flex align-items-center gap-2 text-decoration-none px-2 py-1 rounded-3 border"
              style={{ borderColor: 'var(--vv-border)', backgroundColor: 'var(--vv-bg-soft)' }}
              title="My Profile"
            >
              <span
                className="d-inline-flex align-items-center justify-content-center rounded-circle fw-bold"
                style={{
                  width: '30px',
                  height: '30px',
                  backgroundColor: 'var(--vv-pink)',
                  border: '1px solid var(--vv-rose)',
                  color: 'var(--vv-text)',
                  fontSize: '0.82rem',
                }}
              >
                {userInitial}
              </span>
              <span className="d-none d-sm-inline small fw-semibold" style={{ color: 'var(--vv-text)' }}>
                {user?.name || 'Couple'}
              </span>
            </Link>
          </div>
        </header>

        <main className="vv-portal-content">
          <div className="container-fluid px-0" style={{ maxWidth: '1240px' }}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
