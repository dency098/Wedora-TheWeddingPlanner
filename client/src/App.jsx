import { Component, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import RoleRoute from './components/RoleRoute';
import { AuthProvider } from './context/AuthContext';
import { ComparisonProvider } from './context/ComparisonContext';
import { useAuth } from './context/useAuth';
import { initCardScrollAnimations } from './utils/cardAnimations';
import DashboardPage from './pages/DashboardPage';
import AdminBookingsPage from './pages/AdminBookingsPage';
import AdminVenuesPage from './pages/AdminVenuesPage';
import AdminCateringPage from './pages/AdminCateringPage';
import AdminEnquiriesPage from './pages/AdminEnquiriesPage';
import AdminUsersPage from './pages/AdminUsersPage';
import AdminReviewsPage from './pages/AdminReviewsPage';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import RegisterPage from './pages/RegisterPage';
import UserVenueBookingsPage from './pages/UserVenueBookingsPage';
import UserVenueBookingDetailsPage from './pages/UserVenueBookingDetailsPage';
import UserCateringBookingsPage from './pages/UserCateringBookingsPage';
import UserCateringBookingDetailsPage from './pages/UserCateringBookingDetailsPage';
import UserCateringInquiryPage from './pages/UserCateringInquiryPage';
import UserBudgetDashboardPage from './pages/UserBudgetDashboardPage';
import UserExploreServicesPage from './pages/UserExploreServicesPage';
import UserWeddingTimelinePage from './pages/UserWeddingTimelinePage';
import UserVenueVisitsPage from './pages/UserVenueVisitsPage';
import UserNotificationsPage from './pages/UserNotificationsPage';
import UserProfilePage from './pages/UserProfilePage';
import UserSettingsPage from './pages/UserSettingsPage';
import CateringMarketplacePage from './pages/CateringMarketplacePage';
import VenueDetailsPage from './pages/VenueDetailsPage';
import VenueMarketplacePage from './pages/VenueMarketplacePage';
import DecoratorMarketplacePage from './pages/DecoratorMarketplacePage';
import DecoratorDetailsPage from './pages/DecoratorDetailsPage';
import UserDecoratorEnquiriesPage from './pages/UserDecoratorEnquiriesPage';
import VendorServicesPage from './pages/VendorServicesPage';
import VendorDecoratorEnquiriesPage from './pages/VendorDecoratorEnquiriesPage';
import AdminDecoratorsPage from './pages/AdminDecoratorsPage';
import VendorBookingsPage from './pages/VendorBookingsPage';
import VendorRegisterPage from './pages/VendorRegisterPage';
import VendorCateringBookingsPage from './pages/VendorCateringBookingsPage';
import VendorCateringBookingDetailsPage from './pages/VendorCateringBookingDetailsPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import VenueComparePage from './pages/VenueComparePage';
import ExploreVendorsPage from './pages/ExploreVendorsPage';
import VendorProfilePage from './pages/VendorProfilePage';
import VendorPortfolioPage from './pages/VendorPortfolioPage';
import ComparisonTray from './components/ComparisonControls';
import AdminKitLayout from './components/adminkit/AdminKitLayout';
import './App.css';

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="container py-5">
          <div className="card p-4 shadow-sm">
            <h1 className="h4 fw-bold mb-2">Something went wrong displaying this page</h1>
            <p className="text-muted mb-3">{this.state.error.message || 'Unexpected rendering error.'}</p>
            <div>
              <button
                type="button"
                className="btn btn-dark btn-sm"
                onClick={() => window.location.reload()}
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

function AppRoutes() {
  const { loading, isAuthenticated, user } = useAuth();

  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/venues" element={<VenueMarketplacePage />} />
      <Route path="/venues/compare" element={<VenueComparePage />} />
      <Route path="/venues/:id" element={<VenueDetailsPage />} />
      <Route path="/catering" element={<CateringMarketplacePage />} />
      <Route path="/decorators" element={<DecoratorMarketplacePage />} />
      <Route path="/decorators/:id" element={<DecoratorDetailsPage />} />
      <Route path="/vendors" element={<ExploreVendorsPage />} />
      <Route path="/vendors/:id" element={<VendorProfilePage />} />
      <Route path="/register" element={!loading && isAuthenticated ? <Navigate to={`/${user.role}/dashboard`} replace /> : <RegisterPage />} />
      <Route path="/register/vendor" element={!loading && isAuthenticated ? <Navigate to={`/${user.role}/dashboard`} replace /> : <VendorRegisterPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/login" element={!loading && isAuthenticated ? <Navigate to={`/${user.role}/dashboard`} replace /> : <LoginPage />} />

      <Route
        path="/user/dashboard"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['user']}>
              <DashboardPage role="user" />
            </RoleRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/user/bookings"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['user']}>
              <UserVenueBookingsPage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/user/bookings/:id"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['user']}>
              <UserVenueBookingDetailsPage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/user/catering-inquiry/new"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['user']}>
              <UserCateringInquiryPage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/user/catering-bookings"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['user']}>
              <UserCateringBookingsPage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/user/catering-bookings/:id"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['user']}>
              <UserCateringBookingDetailsPage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/user/decorator-enquiries"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['user']}>
              <UserDecoratorEnquiriesPage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/user/enquiries"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['user']}>
              <UserDecoratorEnquiriesPage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/user/budget"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['user']}>
              <UserBudgetDashboardPage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/user/quotations"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['user']}>
              <UserBudgetDashboardPage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/user/explore"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['user']}>
              <UserExploreServicesPage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/user/wedding"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['user']}>
              <UserWeddingTimelinePage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/user/visits"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['user']}>
              <UserVenueVisitsPage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/user/notifications"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['user']}>
              <UserNotificationsPage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/user/profile"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['user']}>
              <UserProfilePage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/user/settings"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['user']}>
              <UserSettingsPage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/vendor/dashboard"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['vendor']}>
              <AdminKitLayout role="vendor">
                <DashboardPage role="vendor" />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/vendor/services"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['vendor']}>
              <AdminKitLayout role="vendor">
                <VendorServicesPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/vendor/services/add"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['vendor']}>
              <AdminKitLayout role="vendor">
                <VendorServicesPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/vendor/services/edit/:serviceTypeParam/:id"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['vendor']}>
              <AdminKitLayout role="vendor">
                <VendorServicesPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/vendor/venues"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['vendor']}>
              <AdminKitLayout role="vendor">
                <VendorServicesPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/vendor/venues/add"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['vendor']}>
              <AdminKitLayout role="vendor">
                <VendorServicesPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/vendor/venues/edit/:id"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['vendor']}>
              <AdminKitLayout role="vendor">
                <VendorServicesPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/vendor/catering"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['vendor']}>
              <AdminKitLayout role="vendor">
                <VendorServicesPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/vendor/catering/add"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['vendor']}>
              <AdminKitLayout role="vendor">
                <VendorServicesPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/vendor/catering/edit/:id"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['vendor']}>
              <AdminKitLayout role="vendor">
                <VendorServicesPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/vendor/decorator-enquiries"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['vendor']}>
              <AdminKitLayout role="vendor">
                <VendorDecoratorEnquiriesPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/vendor/catering-bookings"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['vendor']}>
              <AdminKitLayout role="vendor">
                <VendorCateringBookingsPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/vendor/catering-bookings/:id"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['vendor']}>
              <AdminKitLayout role="vendor">
                <VendorCateringBookingDetailsPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/vendor/bookings"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['vendor']}>
              <AdminKitLayout role="vendor">
                <VendorBookingsPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/vendor/venues/:id/bookings"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['vendor']}>
              <AdminKitLayout role="vendor">
                <VendorBookingsPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/vendor/portfolio"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['vendor']}>
              <AdminKitLayout role="vendor">
                <VendorPortfolioPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/dashboard"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['admin']}>
              <AdminKitLayout role="admin">
                <DashboardPage role="admin" />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/venues"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['admin']}>
              <AdminKitLayout role="admin">
                <AdminVenuesPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/catering"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['admin']}>
              <AdminKitLayout role="admin">
                <AdminCateringPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/decorators"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['admin']}>
              <AdminKitLayout role="admin">
                <AdminDecoratorsPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/bookings"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['admin']}>
              <AdminKitLayout role="admin">
                <AdminBookingsPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/enquiries"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['admin']}>
              <AdminKitLayout role="admin">
                <AdminEnquiriesPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/users"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['admin']}>
              <AdminKitLayout role="admin">
                <AdminUsersPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/reviews"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['admin']}>
              <AdminKitLayout role="admin">
                <AdminReviewsPage />
              </AdminKitLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to={user ? `/${user.role}/dashboard` : '/'} replace />} />
    </Routes>
  );
}

function App() {
  useEffect(() => initCardScrollAnimations(), []);

  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <ComparisonProvider>
            <AppRoutes />
            <ComparisonTray />
          </ComparisonProvider>
        </AuthProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  );
}

export default App;
