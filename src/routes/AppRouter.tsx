import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ProtectedRoute from '../components/ProtectedRoute';
import LoginPage from '../pages/auth/LoginPage';
import QrAreaLoginPage from '../pages/auth/QrAreaLoginPage';
import DashboardLayout from '../components/layout/DashboardLayout';
import DashboardPage from '../pages/dashboard/DashboardPage';
import ChecklistReviewPage from '../pages/checklist/ChecklistReviewPage';
import ChecklistDetailPage from '../pages/checklist/ChecklistDetailPage';
import CollaborativeFilteringPage from '../pages/collaborative-filtering/CollaborativeFilteringPage';
import SettingsPage from '../pages/settings/SettingsPage';
import CleanerChecklistPage from '../pages/cleaner/CleanerChecklistPage';
import SupervisorInspectionPage from '../pages/supervisor/SupervisorInspectionPage';

function RootRedirect() {
  const { isAuthenticated, isInitializing, user, activeAreaId } = useAuth();

  if (isInitializing) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-8 py-6 shadow-sm">
          <Loader2 className="h-7 w-7 animate-spin text-blue-700" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-600">Memuat aplikasi...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role === 'cleaner' && activeAreaId) {
    return <Navigate to={`/cleaner/checklist/${activeAreaId}`} replace />;
  }

  return <Navigate to="/dashboard" replace />;
}

function PublicLoginRoute() {
  const { isAuthenticated, isInitializing, user } = useAuth();

  if (isInitializing) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
        <Loader2 className="h-7 w-7 animate-spin text-blue-700" aria-hidden="true" />
      </div>
    );
  }

  if (isAuthenticated && (user?.role === 'supervisor' || user?.role === 'admin')) {
    return <Navigate to="/dashboard" replace />;
  }

  return <LoginPage />;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<PublicLoginRoute />} />
        <Route path="/area/:token" element={<QrAreaLoginPage />} />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={['supervisor', 'admin']}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="checklist" element={<ChecklistReviewPage />} />
          <Route path="checklist/:sessionId" element={<ChecklistDetailPage />} />
          <Route path="collaborative-filtering" element={<CollaborativeFilteringPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>

        <Route
          path="/cleaner/checklist/:areaId"
          element={
            <ProtectedRoute
              allowedRoles={['cleaner']}
              requiredAuthSource="qr"
              preferQrFallback
            >
              <CleanerChecklistPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/supervisor/inspection/:areaId"
          element={
            <ProtectedRoute
              allowedRoles={['supervisor', 'admin']}
              preferQrFallback
            >
              <SupervisorInspectionPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default AppRouter;
