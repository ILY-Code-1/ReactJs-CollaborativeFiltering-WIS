import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export interface InfoDialogContent {
  title: string;
  subtitle: string;
  paragraphs: string[];
  bullets?: string[];
}

interface InfoDialogModalProps {
  content: InfoDialogContent | null;
  onClose: () => void;
}

/**
 * Accessible native `<dialog>` modal overlay using `showModal()`,
 * `closedby="any"` for declarative light-dismiss, and a pointerdown/pointerup
 * outside-rect fallback for browsers without `closedBy` support (e.g., Safari).
 * Keeps the current route and URL `:token` intact.
 */
export function InfoDialogModal({ content, onClose }: InfoDialogModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const isOpen = content !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Fallback light-dismiss for browsers lacking `closedBy` (e.g., Safari)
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
      if (pressedOutside && isOutside(e) && dialog.open) {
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
  }, []);

  const handleClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={handleClose}
      className="m-auto w-[min(92vw,30rem)] max-h-[85dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl"
    >
      {content && (
        <div className="p-6">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h1 id={titleId} className="text-lg font-bold text-slate-900">
                {content.title}
              </h1>
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                {content.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Tutup dialog"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600">
            {content.paragraphs.map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}

            {content.bullets && content.bullets.length > 0 && (
              <ul className="list-disc space-y-1.5 pl-5 text-slate-600">
                {content.bullets.map((bullet, idx) => (
                  <li key={idx}>{bullet}</li>
                ))}
              </ul>
            )}
          </div>

          <form method="dialog" className="mt-6 flex justify-end">
            <button
              type="submit"
              autoFocus
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0369A1] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#025684] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369A1]"
            >
              Mengerti
            </button>
          </form>
        </div>
      )}
    </dialog>
  );
}

export default InfoDialogModal;
