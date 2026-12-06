import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ClipboardList, LayoutGrid, Loader2, LogOut, MapPin } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getLastQrToken } from '../../utils/storage';
import WisLogo from '../../components/WisLogo';
import LogoutConfirmModal from '../../components/LogoutConfirmModal';

export function SupervisorInspectionPlaceholderPage() {
  const { areaId } = useParams<{ areaId: string }>();
  const navigate = useNavigate();
  const { user, activeAreaName, logout } = useAuth();
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      const lastQrToken = getLastQrToken();
      sessionStorage.setItem('wis_logout_toast', '1');
      await logout();
      setIsLogoutModalOpen(false);
      navigate(lastQrToken ? `/area/${lastQrToken}` : '/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-lg shadow-slate-200/50">
        <div className="flex justify-center">
          <WisLogo size="sm" />
        </div>

        <div className="mx-auto mt-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#1D4ED8]">
          <ClipboardList className="h-6 w-6" aria-hidden="true" />
        </div>

        <h1 className="mt-4 text-xl font-bold text-slate-900">
          Form Inspeksi Supervisor - Minggu 2
        </h1>

        <p className="mt-2 text-sm text-slate-600">
          Sesi QR Area aktif untuk{' '}
          <span className="font-semibold text-slate-900">
            {user?.full_name || user?.username}
          </span>{' '}
          (Role: <span className="font-semibold text-[#1D4ED8]">Supervisor</span>).
        </p>

        <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-700">
          <MapPin className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
          <span>
            Area ID: #{areaId}
            {activeAreaName ? ` • ${activeAreaName}` : ''}
          </span>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            to="/dashboard"
            replace
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF]"
          >
            <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            <span>Buka Dashboard Ringkasan</span>
          </Link>

          <button
            type="button"
            onClick={() => setIsLogoutModalOpen(true)}
            disabled={isLoggingOut}
            className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-60"
          >
            {isLoggingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Keluar Sesi</span>
          </button>
        </div>
      </div>

      <LogoutConfirmModal
        isOpen={isLogoutModalOpen}
        isLoading={isLoggingOut}
        userName={user?.full_name || user?.username}
        onCancel={() => setIsLogoutModalOpen(false)}
        onConfirm={handleConfirmLogout}
      />
    </div>
  );
}

export default SupervisorInspectionPlaceholderPage;
