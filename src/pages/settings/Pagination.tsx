import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  itemLabel: string;
  onPageChange: (page: number) => void;
}

export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  itemLabel,
  onPageChange,
}: PaginationProps) {
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);

  const pages = Array.from({ length: Math.max(1, totalPages) }, (_, i) => i + 1);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F5F9] px-5 py-3.5">
      <p className="text-[12px] text-[#64748B]">
        Menampilkan{' '}
        <span className="font-semibold text-[#0F172A]">
          {totalItems === 0 ? '0' : `${start}–${end}`}
        </span>{' '}
        dari <span className="font-semibold text-[#0F172A]">{totalItems}</span> {itemLabel}
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[12px] font-medium text-[#334155] transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Sebelumnya</span>
        </button>

        {pages.map((p) => {
          const active = p === page;
          return (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg px-2 text-[12px] font-semibold transition-colors ${
                active
                  ? 'bg-[#1D4ED8] text-white shadow-[0_1px_2px_rgba(29,78,216,0.25)]'
                  : 'border border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50'
              }`}
            >
              {p}
            </button>
          );
        })}

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[12px] font-medium text-[#334155] transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span className="hidden sm:inline">Berikutnya</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
