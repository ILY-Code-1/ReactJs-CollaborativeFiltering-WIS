import { useEffect, useId, useRef } from 'react';
import { Loader2, LogOut, X } from 'lucide-react';

interface LogoutConfirmModalProps {
  isOpen: boolean;
  isLoading: boolean;
  userName?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Accessible native `<dialog>` confirmation modal for logout.
 * Centered modern card design with smooth entrance, Esc & backdrop light-dismiss.
 */
export function LogoutConfirmModal({
  isOpen,
  isLoading,
  userName,
  onCancel,
  onConfirm,
}: LogoutConfirmModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Fallback light-dismiss for browsers without native `closedBy` support (e.g., Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    let pressedOutside = false;

    const handlePointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && dialog.open && !isLoading) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);

    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isLoading]);

  const handleClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    if (!isLoading) {
      onCancel();
    }
  };

  const handleCancelEvent = (e: React.SyntheticEvent<HTMLDialogElement>) => {
    if (isLoading) {
      e.preventDefault();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: isLoading ? 'none' : 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClose={handleClose}
      onCancel={handleCancelEvent}
      className="m-auto w-[min(92vw,23rem)] overflow-visible rounded-[20px] border border-slate-200/80 bg-white p-0 text-slate-900 shadow-[0_24px_48px_-12px_rgba(15,23,42,0.22)]"
    >
      <div className="relative px-6 pt-7 pb-6 text-center">
        {/* Subtle Top-Right Close Button */}
        <button
          type="button"
          disabled={isLoading}
          onClick={() => dialogRef.current?.close()}
          aria-label="Tutup konfirmasi keluar"
          className="absolute top-3.5 right-3.5 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </button>

        {/* Centered Layered Icon Halo */}
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 ring-8 ring-red-50/50">
          <LogOut className="h-6 w-6 text-[#DC2626]" strokeWidth={2} aria-hidden="true" />
        </div>

        {/* Heading & Description */}
        <h1
          id={titleId}
          className="mt-5 text-[18px] font-bold tracking-[-0.015em] text-[#0F172A]"
        >
          Keluar dari Aplikasi?
        </h1>
        <p
          id={descId}
          className="mt-2 text-[13.5px] leading-relaxed text-[#64748B]"
        >
          Sesi aktif{' '}
          {userName && (
            <span className="font-semibold whitespace-nowrap text-[#1E293B]">
              {userName}
            </span>
          )}{' '}
          akan diakhiri. Anda dapat masuk kembali kapan saja menggunakan username dan PIN.
        </p>

        {/* Full-Width Equal 50/50 Action Buttons */}
        <div className="mt-7 grid grid-cols-2 gap-3">
          <button
            type="button"
            autoFocus
            disabled={isLoading}
            onClick={() => dialogRef.current?.close()}
            className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-[13.5px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#203A87] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={onConfirm}
            className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-4 text-[13.5px] font-semibold text-white shadow-[0_2px_8px_rgba(220,38,38,0.28)] transition-colors hover:bg-[#B91C1C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Keluar...</span>
              </>
            ) : (
              <span>Ya, Keluar</span>
            )}
          </button>
        </div>
      </div>
    </dialog>
  );
}

export default LogoutConfirmModal;
