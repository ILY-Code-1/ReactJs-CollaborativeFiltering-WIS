import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Calendar,
  CircleCheck,
  Clock3,
  LayoutGrid,
  Star,
  Upload,
} from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import {
  Badge,
  Card,
  EmptyState,
  SelectInput,
  StatCard,
  StatusBadge,
  tableClasses,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import {
  db,
  downloadCsv,
  formatDateId,
  getActiveAreas,
  getAreaById,
  getCategoryById,
  getUserById,
  minutesSinceNow,
} from '../../data';

const CHART_MAX = 40;
const CHART_TICKS = [40, 20, 0];

export function DashboardPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [categoryId, setCategoryId] = useState<number | 'all'>('all');

  const { summary, weekly_trend: trend, area_progress: areaProgress } = db.dashboard;
  const waitThreshold = db.settings.inspection_wait_threshold_minutes;

  const matchesCategory = (areaId: number) =>
    categoryId === 'all' || getAreaById(areaId)?.category_id === categoryId;

  const activeAreas = useMemo(
    () => getActiveAreas().filter((a) => categoryId === 'all' || a.category_id === categoryId),
    [categoryId],
  );

  const categoriesInUse = useMemo(
    () => new Set(activeAreas.map((a) => a.category_id)).size,
    [activeAreas],
  );

  const inspectionQueue = useMemo(
    () =>
      db.checklist_sessions
        .filter(
          (s) =>
            s.date === db.meta.today &&
            s.status === 'menunggu_inspeksi' &&
            (categoryId === 'all' || getAreaById(s.area_id)?.category_id === categoryId),
        )
        .map((s) => ({ ...s, waitMinutes: minutesSinceNow(s.finished_at, s.date) }))
        .sort((a, b) => b.waitMinutes - a.waitMinutes),
    [categoryId],
  );

  const overThreshold = inspectionQueue.filter((s) => s.waitMinutes > waitThreshold).length;
  const visibleProgress = areaProgress.filter((p) => matchesCategory(p.area_id)).slice(0, 3);

  const handleExport = () => {
    const rows: (string | number)[][] = [
      ['ID Sesi', 'Tanggal', 'Area', 'Kategori', 'Petugas', 'Mulai', 'Selesai', 'Status', 'Rating'],
      ...db.checklist_sessions
        .filter((s) => matchesCategory(s.area_id))
        .map((s) => {
          const area = getAreaById(s.area_id);
          return [
            s.id,
            s.date,
            area?.name ?? '-',
            getCategoryById(area?.category_id)?.name ?? '-',
            getUserById(s.cleaner_id)?.full_name ?? '-',
            s.started_at,
            s.finished_at ?? '-',
            s.status,
            s.inspection?.rating ?? '-',
          ];
        }),
    ];
    downloadCsv(`ringkasan-operasional-${db.meta.today}.csv`, rows);
    showToast('Data ringkasan berhasil diekspor ke CSV.');
  };

  return (
    <>
      <PageHeader
        breadcrumb="Operasional / Ringkasan"
        title="Dashboard Ringkasan Operasional"
        description="Pantau kebersihan area, progres checklist, dan kualitas layanan hari ini."
      />

      <main className="flex-1 space-y-5 px-5 pb-6 sm:px-8" aria-label="Dashboard Ringkasan Operasional">
        {/* Filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <SelectInput
              icon={Building2}
              aria-label="Filter kategori area"
              value={categoryId}
              onChange={(e) =>
                setCategoryId(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
            >
              <option value="all">Semua Kategori</option>
              {db.area_categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectInput>

            <span className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-[12.5px] font-medium text-[#334155]">
              <Calendar className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={1.8} aria-hidden="true" />
              {formatDateId(db.meta.today)} (WIB)
            </span>
          </div>

          <button
            type="button"
            onClick={handleExport}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[10px] border border-[#E2E8F0] bg-white px-3.5 text-[12.5px] font-semibold text-[#334155] transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            <Upload className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
            Ekspor Data
          </button>
        </div>

        {/* KPI cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Area Aktif"
            value={activeAreas.length}
            unit="Area"
            icon={LayoutGrid}
            footer={<span className="text-[#64748B]">{categoriesInUse} Kategori Area</span>}
          />
          <StatCard
            label="Checklist Hari Ini"
            value={summary.checklist_today}
            unit="Sesi"
            icon={CircleCheck}
            footer={
              <span className="font-semibold text-[#2563EB]">
                {summary.checklist_target_percent}% target terpenuhi
              </span>
            }
          />
          <StatCard
            label="Menunggu Inspeksi"
            value={inspectionQueue.length}
            unit="Sesi"
            icon={Clock3}
            tone="amber"
            footer={
              overThreshold > 0 ? (
                <span className="inline-flex rounded-md bg-[#FEF3C7] px-2 py-0.5 font-semibold text-[#92400E]">
                  {overThreshold} sesi &gt; {waitThreshold} menit
                </span>
              ) : (
                <span className="text-[#64748B]">Semua dalam batas waktu</span>
              )
            }
          />
          <StatCard
            label="Rata-rata Rating"
            value={summary.avg_rating.toFixed(1)}
            unit="/ 5.0"
            icon={Star}
            footer={<span className="text-[#64748B]">Dari {summary.rated_sessions} sesi dinilai</span>}
          />
        </div>

        {/* Trend + Area progress */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[14.5px] font-bold text-[#0F172A]">Tren Penyelesaian Checklist</h2>
                <p className="mt-0.5 text-[12px] text-[#64748B]">Sesi selesai dalam 7 hari terakhir</p>
              </div>
              <span className="rounded-lg bg-[#F1F5F9] px-2.5 py-1 text-[11.5px] font-medium text-[#475569]">
                {summary.trend_range_label}
              </span>
            </div>

            <div className="mt-5 flex gap-3" role="img" aria-label="Grafik batang sesi checklist selesai per hari">
              {/* Y axis */}
              <div className="flex h-[200px] flex-col justify-between pb-6 text-[11px] text-[#94A3B8]">
                {CHART_TICKS.map((t) => (
                  <span key={t} className="leading-none">
                    {t}
                  </span>
                ))}
              </div>

              <div className="relative flex-1">
                {/* Grid lines */}
                <div className="pointer-events-none absolute inset-x-0 top-0 flex h-[176px] flex-col justify-between">
                  {CHART_TICKS.map((t) => (
                    <span key={t} className="border-t border-dashed border-[#E9EEF5]" />
                  ))}
                </div>

                <div className="relative grid h-[200px] grid-cols-7 gap-2 sm:gap-4">
                  {trend.map((point, idx) => {
                    const isToday = idx === trend.length - 1;
                    const height = (point.completed / CHART_MAX) * 176;
                    return (
                      <div key={point.date} className="flex flex-col items-center">
                        <div className="flex h-[176px] w-full flex-col items-center justify-end">
                          <span
                            className={`mb-1 text-[11px] font-semibold ${isToday ? 'text-[#1D4ED8]' : 'text-[#475569]'}`}
                          >
                            {point.completed}
                          </span>
                          <div
                            className={`w-full max-w-[38px] rounded-t-[4px] transition-colors ${
                              isToday ? 'bg-[#1D4ED8]' : 'bg-[#93C5FD] hover:bg-[#60A5FA]'
                            }`}
                            style={{ height }}
                            title={`${point.label}: ${point.completed} sesi`}
                          />
                        </div>
                        <span
                          className={`mt-2 text-[11px] whitespace-nowrap ${isToday ? 'font-bold text-[#1D4ED8]' : 'text-[#64748B]'}`}
                        >
                          {point.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </Card>

          <Card className="flex flex-col p-5">
            <h2 className="text-[14.5px] font-bold text-[#0F172A]">Progres per Area</h2>
            <p className="mt-0.5 text-[12px] text-[#64748B]">
              {summary.completed_today} selesai dari {summary.checklist_today} sesi checklist
            </p>

            <ul className="mt-5 flex-1 space-y-5">
              {visibleProgress.length === 0 && (
                <li className="text-[12.5px] text-[#94A3B8]">Belum ada data progres untuk kategori ini.</li>
              )}
              {visibleProgress.map((p) => {
                const area = getAreaById(p.area_id);
                const pct = Math.round((p.done / p.target) * 100);
                return (
                  <li key={p.area_id}>
                    <div className="flex items-center justify-between gap-2 text-[12.5px]">
                      <span className="truncate font-semibold text-[#0F172A]">{area?.name}</span>
                      <span className="shrink-0 text-[#475569]">
                        {p.done} / {p.target} sesi
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#EEF2F7]">
                      <div className="h-full rounded-full bg-[#1D4ED8]" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>

            <p className="mt-5 text-[11.5px] leading-relaxed text-[#94A3B8]">
              Target harian dihitung per jam operasional ({db.settings.operational_start}–
              {db.settings.operational_end} WIB)
            </p>
          </Card>
        </div>

        {/* Inspection queue */}
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <h2 className="text-[14.5px] font-bold text-[#0F172A]">Antrean Inspeksi</h2>
              <Badge className="bg-[#FEF3C7] text-[#92400E] ring-[#FDE68A]">
                {inspectionQueue.length} sesi
              </Badge>
            </div>
            <Link
              to="/dashboard/checklist?status=menunggu_inspeksi"
              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1D4ED8] hover:underline"
            >
              Lihat semua
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {inspectionQueue.length === 0 ? (
            <EmptyState
              title="Tidak ada antrean inspeksi"
              description="Semua sesi checklist pada kategori ini sudah diinspeksi."
            />
          ) : (
            <>
              {/* Desktop table */}
              <div className={`hidden md:block ${tableClasses.wrapper}`}>
                <table className={tableClasses.table}>
                  <thead>
                    <tr>
                      <th className={tableClasses.th}>Area / Lokasi</th>
                      <th className={tableClasses.th}>Petugas</th>
                      <th className={tableClasses.th}>Selesai Pukul</th>
                      <th className={tableClasses.th}>Waktu Tunggu</th>
                      <th className={tableClasses.th}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inspectionQueue.slice(0, 3).map((s) => {
                      const area = getAreaById(s.area_id);
                      return (
                        <tr
                          key={s.id}
                          className={`${tableClasses.row} cursor-pointer`}
                          onClick={() => navigate(`/dashboard/checklist/${s.id}`)}
                        >
                          <td className={tableClasses.td}>
                            <Link
                              to={`/dashboard/checklist/${s.id}`}
                              className="font-semibold text-[#0F172A] hover:text-[#1D4ED8]"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {area?.name}
                            </Link>
                            <p className="mt-0.5 text-[11.5px] text-[#94A3B8]">
                              Kategori: {getCategoryById(area?.category_id)?.name}
                            </p>
                          </td>
                          <td className={tableClasses.td}>{getUserById(s.cleaner_id)?.full_name}</td>
                          <td className={tableClasses.td}>{s.finished_at} WIB</td>
                          <td
                            className={`${tableClasses.td} font-medium ${
                              s.waitMinutes > waitThreshold ? 'text-[#C2410C]' : 'text-[#334155]'
                            }`}
                          >
                            {s.waitMinutes} menit
                          </td>
                          <td className={tableClasses.td}>
                            <StatusBadge status={s.status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile list */}
              <ul className="divide-y divide-[#F1F5F9] border-t border-[#EEF2F6] md:hidden">
                {inspectionQueue.slice(0, 3).map((s) => {
                  const area = getAreaById(s.area_id);
                  return (
                    <li key={s.id}>
                      <Link
                        to={`/dashboard/checklist/${s.id}`}
                        className="flex items-start justify-between gap-3 px-5 py-3.5 hover:bg-[#F8FAFC]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-[#0F172A]">{area?.name}</p>
                          <p className="mt-0.5 text-[11.5px] text-[#64748B]">
                            {getUserById(s.cleaner_id)?.full_name} • Selesai {s.finished_at} WIB
                          </p>
                          <div className="mt-1.5">
                            <StatusBadge status={s.status} />
                          </div>
                        </div>
                        <span
                          className={`shrink-0 text-[12.5px] font-semibold ${
                            s.waitMinutes > waitThreshold ? 'text-[#C2410C]' : 'text-[#334155]'
                          }`}
                        >
                          {s.waitMinutes} mnt
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </Card>
      </main>
    </>
  );
}

export default DashboardPage;
