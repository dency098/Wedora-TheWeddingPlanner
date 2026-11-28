import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import FeatherIcon from '../adminkit/FeatherIcon';
import VivaahLogo from './VivaahLogo';
import '../../styles/vivaahvow.css';
import '../../styles/vivaahvow-home.css';

export default function UserPublicShell({ children }) {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const dropdownRef = useRef(null);
  const profileDropdownRef = useRef(null);

  useEffect(() => {
    document.title = 'Wedora — Indian Wedding Planning';
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setServicesOpen(false);
      }
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setServicesOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const userInitial = user?.name?.charAt(0)?.toUpperCase() || 'U';
  const dashboardPath = `/${user?.role || 'user'}/dashboard`;
  const profilePath = user?.role === 'user' ? '/user/profile' : dashboardPath;

  const handleSectionLink = (sectionId) => {
    setMobileMenuOpen(false);
    setServicesOpen(false);
    if (location.pathname === '/') {
      const target = document.getElementById(sectionId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    navigate(`/#${sectionId}`);
  };

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    setProfileOpen(false);
    await logout();
    navigate('/login');
  };

  return (
    <div className="vvh-page vv-public min-vh-100 d-flex flex-column">
      {/* Slim Editorial Navbar */}
      <header className={`vvh-navbar ${isScrolled ? 'scrolled' : ''}`}>
        <div className="container">
          <div className="vvh-nav-inner">
            <Link
              to="/"
              className="text-decoration-none flex-shrink-0 d-inline-flex align-items-center"
              onClick={() => {
                setMobileMenuOpen(false);
                setServicesOpen(false);
              }}
            >
              <VivaahLogo placement="navbar" />
            </Link>

            <nav className="d-none d-lg-flex align-items-center justify-content-center gap-1" aria-label="Main navigation">
              <NavLink to="/" end className={({ isActive }) => `vvh-nav-link ${isActive ? 'active' : ''}`}>
                Home
              </NavLink>

              <button
                type="button"
                className="vvh-nav-link"
                onClick={() => handleSectionLink('about')}
              >
                About
              </button>

              <div className="vvh-nav-dropdown" ref={dropdownRef}>
                <button
                  type="button"
                  className={`vvh-nav-link ${['/catering', '/decorators', '/venues/compare'].includes(location.pathname) ? 'active' : ''}`}
                  aria-expanded={servicesOpen}
                  onClick={() => setServicesOpen((prev) => !prev)}
                >
                  Wedding Services ▾
                </button>
                {servicesOpen && (
                  <div className="vvh-nav-menu" role="menu">
                    <Link
                      to="/venues"
                      className="vvh-nav-menu-item"
                      role="menuitem"
                      onClick={() => setServicesOpen(false)}
                    >
                      <span className="fw-semibold small">Wedding Venues</span>
                      <small>Palaces, banquets & garden lawns</small>
                    </Link>
                    <Link
                      to="/catering"
                      className="vvh-nav-menu-item"
                      role="menuitem"
                      onClick={() => setServicesOpen(false)}
                    >
                      <span className="fw-semibold small">Catering & Culinary</span>
                      <small>Menus, tastings & multi-day dining</small>
                    </Link>
                    <Link
                      to="/decorators"
                      className="vvh-nav-menu-item"
                      role="menuitem"
                      onClick={() => setServicesOpen(false)}
                    >
                      <span className="fw-semibold small">Mandap & Decoration</span>
                      <small>Floral styling, Haldi & Sangeet decor</small>
                    </Link>
                    <Link
                      to="/venues/compare"
                      className="vvh-nav-menu-item"
                      role="menuitem"
                      onClick={() => setServicesOpen(false)}
                    >
                      <span className="fw-semibold small">Compare Venues</span>
                      <small>Side-by-side capacity & pricing</small>
                    </Link>
                    <button
                      type="button"
                      className="vvh-nav-menu-item border-0 bg-transparent text-start w-100"
                      role="menuitem"
                      onClick={() => handleSectionLink('services')}
                    >
                      <span className="fw-semibold small">All Planning Categories</span>
                      <small>Overview of wedding services</small>
                    </button>
                  </div>
                )}
              </div>

              <NavLink to="/vendors" className={({ isActive }) => `vvh-nav-link ${isActive ? 'active' : ''}`}>
                Explore Vendors
              </NavLink>

              <button
                type="button"
                className="vvh-nav-link"
                onClick={() => handleSectionLink('inspiration')}
              >
                Inspiration
              </button>

              <button
                type="button"
                className="vvh-nav-link"
                onClick={() => handleSectionLink('contact')}
              >
                Contact
              </button>

              {isAuthenticated && user?.role === 'user' && (
                <NavLink to="/user/wedding" className={({ isActive }) => `vvh-nav-link ${isActive ? 'active' : ''}`}>
                  My Wedding
                </NavLink>
              )}
            </nav>

            <div className="d-none d-lg-flex align-items-center justify-content-end gap-2 flex-shrink-0">
              {isAuthenticated ? (
                <div className="vvh-profile-dropdown" ref={profileDropdownRef}>
                  <button
                    type="button"
                    className={`vvh-profile-trigger ${profileOpen ? 'open' : ''}`}
                    aria-expanded={profileOpen}
                    aria-haspopup="menu"
                    onClick={() => {
                      setProfileOpen((prev) => !prev);
                      setServicesOpen(false);
                    }}
                  >
                    {user?.profileImage ? (
                      <img
                        src={user.profileImage}
                        alt={user?.name || 'User avatar'}
                        className="vvh-profile-avatar-img"
                      />
                    ) : (
                      <span className="vvh-profile-avatar">{userInitial}</span>
                    )}
                    <span className="vvh-profile-name">{user?.name || 'My Account'}</span>
                    <FeatherIcon
                      name="chevron-down"
                      size={14}
                      className={`vvh-profile-chevron ${profileOpen ? 'rotated' : ''}`}
                    />
                  </button>

                  {profileOpen && (
                    <div className="vvh-profile-menu" role="menu" aria-label="User account menu">
                      <div className="vvh-profile-menu-header">
                        <span className="d-block fw-medium text-truncate" style={{ color: '#493449', fontSize: '0.84rem' }}>
                          {user?.name || 'Wedding Couple'}
                        </span>
                        {user?.email && (
                          <span className="d-block text-truncate" style={{ color: '#817A83', fontSize: '0.74rem' }}>
                            {user.email}
                          </span>
                        )}
                      </div>

                      <Link
                        to={dashboardPath}
                        className="vvh-profile-menu-item"
                        role="menuitem"
                        onClick={() => setProfileOpen(false)}
                      >
                        <FeatherIcon name="sliders" size={15} />
                        <span>My Dashboard</span>
                      </Link>

                      <Link
                        to={profilePath}
                        className="vvh-profile-menu-item"
                        role="menuitem"
                        onClick={() => setProfileOpen(false)}
                      >
                        <FeatherIcon name="user" size={15} />
                        <span>My Profile</span>
                      </Link>

                      <div className="vvh-profile-menu-divider" />

                      <button
                        type="button"
                        className="vvh-profile-menu-item vvh-profile-menu-item--logout"
                        role="menuitem"
                        onClick={handleLogout}
                      >
                        <FeatherIcon name="log-out" size={15} />
                        <span>Logout</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <Link className="vvh-btn-secondary" to="/login">
                    Login
                  </Link>
                  <Link className="vvh-btn-primary" to="/register">
                    Register
                  </Link>
                </>
              )}
            </div>

            <button
              type="button"
              className="vvh-mobile-toggle d-lg-none"
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              {mobileMenuOpen ? '✕ Close' : '☰ Menu'}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="vvh-mobile-drawer d-lg-none py-3">
            <div className="container">
              <nav className="d-flex flex-column gap-1 mb-3" aria-label="Mobile navigation">
                <NavLink to="/" end className={({ isActive }) => `vvh-nav-link ${isActive ? 'active' : ''}`} onClick={() => setMobileMenuOpen(false)}>
                  Home
                </NavLink>
                <button type="button" className="vvh-nav-link text-start" onClick={() => handleSectionLink('about')}>
                  About Wedora
                </button>
                <NavLink to="/venues" className={({ isActive }) => `vvh-nav-link ${isActive ? 'active' : ''}`} onClick={() => setMobileMenuOpen(false)}>
                  Wedding Venues & Vendors
                </NavLink>
                <NavLink to="/catering" className={({ isActive }) => `vvh-nav-link ${isActive ? 'active' : ''}`} onClick={() => setMobileMenuOpen(false)}>
                  Catering Services
                </NavLink>
                <NavLink to="/decorators" className={({ isActive }) => `vvh-nav-link ${isActive ? 'active' : ''}`} onClick={() => setMobileMenuOpen(false)}>
                  Wedding Decorators
                </NavLink>
                <NavLink to="/venues/compare" className={({ isActive }) => `vvh-nav-link ${isActive ? 'active' : ''}`} onClick={() => setMobileMenuOpen(false)}>
                  Compare Venues
                </NavLink>
                <button type="button" className="vvh-nav-link text-start" onClick={() => handleSectionLink('inspiration')}>
                  Wedding Inspiration
                </button>
                <button type="button" className="vvh-nav-link text-start" onClick={() => handleSectionLink('contact')}>
                  Contact
                </button>
                {isAuthenticated && user?.role === 'user' && (
                  <NavLink to="/user/wedding" className={({ isActive }) => `vvh-nav-link ${isActive ? 'active' : ''}`} onClick={() => setMobileMenuOpen(false)}>
                    My Wedding
                  </NavLink>
                )}
              </nav>

              <div className="d-flex flex-column gap-2">
                {isAuthenticated ? (
                  <div className="p-3 rounded-3 bg-white border" style={{ borderColor: '#EFE8ED' }}>
                    <div className="d-flex align-items-center gap-2 pb-2 mb-2 border-bottom" style={{ borderColor: '#EFE8ED' }}>
                      {user?.profileImage ? (
                        <img
                          src={user.profileImage}
                          alt={user?.name || 'User avatar'}
                          className="vvh-profile-avatar-img"
                        />
                      ) : (
                        <span className="vvh-profile-avatar">{userInitial}</span>
                      )}
                      <div className="min-w-0">
                        <span className="d-block fw-medium text-truncate small" style={{ color: '#493449' }}>
                          {user?.name || 'My Account'}
                        </span>
                        {user?.email && (
                          <span className="d-block text-truncate" style={{ color: '#817A83', fontSize: '0.73rem' }}>
                            {user.email}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="d-flex flex-column gap-1">
                      <Link className="vvh-profile-menu-item" to={dashboardPath} onClick={() => setMobileMenuOpen(false)}>
                        <FeatherIcon name="sliders" size={15} />
                        <span>My Dashboard</span>
                      </Link>
                      <Link className="vvh-profile-menu-item" to={profilePath} onClick={() => setMobileMenuOpen(false)}>
                        <FeatherIcon name="user" size={15} />
                        <span>My Profile</span>
                      </Link>
                      <button type="button" className="vvh-profile-menu-item vvh-profile-menu-item--logout" onClick={handleLogout}>
                        <FeatherIcon name="log-out" size={15} />
                        <span>Logout</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <Link className="vvh-btn-secondary w-100" to="/login" onClick={() => setMobileMenuOpen(false)}>
                      Login
                    </Link>
                    <Link className="vvh-btn-primary w-100" to="/register" onClick={() => setMobileMenuOpen(false)}>
                      Register
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-grow-1">{children}</main>

      <footer className="vvh-footer" id="contact">
        <div className="container py-5">
          <div className="row g-4">
            <div className="col-12 col-lg-4">
              <Link to="/" className="text-decoration-none d-inline-flex align-items-center mb-3">
                <VivaahLogo placement="footer" />
              </Link>
              <p className="small mb-3" style={{ maxWidth: '340px', color: 'rgba(255, 255, 255, 0.82)' }}>
                An Indian wedding planning atelier uniting verified mandap venues, tasting kitchens, and floral designers with transparent quotations.
              </p>
              <div className="small d-flex flex-column gap-1" style={{ color: 'rgba(255, 255, 255, 0.82)' }}>
                <span>Concierge: <strong style={{ color: '#FFFFFF', fontWeight: 500 }}>concierge@wedora.in</strong></span>
                <span>Hours: Mon – Sat · 10:00 AM – 7:30 PM IST</span>
              </div>
            </div>

            <div className="col-6 col-md-4 col-lg-2">
              <h4 className="vvh-footer-title">Navigation</h4>
              <ul className="vvh-footer-list">
                <li><Link to="/">Home</Link></li>
                <li><button type="button" className="border-0 bg-transparent p-0 text-start" style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.88rem' }} onClick={() => handleSectionLink('about')}>About Us</button></li>
                <li><button type="button" className="border-0 bg-transparent p-0 text-start" style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.88rem' }} onClick={() => handleSectionLink('inspiration')}>Inspiration</button></li>
                <li><Link to={isAuthenticated && user?.role === 'user' ? '/user/dashboard' : '/register'}>Plan Your Wedding</Link></li>
              </ul>
            </div>

            <div className="col-6 col-md-4 col-lg-3">
              <h4 className="vvh-footer-title">Wedding Services</h4>
              <ul className="vvh-footer-list">
                <li><Link to="/venues">Wedding Venues</Link></li>
                <li><Link to="/catering">Catering &amp; Tastings</Link></li>
                <li><Link to="/decorators">Mandap &amp; Decorators</Link></li>
                <li><Link to="/venues/compare">Compare Venues</Link></li>
              </ul>
            </div>

            <div className="col-12 col-md-4 col-lg-3">
              <h4 className="vvh-footer-title">Couple Portal</h4>
              <ul className="vvh-footer-list">
                <li><Link to={isAuthenticated && user?.role === 'user' ? '/user/bookings' : '/login'}>My Bookings &amp; Visits</Link></li>
                <li><Link to={isAuthenticated && user?.role === 'user' ? '/user/wedding' : '/login'}>Ceremony Timeline</Link></li>
                <li><Link to={isAuthenticated && user?.role === 'user' ? '/user/budget' : '/login'}>Budget &amp; Quotations</Link></li>
                <li><Link to="/register/vendor">Join as a Wedding Partner</Link></li>
              </ul>
            </div>
          </div>

          <div
            className="d-flex flex-column flex-sm-row justify-content-between align-items-center gap-2 pt-4 mt-4 border-top"
            style={{ borderColor: 'rgba(217, 164, 184, 0.3)' }}
          >
            <span className="small" style={{ color: 'rgba(255, 255, 255, 0.78)' }}>
              &copy; {new Date().getFullYear()} Wedora · Crafted for Authentic Indian Celebrations
            </span>
            <span className="small" style={{ color: '#D9A4B8' }}>
              Engagement · Mehndi · Haldi · Sangeet · Wedding · Reception
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
