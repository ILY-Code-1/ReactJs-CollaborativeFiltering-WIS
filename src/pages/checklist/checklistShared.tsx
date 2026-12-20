import { useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ShieldCheck,
  Sparkles,
  Star,
  ZoomIn,
} from 'lucide-react';
import type {
  ChecklistSession,
  InspectionAspects,
  InspectionDecision,
  SessionPhoto,
} from '../../types/data';
import {
  db,
  getAreaById,
  getCategoryForArea,
  getUserById,
  minutesSinceNow,
} from '../../data';
import { Badge, Button, Modal, RatingStars, TextArea } from '../../components/ui';

/* ------------------------------ Status helpers ------------------------------ */

export interface CompactStatusMeta {
  label: string;
  upperLabel: string;
  badgeClass: string;
  accentClass: string;
}

export function getCompactStatusMeta(session: ChecklistSession): CompactStatusMeta {
  switch (session.status) {
    case 'disetujui':
      return {
        label: 'Reviewed',
        upperLabel: 'REVIEWED',
        badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
        accentClass: 'border-l-emerald-500',
      };
    case 'menunggu_inspeksi':
      return {
        label: 'Pending',
        upperLabel: 'PENDING',
        badgeClass: 'bg-amber-50 text-amber-800 ring-amber-200',
        accentClass: session.sla_kritis ? 'border-l-red-500' : 'border-l-amber-400',
      };
    case 'perlu_revisi':
      return {
        label: 'Perlu Revisi',
        upperLabel: 'PERLU REVISI',
        badgeClass: 'bg-red-50 text-red-700 ring-red-200',
        accentClass: 'border-l-red-500',
      };
    case 'superseded':
      return {
        label: 'Superseded',
        upperLabel: 'SUPERSEDED',
        badgeClass: 'bg-slate-100 text-slate-600 ring-slate-200',
        accentClass: 'border-l-slate-300',
      };
    default:
      return {
        label: 'Berlangsung',
        upperLabel: 'BERLANGSUNG',
        badgeClass: 'bg-sky-50 text-sky-700 ring-sky-200',
        accentClass: 'border-l-sky-500',
      };
  }
}

/* ----------------------------- Avatar color map ----------------------------- */

const AVATAR_TONES = [
  'bg-blue-100 text-blue-700',
  'bg-emerald-100 text-emerald-700',
  'bg-amber-100 text-amber-800',
  'bg-violet-100 text-violet-700',
  'bg-rose-100 text-rose-700',
  'bg-cyan-100 text-cyan-700',
];

export function getAvatarTone(userId: number): string {
  return AVATAR_TONES[Math.abs(userId) % AVATAR_TONES.length];
}

/* ------------------------------ Photo fallback ------------------------------ */

const CATEGORY_FALLBACK_LABELS: Record<number, [string, string]> = {
  1: ['Wastafel & Cermin', 'Lantai Sanitasi'],
  2: ['Lantai Area', 'Pintu Kaca'],
  3: ['Meja Rapat', 'Area Presentasi'],
  4: ['Meja Kerja', 'Lantai Ruangan'],
  5: ['Kitchen Sink', 'Meja & Counter'],
};

export function getSessionPhotos(session: ChecklistSession): SessionPhoto[] {
  if (session.photo_items && session.photo_items.length > 0) {
    return session.photo_items;
  }
  const area = getAreaById(session.area_id);
  const labels = CATEGORY_FALLBACK_LABELS[area?.category_id ?? 2] ?? ['Lantai', 'Pintu Kaca'];
  const finishTime = session.finished_at ?? session.started_at;
  return [
    {
      id: `${session.id}-before`,
      label: labels[0],
      time: `${session.started_at} WIB`,
      type: 'before',
      tone: 'from-slate-200 to-sky-100',
    },
    {
      id: `${session.id}-after`,
      label: labels[1],
      time: `${finishTime} WIB`,
      type: 'after',
      tone: 'from-blue-100 to-slate-200',
    },
  ];
}

/* ------------------------------ Photo Lightbox ------------------------------ */

