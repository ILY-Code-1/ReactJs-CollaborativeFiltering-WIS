import type { ReactNode } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Calendar, Menu } from 'lucide-react';
import { formatTodayLabel } from '../../data';
import type { DashboardOutletContext } from './DashboardLayout';

interface PageHeaderProps {
  breadcrumb: string;
  title: string;
  description?: string;
  /** Konten kanan atas; default menampilkan pill tanggal hari ini (WIB). */
  actions?: ReactNode;
}

export function PageHeader({ breadcrumb, title, description, actions }: PageHeaderProps) {
  const ctx = useOutletContext<DashboardOutletContext | undefined>();

  return (
    <header className="px-5 pt-5 pb-4 sm:px-8 sm:pt-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          {ctx && (
            <button
              type="button"
              onClick={ctx.openMobileMenu}
              aria-label="Buka menu navigasi"
              className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          <div>
            <p className="text-[11px] font-bold tracking-[0.05em] text-[#2563EB] uppercase">
              {breadcrumb}
            </p>
            <h1 className="mt-1 text-[20px] font-bold tracking-[-0.015em] text-[#0F172A] sm:text-[22px]">
              {title}
            </h1>
            {description && <p className="mt-0.5 text-[13px] text-[#64748B]">{description}</p>}
          </div>
        </div>

        {actions ?? (
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-[12.5px] font-medium text-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <Calendar className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={1.8} aria-hidden="true" />
            <span>{formatTodayLabel()}</span>
          </div>
        )}
      </div>
    </header>
  );
}

export default PageHeader;
