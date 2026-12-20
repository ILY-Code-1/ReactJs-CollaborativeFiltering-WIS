import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  Filter,
  Printer,
  RotateCcw,
  Star,
  X,
} from 'lucide-react';
import type { ChecklistSession, ShiftName } from '../../types/data';
import {
  db,
  downloadCsv,
  formatDateId,
  formatTodayLabel,
  getAreaById,
  getCategoryForArea,
  getChecklistItemsForArea,
  getInitials,
  getUserById,
  minutesSinceNow,
} from '../../data';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ProgressBar,
  SearchInput,
  SelectInput,
} from '../../components/ui';
import {
  PhotoEvidenceGrid,
  PhotoLightboxModal,
  SupervisorReviewForm,
  SupervisorReviewSummary,
  buildChecklistCsvRows,
  getAvatarTone,
  getCompactStatusMeta,
  getSessionPhotos,
  type ReviewSubmission,
} from './checklistShared';

type TabKey = 'all' | 'pending' | 'done' | 'superseded';
type SortKey = 'terbaru' | 'terlama' | 'sla_kritis';

const PAGE_SIZE = 4;
const SHIFTS: ShiftName[] = ['Pagi', 'Siang', 'Malam'];

function getInitialTab(statusParam: string | null): TabKey {
  if (statusParam === 'menunggu_inspeksi' || statusParam === 'perlu_revisi') return 'pending';
  if (statusParam === 'disetujui') return 'done';
  if (statusParam === 'superseded') return 'superseded';
  return 'all';
}