export function PhotoLightboxModal({
  photos,
  activeIndex,
  sessionId,
  areaName,
  onClose,
  onChangeIndex,
}: {
  photos: SessionPhoto[];
  activeIndex: number | null;
  sessionId: string;
  areaName: string;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
}) {
  const isOpen = activeIndex !== null && photos[activeIndex] !== undefined;
  const current = isOpen ? photos[activeIndex] : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={current ? `Bukti Foto: ${current.label}` : 'Bukti Foto Pengerjaan'}
      description={`Sesi #${sessionId} • ${areaName}`}
      size="lg"
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <span className="text-[12px] text-[#64748B]">
            {isOpen && activeIndex !== null
              ? `Foto ${activeIndex + 1} dari ${photos.length}`
              : ''}
          </span>
          <div className="flex items-center gap-2">
            {photos.length > 1 && activeIndex !== null && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={ChevronLeft}
                  onClick={() =>
                    onChangeIndex((activeIndex - 1 + photos.length) % photos.length)
                  }
                >
                  Sebelumnya
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={ChevronRight}
                  onClick={() => onChangeIndex((activeIndex + 1) % photos.length)}
                >
                  Berikutnya
                </Button>
              </>
            )}
            <Button size="sm" variant="primary" onClick={onClose}>
              Tutup
            </Button>
          </div>
        </div>
      }
    >
      {current && (
        <div className="space-y-4">
          <div
            className={`relative flex aspect-[16/10] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#E6EBF2] bg-gradient-to-br ${current.tone}`}
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/85 text-[#2563EB] shadow-sm backdrop-blur-sm">
              <Camera className="h-8 w-8" strokeWidth={1.7} aria-hidden="true" />
            </div>
            <p className="mt-3 text-[14px] font-bold text-[#0F172A]">{current.label}</p>
            <p className="mt-0.5 text-[12px] text-[#475569]">
              Dokumentasi {current.type === 'before' ? 'Sebelum' : 'Sesudah'} Pembersihan
            </p>

            <span className="absolute top-3 left-3 rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
              {current.type === 'before' ? 'SEBELUM' : 'SESUDAH'}
            </span>
            <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-3 py-1 text-[11.5px] font-medium text-white backdrop-blur-sm">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {current.time}
            </span>
          </div>

          {photos.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {photos.map((photo, idx) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => onChangeIndex(idx)}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-[12px] font-semibold transition-colors ${
                    idx === activeIndex
                      ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'border-[#E6EBF2] bg-white text-[#475569] hover:bg-slate-50'
                  }`}
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{photo.label}</span>
                  <span className="text-[11px] font-normal text-[#64748B]">{photo.time}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

/* ----------------------------- Photo Preview Tile ---------------------------- */

export function PhotoEvidenceGrid({
  photos,
  onSelectPhoto,
  compact = false,
}: {
  photos: SessionPhoto[];
  onSelectPhoto: (index: number) => void;
  compact?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {photos.map((photo, idx) => (
        <button
          key={photo.id}
          type="button"
          onClick={() => onSelectPhoto(idx)}
          className={`group relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border border-[#E6EBF2] bg-gradient-to-br text-left transition-all hover:border-[#93C5FD] hover:shadow-sm ${photo.tone} ${
            compact ? 'h-[86px]' : 'h-[124px]'
          }`}
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/80 text-[#334155] shadow-xs transition-transform group-hover:scale-105">
            <Camera className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
          </span>

          <span className="absolute top-2 right-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/60 text-white opacity-85 transition-opacity group-hover:opacity-100">
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </span>

          <span className="absolute top-2 left-2 rounded-md bg-white/85 px-1.5 py-0.5 text-[10px] font-semibold text-[#334155]">
            {photo.time}
          </span>

          <span className="absolute right-2 bottom-2 max-w-[calc(100%-16px)] truncate rounded-md bg-slate-900/75 px-2 py-0.5 text-[10.5px] font-semibold text-white">
            {photo.label}
          </span>
        </button>
      ))}
    </div>
  );
}

/* --------------------------- Supervisor Review Form -------------------------- */

const ASPECT_LABELS: { key: keyof InspectionAspects; label: string }[] = [
  { key: 'kebersihan', label: 'Kebersihan' },
  { key: 'kerapian', label: 'Kerapian' },
  { key: 'kelengkapan', label: 'Kelengkapan' },
  { key: 'aroma', label: 'Aroma' },
];

export interface ReviewSubmission {
  rating: number;
  aspects: InspectionAspects;
  note: string;
  decision: InspectionDecision;
}

export function SupervisorReviewForm({
  session,
  onSubmit,
  compact = false,
}: {
  session: ChecklistSession;
  onSubmit: (submission: ReviewSubmission) => void;
  compact?: boolean;
}) {
  const [rating, setRating] = useState<number>(4);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [aspects, setAspects] = useState<InspectionAspects>({
    kebersihan: 4,
    kerapian: 4,
    kelengkapan: 4,
    aroma: 4,
  });
  const [note, setNote] = useState<string>('');
  const [error, setError] = useState<string>('');

  const handleAspectChange = (key: keyof InspectionAspects, value: number) => {
    const next = { ...aspects, [key]: value };
    setAspects(next);
    const avg = Math.round(
      (next.kebersihan + next.kerapian + next.kelengkapan + next.aroma) / 4,
    );
    setRating(avg);
  };

  const handleDecision = (decision: InspectionDecision) => {
    if (decision === 'perlu_revisi' && note.trim().length < 5) {
      setError('Mohon isi catatan perbaikan minimal 5 karakter sebelum meminta revisi.');
      return;
    }
    setError('');
    onSubmit({
      rating,
      aspects,
      note:
        note.trim() ||
        (decision === 'disetujui'
          ? 'Pembersihan sesuai standar SOP dan telah diverifikasi.'
          : 'Perlu pembersihan ulang sesuai catatan supervisor.'),
      decision,
    });
  };

  const waitMins = minutesSinceNow(session.finished_at, session.date);

  return (
    <div className="space-y-3.5 rounded-xl border border-[#DBEAFE] bg-white p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#1D4ED8]">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Form Penilaian Supervisor
        </span>
        {waitMins > 0 && (
          <span
            className={`text-[11px] font-semibold ${
              waitMins >= db.settings.inspection_wait_threshold_minutes
                ? 'text-red-600'
                : 'text-amber-700'
            }`}
          >
            Menunggu {waitMins} mnt
          </span>
        )}
      </div>

      {/* Star rating */}
      <div>
        <p className="mb-1.5 text-[11.5px] font-semibold text-[#475569]">
          Rating Keseluruhan
        </p>
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E6EBF2] bg-[#F8FAFC] px-3 py-2">
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => {
              const active = star <= (hoverRating ?? rating);
              return (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(null)}
                  aria-label={`Beri rating ${star} bintang`}
                  className="cursor-pointer p-0.5 transition-transform hover:scale-110"
                >
                  <Star
                    className={`h-5 w-5 ${
                      active ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                    }`}
                  />
                </button>
              );
            })}
          </div>
          <span className="text-[12.5px] font-bold text-[#0F172A]">{rating}.0 / 5.0</span>
        </div>
      </div>

      {/* Aspect selectors */}
      <div className={compact ? 'space-y-2' : 'grid grid-cols-1 gap-2.5 sm:grid-cols-2'}>
        {ASPECT_LABELS.map(({ key, label }) => (
          <div
            key={key}
            className="flex items-center justify-between gap-2 rounded-lg border border-[#EEF2F6] bg-[#FBFCFE] px-2.5 py-1.5"
          >
            <span className="text-[11.5px] font-medium text-[#334155]">{label}</span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((score) => {
                const selected = aspects[key] === score;
                return (
                  <button
                    key={score}
                    type="button"
                    onClick={() => handleAspectChange(key, score)}
                    className={`h-6 w-6 cursor-pointer rounded-md text-[11px] font-semibold transition-colors ${
                      selected
                        ? 'bg-[#1D4ED8] text-white'
                        : 'bg-white text-[#64748B] ring-1 ring-[#E2E8F0] hover:bg-slate-100'
                    }`}
                  >
                    {score}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Catatan */}
      <div>
        <label className="mb-1 block text-[11.5px] font-semibold text-[#475569]">
          Catatan Tinjauan
        </label>
        <TextArea
          rows={compact ? 2 : 3}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            if (error) setError('');
          }}
          placeholder="Tulis catatan verifikasi atau instruksi perbaikan untuk cleaner..."
          className="min-h-[68px] !text-[12.5px]"
        />
        {error && <p className="mt-1 text-[11px] font-medium text-red-600">{error}</p>}
      </div>

      {/* Action buttons */}
      <div className="grid grid-cols-2 gap-2 pt-0.5">
        <Button
          size="sm"
          variant="danger"
          icon={AlertTriangle}
          onClick={() => handleDecision('perlu_revisi')}
          className="w-full"
        >
          Perlu Perbaikan
        </Button>
        <Button
          size="sm"
          variant="success"
          icon={CheckCircle2}
          onClick={() => handleDecision('disetujui')}
          className="w-full"
        >
          Verifikasi & Setujui
        </Button>
      </div>
    </div>
  );
}

/* -------------------------- Supervisor Review Card --------------------------- */

export function SupervisorReviewSummary({ session }: { session: ChecklistSession }) {
  const inspection = session.inspection;
  if (!inspection) return null;

  const supervisor = getUserById(inspection.supervisor_id);
  const isRevision = inspection.decision === 'perlu_revisi';
  const slaMet = inspection.sla_minutes <= db.settings.inspection_wait_threshold_minutes;

  return (
    <div
      className={`rounded-xl border border-[#E6EBF2] border-l-4 bg-white p-3.5 ${
        isRevision ? 'border-l-red-500' : 'border-l-[#2563EB]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <RatingStars value={inspection.rating} size="sm" />
          <span className="text-[13px] font-bold text-[#0F172A]">
            {inspection.rating}.0/5.0
          </span>
        </div>
        <Badge
          className={
            slaMet
              ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
              : 'bg-amber-50 text-amber-800 ring-amber-200'
          }
        >
          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
          {slaMet ? 'SLA Terpenuhi' : 'Melebihi SLA'} ({inspection.sla_minutes} menit)
        </Badge>
      </div>

      <p className="mt-2 text-[11.5px] font-medium text-[#475569]">
        Ditinjau oleh{' '}
        <span className="font-semibold text-[#0F172A]">
          {supervisor?.full_name ?? 'Supervisor'}
        </span>{' '}
        • {inspection.inspected_at} WIB
      </p>

      <blockquote className="mt-2 rounded-lg bg-[#F8FAFC] px-3 py-2 text-[12px] italic text-[#334155]">
        "{inspection.note}"
      </blockquote>

      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        {ASPECT_LABELS.map(({ key, label }) => (
          <div
            key={key}
            className="flex items-center justify-between rounded-md bg-[#F8FAFC] px-2 py-1 text-[11px]"
          >
            <span className="text-[#64748B]">{label}</span>
            <span className="font-bold text-[#0F172A]">{inspection.aspects[key]}/5</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ----------------------------- CSV Export helper ----------------------------- */

export function buildChecklistCsvRows(sessions: ChecklistSession[]): (string | number)[][] {
  const header = [
    'ID Sesi',
    'Tanggal',
    'Shift',
    'Area',
    'Kategori',
    'Cleaner',
    'Mulai (WIB)',
    'Selesai (WIB)',
    'Status',
    'Item Selesai',
    'Rating',
    'Supervisor',
    'SLA (Menit)',
    'Catatan Supervisor',
  ];

  const rows = sessions.map((s) => {
    const area = getAreaById(s.area_id);
    const cat = getCategoryForArea(s.area_id);
    const cleaner = getUserById(s.cleaner_id);
    const spv = s.inspection ? getUserById(s.inspection.supervisor_id) : undefined;
    return [
      s.id,
      s.date,
      s.shift,
      area?.name ?? '-',
      cat?.name ?? '-',
      cleaner?.full_name ?? '-',
      s.started_at,
      s.finished_at ?? '-',
      getCompactStatusMeta(s).label,
      s.completed_item_ids.length,
      s.inspection ? s.inspection.rating : '-',
      spv?.full_name ?? '-',
      s.inspection ? s.inspection.sla_minutes : '-',
      s.inspection?.note ?? '-',
    ];
  });

  return [header, ...rows];
}
