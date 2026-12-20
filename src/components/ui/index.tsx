/**
 * Shared UI primitives (Tailwind) — dipakai seluruh halaman dashboard
 * agar tampilan konsisten dengan desain "Dashboard Ringkasan Operasional".
 */
import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { ChevronDown, Inbox, Search, Star, X, type LucideIcon } from 'lucide-react';
import type { PriorityLabel } from '../../types/auth';
import type { SessionStatus } from '../../types/data';
import { SESSION_STATUS_META } from '../../data';

function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}

/* ----------------------------------- Card ----------------------------------- */

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section
      className={cx(
        'rounded-2xl border border-[#E6EBF2] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]',
        className,
      )}
    >
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('flex flex-wrap items-start justify-between gap-3 px-5 pt-5', className)}>
      <div className="min-w-0">
        <h2 className="text-[14.5px] font-bold text-[#0F172A]">{title}</h2>
        {description && <p className="mt-0.5 text-[12px] text-[#64748B]">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/* --------------------------------- StatCard --------------------------------- */

const TONE_ICON: Record<string, string> = {
  blue: 'bg-[#EFF6FF] text-[#2563EB]',
  amber: 'bg-[#FFF7ED] text-[#D97706]',
  green: 'bg-emerald-50 text-emerald-600',
  red: 'bg-red-50 text-red-600',
  slate: 'bg-slate-100 text-slate-600',
};

export function StatCard({
  label,
  value,
  unit,
  icon: Icon,
  tone = 'blue',
  footer,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  icon: LucideIcon;
  tone?: keyof typeof TONE_ICON;
  footer?: ReactNode;
}) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[12.5px] font-medium text-[#475569]">{label}</p>
        <span
          className={cx(
            'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
            TONE_ICON[tone],
          )}
        >
          <Icon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 flex items-baseline gap-1.5">
        <span className="text-[26px] font-bold tracking-[-0.02em] text-[#0F172A]">{value}</span>
        {unit && <span className="text-[13px] font-medium text-[#475569]">{unit}</span>}
      </p>
      {footer && <div className="mt-2 text-[11.5px]">{footer}</div>}
    </Card>
  );
}

/* ---------------------------------- Badges ---------------------------------- */