export function ChecklistReviewPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [sessions, setSessions] = useState<ChecklistSession[]>(() =>
    db.checklist_sessions.map((s) => ({ ...s })),
  );

  const [activeTab, setActiveTab] = useState<TabKey>(() =>
    getInitialTab(searchParams.get('status')),
  );
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [shiftFilter, setShiftFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortKey>('terbaru');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const initialTab = getInitialTab(searchParams.get('status'));
    if (initialTab === 'pending') {
      return (
        db.checklist_sessions.find((s) => s.status === 'menunggu_inspeksi')?.id ??
        db.checklist_sessions[0]?.id ??
        null
      );
    }
    return db.checklist_sessions[0]?.id ?? null;
  });
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Sync if URL query param changes externally
  useEffect(() => {
    const param = searchParams.get('status');
    if (param) {
      const targetTab = getInitialTab(param);
      setActiveTab(targetTab);
      setPage(1);
    }
  }, [searchParams]);

  // KPI metrics computed from local sessions state
  const kpi = useMemo(() => {
    const total = sessions.length;
    const reviewed = sessions.filter((s) => s.status === 'disetujui').length;
    const pending = sessions.filter((s) => s.status === 'menunggu_inspeksi').length;
    const critical = sessions.filter(
      (s) => s.status === 'perlu_revisi' || (s.status === 'menunggu_inspeksi' && s.sla_kritis),
    ).length;
    const pct = total > 0 ? Math.round((reviewed / total) * 100) : 0;
    return { total, reviewed, pending, critical, pct };
  }, [sessions]);

  // Tab counts
  const tabCounts = useMemo(
    () => ({
      all: sessions.length,
      pending: sessions.filter(
        (s) => s.status === 'menunggu_inspeksi' || s.status === 'perlu_revisi',
      ).length,
      done: sessions.filter((s) => s.status === 'disetujui').length,
      superseded: sessions.filter((s) => s.status === 'superseded').length,
    }),
    [sessions],
  );

  // Filtered & sorted list
  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = sessions.filter((session) => {
      if (activeTab === 'pending') {
        if (session.status !== 'menunggu_inspeksi' && session.status !== 'perlu_revisi') {
          return false;
        }
      } else if (activeTab === 'done') {
        if (session.status !== 'disetujui') return false;
      } else if (activeTab === 'superseded') {
        if (session.status !== 'superseded') return false;
      }

      const area = getAreaById(session.area_id);
      const category = getCategoryForArea(session.area_id);
      const cleaner = getUserById(session.cleaner_id);

      if (categoryFilter !== 'all' && String(area?.category_id) !== categoryFilter) {
        return false;
      }
      if (shiftFilter !== 'all' && session.shift !== shiftFilter) {
        return false;
      }

      if (q) {
        const haystack = [
          session.id,
          area?.name ?? '',
          area?.code ?? '',
          category?.name ?? '',
          cleaner?.full_name ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'sla_kritis') {
        const aCrit = a.sla_kritis || a.status === 'perlu_revisi' ? 1 : 0;
        const bCrit = b.sla_kritis || b.status === 'perlu_revisi' ? 1 : 0;
        if (bCrit !== aCrit) return bCrit - aCrit;
        const aPend = a.status === 'menunggu_inspeksi' ? 1 : 0;
        const bPend = b.status === 'menunggu_inspeksi' ? 1 : 0;
        if (bPend !== aPend) return bPend - aPend;
      }
      const keyA = `${a.date} ${a.finished_at ?? a.started_at} ${a.id}`;
      const keyB = `${b.date} ${b.finished_at ?? b.started_at} ${b.id}`;
      return sortBy === 'terlama' ? keyA.localeCompare(keyB) : keyB.localeCompare(keyA);
    });
  }, [sessions, activeTab, search, categoryFilter, shiftFilter, sortBy]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredSessions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedSessions = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredSessions.slice(start, start + PAGE_SIZE);
  }, [filteredSessions, safePage]);

  // Keep selected session valid when filtering
  const selectedSession = useMemo(
    () => sessions.find((s) => s.id === selectedId) ?? null,
    [sessions, selectedId],
  );

  const selectedArea = selectedSession ? getAreaById(selectedSession.area_id) : undefined;
  const selectedCategory = selectedSession
    ? getCategoryForArea(selectedSession.area_id)
    : undefined;
  const selectedCleaner = selectedSession ? getUserById(selectedSession.cleaner_id) : undefined;
  const selectedChecklistItems = selectedSession
    ? getChecklistItemsForArea(selectedSession.area_id)
    : [];
  const selectedPhotos = selectedSession ? getSessionPhotos(selectedSession) : [];

  const handleTabChange = (nextTab: TabKey) => {
    setActiveTab(nextTab);
    setPage(1);
    if (searchParams.has('status')) {
      const next = new URLSearchParams(searchParams);
      next.delete('status');
      setSearchParams(next, { replace: true });
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setShiftFilter('all');
    setSortBy('terbaru');
    setActiveTab('all');
    setPage(1);
    if (searchParams.has('status')) {
      setSearchParams({}, { replace: true });
    }
    showToast('Filter daftar checklist telah direset.', 'info');
  };

  const handleExportCsv = () => {
    const rows = buildChecklistCsvRows(filteredSessions);
    downloadCsv(`wis-checklist-review-${db.meta.today}.csv`, rows);
    showToast(`${filteredSessions.length} sesi checklist berhasil diekspor ke CSV.`, 'success');
  };

  const handleSubmitReview = (sessionId: string, submission: ReviewSubmission) => {
    const reviewerId = user?.id ?? 1;
    const nowTime = '14:00';

    setSessions((prev) =>
      prev.map((s) => {
        if (s.id !== sessionId) return s;
        const slaMins = Math.max(5, minutesSinceNow(s.finished_at, s.date) || 20);
        return {
          ...s,
          status: submission.decision,
          sla_kritis: submission.decision === 'perlu_revisi',
          on_time: submission.decision === 'disetujui',
          inspection: {
            supervisor_id: reviewerId,
            inspected_at: nowTime,
            rating: submission.rating,
            sla_minutes: slaMins,
            aspects: submission.aspects,
            decision: submission.decision,
            note: submission.note,
          },
        };
      }),
    );

    if (submission.decision === 'disetujui') {
      showToast(`Sesi #${sessionId} berhasil diverifikasi dan disetujui.`, 'success');
    } else {
      showToast(`Sesi #${sessionId} ditandai perlu perbaikan oleh cleaner.`, 'info');
    }
  };

  const handlePrint = () => {
    if (selectedSession) {
      showToast(`Menyiapkan tampilan cetak untuk sesi #${selectedSession.id}.`, 'info');
    }
    window.print();
  };

  const rangeStart = filteredSessions.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, filteredSessions.length);

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumb="OPERASIONAL / DATA CHECKLIST & REVIEW"
        title="Data Checklist & Review"
        description="Kelola log kepatuhan sanitasi, verifikasi foto pengerjaan, dan pantau SLA kebersihan area real-time."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-3.5 py-2 text-[12.5px] font-medium text-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <Calendar className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={1.8} aria-hidden="true" />
              <span>{formatTodayLabel()}</span>
            </div>
            <Button variant="primary" icon={Download} onClick={handleExportCsv}>
              Ekspor Data
            </Button>
          </div>
        }
      />

      <main className="flex-1 space-y-5 px-5 pb-6 sm:px-8">
        {/* Top 4 compact horizontal KPI summary cards */}
        <section
          aria-label="Ringkasan Sesi Checklist"
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4"
        >
          {/* KPI 1: Total Sesi */}
          <div className="flex items-center gap-3.5 rounded-2xl border border-[#E6EBF2] bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
              <ClipboardCheck className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11.5px] font-medium text-[#64748B]">Total Sesi Hari Ini</p>
              <p className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-[20px] font-bold tracking-[-0.02em] text-[#0F172A]">
                  {kpi.total}
                </span>
                <span className="text-[12px] font-medium text-[#475569]">Sesi tercatat</span>
              </p>
            </div>
          </div>

          {/* KPI 2: Terverifikasi */}
          <div className="flex items-center gap-3.5 rounded-2xl border border-[#E6EBF2] bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11.5px] font-medium text-[#64748B]">Terverifikasi (Reviewed)</p>
              <p className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-[20px] font-bold tracking-[-0.02em] text-[#0F172A]">
                  {kpi.reviewed}
                </span>
                <span className="text-[12px] font-medium text-emerald-700">
                  Sesi ({kpi.pct}%)
                </span>
              </p>
            </div>
          </div>

          {/* KPI 3: Menunggu Review */}
          <div className="flex items-center gap-3.5 rounded-2xl border border-[#E6EBF2] bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#D97706]">
              <span className="h-3 w-3 rounded-full bg-amber-500 ring-4 ring-amber-200/70" />
            </span>
            <div className="min-w-0">
              <p className="text-[11.5px] font-medium text-[#64748B]">Menunggu Review</p>
              <p className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-[20px] font-bold tracking-[-0.02em] text-[#0F172A]">
                  {kpi.pending}
                </span>
                <span className="text-[12px] font-medium text-amber-700">Sesi butuh aksi</span>
              </p>
            </div>
          </div>

          {/* KPI 4: Perlu Perbaikan */}
          <div className="flex items-center gap-3.5 rounded-2xl border border-[#E6EBF2] bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <AlertTriangle className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11.5px] font-medium text-[#64748B]">Perlu Perbaikan</p>
              <p className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-[20px] font-bold tracking-[-0.02em] text-[#0F172A]">
                  {kpi.critical}
                </span>
                <span className="text-[12px] font-medium text-red-600">Sesi SLA kritis</span>
              </p>
            </div>
          </div>
        </section>

        {/* Main White Card */}
        <Card className="overflow-hidden">
          {/* Tab bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF2F6] px-5 pt-2">
            <div role="tablist" className="flex gap-1 overflow-x-auto">
              {(
                [
                  { key: 'all', label: 'Semua Sesi', count: tabCounts.all },
                  { key: 'pending', label: 'Perlu Review', count: tabCounts.pending },
                  { key: 'done', label: 'Selesai', count: tabCounts.done },
                  { key: 'superseded', label: 'Superseded', count: tabCounts.superseded },
                ] as { key: TabKey; label: string; count: number }[]
              ).map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleTabChange(tab.key)}
                    className={`-mb-px inline-flex cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2.5 text-[13px] font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'border-[#1D4ED8] text-[#1D4ED8]'
                        : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none ${
                        active
                          ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="hidden items-center pb-2 text-[11.5px] font-medium text-[#64748B] sm:inline-flex">
              <span>Update otomatis: 1 menit lalu</span>
            </div>
          </div>

          {/* Filter bar */}
          <div className="flex flex-wrap items-center gap-2.5 border-b border-[#EEF2F6] bg-[#FBFCFE] px-5 py-3.5">
            <SearchInput
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari area (cth: Lobby, Toilet, Pantry) atau nama cleaner..."
              className="min-w-[240px] flex-1"
            />

            <SelectInput
              icon={Filter}
              aria-label="Filter kategori area"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-auto"
            >
              <option value="all">Semua Kategori</option>
              {db.area_categories.map((cat) => (
                <option key={cat.id} value={String(cat.id)}>
                  {cat.name}
                </option>
              ))}
            </SelectInput>

            <SelectInput
              icon={Clock}
              aria-label="Filter shift"
              value={shiftFilter}
              onChange={(e) => {
                setShiftFilter(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-auto"
            >
              <option value="all">Semua Shift</option>
              {SHIFTS.map((shift) => (
                <option key={shift} value={shift}>
                  Shift {shift}
                </option>
              ))}
            </SelectInput>

            <div className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-[12.5px] font-medium text-[#334155]">
              <Calendar className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
              <span>1–18 Nov 2026</span>
            </div>

            <Button
              size="sm"
              variant="secondary"
              icon={RotateCcw}
              onClick={handleResetFilters}
              className="h-9"
            >
              Reset
            </Button>
          </div>

          {/* Split 2-column content */}
          <div className="grid grid-cols-1 gap-5 p-5 xl:grid-cols-[minmax(0,1fr)_390px]">
            {/* LEFT: Session Cards List */}
            <div className="min-w-0 space-y-4">
              {/* List Header & Sort */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[14px] font-bold text-[#0F172A]">
                    Daftar Sesi Checklist
                  </h2>
                  <span className="text-[12px] text-[#94A3B8]">•</span>
                  <p className="text-[12px] font-medium text-[#64748B]">
                    Menampilkan {filteredSessions.length} sesi aktif
                  </p>
                </div>

                <SelectInput
                  aria-label="Urutkan sesi"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value as SortKey);
                    setPage(1);
                  }}
                >
                  <option value="terbaru">Urutkan: Terbaru</option>
                  <option value="terlama">Urutkan: Terlama</option>
                  <option value="sla_kritis">Urutkan: SLA Kritis</option>
                </SelectInput>
              </div>

              {/* Cards Grid */}
              {paginatedSessions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC]">
                  <EmptyState
                    title="Tidak ada sesi checklist ditemukan"
                    description="Coba ubah kata kunci pencarian, kategori, atau reset filter untuk melihat semua sesi."
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                  {paginatedSessions.map((session) => {
                    const isSelected = session.id === selectedId;
                    const statusMeta = getCompactStatusMeta(session);
                    const area = getAreaById(session.area_id);
                    const category = getCategoryForArea(session.area_id);
                    const cleaner = getUserById(session.cleaner_id);
                    const items = getChecklistItemsForArea(session.area_id);
                    const totalItems = Math.max(items.length, session.completed_item_ids.length, 1);
                    const doneItems = session.completed_item_ids.length;
                    const progressPct = Math.round((doneItems / totalItems) * 100);
                    const waitMinutes = minutesSinceNow(session.finished_at, session.date);
                    const photos = getSessionPhotos(session).slice(0, 2);
                    const reviewer = session.inspection
                      ? getUserById(session.inspection.supervisor_id)
                      : undefined;

                    return (
                      <article
                        key={session.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedId(session.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedId(session.id);
                          }
                        }}
                        className={`group flex cursor-pointer flex-col justify-between rounded-2xl border border-l-4 p-4 text-left transition-all ${
                          isSelected
                            ? 'border-[#93C5FD] border-l-[#2563EB] bg-[#F8FBFF] ring-2 ring-[#2563EB]/15 shadow-sm'
                            : `border-[#E6EBF2] bg-white hover:border-[#CBD5E1] hover:shadow-sm ${statusMeta.accentClass}`
                        }`}
                      >
                        <div className="space-y-3">
                          {/* Top Row: ID + Status + Right badge */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-[13px] font-bold ${
                                  isSelected ? 'text-[#1D4ED8]' : 'text-[#0F172A]'
                                }`}
                              >
                                #{session.id}
                              </span>
                              <Badge className={statusMeta.badgeClass}>
                                {statusMeta.label}
                              </Badge>
                            </div>

                            {isSelected ? (
                              <Badge className="bg-[#EFF6FF] text-[#1D4ED8] ring-[#BFDBFE]">
                                Terpilih
                              </Badge>
                            ) : session.sla_kritis ? (
                              <Badge className="bg-red-50 text-red-700 ring-red-200">
                                SLA Kritis
                              </Badge>
                            ) : session.status === 'menunggu_inspeksi' ? (
                              <Badge className="bg-amber-50 text-amber-800 ring-amber-200">
                                Antrean #{session.queue_number ?? 1}
                              </Badge>
                            ) : session.inspection?.rating === 5 ? (
                              <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">
                                ★ 5.0 Sempurna
                              </Badge>
                            ) : null}
                          </div>

                          {/* Timestamp */}
                          <p className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#64748B]">
                            <Clock className="h-3.5 w-3.5 text-[#94A3B8]" aria-hidden="true" />
                            <span>
                              {formatDateId(session.date)},{' '}
                              {session.finished_at ?? session.started_at} WIB
                            </span>
                          </p>

                          {/* Area & Category */}
                          <div>
                            <h3 className="text-[14.5px] font-bold text-[#0F172A] group-hover:text-[#1D4ED8]">
                              {area?.name ?? 'Area Tidak Dikenal'}
                            </h3>
                            <p className="mt-0.5 text-[11.5px] text-[#64748B]">
                              Kategori: <span className="font-medium text-[#334155]">{category?.name ?? '-'}</span> • Shift {session.shift}
                            </p>
                          </div>

                          {/* Cleaner Row */}
                          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F8FAFC] px-2.5 py-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10.5px] font-bold ${getAvatarTone(
                                  session.cleaner_id,
                                )}`}
                              >
                                {getInitials(cleaner?.full_name ?? 'CL')}
                              </span>
                              <span className="truncate text-[12px] font-semibold text-[#334155]">
                                {cleaner?.full_name ?? 'Cleaner'}
                              </span>
                            </div>

                            {session.on_time || session.status === 'disetujui' ? (
                              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-emerald-600">
                                <Check className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
                                Tepat Waktu
                              </span>
                            ) : session.status === 'menunggu_inspeksi' ? (
                              <span
                                className={`shrink-0 text-[11px] font-semibold ${
                                  session.sla_kritis || waitMinutes >= 60
                                    ? 'text-red-600'
                                    : 'text-[#2563EB]'
                                }`}
                              >
                                {waitMinutes} mnt lalu
                              </span>
                            ) : session.status === 'perlu_revisi' ? (
                              <span className="shrink-0 text-[11px] font-semibold text-red-600">
                                Perlu Revisi
                              </span>
                            ) : (
                              <span className="shrink-0 text-[11px] font-medium text-slate-500">
                                Digantikan
                              </span>
                            )}
                          </div>

                          {/* 2 Photo Thumbnail Previews */}
                          <div className="grid grid-cols-2 gap-2">
                            {photos.map((photo) => (
                              <div
                                key={photo.id}
                                className={`relative flex h-[74px] items-center justify-center overflow-hidden rounded-xl border border-[#E6EBF2] bg-gradient-to-br ${photo.tone}`}
                              >
                                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/80 text-[#475569]">
                                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                                </span>
                                <span className="absolute right-1.5 bottom-1.5 max-w-[calc(100%-12px)] truncate rounded-md bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                  {photo.label}
                                </span>
                              </div>
                            ))}
                          </div>

                          {/* Progress Checklist */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-[11.5px]">
                              <span className="font-medium text-[#64748B]">
                                Progress Checklist
                              </span>
                              <span
                                className={`font-semibold ${
                                  session.issues.length > 0
                                    ? 'text-amber-700'
                                    : 'text-emerald-700'
                                }`}
                              >
                                {doneItems}/{totalItems} Selesai ({progressPct}%)
                              </span>
                            </div>
                            <ProgressBar
                              value={progressPct}
                              tone={
                                session.issues.length > 0
                                  ? 'amber'
                                  : progressPct === 100
                                    ? 'green'
                                    : 'blue'
                              }
                            />
                          </div>
                        </div>

                        {/* Card Footer */}
                        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#EEF2F6] pt-3">
                          {session.inspection && session.status === 'disetujui' ? (
                            <div className="flex min-w-0 items-center gap-1.5 text-[11.5px] text-[#475569]">
                              <Star
                                className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400"
                                aria-hidden="true"
                              />
                              <span className="font-bold text-[#0F172A]">
                                {session.inspection.rating}.0
                              </span>
                              <span className="text-[#CBD5E1]">•</span>
                              <span className="truncate">
                                {reviewer?.full_name ?? 'Supervisor'}
                              </span>
                            </div>
                          ) : session.status === 'menunggu_inspeksi' ? (
                            <span
                              className={`truncate text-[11.5px] font-semibold ${
                                session.sla_kritis ? 'text-red-600' : 'text-amber-700'
                              }`}
                            >
                              {session.sla_kritis
                                ? 'Prioritas tinjauan tinggi'
                                : 'Menunggu penilaian'}
                            </span>
                          ) : session.status === 'perlu_revisi' ? (
                            <span className="truncate text-[11.5px] font-semibold text-red-600">
                              Menunggu perbaikan cleaner
                            </span>
                          ) : (
                            <span className="truncate text-[11.5px] text-[#64748B]">
                              Digantikan sesi baru
                            </span>
                          )}

                          <span
                            className={`inline-flex shrink-0 items-center gap-0.5 text-[12px] font-bold ${
                              session.status === 'menunggu_inspeksi' && session.sla_kritis
                                ? 'text-red-600'
                                : 'text-[#1D4ED8]'
                            }`}
                          >
                            {session.status === 'menunggu_inspeksi'
                              ? session.sla_kritis
                                ? 'Review Segera'
                                : 'Periksa'
                              : 'Detail'}
                            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Pagination */}
              {filteredSessions.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF2F6] pt-3.5">
                  <p className="text-[12px] font-medium text-[#64748B]">
                    Menampilkan <span className="font-semibold text-[#0F172A]">{rangeStart}–{rangeEnd}</span> dari{' '}
                    <span className="font-semibold text-[#0F172A]">{filteredSessions.length}</span> sesi
                  </p>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      aria-label="Halaman sebelumnya"
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>

                    {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPage(p)}
                        className={`inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg px-2.5 text-[12px] font-semibold transition-colors ${
                          p === safePage
                            ? 'bg-[#1D4ED8] text-white shadow-xs'
                            : 'border border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50'
                        }`}
                      >
                        {p}
                      </button>
                    ))}

                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      aria-label="Halaman berikutnya"
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT: Sticky Inline Detail Panel */}
            <aside className="xl:sticky xl:top-5 xl:self-start">
              <div className="overflow-hidden rounded-2xl border border-[#E6EBF2] bg-[#FBFCFE]">
                {!selectedSession ? (
                  <div className="p-4">
                    <EmptyState
                      title="Belum ada sesi dipilih"
                      description="Pilih salah satu kartu sesi checklist di sebelah kiri untuk melihat detail pengerjaan dan melakukan verifikasi."
                    />
                    {filteredSessions[0] && (
                      <div className="mt-2 flex justify-center pb-4">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => setSelectedId(filteredSessions[0].id)}
                        >
                          Pilih Sesi #{filteredSessions[0].id}
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-[#EEF2F6]">
                    {/* Panel Header */}
                    <div className="flex items-start justify-between gap-3 bg-white px-4 py-3.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-[14.5px] font-bold text-[#0F172A]">
                            Detail Sesi #{selectedSession.id}
                          </h2>
                          <Badge className={getCompactStatusMeta(selectedSession).badgeClass}>
                            {getCompactStatusMeta(selectedSession).upperLabel}
                          </Badge>
                        </div>
                        <p className="mt-1 text-[11.5px] text-[#64748B]">
                          Disubmit {formatDateId(selectedSession.date)},{' '}
                          {selectedSession.finished_at ?? selectedSession.started_at} WIB
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedId(null)}
                        aria-label="Tutup panel detail"
                        className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="space-y-4 p-4">
                      {/* 2x2 Info Grid Card */}
                      <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E6EBF2] bg-white p-3">
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold tracking-[0.04em] text-[#94A3B8] uppercase">
                            AREA & LOKASI
                          </p>
                          <p className="mt-0.5 truncate text-[12.5px] font-bold text-[#0F172A]">
                            {selectedArea?.name ?? '-'}
                          </p>
                          <p className="truncate text-[11px] text-[#64748B]">
                            {selectedCategory?.name ?? '-'}
                          </p>
                        </div>

                        <div className="min-w-0">
                          <p className="text-[10px] font-bold tracking-[0.04em] text-[#94A3B8] uppercase">
                            JAM OPERASIONAL
                          </p>
                          <p className="mt-0.5 text-[12.5px] font-bold text-[#0F172A]">
                            {db.settings.operational_start}–{db.settings.operational_end} WIB
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            Shift {selectedSession.shift}
                          </p>
                        </div>

                        <div className="min-w-0">
                          <p className="text-[10px] font-bold tracking-[0.04em] text-[#94A3B8] uppercase">
                            PETUGAS CLEANER
                          </p>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span
                              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9.5px] font-bold ${getAvatarTone(
                                selectedSession.cleaner_id,
                              )}`}
                            >
                              {getInitials(selectedCleaner?.full_name ?? 'CL')}
                            </span>
                            <span className="truncate text-[12px] font-semibold text-[#0F172A]">
                              {selectedCleaner?.full_name ?? '-'}
                            </span>
                          </div>
                        </div>

                        <div className="min-w-0">
                          <p className="text-[10px] font-bold tracking-[0.04em] text-[#94A3B8] uppercase">
                            WAKTU SELESAI
                          </p>
                          <p className="mt-0.5 text-[12.5px] font-bold text-[#0F172A]">
                            {selectedSession.finished_at ?? '-'} WIB
                          </p>
                          {selectedSession.on_time || selectedSession.status === 'disetujui' ? (
                            <p className="text-[11px] font-semibold text-emerald-600">
                              ✓ Tepat Waktu
                            </p>
                          ) : (
                            <p
                              className={`text-[11px] font-semibold ${
                                selectedSession.sla_kritis ? 'text-red-600' : 'text-amber-700'
                              }`}
                            >
                              {minutesSinceNow(
                                selectedSession.finished_at,
                                selectedSession.date,
                              )}{' '}
                              mnt lalu
                            </p>
                          )}
                        </div>
                      </div>

                      {/* DAFTAR TUGAS CHECKLIST */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px] font-bold tracking-[0.04em] text-[#64748B] uppercase">
                            DAFTAR TUGAS CHECKLIST
                          </p>
                          <Badge className="bg-[#EFF6FF] text-[#1D4ED8] ring-[#BFDBFE]">
                            {selectedSession.completed_item_ids.length}/
                            {selectedChecklistItems.length} Selesai
                          </Badge>
                        </div>

                        <ul className="space-y-1.5">
                          {selectedChecklistItems.map((item) => {
                            const issue = selectedSession.issues.find(
                              (i) => i.item_id === item.id,
                            );
                            const completed = selectedSession.completed_item_ids.includes(
                              item.id,
                            );

                            return (
                              <li
                                key={item.id}
                                className={`rounded-xl border px-3 py-2 ${
                                  issue
                                    ? 'border-red-200 bg-red-50/50'
                                    : 'border-[#E6EBF2] bg-white'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex min-w-0 items-center gap-2">
                                    {issue ? (
                                      <AlertTriangle
                                        className="h-4 w-4 shrink-0 text-red-500"
                                        aria-hidden="true"
                                      />
                                    ) : completed ? (
                                      <CheckCircle2
                                        className="h-4 w-4 shrink-0 text-emerald-500"
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <span className="h-4 w-4 shrink-0 rounded-full border border-slate-300" />
                                    )}
                                    <span className="truncate text-[12px] font-medium text-[#0F172A]">
                                      {item.label}
                                    </span>
                                  </div>

                                  {issue ? (
                                    <Badge className="bg-red-50 text-red-700 ring-red-200">
                                      Temuan
                                    </Badge>
                                  ) : completed ? (
                                    <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">
                                      Selesai
                                    </Badge>
                                  ) : (
                                    <Badge className="bg-slate-100 text-slate-600 ring-slate-200">
                                      Belum
                                    </Badge>
                                  )}
                                </div>
                                {issue && (
                                  <p className="mt-1 pl-6 text-[11px] text-red-700">
                                    {issue.note}
                                  </p>
                                )}
                              </li>
                            );
                          })}
                        </ul>

                        {selectedSession.cleaner_note && (
                          <div className="rounded-xl border border-[#E6EBF2] bg-white px-3 py-2 text-[11.5px] text-[#475569]">
                            <span className="font-semibold text-[#0F172A]">
                              Catatan Cleaner:{' '}
                            </span>
                            {selectedSession.cleaner_note}
                          </div>
                        )}
                      </div>

                      {/* BUKTI FOTO PENGERJAAN */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px] font-bold tracking-[0.04em] text-[#64748B] uppercase">
                            BUKTI FOTO PENGERJAAN
                          </p>
                          <span className="text-[11.5px] font-semibold text-[#475569]">
                            {selectedPhotos.length} Foto
                          </span>
                        </div>
                        <PhotoEvidenceGrid
                          photos={selectedPhotos}
                          onSelectPhoto={(idx) => setLightboxIndex(idx)}
                          compact
                        />
                      </div>

                      {/* TINJAUAN SUPERVISOR */}
                      <div className="space-y-2">
                        <p className="text-[11px] font-bold tracking-[0.04em] text-[#64748B] uppercase">
                          TINJAUAN SUPERVISOR
                        </p>

                        {selectedSession.inspection ? (
                          <SupervisorReviewSummary session={selectedSession} />
                        ) : selectedSession.status === 'menunggu_inspeksi' ? (
                          <SupervisorReviewForm
                            key={selectedSession.id}
                            session={selectedSession}
                            onSubmit={(sub) => handleSubmitReview(selectedSession.id, sub)}
                            compact
                          />
                        ) : (
                          <div className="rounded-xl border border-[#E6EBF2] bg-white p-3 text-[12px] text-[#64748B]">
                            Sesi ini berstatus{' '}
                            <span className="font-semibold text-[#0F172A]">
                              {getCompactStatusMeta(selectedSession).label}
                            </span>{' '}
                            dan tidak memerlukan tinjauan lebih lanjut.
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Bottom Action Row */}
                    <div className="flex items-center gap-2 bg-white px-4 py-3">
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={Printer}
                        onClick={handlePrint}
                        className="shrink-0"
                      >
                        Cetak
                      </Button>
                      <Link
                        to={`/dashboard/checklist/${selectedSession.id}`}
                        className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-[#1D4ED8] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(29,78,216,0.25)] transition-colors hover:bg-[#1E40AF]"
                      >
                        <span>Buka Halaman Penuh</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </aside>
          </div>
        </Card>
      </main>

      {/* Photo Lightbox Modal */}
      {selectedSession && (
        <PhotoLightboxModal
          photos={selectedPhotos}
          activeIndex={lightboxIndex}
          sessionId={selectedSession.id}
          areaName={selectedArea?.name ?? 'Area'}
          onClose={() => setLightboxIndex(null)}
          onChangeIndex={(idx) => setLightboxIndex(idx)}
        />
      )}
    </div>
  );
}

export default ChecklistReviewPage;
