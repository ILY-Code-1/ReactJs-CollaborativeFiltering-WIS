import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  ClipboardCheck,
  History,
  Loader2,
  LogOut,
  MessageSquareWarning,
  RotateCcw,
  Send,
  Tag,
} from 'lucide-react';
import {
  db,
  formatTodayLabel,
  getAreaById,
  getCategoryForArea,
  getChecklistItemsForArea,
  getUserById,
} from '../../data';
import type { ChecklistSession, SessionIssue, ShiftName } from '../../types/data';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ProgressBar,
  RatingStars,
  StatusBadge,
  TextArea,
} from '../../components/ui';
import {
  MobileLogoutModalHost,
  MobileSessionHeader,
  useMobileLogout,
} from '../../components/mobile/MobileSessionHeader';
import {
  PhotoCaptureSection,
  type CapturedPhoto,
} from '../../components/mobile/PhotoCaptureSection';

const DEMO_BEFORE_TONES = [
  'from-slate-200 to-sky-100',
  'from-amber-100 to-slate-200',
  'from-blue-100 to-slate-200',
];

const DEMO_AFTER_TONES = [
  'from-emerald-100 to-sky-100',
  'from-cyan-100 to-blue-100',
  'from-teal-100 to-emerald-100',
];

function getCurrentWibTime(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).formatToParts(new Date());
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '08';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour}:${minute}`;
}

export function CleanerChecklistPage() {
  const { areaId: areaIdParam } = useParams<{ areaId: string }>();
  const { user, activeAreaId, activeAreaName } = useAuth();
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
  const userProfile = useMemo(() => getUserById(user?.id), [user?.id]);
  const shiftLabel: ShiftName = userProfile?.shift ?? 'Pagi';

  // Local session history for today (initialized from centralized dummy-data.json)
  const [todaySessions, setTodaySessions] = useState<ChecklistSession[]>(() =>
    db.checklist_sessions
      .filter((s) => s.area_id === resolvedAreaId && s.date === db.meta.today)
      .sort((a, b) => (b.finished_at ?? b.started_at).localeCompare(a.finished_at ?? a.started_at)),
  );

  // Sync today's history when route areaId changes
  useEffect(() => {
    setTodaySessions(
      db.checklist_sessions
        .filter((s) => s.area_id === resolvedAreaId && s.date === db.meta.today)
        .sort((a, b) =>
          (b.finished_at ?? b.started_at).localeCompare(a.finished_at ?? a.started_at),
        ),
    );
  }, [resolvedAreaId]);

  // Checklist form states
  const [startedAt, setStartedAt] = useState<string>(() => getCurrentWibTime());
  const [beforePhotos, setBeforePhotos] = useState<CapturedPhoto[]>([]);
  const [afterPhotos, setAfterPhotos] = useState<CapturedPhoto[]>([]);
  const [checkedIds, setCheckedIds] = useState<number[]>([]);
  const [openIssueIds, setOpenIssueIds] = useState<number[]>([]);
  const [issueNotes, setIssueNotes] = useState<Record<number, string>>({});
  const [cleanerNote, setCleanerNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSession, setSubmittedSession] = useState<ChecklistSession | null>(null);

  const objectUrlsRef = useRef<Set<string>>(new Set());

  // Clean up any local object URLs on unmount
  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const minBefore = db.settings.min_photo_before;
  const minAfter = db.settings.min_photo_after;

  const isItemFlagged = (itemId: number) =>
    openIssueIds.includes(itemId) && (issueNotes[itemId]?.trim().length ?? 0) > 0;

  const handledCount = checklistItems.filter(
    (item) => checkedIds.includes(item.id) || isItemFlagged(item.id),
  ).length;

  const totalItems = checklistItems.length;
  const progressPercent = totalItems > 0 ? Math.round((handledCount / totalItems) * 100) : 0;

  const hasEnoughBeforePhotos = beforePhotos.length >= minBefore;
  const hasEnoughAfterPhotos = afterPhotos.length >= minAfter;
  const allTasksHandled = totalItems > 0 && handledCount === totalItems;
  const canSubmit = hasEnoughBeforePhotos && hasEnoughAfterPhotos && allTasksHandled && !isSubmitting;

  const missingHint = useMemo(() => {
    const missing: string[] = [];
    if (!hasEnoughBeforePhotos) {
      missing.push(`min. ${minBefore} foto sebelum`);
    }
    if (!allTasksHandled) {
      const remaining = totalItems - handledCount;
      missing.push(`${remaining} tugas belum selesai`);
    }
    if (!hasEnoughAfterPhotos) {
      missing.push(`min. ${minAfter} foto sesudah`);
    }
    return missing.length > 0 ? `Lengkapi: ${missing.join(' • ')}` : 'Semua persyaratan terpenuhi';
  }, [
    hasEnoughBeforePhotos,
    hasEnoughAfterPhotos,
    allTasksHandled,
    minBefore,
    minAfter,
    totalItems,
    handledCount,
  ]);

  const addFiles = (phase: 'before' | 'after', files: FileList) => {
    const nowTime = `${getCurrentWibTime()} WIB`;
    const newPhotos: CapturedPhoto[] = Array.from(files).map((file, index) => {
      const url = URL.createObjectURL(file);
      objectUrlsRef.current.add(url);
      return {
        id: `${phase}-${Date.now()}-${index}`,
        label: file.name.replace(/\.[^.]+$/, '') || `Foto ${phase === 'before' ? 'Sebelum' : 'Sesudah'}`,
        time: nowTime,
        url,
      };
    });

    if (phase === 'before') {
      setBeforePhotos((prev) => [...prev, ...newPhotos]);
    } else {
      setAfterPhotos((prev) => [...prev, ...newPhotos]);
    }
    showToast(
      `${newPhotos.length} foto ${phase === 'before' ? 'sebelum' : 'sesudah'} berhasil ditambahkan.`,
      'info',
    );
  };

  const addDemoPhoto = (phase: 'before' | 'after') => {
    const nowTime = `${getCurrentWibTime()} WIB`;
    const tones = phase === 'before' ? DEMO_BEFORE_TONES : DEMO_AFTER_TONES;

    if (phase === 'before') {
      const nextNum = beforePhotos.length + 1;
      const demo: CapturedPhoto = {
        id: `demo-before-${Date.now()}-${nextNum}`,
        label: `Kondisi Awal #${nextNum}`,
        time: nowTime,
        isDemo: true,
        tone: tones[(nextNum - 1) % tones.length],
      };
      setBeforePhotos((prev) => [...prev, demo]);
    } else {
      const nextNum = afterPhotos.length + 1;
      const demo: CapturedPhoto = {
        id: `demo-after-${Date.now()}-${nextNum}`,
        label: `Hasil Bersih #${nextNum}`,
        time: nowTime,
        isDemo: true,
        tone: tones[(nextNum - 1) % tones.length],
      };
      setAfterPhotos((prev) => [...prev, demo]);
    }

    showToast(
      `Simulasi foto ${phase === 'before' ? 'sebelum' : 'sesudah'} berhasil diambil.`,
      'info',
    );
  };

  const removePhoto = (phase: 'before' | 'after', id: string) => {
    const setter = phase === 'before' ? setBeforePhotos : setAfterPhotos;
    setter((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.url) {
        URL.revokeObjectURL(target.url);
        objectUrlsRef.current.delete(target.url);
      }
      return prev.filter((p) => p.id !== id);
    });
  };

  const toggleItemChecked = (itemId: number) => {
    setCheckedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  };

  const toggleIssueDrawer = (itemId: number) => {
    setOpenIssueIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  };

  const handleIssueNoteChange = (itemId: number, value: string) => {
    setIssueNotes((prev) => ({ ...prev, [itemId]: value }));
  };

  const handleSubmitChecklist = () => {
    if (!canSubmit || !area) return;

    setIsSubmitting(true);
    window.setTimeout(() => {
      const finishedAt = getCurrentWibTime();
      const issues: SessionIssue[] = openIssueIds
        .map((itemId) => ({
          item_id: itemId,
          note: (issueNotes[itemId] ?? '').trim(),
        }))
        .filter((issue) => issue.note.length > 0);

      const generatedId = `CHK-${1043 + todaySessions.length}`;
      const newSession: ChecklistSession = {
        id: generatedId,
        area_id: area.id,
        cleaner_id: user?.id ?? 101,
        date: db.meta.today,
        shift: shiftLabel,
        started_at: startedAt,
        finished_at: finishedAt,
        status: 'menunggu_inspeksi',
        completed_item_ids: checkedIds,
        issues,
        cleaner_note: cleanerNote.trim(),
        photos: {
          before: beforePhotos.length,
          after: afterPhotos.length,
        },
        inspection: null,
      };

      setTodaySessions((prev) => [newSession, ...prev]);
      setSubmittedSession(newSession);
      setIsSubmitting(false);
      showToast(`Checklist ${generatedId} berhasil dikirim untuk inspeksi.`, 'success');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 550);
  };

  const handleStartNewChecklist = () => {
    beforePhotos.forEach((p) => {
      if (p.url) {
        URL.revokeObjectURL(p.url);
        objectUrlsRef.current.delete(p.url);
      }
    });
    afterPhotos.forEach((p) => {
      if (p.url) {
        URL.revokeObjectURL(p.url);
        objectUrlsRef.current.delete(p.url);
      }
    });
    setBeforePhotos([]);
    setAfterPhotos([]);
    setCheckedIds([]);
    setOpenIssueIds([]);
    setIssueNotes({});
    setCleanerNote('');
    setStartedAt(getCurrentWibTime());
    setSubmittedSession(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!area) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <MobileSessionHeader
          fallbackAreaName={activeAreaName}
          onRequestLogout={logoutFlow.openLogoutModal}
        />
        <main className="mx-auto max-w-md px-4 py-8">
          <Card className="p-6">
            <EmptyState
              title="Area tidak ditemukan"
              description="Data area untuk kode QR ini tidak tersedia di sistem. Silakan pindai ulang stiker QR area."
            />
            <div className="mt-4 flex justify-center">
              <Button variant="primary" icon={LogOut} onClick={logoutFlow.openLogoutModal}>
                Keluar Sesi
              </Button>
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
        onRequestLogout={logoutFlow.openLogoutModal}
      />

      {submittedSession ? (
        /* -------------------------- Success Screen -------------------------- */
        <main className="mx-auto max-w-md space-y-4 px-4 pt-5 pb-10">
          <Card className="p-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/60">
              <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
            </div>

            <div className="mt-4 flex justify-center">
              <StatusBadge status="menunggu_inspeksi" withDot />
            </div>

            <h2 className="mt-3 text-[18px] font-bold tracking-[-0.015em] text-[#0F172A]">
              Checklist Berhasil Dikirim
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#64748B]">
              Laporan kebersihan untuk <strong className="text-[#0F172A]">{area.name}</strong>{' '}
              telah masuk ke antrean inspeksi Supervisor.
            </p>

            {/* Session Summary Box */}
            <div className="mt-5 rounded-xl border border-[#E6EBF2] bg-[#F8FAFC] p-4 text-left">
              <div className="flex items-center justify-between border-b border-[#E6EBF2] pb-2.5">
                <span className="text-[11.5px] font-medium text-[#64748B]">ID Sesi Checklist</span>
                <span className="font-mono text-[13px] font-bold text-[#1D4ED8]">
                  {submittedSession.id}
                </span>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-3 text-[12px]">
                <div>
                  <dt className="text-[11px] text-[#64748B]">Waktu Pengerjaan</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F172A]">
                    {submittedSession.started_at}–{submittedSession.finished_at} WIB
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#64748B]">Shift & Tanggal</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F172A]">
                    Shift {submittedSession.shift}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#64748B]">Tugas Selesai</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F172A]">
                    {submittedSession.completed_item_ids.length}/{totalItems} tugas
                    {submittedSession.issues.length > 0 && (
                      <span className="ml-1 text-amber-700">
                        ({submittedSession.issues.length} kendala)
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#64748B]">Bukti Foto</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F172A]">
                    {submittedSession.photos.before} sebelum • {submittedSession.photos.after}{' '}
                    sesudah
                  </dd>
                </div>
              </dl>

              {submittedSession.cleaner_note && (
                <div className="mt-3 border-t border-[#E6EBF2] pt-2.5">
                  <p className="text-[11px] font-medium text-[#64748B]">Catatan Petugas</p>
                  <p className="mt-0.5 text-[12px] text-[#334155]">
                    {submittedSession.cleaner_note}
                  </p>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="mt-5 flex flex-col gap-2.5">
              <Button
                variant="primary"
                icon={RotateCcw}
                onClick={handleStartNewChecklist}
                className="h-11 w-full rounded-xl text-[13px]"
              >
                Mulai Checklist Baru
              </Button>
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

          {/* Compact Today History */}
          <TodayHistoryCard sessions={todaySessions} />
        </main>
      ) : (
        /* -------------------------- Active Checklist Form -------------------------- */
        <>
          <main className="mx-auto max-w-md space-y-4 px-4 pt-4 pb-32">
            {/* High Priority Banner */}
            {area.priority_label === 'Tinggi' && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-[12px] font-bold text-red-900">
                    Area Prioritas Tinggi — Perhatian Ekstra
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-red-800/90">
                    Pastikan seluruh titik sanitasi dan standar disinfeksi terpenuhi maksimal (
                    {area.priority_updated_at}).
                  </p>
                </div>
              </div>
            )}

            {/* Shift Info Card */}
            <Card className="p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-[#0369A1]">
                    <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-[13.5px] font-bold text-[#0F172A]">
                      Informasi Sesi & Shift
                    </h2>
                    <p className="text-[11px] text-[#64748B]">
                      {category?.name ?? 'Kategori Area'} • Luas {area.area_sqm} m²
                    </p>
                  </div>
                </div>
                <Badge className="bg-sky-50 text-[#0369A1] ring-sky-200">
                  Shift {shiftLabel}
                </Badge>
              </div>

              <div className="mt-3.5 grid grid-cols-2 gap-2.5 rounded-xl bg-[#F8FAFC] p-3">
                <div className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[10.5px] text-[#64748B]">Tanggal</p>
                    <p className="truncate text-[12px] font-semibold text-[#0F172A]">
                      {formatTodayLabel()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[10.5px] text-[#64748B]">Jam Mulai</p>
                    <p className="truncate text-[12px] font-semibold text-[#0F172A]">
                      {startedAt} WIB
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Tag className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[10.5px] text-[#64748B]">Kode Area</p>
                    <p className="truncate font-mono text-[12px] font-semibold text-[#0F172A]">
                      {area.code}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2
                    className="h-3.5 w-3.5 shrink-0 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-[10.5px] text-[#64748B]">Status Material</p>
                    <p className="truncate text-[12px] font-semibold text-[#0F172A]">
                      {area.material_status}
                    </p>
                  </div>
                </div>
              </div>
            </Card>

            {/* Section: Foto Sebelum Pengerjaan */}
            <PhotoCaptureSection
              title="Foto Sebelum Pengerjaan"
              description={`Ambil minimal ${minBefore} foto kondisi awal area sebelum mulai membersihkan.`}
              phase="before"
              minCount={minBefore}
              photos={beforePhotos}
              onAddFiles={(files) => addFiles('before', files)}
              onAddDemo={() => addDemoPhoto('before')}
              onRemove={(id) => removePhoto('before', id)}
            />

            {/* Section: Daftar Tugas Checklist */}
            <Card className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[14px] font-bold text-[#0F172A]">
                    Daftar Tugas Checklist
                  </h2>
                  <p className="mt-0.5 text-[11.5px] text-[#64748B]">
                    Ketuk setiap tugas yang sudah diselesaikan atau laporkan kendala lapangan.
                  </p>
                </div>
                <Badge
                  className={
                    allTasksHandled
                      ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                      : 'bg-[#EFF6FF] text-[#1D4ED8] ring-blue-200'
                  }
                >
                  {handledCount}/{totalItems}
                </Badge>
              </div>

              <div className="mt-3 space-y-2.5">
                {checklistItems.map((item) => {
                  const isChecked = checkedIds.includes(item.id);
                  const isIssueOpen = openIssueIds.includes(item.id);
                  const hasIssueNote = (issueNotes[item.id]?.trim().length ?? 0) > 0;

                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border transition-colors ${
                        isChecked
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : isIssueOpen && hasIssueNote
                            ? 'border-amber-200 bg-amber-50/40'
                            : 'border-[#E6EBF2] bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-3 p-3.5">
                        {/* Large tap-friendly checkbox */}
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isChecked}
                          aria-label={item.label}
                          onClick={() => toggleItemChecked(item.id)}
                          className={`mt-0.5 inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                            isChecked
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 bg-white text-transparent hover:border-[#1D4ED8]'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                        </button>

                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => toggleItemChecked(item.id)}
                            className="w-full cursor-pointer text-left"
                          >
                            <p
                              className={`text-[13px] font-semibold leading-snug ${
                                isChecked ? 'text-emerald-950' : 'text-[#0F172A]'
                              }`}
                            >
                              {item.label}
                            </p>
                            <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#64748B]">
                              {item.description}
                            </p>
                          </button>

                          <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            {item.requires_photo && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-2 py-0.5 text-[10.5px] font-semibold text-[#0369A1] ring-1 ring-inset ring-sky-200">
                                <Camera className="h-3 w-3" aria-hidden="true" />
                                Wajib Foto
                              </span>
                            )}

                            {isIssueOpen && hasIssueNote && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800">
                                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                Kendala Dilaporkan
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => toggleIssueDrawer(item.id)}
                              className={`ml-auto inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                                isIssueOpen
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A]'
                              }`}
                            >
                              <MessageSquareWarning className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isIssueOpen ? 'Tutup Kendala' : 'Laporkan Kendala'}</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {isIssueOpen && (
                        <div className="border-t border-amber-200/70 bg-amber-50/50 px-3.5 py-3">
                          <label className="block">
                            <span className="mb-1 block text-[11px] font-semibold text-amber-900">
                              Detail Kendala Lapangan
                            </span>
                            <TextArea
                              rows={2}
                              value={issueNotes[item.id] ?? ''}
                              onChange={(e) => handleIssueNoteChange(item.id, e.target.value)}
                              placeholder="Contoh: Dispenser sabun rusak, stok tisu habis, atau saluran mampet..."
                              className="min-h-[68px] border-amber-200 bg-white !text-[12.5px]"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Section: Foto Sesudah Pengerjaan */}
            <PhotoCaptureSection
              title="Foto Sesudah Pengerjaan"
              description={`Ambil minimal ${minAfter} foto hasil akhir kebersihan area sebagai bukti penyelesaian.`}
              phase="after"
              minCount={minAfter}
              photos={afterPhotos}
              onAddFiles={(files) => addFiles('after', files)}
              onAddDemo={() => addDemoPhoto('after')}
              onRemove={(id) => removePhoto('after', id)}
            />

            {/* Section: Catatan Tambahan */}
            <Card className="p-4">
              <label className="block">
                <span className="block text-[14px] font-bold text-[#0F172A]">
                  Catatan Tambahan
                </span>
                <span className="mt-0.5 mb-2.5 block text-[11.5px] text-[#64748B]">
                  Opsional — sampaikan informasi stok bahan pembersih atau kondisi khusus area.
                </span>
                <TextArea
                  rows={3}
                  value={cleanerNote}
                  onChange={(e) => setCleanerNote(e.target.value)}
                  placeholder="Tulis catatan tambahan untuk Supervisor..."
                  className="min-h-[80px]"
                />
              </label>
            </Card>

            {/* Compact Riwayat Hari Ini */}
            <TodayHistoryCard sessions={todaySessions} />
          </main>

          {/* -------------------------- Sticky Bottom Bar -------------------------- */}
          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E6EBF2] bg-white/95 backdrop-blur-md">
            <div className="mx-auto max-w-md px-4 py-3">
              <div className="mb-2 flex items-center justify-between gap-2 text-[11.5px]">
                <span className="font-bold text-[#0F172A]">
                  {handledCount}/{totalItems} tugas selesai
                </span>
                <span
                  className={`truncate font-medium ${
                    canSubmit ? 'text-emerald-700' : 'text-[#64748B]'
                  }`}
                >
                  {missingHint}
                </span>
              </div>
              <ProgressBar
                value={progressPercent}
                tone={canSubmit ? 'green' : 'blue'}
              />

              <button
                type="button"
                disabled={!canSubmit}
                onClick={handleSubmitChecklist}
                className="mt-2.5 inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-[13.5px] font-semibold text-white shadow-[0_2px_8px_rgba(29,78,216,0.28)] transition-colors hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Mengirim Checklist...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>Kirim Checklist</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </>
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

function TodayHistoryCard({ sessions }: { sessions: ChecklistSession[] }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#0369A1]" aria-hidden="true" />
          <h2 className="text-[13.5px] font-bold text-[#0F172A]">Riwayat Hari Ini</h2>
        </div>
        <span className="text-[11px] font-semibold text-[#64748B]">
          {sessions.length} sesi
        </span>
      </div>

      {sessions.length === 0 ? (
        <p className="mt-3 rounded-xl bg-[#F8FAFC] px-3 py-3 text-center text-[12px] text-[#64748B]">
          Belum ada riwayat checklist hari ini untuk area ini.
        </p>
      ) : (
        <div className="mt-3 divide-y divide-[#F1F5F9]">
          {sessions.map((session) => {
            const cleaner = getUserById(session.cleaner_id);
            return (
              <div
                key={session.id}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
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
                    {session.started_at}–{session.finished_at ?? '...'} WIB • Shift{' '}
                    {session.shift}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1">
                  <StatusBadge status={session.status} />
                  {session.inspection && (
                    <RatingStars value={session.inspection.rating} size="sm" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export default CleanerChecklistPage;