export function Badge({
  children,
  className = 'bg-slate-100 text-slate-600 ring-slate-200',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap ring-1 ring-inset',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status, withDot = false }: { status: SessionStatus; withDot?: boolean }) {
  const meta = SESSION_STATUS_META[status];
  return (
    <Badge className={meta.className}>
      {withDot && <span className={cx('h-1.5 w-1.5 rounded-full', meta.dotClassName)} />}
      {meta.label}
    </Badge>
  );
}

const PRIORITY_CLASS: Record<PriorityLabel, string> = {
  Tinggi: 'bg-red-50 text-red-700 ring-red-200',
  Sedang: 'bg-amber-50 text-amber-800 ring-amber-200',
  Rendah: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
};

export function PriorityBadge({ priority }: { priority: PriorityLabel }) {
  return <Badge className={PRIORITY_CLASS[priority]}>Prioritas {priority}</Badge>;
}

export function RatingStars({ value, size = 'sm' }: { value: number; size?: 'sm' | 'md' }) {
  const iconSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-5 w-5';
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`Rating ${value} dari 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className={cx(iconSize, i < Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-slate-300')}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

/* --------------------------------- Buttons ---------------------------------- */

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'success';

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
  primary:
    'bg-[#1D4ED8] text-white hover:bg-[#1E40AF] focus-visible:outline-[#1D4ED8] shadow-[0_1px_2px_rgba(29,78,216,0.25)]',
  secondary:
    'border border-[#E2E8F0] bg-white text-[#334155] hover:bg-slate-50 focus-visible:outline-[#1D4ED8]',
  danger: 'bg-[#DC2626] text-white hover:bg-[#B91C1C] focus-visible:outline-[#DC2626]',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:outline-emerald-600',
  ghost: 'text-[#475569] hover:bg-slate-100 focus-visible:outline-[#1D4ED8]',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  icon?: LucideIcon;
}) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60',
        size === 'sm' ? 'h-8 px-3 text-[12px]' : 'h-9 px-3.5 text-[12.5px]',
        BUTTON_VARIANT[variant],
        className,
      )}
      {...rest}
    >
      {Icon && <Icon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />}
      {children}
    </button>
  );
}

/* ------------------------------- Form controls ------------------------------ */

const CONTROL_BASE =
  'w-full rounded-[10px] border border-[#E2E8F0] bg-white text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none disabled:bg-slate-50';

export function SelectInput({
  icon: Icon,
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { icon?: LucideIcon }) {
  return (
    <div className={cx('relative inline-flex', className)}>
      {Icon && (
        <Icon
          className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]"
          strokeWidth={1.8}
          aria-hidden="true"
        />
      )}
      <select
        className={cx(
          CONTROL_BASE,
          'h-9 cursor-pointer appearance-none pr-8 !text-[12.5px] font-medium text-[#334155]',
          Icon ? 'pl-8' : 'pl-3',
        )}
        {...rest}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]"
        aria-hidden="true"
      />
    </div>
  );
}

export function SearchInput({
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={cx('relative', className)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]"
        aria-hidden="true"
      />
      <input type="search" className={cx(CONTROL_BASE, 'h-9 pr-3 pl-8 !text-[12.5px]')} {...rest} />
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12.5px] font-semibold text-[#334155]">{label}</span>
      {children}
      {error ? (
        <span className="mt-1 block text-[11.5px] font-medium text-red-600">{error}</span>
      ) : (
        hint && <span className="mt-1 block text-[11.5px] text-[#94A3B8]">{hint}</span>
      )}
    </label>
  );
}

export function TextInput({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx(CONTROL_BASE, 'h-10 px-3 !text-[13px]', className)} {...rest} />;
}

export function TextArea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx(CONTROL_BASE, 'min-h-[88px] px-3 py-2.5 !text-[13px]', className)} {...rest} />;
}

export function NativeSelect({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select className={cx(CONTROL_BASE, 'h-10 cursor-pointer appearance-none pr-8 pl-3 !text-[13px]', className)} {...rest}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-[13px] font-semibold text-[#0F172A]">{label}</p>
        {description && <p className="mt-0.5 text-[12px] text-[#64748B]">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cx(
          'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]',
          checked ? 'bg-[#1D4ED8]' : 'bg-slate-300',
        )}
      >
        <span
          className={cx(
            'inline-block h-5 w-5 rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-5' : 'translate-x-0.5',
          )}
        />
      </button>
    </div>
  );
}

/* ---------------------------------- Tabs ------------------------------------ */

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-[#EEF2F6]">
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={cx(
              '-mb-px inline-flex cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2.5 text-[13px] font-semibold whitespace-nowrap transition-colors',
              active
                ? 'border-[#1D4ED8] text-[#1D4ED8]'
                : 'border-transparent text-[#64748B] hover:text-[#0F172A]',
            )}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span
                className={cx(
                  'rounded-full px-1.5 text-[11px]',
                  active ? 'bg-[#EFF6FF] text-[#1D4ED8]' : 'bg-slate-100 text-slate-500',
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------- Progress bar ------------------------------- */

export function ProgressBar({ value, tone = 'blue' }: { value: number; tone?: 'blue' | 'green' | 'amber' | 'red' }) {
  const color = {
    blue: 'bg-[#1D4ED8]',
    green: 'bg-emerald-500',
    amber: 'bg-amber-500',
    red: 'bg-red-500',
  }[tone];
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EEF2F7]">
      <div className={cx('h-full rounded-full transition-all', color)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

/* -------------------------------- EmptyState -------------------------------- */

export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="mt-3 text-[13.5px] font-semibold text-[#0F172A]">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[12.5px] text-[#64748B]">{description}</p>}
    </div>
  );
}

/* ---------------------------------- Table ----------------------------------- */

export const tableClasses = {
  wrapper: 'overflow-x-auto',
  table: 'w-full min-w-[720px] border-collapse text-left',
  th: 'border-y border-[#EEF2F6] bg-[#F8FAFC] px-5 py-2.5 text-[11px] font-semibold tracking-[0.04em] text-[#64748B] uppercase',
  td: 'border-b border-[#F1F5F9] px-5 py-3 text-[12.5px] text-[#334155] align-middle',
  row: 'transition-colors hover:bg-[#F8FAFC]',
};

/* ---------------------------------- Modal ----------------------------------- */

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    else if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  const width = { sm: 'w-[min(92vw,26rem)]', md: 'w-[min(92vw,34rem)]', lg: 'w-[min(94vw,46rem)]' }[size];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) dialogRef.current?.close();
      }}
      className={cx(
        'm-auto max-h-[88dvh] overflow-hidden rounded-[18px] border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl',
        width,
      )}
    >
      {isOpen && (
        <div className="flex max-h-[88dvh] flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-[#F1F5F9] px-6 pt-5 pb-4">
            <div>
              <h2 id={titleId} className="text-[16px] font-bold text-[#0F172A]">
                {title}
              </h2>
              {description && <p className="mt-0.5 text-[12.5px] text-[#64748B]">{description}</p>}
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Tutup"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="overflow-y-auto px-6 py-5">{children}</div>
          {footer && (
            <div className="flex justify-end gap-2.5 border-t border-[#F1F5F9] bg-[#FBFCFE] px-6 py-4">
              {footer}
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
