import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  History,
  Hourglass,
  LayoutDashboard,
  Loader2,
  LogOut,
  RotateCcw,
  Star,
  User,
} from 'lucide-react';
import {
  db,
  durationMinutes,
  formatDateId,
  getAreaById,
  getCategoryForArea,
  getChecklistItemsForArea,
  getPendingSessionForArea,
  getUserById,
  minutesSinceNow,
} from '../../data';
import type {
  ChecklistSession,
  InspectionAspects,
  InspectionDecision,
  SessionPhoto,
} from '../../types/data';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  RatingStars,
  StatusBadge,
  TextArea,
} from '../../components/ui';
import {
  MobileLogoutModalHost,
  MobileSessionHeader,
  useMobileLogout,
} from '../../components/mobile/MobileSessionHeader';

const RATING_LABELS: Record<number, string> = {
  1: 'Sangat Kurang',
  2: 'Kurang',
  3: 'Cukup',
  4: 'Baik',
  5: 'Sangat Baik',
};

const ASPECT_FIELDS: { key: keyof InspectionAspects; label: string }[] = [
  { key: 'kebersihan', label: 'Kebersihan' },
  { key: 'kerapian', label: 'Kerapian' },
  { key: 'kelengkapan', label: 'Kelengkapan' },
  { key: 'aroma', label: 'Aroma' },
];

interface SubmittedInspectionSummary {
  sessionId: string;
  cleanerName: string;
  decision: InspectionDecision;
  rating: number;
  aspects: InspectionAspects;
  note: string;
}

function buildEvidenceTiles(session: ChecklistSession): SessionPhoto[] {
  const beforeCount = session.photos.before;
  const beforeItems = (session.photo_items ?? []).filter((p) => p.type === 'before');
  const afterItems = (session.photo_items ?? []).filter((p) => p.type === 'after');

  const resolvedBefore: SessionPhoto[] =
    beforeItems.length > 0
      ? beforeItems
      : Array.from({ length: beforeCount }, (_, idx) => ({
          id: `${session.id}-before-${idx + 1}`,
          label: `Sebelum #${idx + 1}`,
          time: `${session.started_at} WIB`,
          type: 'before' as const,
          tone: idx % 2 === 0 ? 'from-slate-200 to-sky-100' : 'from-amber-100 to-slate-200',
        }));

  const resolvedAfter: SessionPhoto[] =
    afterItems.length > 0
      ? afterItems
      : Array.from({ length: session.photos.after }, (_, idx) => ({
          id: `${session.id}-after-${idx + 1}`,
          label: `Sesudah #${idx + 1}`,
          time: `${session.finished_at ?? session.started_at} WIB`,
          type: 'after' as const,
          tone: idx % 2 === 0 ? 'from-emerald-100 to-sky-100' : 'from-blue-100 to-cyan-100',
        }));

  return [...resolvedBefore, ...resolvedAfter];
}

