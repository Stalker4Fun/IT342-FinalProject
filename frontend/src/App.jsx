import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './hooks/useAuth';
import { Navbar } from './components/Navbar';
import { ProtectedRoute, RoleRoute, PublicOnlyRoute } from './components/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DonorDashboard } from './pages/DonorDashboard';
import { DonorListingsPage } from './pages/DonorListingsPage';
import { DonorCreateListingPage } from './pages/DonorCreateListingPage';
import { RecipientDashboard } from './pages/RecipientDashboard';
import { RecipientBrowseListingsPage } from './pages/RecipientBrowseListingsPage';
import { RecipientClaimsPage } from './pages/RecipientClaimsPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdminRecipientsPage } from './pages/AdminRecipientsPage';
import { AdminListingsPage } from './pages/AdminListingsPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProfilePage } from './pages/ProfilePage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { getDashboardPathForRole } from './config/navigation';

const RootRedirect = () => {
  const { user, token, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-9 h-9 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={getDashboardPathForRole(user.role)} replace />;
};

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-slate-50">
          <Navbar />
          <main className="flex-1">
            <Routes>
              {/* Root redirect */}
              <Route path="/" element={<RootRedirect />} />

              {/* Public routes (redirect to dashboard if already logged in) */}
              <Route
                path="/login"
                element={
                  <PublicOnlyRoute>
                    <LoginPage />
                  </PublicOnlyRoute>
                }
              />
              <Route
                path="/register"
                element={
                  <PublicOnlyRoute>
                    <RegisterPage />
                  </PublicOnlyRoute>
                }
              />
              <Route
                path="/forgot-password"
                element={
                  <PublicOnlyRoute>
                    <ForgotPasswordPage />
                  </PublicOnlyRoute>
                }
              />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />

              {/* Donor routes */}
              <Route
                path="/donor/dashboard"
                element={
                  <RoleRoute allowedRoles="DONOR">
                    <DonorDashboard />
                  </RoleRoute>
                }
              />
              <Route
                path="/donor/listings"
                element={
                  <RoleRoute allowedRoles="DONOR">
                    <DonorListingsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/donor/listings/new"
                element={
                  <RoleRoute allowedRoles="DONOR">
                    <DonorCreateListingPage />
                  </RoleRoute>
                }
              />

              {/* Recipient routes */}
              <Route
                path="/recipient/dashboard"
                element={
                  <RoleRoute allowedRoles="RECIPIENT">
                    <RecipientDashboard />
                  </RoleRoute>
                }
              />
              <Route
                path="/recipient/listings"
                element={
                  <RoleRoute allowedRoles="RECIPIENT">
                    <RecipientBrowseListingsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/recipient/claims"
                element={
                  <RoleRoute allowedRoles="RECIPIENT">
                    <RecipientClaimsPage />
                  </RoleRoute>
                }
              />

              {/* Admin routes */}
              <Route
                path="/admin/dashboard"
                element={
                  <RoleRoute allowedRoles="ADMIN">
                    <AdminDashboard />
                  </RoleRoute>
                }
              />
              <Route
                path="/admin/recipients"
                element={
                  <RoleRoute allowedRoles="ADMIN">
                    <AdminRecipientsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/admin/listings"
                element={
                  <RoleRoute allowedRoles="ADMIN">
                    <AdminListingsPage />
                  </RoleRoute>
                }
              />

              {/* Access denied & Not found */}
              <Route path="/unauthorized" element={<UnauthorizedPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
