import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { AuthSource, UserRole } from '../types/auth';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: UserRole[];
  requiredAuthSource?: AuthSource;
}

export function ProtectedRoute({
  children,
  allowedRoles,
  requiredAuthSource,
}: ProtectedRouteProps) {
  const { isAuthenticated, isInitializing, user, authSource, activeAreaId } =
    useAuth();
  const location = useLocation();

  if (isInitializing) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-8 py-6 shadow-sm">
          <Loader2 className="h-7 w-7 animate-spin text-blue-700" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-600">
            Memverifikasi sesi aktif...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (requiredAuthSource && authSource !== requiredAuthSource) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    if (user.role === 'cleaner' && authSource === 'qr' && activeAreaId) {
      return <Navigate to={`/cleaner/checklist/${activeAreaId}`} replace />;
    }
    if (user.role === 'admin' || user.role === 'supervisor') {
      return <Navigate to="/dashboard" replace />;
    }
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

export default ProtectedRoute;
