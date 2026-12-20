import { useId, type ChangeEvent } from 'react';
import { Camera, CheckCircle2, ImagePlus, Sparkles, X } from 'lucide-react';
import { Badge, Card } from '../ui';

export interface CapturedPhoto {
  id: string;
  label: string;
  time: string;
  url?: string;
  isDemo?: boolean;
  tone?: string;
}

interface PhotoCaptureSectionProps {
  title: string;
  description: string;
  phase: 'before' | 'after';
  minCount: number;
  photos: CapturedPhoto[];
  onAddFiles: (files: FileList) => void;
  onAddDemo: () => void;
  onRemove: (id: string) => void;
}

export function PhotoCaptureSection({
  title,
  description,
  phase,
  minCount,
  photos,
  onAddFiles,
  onAddDemo,
  onRemove,
}: PhotoCaptureSectionProps) {
  const inputId = useId();
  const isMet = photos.length >= minCount;

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { files } = event.target;
    if (files && files.length > 0) {
      onAddFiles(files);
    }
    event.target.value = '';
  };

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[14px] font-bold text-[#0F172A]">{title}</h2>
          <p className="mt-0.5 text-[11.5px] text-[#64748B]">{description}</p>
        </div>
        <Badge
          className={
            isMet
              ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
              : 'bg-amber-50 text-amber-800 ring-amber-200'
          }
        >
          {isMet && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
          <span>
            {photos.length}/{minCount} min
          </span>
        </Badge>
      </div>

      {/* Preview thumbnails */}
      {photos.length > 0 && (
        <div className="mt-3 grid grid-cols-3 gap-2.5">
          {photos.map((photo) => (
            <div
              key={photo.id}
              className="group relative aspect-square overflow-hidden rounded-xl border border-[#E2E8F0] bg-slate-100"
            >
              {photo.url ? (
                <img
                  src={photo.url}
                  alt={photo.label}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div
                  className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br p-2 text-center ${
                    photo.tone ??
                    (phase === 'before'
                      ? 'from-slate-200 to-sky-100'
                      : 'from-emerald-100 to-sky-100')
                  }`}
                >
                  <Camera className="h-5 w-5 text-[#0369A1]" aria-hidden="true" />
                  <span className="mt-1 line-clamp-2 text-[10px] font-bold leading-tight text-[#0F172A]">
                    {photo.label}
                  </span>
                </div>
              )}

              {/* Time chip */}
              <span className="absolute bottom-1 left-1 rounded bg-slate-900/75 px-1.5 py-0.5 text-[9.5px] font-semibold text-white">
                {photo.time}
              </span>

              {/* Remove button */}
              <button
                type="button"
                onClick={() => onRemove(photo.id)}
                aria-label={`Hapus ${photo.label}`}
                className="absolute top-1 right-1 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-slate-900/75 text-white transition-colors hover:bg-red-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Upload & Quick Demo Controls */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label
          htmlFor={inputId}
          className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#93C5FD] bg-[#EFF6FF]/60 px-3 py-2.5 text-[12px] font-semibold text-[#1D4ED8] transition-colors hover:bg-[#EFF6FF] focus-within:ring-2 focus-within:ring-[#1D4ED8]"
        >
          <ImagePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Ambil / Unggah Foto</span>
          <input
            id={inputId}
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>

        <button
          type="button"
          onClick={onAddDemo}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-slate-50 px-3 py-2.5 text-[12px] font-semibold text-[#334155] transition-colors hover:border-[#BAE6FD] hover:bg-sky-50 hover:text-[#0369A1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#0369A1]" aria-hidden="true" />
          <span>Simulasi Ambil Foto</span>
        </button>
      </div>
    </Card>
  );
}
