import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/notificationService';
import FeatherIcon from './FeatherIcon';

export default function AdminKitNavbar({ role, onToggleSidebar }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  // Load live notifications
  useEffect(() => {
    let active = true;
    getNotifications()
      .then((items) => {
        if (active && Array.isArray(items)) {
          setNotifications(items);
        }
      })
      .catch(() => {
        // Silent catch for notification polling
      });

    return () => {
      active = false;
    };
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setShowProfile(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, []);

  const handleMarkOneRead = async (notification) => {
    if (notification.readAt) return;
    try {
      const updated = await markNotificationRead(notification._id);
      setNotifications((prev) =>
        prev.map((item) => (item._id === updated._id ? updated : item))
      );
    } catch {
      // Ignored
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      const readAt = new Date().toISOString();
      setNotifications((prev) => prev.map((item) => ({ ...item, readAt })));
    } catch {
      // Ignored
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const unreadCount = notifications.filter((n) => !n.readAt).length;
  const userInitial = user?.name?.charAt(0)?.toUpperCase() || (role === 'admin' ? 'A' : 'V');

  return (
    <nav className="navbar navbar-expand navbar-light navbar-bg">
      <div className="d-flex align-items-center">
        <button
          type="button"
          className="sidebar-toggle"
          onClick={onToggleSidebar}
          aria-label="Toggle sidebar navigation"
          title="Toggle Sidebar"
        >
          <i className="hamburger align-self-center"></i>
        </button>

        <h1 className="navbar-title d-none d-sm-flex">
          <span>Wedding Planner</span>
          <span className="badge bg-light text-dark border ms-1 py-1 px-2 fw-semibold" style={{ fontSize: '0.72rem' }}>
            {role === 'admin' ? 'Admin Control Center' : 'Vendor Partner Workspace'}
          </span>
        </h1>
      </div>

      <div className="navbar-align">
        {/* Notifications Dropdown */}
        <div className="adminkit-dropdown" ref={notifRef}>
          <button
            type="button"
            className="nav-icon-btn"
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowProfile(false);
            }}
            aria-label="View notifications"
            title="Notifications"
          >
            <FeatherIcon name="bell" size={17} />
            {unreadCount > 0 && <span className="nav-indicator">{unreadCount}</span>}
          </button>

          {showNotifications && (
            <div className="adminkit-dropdown-menu">
              <div className="dropdown-menu-header">
                <span>Notifications ({unreadCount} new)</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    className="btn btn-link p-0 text-primary fw-semibold"
                    style={{ fontSize: '0.75rem', textDecoration: 'none' }}
                    onClick={handleMarkAllRead}
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="dropdown-menu-body">
                {notifications.length === 0 ? (
                  <div className="p-3 text-center text-muted small">No notifications yet.</div>
                ) : (
                  notifications.slice(0, 8).map((notif) => (
                    <div
                      key={notif._id}
                      className={`dropdown-item-notification ${!notif.readAt ? 'unread' : ''}`}
                      onClick={() => handleMarkOneRead(notif)}
                    >
                      <div className="d-flex align-items-start gap-2">
                        <FeatherIcon
                          name={notif.readAt ? 'check-circle' : 'alert-circle'}
                          size={14}
                          className={notif.readAt ? 'text-muted' : 'text-primary'}
                          style={{ marginTop: '3px' }}
                        />
                        <div className="flex-grow-1">
                          <div className={!notif.readAt ? 'fw-bold text-dark' : 'text-secondary'}>
                            {notif.message}
                          </div>
                          <div className="text-muted" style={{ fontSize: '0.7rem', marginTop: '2px' }}>
                            {notif.createdAt
                              ? new Date(notif.createdAt).toLocaleDateString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : 'Just now'}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="dropdown-menu-footer">
                <Link
                  to={role === 'admin' ? '/admin/bookings' : '/vendor/bookings'}
                  className="text-primary text-decoration-none fw-semibold"
                  onClick={() => setShowNotifications(false)}
                >
                  View all bookings & activity &rarr;
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* User / Profile Dropdown */}
        <div className="adminkit-dropdown" ref={profileRef}>
          <button
            type="button"
            className="nav-user-toggle"
            onClick={() => {
              setShowProfile(!showProfile);
              setShowNotifications(false);
            }}
            aria-label="User menu"
          >
            <div className="avatar">
              {userInitial}
            </div>
            <div className="d-none d-md-block text-start">
              <div className="nav-user-name">{user?.name || (role === 'admin' ? 'Administrator' : 'Vendor Partner')}</div>
              <div className="nav-user-role">{role === 'admin' ? 'Platform Admin' : (user?.businessName || 'Wedding Vendor')}</div>
            </div>
            <FeatherIcon name="chevron-down" size={14} className="text-muted ms-1" />
          </button>

          {showProfile && (
            <div className="adminkit-dropdown-menu" style={{ minWidth: '220px' }}>
              <div className="px-3 py-2 bg-light border-bottom">
                <div className="fw-bold text-dark small">{user?.name}</div>
                <div className="text-muted" style={{ fontSize: '0.72rem' }}>{user?.email}</div>
              </div>

              {role === 'vendor' && user?.id && (
                <Link
                  to={`/vendors/${user.id}`}
                  className="profile-dropdown-item"
                  onClick={() => setShowProfile(false)}
                >
                  <FeatherIcon name="briefcase" size={15} />
                  <span>Public Business Profile</span>
                </Link>
              )}

              <Link
                to="/"
                className="profile-dropdown-item"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setShowProfile(false)}
              >
                <FeatherIcon name="external-link" size={15} />
                <span>View Public Marketplace</span>
              </Link>

              <div className="profile-dropdown-divider"></div>

              <button
                type="button"
                className="profile-dropdown-item text-danger fw-semibold"
                onClick={handleLogout}
              >
                <FeatherIcon name="log-out" size={15} className="text-danger" />
                <span>Log Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