export function SupervisorInspectionPage() {
  const { areaId: areaIdParam } = useParams<{ areaId: string }>();
  const { activeAreaId, activeAreaName } = useAuth();
  const { showToast } = useToast();
  const logoutFlow = useMobileLogout();

  const parsedAreaId = Number(areaIdParam);
  const resolvedAreaId =
    Number.isFinite(parsedAreaId) && parsedAreaId > 0
      ? parsedAreaId
      : (activeAreaId ?? db.areas[0]?.id ?? 4);

  const area = useMemo(() => getAreaById(resolvedAreaId), [resolvedAreaId]);
  const category = useMemo(
    () => (area ? getCategoryForArea(area.id) : undefined),
    [area],
  );
  const checklistItems = useMemo(
    () => (area ? getChecklistItemsForArea(area.id) : []),
    [area],
  );

  // Local state initialized from centralized dummy-data.json
  const [pendingSession, setPendingSession] = useState<ChecklistSession | undefined>(() =>
    getPendingSessionForArea(resolvedAreaId),
  );
  const [areaHistory, setAreaHistory] = useState<ChecklistSession[]>(() =>
    db.checklist_sessions
      .filter((s) => s.area_id === resolvedAreaId)
      .sort((a, b) =>
        `${b.date}T${b.finished_at ?? b.started_at}`.localeCompare(
          `${a.date}T${a.finished_at ?? a.started_at}`,
        ),
      ),
  );

  // Interactive inspection form state
  const [rating, setRating] = useState<number>(4);
  const [aspects, setAspects] = useState<InspectionAspects>({
    kebersihan: 4,
    kerapian: 4,
    kelengkapan: 4,
    aroma: 4,
  });
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [submittingDecision, setSubmittingDecision] = useState<InspectionDecision | null>(null);
  const [submittedResult, setSubmittedResult] = useState<SubmittedInspectionSummary | null>(null);

  // Reset state if areaId param changes
  useEffect(() => {
    setPendingSession(getPendingSessionForArea(resolvedAreaId));
    setAreaHistory(
      db.checklist_sessions
        .filter((s) => s.area_id === resolvedAreaId)
        .sort((a, b) =>
          `${b.date}T${b.finished_at ?? b.started_at}`.localeCompare(
            `${a.date}T${a.finished_at ?? a.started_at}`,
          ),
        ),
    );
    setRating(4);
    setAspects({ kebersihan: 4, kerapian: 4, kelengkapan: 4, aroma: 4 });
    setNote('');
    setNoteError(null);
    setSubmittingDecision(null);
    setSubmittedResult(null);
  }, [resolvedAreaId]);

  const handleAspectChange = (key: keyof InspectionAspects, value: number) => {
    setAspects((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmitInspection = (decision: InspectionDecision) => {
    if (!pendingSession || submittingDecision) return;

    const trimmedNote = note.trim();
    if (decision === 'perlu_revisi' && !trimmedNote) {
      setNoteError('Catatan inspeksi wajib diisi jika meminta revisi kepada petugas.');
      showToast('Mohon isi catatan inspeksi sebelum meminta revisi.', 'error');
      return;
    }

    setNoteError(null);
    setSubmittingDecision(decision);

    window.setTimeout(() => {
      const cleanerName = getUserById(pendingSession.cleaner_id)?.full_name ?? 'Petugas Cleaner';
      setSubmittedResult({
        sessionId: pendingSession.id,
        cleanerName,
        decision,
        rating,
        aspects: { ...aspects },
        note: trimmedNote,
      });

      setAreaHistory((prev) =>
        prev.map((s) =>
          s.id === pendingSession.id
            ? {
                ...s,
                status: decision,
                inspection: {
                  supervisor_id: 1,
                  inspected_at: '14:00',
                  rating,
                  sla_minutes: minutesSinceNow(pendingSession.finished_at, pendingSession.date),
                  aspects: { ...aspects },
                  decision,
                  note: trimmedNote,
                },
              }
            : s,
        ),
      );
      setPendingSession(undefined);
      setSubmittingDecision(null);

      showToast(
        decision === 'disetujui'
          ? `Inspeksi ${pendingSession.id} disetujui dan selesai.`
          : `Permintaan revisi untuk ${pendingSession.id} telah dikirim.`,
        decision === 'disetujui' ? 'success' : 'info',
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 500);
  };

  if (!area) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <MobileSessionHeader
          fallbackAreaName={activeAreaName}
          showDashboardLink
          onRequestLogout={logoutFlow.openLogoutModal}
        />
        <main className="mx-auto max-w-md px-4 py-8">
          <Card className="p-6">
            <EmptyState
              title="Area tidak ditemukan"
              description="Data area untuk kode QR ini tidak tersedia di sistem."
            />
            <div className="mt-4 flex justify-center">
              <Link
                to="/dashboard"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 text-[13px] font-semibold text-white hover:bg-[#1E40AF]"
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                <span>Buka Dashboard</span>
              </Link>
            </div>
          </Card>
        </main>
        <MobileLogoutModalHost
          isOpen={logoutFlow.isLogoutOpen}
          isLoading={logoutFlow.isLoggingOut}
          onCancel={logoutFlow.closeLogoutModal}
          onConfirm={logoutFlow.confirmLogout}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <MobileSessionHeader
        area={area}
        fallbackAreaName={activeAreaName}
        showDashboardLink
        onRequestLogout={logoutFlow.openLogoutModal}
      />

      {submittedResult ? (
        /* -------------------------- Success Screen -------------------------- */
        <main className="mx-auto max-w-md space-y-4 px-4 pt-5 pb-10">
          <Card className="p-6 text-center">
            <div
              className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ring-8 ${
                submittedResult.decision === 'disetujui'
                  ? 'bg-emerald-50 text-emerald-600 ring-emerald-50/60'
                  : 'bg-red-50 text-red-600 ring-red-50/60'
              }`}
            >
              {submittedResult.decision === 'disetujui' ? (
                <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
              ) : (
                <RotateCcw className="h-7 w-7" aria-hidden="true" />
              )}
            </div>

            <div className="mt-4 flex justify-center">
              <StatusBadge status={submittedResult.decision} withDot />
            </div>

            <h2 className="mt-3 text-[18px] font-bold tracking-[-0.015em] text-[#0F172A]">
              {submittedResult.decision === 'disetujui'
                ? 'Inspeksi Disetujui & Selesai'
                : 'Permintaan Revisi Terkirim'}
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#64748B]">
              Hasil penilaian untuk sesi{' '}
              <span className="font-mono font-semibold text-[#0F172A]">
                {submittedResult.sessionId}
              </span>{' '}
              di <strong className="text-[#0F172A]">{area.name}</strong> telah tersimpan.
            </p>

            {/* Rating Summary Box */}
            <div className="mt-5 rounded-xl border border-[#E6EBF2] bg-[#F8FAFC] p-4 text-left">
              <div className="flex items-center justify-between border-b border-[#E6EBF2] pb-3">
                <div>
                  <p className="text-[11px] font-medium text-[#64748B]">Penilaian Keseluruhan</p>
                  <p className="mt-0.5 text-[13px] font-bold text-[#0F172A]">
                    {submittedResult.rating}.0 / 5.0 • {RATING_LABELS[submittedResult.rating]}
                  </p>
                </div>
                <RatingStars value={submittedResult.rating} size="md" />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                {ASPECT_FIELDS.map(({ key, label }) => (
                  <div
                    key={key}
                    className="flex items-center justify-between rounded-lg border border-[#E6EBF2] bg-white px-2.5 py-1.5"
                  >
                    <span className="text-[11.5px] font-medium text-[#475569]">{label}</span>
                    <span className="text-[12px] font-bold text-[#1D4ED8]">
                      {submittedResult.aspects[key]}/5
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[#E6EBF2] pt-2.5 text-[11.5px]">
                <span className="text-[#64748B]">Petugas Cleaner</span>
                <span className="font-semibold text-[#0F172A]">
                  {submittedResult.cleanerName}
                </span>
              </div>

              {submittedResult.note && (
                <div className="mt-2.5 border-t border-[#E6EBF2] pt-2.5">
                  <p className="text-[11px] font-medium text-[#64748B]">Catatan Inspeksi</p>
                  <p className="mt-0.5 text-[12px] text-[#334155]">{submittedResult.note}</p>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="mt-5 flex flex-col gap-2.5">
              <Link
                to="/dashboard"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 text-[13px] font-semibold text-white shadow-[0_2px_8px_rgba(29,78,216,0.25)] transition-colors hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                <span>Buka Dashboard</span>
              </Link>
              <Button
                variant="secondary"
                icon={LogOut}
                onClick={logoutFlow.openLogoutModal}
                className="h-11 w-full rounded-xl text-[13px]"
              >
                Keluar Sesi
              </Button>
            </div>
          </Card>

          <AreaHistoryCard sessions={areaHistory} />
        </main>
      ) : !pendingSession ? (
        /* -------------------------- Empty State (No Pending Session) -------------------------- */
        <main className="mx-auto max-w-md space-y-4 px-4 pt-5 pb-10">
          <Card className="p-6 text-center">
            <EmptyState
              icon={ClipboardCheck}
              title="Belum ada antrean inspeksi untuk area ini"
              description={`Seluruh sesi checklist untuk ${area.name} telah selesai diperiksa atau belum ada laporan baru dari petugas cleaner.`}
            />

            <div className="mt-2 flex flex-col gap-2.5">
              <Link
                to="/dashboard"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 text-[13px] font-semibold text-white shadow-[0_2px_8px_rgba(29,78,216,0.25)] transition-colors hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                <span>Buka Dashboard</span>
              </Link>
              <Button
                variant="secondary"
                icon={LogOut}
                onClick={logoutFlow.openLogoutModal}
                className="h-11 w-full rounded-xl text-[13px]"
              >
                Keluar Sesi
              </Button>
            </div>
          </Card>

          <AreaHistoryCard sessions={areaHistory} />
        </main>
      ) : (
        /* -------------------------- Pending Session Inspection -------------------------- */
        <main className="mx-auto max-w-md space-y-4 px-4 pt-4 pb-10">
          <PendingSessionSummaryCard
            session={pendingSession}
            categoryName={category?.name}
          />

          <ChecklistResultsCard
            session={pendingSession}
            checklistItems={checklistItems}
          />

          {/* Interactive Inspection Form */}
          <Card className="p-4">
            <div>
              <h2 className="text-[14.5px] font-bold text-[#0F172A]">Form Inspeksi Supervisor</h2>
              <p className="mt-0.5 text-[11.5px] text-[#64748B]">
                Berikan penilaian kualitas kebersihan dan tentukan keputusan inspeksi.
              </p>
            </div>

            {/* Large Clickable 1-5 Star Rating */}
            <div className="mt-4 rounded-xl border border-[#E6EBF2] bg-[#F8FAFC] p-3.5 text-center">
              <p className="text-[12px] font-semibold text-[#334155]">Rating Keseluruhan</p>
              <div
                className="mt-2.5 flex items-center justify-center gap-2"
                role="radiogroup"
                aria-label="Rating keseluruhan 1 sampai 5 bintang"
              >
                {[1, 2, 3, 4, 5].map((starValue) => {
                  const active = starValue <= rating;
                  return (
                    <button
                      key={starValue}
                      type="button"
                      role="radio"
                      aria-checked={rating === starValue}
                      aria-label={`${starValue} bintang - ${RATING_LABELS[starValue]}`}
                      onClick={() => setRating(starValue)}
                      className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                    >
                      <Star
                        className={`h-8 w-8 transition-colors ${
                          active
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300 hover:text-amber-300'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[12.5px] font-bold text-[#0F172A]">
                {rating}/5 — <span className="text-[#0369A1]">{RATING_LABELS[rating]}</span>
              </p>
            </div>

            {/* 4 Aspect Segmented 1-5 Controls */}
            <div className="mt-4 space-y-3">
              <p className="text-[12.5px] font-bold text-[#0F172A]">Penilaian per Aspek (1–5)</p>
              {ASPECT_FIELDS.map(({ key, label }) => {
                const currentVal = aspects[key];
                return (
                  <div key={key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-semibold text-[#334155]">{label}</span>
                      <span className="font-semibold text-[#1D4ED8]">{currentVal}/5</span>
                    </div>
                    <div
                      role="radiogroup"
                      aria-label={`Nilai ${label}`}
                      className="grid grid-cols-5 gap-1.5 rounded-xl bg-slate-100 p-1"
                    >
                      {[1, 2, 3, 4, 5].map((score) => {
                        const selected = currentVal === score;
                        return (
                          <button
                            key={score}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => handleAspectChange(key, score)}
                            className={`h-9 cursor-pointer rounded-lg text-[12.5px] font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1D4ED8] ${
                              selected
                                ? 'bg-[#1D4ED8] text-white shadow-sm'
                                : 'bg-transparent text-[#475569] hover:bg-white hover:text-[#0F172A]'
                            }`}
                          >
                            {score}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Catatan Inspeksi */}
            <div className="mt-4">
              <label className="block">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[12.5px] font-semibold text-[#334155]">
                    Catatan Inspeksi
                  </span>
                  <span className="text-[11px] font-medium text-[#64748B]">
                    Wajib jika Minta Revisi
                  </span>
                </div>
                <TextArea
                  rows={3}
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value);
                    if (noteError && e.target.value.trim()) {
                      setNoteError(null);
                    }
                  }}
                  placeholder="Tulis catatan hasil inspeksi atau detail bagian yang perlu diperbaiki..."
                  aria-invalid={Boolean(noteError)}
                  className={noteError ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15' : ''}
                />
              </label>
              {noteError && (
                <p
                  role="alert"
                  className="mt-1.5 flex items-center gap-1.5 text-[11.5px] font-medium text-red-600"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{noteError}</span>
                </p>
              )}
            </div>

            {/* 2 Action Buttons */}
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={submittingDecision !== null}
                onClick={() => handleSubmitInspection('perlu_revisi')}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-[12.5px] font-semibold text-red-700 transition-colors hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submittingDecision === 'perlu_revisi' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Mengirim...</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Minta Revisi</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={submittingDecision !== null}
                onClick={() => handleSubmitInspection('disetujui')}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-[12.5px] font-semibold text-white shadow-[0_2px_8px_rgba(5,150,105,0.25)] transition-colors hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submittingDecision === 'disetujui' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Setujui & Selesai</span>
                  </>
                )}
              </button>
            </div>
          </Card>
        </main>
      )}

      <MobileLogoutModalHost
        isOpen={logoutFlow.isLogoutOpen}
        isLoading={logoutFlow.isLoggingOut}
        onCancel={logoutFlow.closeLogoutModal}
        onConfirm={logoutFlow.confirmLogout}
      />
    </div>
  );
}

/* ---------------------------- Sub-components ---------------------------- */

function PendingSessionSummaryCard({
  session,
  categoryName,
}: {
  session: ChecklistSession;
  categoryName?: string;
}) {
  const cleaner = getUserById(session.cleaner_id);
  const workDuration = durationMinutes(session.started_at, session.finished_at);
  const waitMinutes = minutesSinceNow(session.finished_at, session.date);
  const isSlaCritical =
    session.sla_kritis || waitMinutes >= db.settings.inspection_wait_threshold_minutes;
  const evidenceTiles = buildEvidenceTiles(session);

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[13.5px] font-bold text-[#1D4ED8]">{session.id}</span>
            <StatusBadge status={session.status} withDot />
          </div>
          <p className="mt-1 text-[11.5px] text-[#64748B]">
            {categoryName ? `${categoryName} • ` : ''}Shift {session.shift} •{' '}
            {formatDateId(session.date)}
          </p>
        </div>

        {isSlaCritical && (
          <Badge className="bg-red-50 text-red-700 ring-red-200">
            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            SLA Kritis
          </Badge>
        )}
      </div>

      {/* Metadata grid */}
      <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-xl bg-[#F8FAFC] p-3">
        <div className="flex items-center gap-2">
          <User className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[10.5px] text-[#64748B]">Petugas Cleaner</p>
            <p className="truncate text-[12px] font-semibold text-[#0F172A]">
              {cleaner?.full_name ?? 'Petugas'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[10.5px] text-[#64748B]">Waktu Pengerjaan</p>
            <p className="truncate text-[12px] font-semibold text-[#0F172A]">
              {session.started_at}–{session.finished_at ?? '...'} WIB
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[10.5px] text-[#64748B]">Durasi Kerja</p>
            <p className="truncate text-[12px] font-semibold text-[#0F172A]">
              {workDuration} menit
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Hourglass
            className={`h-3.5 w-3.5 shrink-0 ${isSlaCritical ? 'text-red-600' : 'text-[#64748B]'}`}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-[10.5px] text-[#64748B]">Waktu Tunggu</p>
            <p
              className={`truncate text-[12px] font-semibold ${
                isSlaCritical ? 'text-red-700' : 'text-[#0F172A]'
              }`}
            >
              {waitMinutes} menit
            </p>
          </div>
        </div>
      </div>

      {/* Foto Bukti Tiles (Before / After) */}
      <div className="mt-3.5">
        <div className="flex items-center justify-between">
          <p className="text-[12px] font-bold text-[#0F172A]">Foto Bukti Lapangan</p>
          <span className="text-[11px] font-medium text-[#64748B]">
            {session.photos.before} sebelum • {session.photos.after} sesudah
          </span>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {evidenceTiles.map((tile) => (
            <div
              key={tile.id}
              className={`relative flex aspect-[4/3] flex-col justify-between overflow-hidden rounded-xl border border-[#E2E8F0] bg-gradient-to-br p-2.5 ${tile.tone}`}
            >
              <span
                className={`self-start rounded-md px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${
                  tile.type === 'before'
                    ? 'bg-slate-900/75 text-white'
                    : 'bg-emerald-700/90 text-white'
                }`}
              >
                {tile.type === 'before' ? 'Sebelum' : 'Sesudah'}
              </span>

              <div>
                <div className="flex items-center gap-1 text-[#0F172A]">
                  <Camera className="h-3 w-3 shrink-0 text-[#0369A1]" aria-hidden="true" />
                  <p className="truncate text-[11px] font-bold">{tile.label}</p>
                </div>
                <p className="mt-0.5 text-[9.5px] font-semibold text-[#475569]">{tile.time}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Catatan Cleaner */}
      <div className="mt-3.5 rounded-xl border border-[#E6EBF2] bg-[#F8FAFC] px-3 py-2.5">
        <p className="text-[11px] font-semibold text-[#64748B]">Catatan Petugas Cleaner</p>
        <p className="mt-0.5 text-[12px] leading-relaxed text-[#334155]">
          {session.cleaner_note || 'Tidak ada catatan tambahan dari petugas.'}
        </p>
      </div>
    </Card>
  );
}

function ChecklistResultsCard({
  session,
  checklistItems,
}: {
  session: ChecklistSession;
  checklistItems: ReturnType<typeof getChecklistItemsForArea>;
}) {
  const issueMap = new Map(session.issues.map((issue) => [issue.item_id, issue.note]));

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-bold text-[#0F172A]">Hasil Checklist Petugas</h2>
          <p className="mt-0.5 text-[11.5px] text-[#64748B]">
            Verifikasi kesesuaian kondisi fisik area dengan laporan checklist.
          </p>
        </div>
        <Badge className="bg-[#EFF6FF] text-[#1D4ED8] ring-blue-200">
          {session.completed_item_ids.length}/{checklistItems.length} selesai
        </Badge>
      </div>

      <div className="mt-3 space-y-2">
        {checklistItems.map((item) => {
          const isCompleted = session.completed_item_ids.includes(item.id);
          const issueNote = issueMap.get(item.id);

          return (
            <div
              key={item.id}
              className={`rounded-xl border px-3 py-2.5 ${
                issueNote
                  ? 'border-amber-200 bg-amber-50/70'
                  : isCompleted
                    ? 'border-[#E6EBF2] bg-white'
                    : 'border-red-200 bg-red-50/40'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {issueNote ? (
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />
                ) : isCompleted ? (
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-500"
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <p className="text-[12.5px] font-semibold text-[#0F172A]">{item.label}</p>
                    {issueNote ? (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                        Ada Kendala
                      </span>
                    ) : isCompleted ? (
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                        Selesai
                      </span>
                    ) : (
                      <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                        Belum Dikerjakan
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">{item.description}</p>
                  {issueNote && (
                    <p className="mt-2 rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-amber-950">
                      Kendala: {issueNote}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function AreaHistoryCard({ sessions }: { sessions: ChecklistSession[] }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#0369A1]" aria-hidden="true" />
          <h2 className="text-[13.5px] font-bold text-[#0F172A]">Riwayat Sesi Terbaru Area</h2>
        </div>
        <span className="text-[11px] font-semibold text-[#64748B]">
          {sessions.length} sesi
        </span>
      </div>

      {sessions.length === 0 ? (
        <p className="mt-3 rounded-xl bg-[#F8FAFC] px-3 py-3 text-center text-[12px] text-[#64748B]">
          Belum ada riwayat sesi tercatat untuk area ini.
        </p>
      ) : (
        <div className="mt-3 divide-y divide-[#F1F5F9]">
          {sessions.slice(0, 5).map((session) => {
            const cleaner = getUserById(session.cleaner_id);
            return (
              <div key={session.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[12px] font-bold text-[#0F172A]">
                        {session.id}
                      </span>
                      <span className="text-[11px] text-[#94A3B8]">•</span>
                      <span className="truncate text-[12px] font-medium text-[#334155]">
                        {cleaner?.full_name ?? 'Petugas'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      {formatDateId(session.date)} • {session.started_at}–
                      {session.finished_at ?? '...'} WIB
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge status={session.status} />
                    {session.inspection && (
                      <RatingStars value={session.inspection.rating} size="sm" />
                    )}
                  </div>
                </div>

                {session.inspection?.note && (
                  <p className="mt-1.5 rounded-lg bg-[#F8FAFC] px-2.5 py-1.5 text-[11.5px] text-[#475569]">
                    “{session.inspection.note}”
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export default SupervisorInspectionPage;
