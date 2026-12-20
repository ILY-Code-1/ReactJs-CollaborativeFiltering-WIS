import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogOut, MapPin, User } from 'lucide-react';
import type { Area } from '../../types/data';
import { ROLE_LABEL } from '../../data';
import { useAuth } from '../../context/AuthContext';
import { getLastQrToken } from '../../utils/storage';
import WisLogo from '../WisLogo';
import LogoutConfirmModal from '../LogoutConfirmModal';
import { PriorityBadge } from '../ui';

export function useMobileLogout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const openLogoutModal = useCallback(() => {
    setIsLogoutOpen(true);
  }, []);

  const closeLogoutModal = useCallback(() => {
    if (!isLoggingOut) {
      setIsLogoutOpen(false);
    }
  }, [isLoggingOut]);

  const confirmLogout = useCallback(async () => {
    setIsLoggingOut(true);
    try {
      sessionStorage.setItem('wis_logout_toast', '1');
      await logout();
      const lastQrToken = getLastQrToken();
      navigate(lastQrToken ? `/area/${lastQrToken}` : '/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
      setIsLogoutOpen(false);
    }
  }, [logout, navigate]);

  return {
    isLogoutOpen,
    isLoggingOut,
    openLogoutModal,
    closeLogoutModal,
    confirmLogout,
  };
}

interface MobileSessionHeaderProps {
  area?: Area;
  fallbackAreaName?: string | null;
  showDashboardLink?: boolean;
  onRequestLogout: () => void;
}

export function MobileSessionHeader({
  area,
  fallbackAreaName,
  showDashboardLink = false,
  onRequestLogout,
}: MobileSessionHeaderProps) {
  const { user } = useAuth();
  const areaTitle = area?.name ?? fallbackAreaName ?? 'Area Tidak Dikenal';
  const locationLabel = area ? `${area.building} • ${area.floor}` : 'LOKASI AREA QR';
  const roleLabel = user ? (ROLE_LABEL[user.role] ?? user.role) : 'Petugas';

  return (
    <header className="sticky top-0 z-30 border-b border-[#E6EBF2] bg-white/95 backdrop-blur-md">
      <div className="mx-auto max-w-md px-4 py-3">
        {/* Top bar: Brand + Area + Quick Actions */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <WisLogo size="sm" />
            <div className="min-w-0">
              <h1 className="truncate text-[14px] font-bold leading-tight text-[#0F172A]">
                {areaTitle}
              </h1>
              <p className="mt-0.5 flex items-center gap-1 truncate text-[10.5px] font-semibold tracking-wider text-[#64748B] uppercase">
                <MapPin className="h-3 w-3 shrink-0 text-[#0369A1]" aria-hidden="true" />
                <span className="truncate">{locationLabel}</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {showDashboardLink && (
              <Link
                to="/dashboard"
                className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-[#E2E8F0] bg-white px-2.5 text-[11.5px] font-semibold text-[#0369A1] transition-colors hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dashboard</span>
              </Link>
            )}
            <button
              type="button"
              onClick={onRequestLogout}
              aria-label="Keluar sesi"
              title="Keluar sesi"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] border border-[#E2E8F0] bg-white text-[#475569] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Sub-bar: Priority + Active User */}
        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-2">
          <div className="flex min-w-0 items-center gap-1.5">
            {area && <PriorityBadge priority={area.priority_label} />}
            {area && (
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#475569]">
                {area.code}
              </span>
            )}
          </div>

          <div className="flex min-w-0 items-center gap-1.5 text-[11.5px] font-medium text-[#475569]">
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
              <User className="h-3 w-3" aria-hidden="true" />
            </span>
            <span className="max-w-[130px] truncate font-semibold text-[#0F172A]">
              {user?.full_name ?? 'Petugas'}
            </span>
            <span className="hidden text-[#94A3B8] sm:inline">({roleLabel})</span>
          </div>
        </div>
      </div>
    </header>
  );
}

export function MobileLogoutModalHost({
  isOpen,
  isLoading,
  onCancel,
  onConfirm,
}: {
  isOpen: boolean;
  isLoading: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { user } = useAuth();
  return (
    <LogoutConfirmModal
      isOpen={isOpen}
      isLoading={isLoading}
      userName={user?.full_name}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}
