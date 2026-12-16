import { useState } from 'react';
import { Outlet, useLocation, Link } from 'react-router-dom';
import AdminKitSidebar from './AdminKitSidebar';
import AdminKitNavbar from './AdminKitNavbar';
import '../../styles/adminkit.css';

export default function AdminKitLayout({ role = 'admin', children }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpenPath, setMobileOpenPath] = useState(null);
  const location = useLocation();
  const mobileOpen = mobileOpenPath === location.pathname;

  const handleToggleSidebar = () => {
    // If on mobile screen (< 992px), toggle mobileOpen drawer
    if (window.innerWidth < 992) {
      setMobileOpenPath((prev) => (prev === location.pathname ? null : location.pathname));
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  };

  return (
    <div className="adminkit-dashboard admin-role">
      <div className="wrapper">
        {/* Mobile backdrop */}
        {mobileOpen && (
          <div
            className="sidebar-backdrop"
            onClick={() => setMobileOpenPath(null)}
            aria-hidden="true"
          />
        )}

        {/* AdminKit Sidebar */}
        <AdminKitSidebar
          role={role}
          isCollapsed={sidebarCollapsed}
          mobileOpen={mobileOpen}
          onToggleMobile={() => setMobileOpenPath(null)}
        />

        {/* Main Work Area */}
        <div className="main">
          <AdminKitNavbar
            role={role}
            onToggleSidebar={handleToggleSidebar}
          />

          <main className="content">
            <div className="container-fluid p-0 content-container">
              {children || <Outlet />}
            </div>
          </main>

          <footer className="footer">
            <div className="container-fluid">
              <div className="row text-muted">
                <div className="col-6 text-start">
                  <p className="mb-0">
                    <strong className="text-dark">Wedding Planner Platform</strong> &copy; {new Date().getFullYear()} · All rights reserved.
                  </p>
                </div>
                <div className="col-6 text-end">
                  <ul className="list-inline mb-0">
                    <li className="list-inline-item">
                      <Link to="/" className="text-muted" target="_blank" rel="noopener noreferrer">
                        Marketplace
                      </Link>
                    </li>
                    <li className="list-inline-item ms-3">
                      <Link to="/venues" className="text-muted" target="_blank" rel="noopener noreferrer">
                        Venues
                      </Link>
                    </li>
                    <li className="list-inline-item ms-3">
                      <Link to="/catering" className="text-muted" target="_blank" rel="noopener noreferrer">
                        Catering
                      </Link>
                    </li>
                    <li className="list-inline-item ms-3">
                      <Link to="/decorators" className="text-muted" target="_blank" rel="noopener noreferrer">
                        Decorators
                      </Link>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
