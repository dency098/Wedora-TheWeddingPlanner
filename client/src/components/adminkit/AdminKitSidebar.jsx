import { useState } from 'react';
import { NavLink, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import FeatherIcon from './FeatherIcon';

export default function AdminKitSidebar({ role, isCollapsed, mobileOpen, onToggleMobile }) {
  const { user } = useAuth();
  const location = useLocation();

  // State for collapsible submenus in vendor sidebar
  const [openSections, setOpenSections] = useState({
    services: location.pathname.startsWith('/vendor/services') ||
              location.pathname.startsWith('/vendor/venues') ||
              location.pathname.startsWith('/vendor/catering') ||
              location.pathname.startsWith('/vendor/decorators'),
    bookings: location.pathname.startsWith('/vendor/bookings') ||
              location.pathname.startsWith('/vendor/catering-bookings') ||
              location.pathname.startsWith('/vendor/decorator-enquiries'),
  });

  const toggleSection = (section) => {
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const handleLinkClick = () => {
    if (onToggleMobile) {
      onToggleMobile();
    }
  };

  return (
    <nav id="sidebar" className={`sidebar js-sidebar ${isCollapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
      <div className="sidebar-content">
        {/* Brand Header */}
        <Link to={role === 'admin' ? '/admin/dashboard' : '/vendor/dashboard'} className="sidebar-brand">
          <div className="sidebar-brand-icon">W</div>
          <div>
            <div style={{ lineHeight: 1.1 }}>Wedding Planner</div>
            <span className="sidebar-brand-badge">
              {role === 'admin' ? 'Admin Platform' : 'Vendor Portal'}
            </span>
          </div>
        </Link>

        {/* Sidebar Nav Items */}
        <ul className="sidebar-nav">
          {role === 'admin' ? (
            <>
              <li className="sidebar-header">Platform Control</li>

              <li className="sidebar-item">
                <NavLink
                  to="/admin/dashboard"
                  end
                  className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  onClick={handleLinkClick}
                  title="Dashboard Overview"
                >
                  <FeatherIcon name="grid" size={17} />
                  <span>Overview</span>
                </NavLink>
              </li>

              <li className="sidebar-header">Service Moderation</li>

              <li className="sidebar-item">
                <NavLink
                  to="/admin/venues"
                  className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  onClick={handleLinkClick}
                  title="Wedding Venues"
                >
                  <FeatherIcon name="map-pin" size={17} />
                  <span>Wedding Venues</span>
                </NavLink>
              </li>

              <li className="sidebar-item">
                <NavLink
                  to="/admin/catering"
                  className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  onClick={handleLinkClick}
                  title="Catering Services"
                >
                  <FeatherIcon name="coffee" size={17} />
                  <span>Catering Services</span>
                </NavLink>
              </li>

              <li className="sidebar-item">
                <NavLink
                  to="/admin/decorators"
                  className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  onClick={handleLinkClick}
                  title="Wedding Decorators"
                >
                  <FeatherIcon name="palette" size={17} />
                  <span>Wedding Decorators</span>
                </NavLink>
              </li>

              <li className="sidebar-header">Platform Operations</li>

              <li className="sidebar-item">
                <NavLink
                  to="/admin/bookings"
                  className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  onClick={handleLinkClick}
                  title="Bookings"
                >
                  <FeatherIcon name="calendar" size={17} />
                  <span>Bookings</span>
                </NavLink>
              </li>

              <li className="sidebar-item">
                <NavLink
                  to="/admin/enquiries"
                  className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  onClick={handleLinkClick}
                  title="All Enquiries"
                >
                  <FeatherIcon name="message-square" size={17} />
                  <span>All Enquiries</span>
                </NavLink>
              </li>

              <li className="sidebar-header">Community &amp; Trust</li>

              <li className="sidebar-item">
                <NavLink
                  to="/admin/users"
                  className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  onClick={handleLinkClick}
                  title="Users & Vendors"
                >
                  <FeatherIcon name="users" size={17} />
                  <span>Users &amp; Vendors</span>
                </NavLink>
              </li>

              <li className="sidebar-item">
                <NavLink
                  to="/admin/reviews"
                  className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  onClick={handleLinkClick}
                  title="Review Moderation"
                >
                  <FeatherIcon name="star" size={17} />
                  <span>Review Moderation</span>
                </NavLink>
              </li>
            </>
          ) : (
            <>
              <li className="sidebar-header">Business Workspace</li>

              <li className="sidebar-item">
                <NavLink
                  to="/vendor/dashboard"
                  end
                  className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  onClick={handleLinkClick}
                  title="Dashboard"
                >
                  <FeatherIcon name="grid" size={17} />
                  <span>Dashboard</span>
                </NavLink>
              </li>

              <li className="sidebar-header">Service Management</li>

              {/* Services Submenu */}
              <li className="sidebar-item">
                <button
                  type="button"
                  className={`sidebar-link ${openSections.services ? 'expanded' : ''}`}
                  onClick={() => toggleSection('services')}
                >
                  <FeatherIcon name="briefcase" size={17} />
                  <span>Services</span>
                  <FeatherIcon name="chevron-down" size={14} className="chevron" />
                </button>

                {openSections.services && (
                  <ul className="sidebar-dropdown">
                    <li>
                      <NavLink
                        to="/vendor/services"
                        end
                        className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                        onClick={handleLinkClick}
                      >
                        All Services
                      </NavLink>
                    </li>
                    <li>
                      <NavLink
                        to="/vendor/venues"
                        className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                        onClick={handleLinkClick}
                      >
                        Wedding Venues
                      </NavLink>
                    </li>
                    <li>
                      <NavLink
                        to="/vendor/catering"
                        className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                        onClick={handleLinkClick}
                      >
                        Catering Packages
                      </NavLink>
                    </li>
                    <li>
                      <NavLink
                        to="/vendor/services/add?serviceType=decorator"
                        className={({ isActive }) => `sidebar-link ${isActive && location.search.includes('serviceType=decorator') ? 'active' : ''}`}
                        onClick={handleLinkClick}
                      >
                        Wedding Decor
                      </NavLink>
                    </li>
                    <li>
                      <NavLink
                        to="/vendor/services/add"
                        className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                        onClick={handleLinkClick}
                      >
                        + Add New Service
                      </NavLink>
                    </li>
                  </ul>
                )}
              </li>

              <li className="sidebar-header">Enquiries & Bookings</li>

              {/* Bookings Submenu */}
              <li className="sidebar-item">
                <button
                  type="button"
                  className={`sidebar-link ${openSections.bookings ? 'expanded' : ''}`}
                  onClick={() => toggleSection('bookings')}
                >
                  <FeatherIcon name="calendar" size={17} />
                  <span>Inquiries & Bookings</span>
                  <FeatherIcon name="chevron-down" size={14} className="chevron" />
                </button>

                {openSections.bookings && (
                  <ul className="sidebar-dropdown">
                    <li>
                      <NavLink
                        to="/vendor/bookings"
                        className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                        onClick={handleLinkClick}
                      >
                        Venue Enquiries
                      </NavLink>
                    </li>
                    <li>
                      <NavLink
                        to="/vendor/catering-bookings"
                        className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                        onClick={handleLinkClick}
                      >
                        Catering Inquiries
                      </NavLink>
                    </li>
                    <li>
                      <NavLink
                        to="/vendor/decorator-enquiries"
                        className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                        onClick={handleLinkClick}
                      >
                        Decorator Enquiries
                      </NavLink>
                    </li>
                  </ul>
                )}
              </li>

              <li className="sidebar-header">Showcase & Profile</li>

              <li className="sidebar-item">
                <NavLink
                  to="/vendor/portfolio"
                  className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  onClick={handleLinkClick}
                >
                  <FeatherIcon name="image" size={17} />
                  <span>Event Portfolio</span>
                </NavLink>
              </li>

              {user?.id && (
                <li className="sidebar-item">
                  <Link
                    to={`/vendors/${user.id}`}
                    className="sidebar-link"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleLinkClick}
                    title="View Public Profile"
                  >
                    <FeatherIcon name="external-link" size={17} />
                    <span>Public Profile</span>
                  </Link>
                </li>
              )}
            </>
          )}
        </ul>

        {/* Sidebar Footer CTA Widget */}
        <div className="sidebar-cta">
          <div className="sidebar-cta-title">
            {role === 'admin' ? 'System Administrator' : (user?.businessName || 'Wedding Vendor')}
          </div>
          <div className="sidebar-cta-desc">
            {role === 'admin'
              ? 'Platform moderation and service quality control center.'
              : 'Keep your listings and pricing updated for maximum bookings.'}
          </div>
          <Link
            to={role === 'admin' ? '/admin/venues' : '/vendor/services/add'}
            className="btn btn-primary btn-sm w-100 fw-semibold"
            style={{ fontSize: '0.78rem' }}
            onClick={handleLinkClick}
          >
            {role === 'admin' ? 'Moderate Venues' : '+ Add Service'}
          </Link>
        </div>
      </div>
    </nav>
  );
}
