import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  LayoutGrid,
  Loader2,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import WisLogo from '../../components/WisLogo';
import LogoutConfirmModal from '../../components/LogoutConfirmModal';

function formatTodayWib(): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(new Date());
}

function formatRoleLabel(role?: string): string {
  if (role === 'admin') return 'Admin';
  if (role === 'supervisor') return 'Supervisor';
  if (role === 'cleaner') return 'Cleaner';
  return 'Pengguna';
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const todayWib = useMemo(() => formatTodayWib(), []);
  const roleLabel = formatRoleLabel(user?.role);

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      sessionStorage.setItem('wis_logout_toast', '1');
      // TODO: Integrate with backend API (POST /auth/logout)
      await logout();
      setIsLogoutModalOpen(false);
      navigate('/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-white">
      {/* Brand + Main Menu */}
      <div>
        {/* Top Brand Lockup */}
        <div className="flex items-center justify-between px-5 pt-5 pb-6">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center rounded-xl border border-slate-100 bg-white px-2 py-1.5 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
              <WisLogo size="sm" className="h-[26px] w-auto" />
            </div>
            <div className="leading-[1.2]">
              <p className="text-[14px] font-bold text-[#111827]">Monitoring</p>
              <p className="text-[14px] font-bold text-[#111827]">Kebersihan</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="Tutup navigasi"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Menu Utama (Tahap 1: hanya Ringkasan) */}
        <div className="px-3.5 pt-1">
          <p className="mb-2.5 px-2.5 text-[10.5px] font-semibold tracking-[0.06em] text-[#94A3B8] uppercase">
            Menu Utama
          </p>
          <nav aria-label="Menu utama dashboard" className="space-y-1">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(false)}
              aria-current="page"
              className="flex w-full cursor-pointer items-center gap-3 rounded-[10px] bg-[#EFF6FF] px-3 py-2.5 text-left text-[13.5px] font-semibold text-[#1D4ED8] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1D4ED8]"
            >
              <LayoutGrid
                className="h-[17px] w-[17px] shrink-0 text-[#2563EB]"
                strokeWidth={1.8}
                aria-hidden="true"
              />
              <span className="leading-snug">Ringkasan</span>
            </button>
          </nav>
        </div>
      </div>

      {/* Bottom Profile & Logout */}
      <div className="border-t border-[#F1F5F9] px-5 pt-4 pb-5">
        <p className="text-[10px] font-semibold tracking-[0.06em] text-[#94A3B8] uppercase">
          Sistem Monitoring
        </p>
        <p className="mt-2 truncate text-[14px] font-bold text-[#111827]">
          {user?.full_name || user?.username}
        </p>
        <span className="mt-1.5 inline-flex items-center rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11.5px] font-medium text-[#64748B]">
          {roleLabel}
        </span>

        <button
          type="button"
          onClick={() => {
            setIsMobileMenuOpen(false);
            setIsLogoutModalOpen(true);
          }}
          disabled={isLoggingOut}
          className="mt-4 inline-flex h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-[#FECACA] bg-white px-4 text-[13px] font-semibold text-[#DC2626] transition-colors hover:bg-[#FEF2F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoggingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogOut className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
          )}
          <span>{isLoggingOut ? 'Keluar...' : 'Keluar'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop Fixed Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[240px] shrink-0 border-r border-[#EAEEF4] bg-white lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[260px] max-w-[82vw] shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="px-5 pt-5 pb-4 sm:px-8 sm:pt-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(true)}
                aria-label="Buka menu navigasi"
                className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>

              <div>
                <p className="text-[11px] font-bold tracking-[0.05em] text-[#2563EB] uppercase">
                  OPERASIONAL / RINGKASAN
                </p>
                <h1 className="mt-1 text-[20px] font-bold tracking-[-0.015em] text-[#0F172A] sm:text-[22px]">
                  Dashboard Ringkasan Operasional
                </h1>
                <p className="mt-0.5 text-[13px] text-[#64748B]">
                  Pantau kebersihan area, progres checklist, dan kualitas layanan hari ini.
                </p>
              </div>
            </div>

            {/* Today's Date Pill (WIB) */}
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-[12.5px] font-medium text-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <Calendar
                className="h-3.5 w-3.5 text-[#64748B]"
                strokeWidth={1.8}
                aria-hidden="true"
              />
              <span>{todayWib}</span>
            </div>
          </div>
        </header>

        {/* Empty Main Canvas (Tahap 1 — siap diisi modul pada tahap berikutnya) */}
        <main
          className="flex-1 px-5 py-4 sm:px-8"
          aria-label="Dashboard Ringkasan Operasional"
        />

        {/* Subtle Bottom Footer */}
        <footer className="mt-auto px-5 py-4 text-[11.5px] text-[#94A3B8] sm:px-8">
          <div className="flex flex-col items-center justify-between gap-1.5 sm:flex-row">
            <span>Sistem Monitoring Kebersihan</span>
            <span>Seluruh waktu dalam WIB (UTC+7)</span>
          </div>
        </footer>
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

export default DashboardPage;
