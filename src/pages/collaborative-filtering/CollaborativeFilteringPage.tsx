import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  CircleDot,
  Download,
  Eye,
  Filter,
  Info,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Modal,
  ProgressBar,
  SelectInput,
  StatCard,
  tableClasses,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import {
  db,
  downloadCsv,
  getAreaById,
  getCategoryById,
  getCategoryForArea,
} from '../../data';
import type { CfAreaRecommendation } from '../../types/data';
import { runCollaborativeFiltering } from '../../utils/collaborativeFiltering';

type DayType = 'weekday' | 'weekend';

const PAGE_SIZE = 4;
const MIN_SAMPLES = 5;

function getPriorityPillClass(label: CfAreaRecommendation['priority_label']): string {
  switch (label) {
    case 'Tinggi':
      return 'bg-red-50 text-red-700 ring-red-200';
    case 'Sedang':
      return 'bg-amber-50 text-amber-800 ring-amber-200';
    case 'Rendah':
      return 'bg-emerald-50 text-emerald-700 ring-emerald-200';
    default:
      return 'bg-slate-100 text-slate-600 ring-slate-200';
  }
}

function getScoreBarTone(label: CfAreaRecommendation['priority_label']): 'red' | 'amber' | 'green' | 'blue' {
  switch (label) {
    case 'Tinggi':
      return 'red';
    case 'Sedang':
      return 'amber';
    case 'Rendah':
      return 'green';
    default:
      return 'blue';
  }
}

export function CollaborativeFilteringPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const cfConfig = db.collaborative_filtering;

  const [recommendations, setRecommendations] = useState<CfAreaRecommendation[]>(
    () => cfConfig.recommendations,
  );
  const [dayType, setDayType] = useState<DayType>('weekday');
  const [categoryId, setCategoryId] = useState<string>('all');
  const [page, setPage] = useState<number>(1);
  const [isRecalculating, setIsRecalculating] = useState<boolean>(false);
  const [lastRunLabel, setLastRunLabel] = useState<string>(cfConfig.last_run_label);
  const [selectedRec, setSelectedRec] = useState<CfAreaRecommendation | null>(null);
  const [appliedAreaIds, setAppliedAreaIds] = useState<number[]>([]);

  // Hitung kemiripan antar area memakai engine Adjusted Cosine dari utils
  const cfMatrixResult = useMemo(
    () => runCollaborativeFiltering(cfConfig),
    [cfConfig],
  );

  // Filter berdasarkan jenis hari & kategori
  const filteredRows = useMemo(() => {
    return recommendations.filter((rec) => {
      if (rec.day_type !== dayType) return false;
      if (categoryId !== 'all') {
        const area = getAreaById(rec.area_id);
        if (!area || String(area.category_id) !== categoryId) return false;
      }
      return true;
    });
  }, [recommendations, dayType, categoryId]);

  // Hitung peringkat hanya untuk baris dengan data cukup
  const rankedRows = useMemo(() => {
    let currentRank = 0;
    return filteredRows.map((rec) => {
      if (rec.data_sufficient && rec.priority_score !== null) {
        currentRank += 1;
        return { rec, rank: currentRank };
      }
      return { rec, rank: null };
    });
  }, [filteredRows]);

  const highCount = useMemo(
    () =>
      recommendations.filter(
        (rec) => rec.day_type === dayType && rec.priority_label === 'Tinggi',
      ).length,
    [recommendations, dayType],
  );

  const totalPages = Math.max(1, Math.ceil(rankedRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedRows = rankedRows.slice(startIndex, startIndex + PAGE_SIZE);
  const displayStart = rankedRows.length === 0 ? 0 : startIndex + 1;
  const displayEnd = Math.min(startIndex + PAGE_SIZE, rankedRows.length);

  const hasActiveFilter = dayType !== 'weekday' || categoryId !== 'all';

  function handleDayTypeChange(next: DayType) {
    setDayType(next);
    setPage(1);
  }

  function handleCategoryChange(next: string) {
    setCategoryId(next);
    setPage(1);
  }

  function handleResetFilter() {
    setDayType('weekday');
    setCategoryId('all');
    setPage(1);
    showToast('Filter dikembalikan ke pengaturan awal.', 'info');
  }

  function handleRecalculate() {
    if (isRecalculating) return;
    setIsRecalculating(true);
    window.setTimeout(() => {
      setLastRunLabel('18 Nov 2026, 14:05 WIB');
      setIsRecalculating(false);
      showToast(
        'Kalkulasi ulang model CF selesai. Peringkat prioritas telah diperbarui.',
        'success',
      );
    }, 600);
  }

  function handleExportCsv() {
    const header = [
      'Peringkat',
      'Kode Area',
      'Nama Area',
      'Kategori',
      'Jenis Hari',
      'Skor Aktual',
      'Skor Prediksi',
      'Skor Prioritas',
      'Label Prioritas',
      'Kecukupan Data',
      'Jumlah Sampel',
      'Catatan Rekomendasi',
    ];

    const body = rankedRows.map(({ rec, rank }) => {
      const area = getAreaById(rec.area_id);
      const category = getCategoryForArea(rec.area_id);
      return [
        rank ?? '-',
        area?.code ?? '-',
        area?.name ?? `Area #${rec.area_id}`,
        category?.name ?? '-',
        rec.day_type === 'weekday' ? 'Hari Kerja' : 'Akhir Pekan',
        rec.actual_score !== null ? rec.actual_score.toFixed(2) : '-',
        rec.predicted_score !== null ? rec.predicted_score.toFixed(2) : '-',
        rec.priority_score !== null ? rec.priority_score.toFixed(2) : '-',
        rec.priority_label,
        rec.data_sufficient ? 'Cukup' : 'Kurang',
        rec.sample_count,
        rec.recommendation_note,
      ];
    });

    downloadCsv(`hasil-collaborative-filtering-${dayType}.csv`, [header, ...body]);
    showToast('Hasil analisis Collaborative Filtering berhasil diekspor ke CSV.', 'success');
  }

  function handleApplyPriority(rec: CfAreaRecommendation) {
    if (!rec.data_sufficient) return;
    const area = getAreaById(rec.area_id);
    setAppliedAreaIds((prev) => (prev.includes(rec.area_id) ? prev : [...prev, rec.area_id]));
    setRecommendations((prev) =>
      prev.map((item) =>
        item.area_id === rec.area_id && item.day_type === rec.day_type
          ? { ...item }
          : item,
      ),
    );
    showToast(
      `Prioritas "${rec.priority_label}" berhasil diterapkan untuk ${area?.name ?? 'area terpilih'}.`,
      'success',
    );
  }

  const selectedArea = selectedRec ? getAreaById(selectedRec.area_id) : undefined;
  const selectedCategory = selectedRec ? getCategoryForArea(selectedRec.area_id) : undefined;
  const selectedMatrixInfo = selectedRec
    ? cfMatrixResult.results.find((r) => r.areaId === selectedRec.area_id)
    : undefined;
  const isSelectedApplied = selectedRec ? appliedAreaIds.includes(selectedRec.area_id) : false;

  return (
    <>
      <PageHeader
        breadcrumb="OPERASIONAL > COLLABORATIVE FILTERING"
        title="Analisis & Rekomendasi Collaborative Filtering (CF)"
        description="Prediksi tingkat urgensi kebersihan dan rekomendasi prioritas inspeksi area berbasis machine learning."
      />

      <main className="flex-1 space-y-5 px-5 pb-6 sm:px-8">
        {/* Sub-banner card */}
        <Card className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-[14.5px] font-bold text-[#0F172A]">
              Kalkulasi Prioritas Kebersihan Area
            </h2>
            <p className="mt-1 text-[12px] text-[#64748B]">
              Terakhir dijalankan: {lastRunLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="secondary" icon={Download} onClick={handleExportCsv}>
              Ekspor Hasil CF
            </Button>
          </div>
        </Card>

        {/* 4 KPI Stat cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="AREA DIANALISIS"
            value={cfConfig.total_areas}
            unit="Area"
            icon={Building2}
            tone="blue"
            footer={<span className="text-[#64748B]">Cakupan Seluruh Kategori Area</span>}
          />
          <StatCard
            label="PRIORITAS TINGGI"
            value={<span className="text-[#DC2626]">{highCount}</span>}
            unit="Area"
            icon={AlertTriangle}
            tone="red"
            footer={<span className="font-medium text-[#DC2626]">Butuh perhatian segera</span>}
          />
          <StatCard
            label="AKURASI MODEL (MAE)"
            value={cfConfig.mae.toFixed(3)}
            icon={Activity}
            tone="green"
            footer={
              <span className="inline-flex items-center gap-1 font-medium text-emerald-600">
                <Check className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" />
                Batas Optimal (&lt; {cfConfig.mae_threshold.toFixed(2)})
              </span>
            }
          />
          <StatCard
            label="COVERAGE DATA"
            value={`${cfConfig.coverage_percent}%`}
            icon={CircleDot}
            tone="blue"
            footer={
              <span className="text-[#64748B]">
                {cfConfig.covered_areas} dari {cfConfig.total_areas} Area Terpenuhi
              </span>
            }
          />
        </div>

        {/* Filter bar */}
        <Card className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-[12px] font-semibold text-[#475569]">Jenis Hari:</span>
              <SelectInput
                icon={Calendar}
                aria-label="Filter Jenis Hari"
                value={dayType}
                onChange={(e) => handleDayTypeChange(e.target.value as DayType)}
                className="min-w-[205px]"
              >
                <option value="weekday">Hari Kerja (Senin–Jumat)</option>
                <option value="weekend">Akhir Pekan (Sabtu–Minggu)</option>
              </SelectInput>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[12px] font-semibold text-[#475569]">Kategori:</span>
              <SelectInput
                icon={Filter}
                aria-label="Filter Kategori Area"
                value={categoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="min-w-[180px]"
              >
                <option value="all">Semua Kategori</option>
                {db.area_categories.map((cat) => (
                  <option key={cat.id} value={String(cat.id)}>
                    {cat.name}
                  </option>
                ))}
              </SelectInput>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRecalculate}
              disabled={isRecalculating}
              aria-label="Jalankan ulang kalkulasi CF"
              title="Jalankan ulang kalkulasi CF"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] border border-[#E2E8F0] bg-white text-[#475569] transition-colors hover:bg-slate-50 hover:text-[#0F172A] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRecalculating ? 'animate-spin text-[#2563EB]' : ''}`}
                strokeWidth={2}
                aria-hidden="true"
              />
            </button>
            <Button
              variant="ghost"
              size="sm"
              icon={RotateCcw}
              onClick={handleResetFilter}
              disabled={!hasActiveFilter}
              className="text-[#475569]"
            >
              Reset Filter
            </Button>
          </div>
        </Card>

        {/* Main Table Card */}
        <Card>
          <CardHeader
            title="Peringkat Rekomendasi Prioritas Area"
            description="Hasil evaluasi algoritma collaborative filtering terhadap histori kebersihan dan beban pengguna."
            className="pb-4"
          />

          {paginatedRows.length === 0 ? (
            <EmptyState
              title="Tidak ada data rekomendasi untuk filter ini"
              description="Coba ubah jenis hari atau pilih kategori area lainnya untuk melihat peringkat prioritas."
            />
          ) : (
            <div className={tableClasses.wrapper}>
              <table className={tableClasses.table}>
                <thead>
                  <tr>
                    <th className={tableClasses.th}>PERINGKAT</th>
                    <th className={tableClasses.th}>NAMA AREA</th>
                    <th className={tableClasses.th}>KATEGORI AREA</th>
                    <th className={tableClasses.th}>SKOR AKTUAL</th>
                    <th className={tableClasses.th}>SKOR PREDIKSI</th>
                    <th className={tableClasses.th}>SKOR PRIORITAS</th>
                    <th className={tableClasses.th}>LABEL PRIORITAS</th>
                    <th className={tableClasses.th}>KECUKUPAN DATA</th>
                    <th className={`${tableClasses.th} text-right`}>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedRows.map(({ rec, rank }) => {
                    const area = getAreaById(rec.area_id);
                    const category = area ? getCategoryById(area.category_id) : undefined;
                    const isApplied = appliedAreaIds.includes(rec.area_id);

                    return (
                      <tr key={`${rec.day_type}-${rec.area_id}`} className={tableClasses.row}>
                        {/* PERINGKAT */}
                        <td className={tableClasses.td}>
                          {rank !== null ? (
                            <span
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-[12px] font-bold ring-1 ring-inset ${
                                rank === 1
                                  ? 'bg-amber-50 text-amber-700 ring-amber-200'
                                  : 'bg-slate-100 text-slate-600 ring-slate-200'
                              }`}
                            >
                              {rank}
                            </span>
                          ) : (
                            <span className="inline-flex h-7 w-7 items-center justify-center font-mono text-[12.5px] font-medium text-[#94A3B8]">
                              -
                            </span>
                          )}
                        </td>

                        {/* NAMA AREA */}
                        <td className={tableClasses.td}>
                          <div className="flex items-center gap-2">
                            <div>
                              <p className="font-semibold text-[#0F172A]">
                                {area?.name ?? `Area #${rec.area_id}`}
                              </p>
                              <p className="mt-0.5 text-[11.5px] text-[#64748B]">
                                Kode: {area?.code ?? '-'}
                              </p>
                            </div>
                            {isApplied && (
                              <span
                                title="Prioritas sudah diterapkan"
                                className="inline-flex items-center rounded-full bg-emerald-50 p-1 text-emerald-600"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </span>
                            )}
                          </div>
                        </td>

                        {/* KATEGORI AREA */}
                        <td className={tableClasses.td}>
                          <span className="font-medium text-[#334155]">
                            {category?.name ?? '-'}
                          </span>
                        </td>

                        {/* SKOR AKTUAL */}
                        <td className={tableClasses.td}>
                          <span className="font-mono text-[12.5px] font-medium text-[#334155]">
                            {rec.actual_score !== null ? rec.actual_score.toFixed(2) : '-'}
                          </span>
                        </td>

                        {/* SKOR PREDIKSI */}
                        <td className={tableClasses.td}>
                          <span className="font-mono text-[12.5px] font-medium text-[#334155]">
                            {rec.predicted_score !== null ? rec.predicted_score.toFixed(2) : '-'}
                          </span>
                        </td>

                        {/* SKOR PRIORITAS */}
                        <td className={tableClasses.td}>
                          {rec.priority_score !== null ? (
                            <Badge className={`font-mono ${getPriorityPillClass(rec.priority_label)}`}>
                              {rec.priority_score.toFixed(2)}
                            </Badge>
                          ) : (
                            <span className="font-mono text-[12.5px] text-[#94A3B8]">-</span>
                          )}
                        </td>

                        {/* LABEL PRIORITAS */}
                        <td className={tableClasses.td}>
                          <Badge className={getPriorityPillClass(rec.priority_label)}>
                            {rec.priority_label}
                          </Badge>
                        </td>

                        {/* KECUKUPAN DATA */}
                        <td className={tableClasses.td}>
                          <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#334155] whitespace-nowrap">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                rec.data_sufficient ? 'bg-emerald-500' : 'bg-amber-500'
                              }`}
                              aria-hidden="true"
                            />
                            {rec.data_sufficient ? 'Cukup' : 'Kurang'} ({rec.sample_count} sampel)
                          </span>
                        </td>

                        {/* STATUS / AKSI */}
                        <td className={`${tableClasses.td} text-right`}>
                          {rec.priority_label === 'Tinggi' ? (
                            <Button
                              variant="danger"
                              size="sm"
                              icon={AlertCircle}
                              onClick={() => setSelectedRec(rec)}
                            >
                              Inspeksi Segera
                            </Button>
                          ) : rec.data_sufficient ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              icon={Eye}
                              onClick={() => setSelectedRec(rec)}
                            >
                              Detail
                            </Button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setSelectedRec(rec)}
                              aria-label={`Lihat alasan data belum cukup untuk ${area?.name ?? 'area'}`}
                              title="Lihat detail kecukupan data"
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] border border-[#E2E8F0] bg-white text-[#64748B] transition-colors hover:bg-slate-50 hover:text-[#0F172A]"
                            >
                              <Info className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF2F6] px-5 py-3.5">
            <p className="text-[12px] text-[#64748B]">
              Menampilkan{' '}
              <span className="font-semibold text-[#0F172A]">
                {displayStart}–{displayEnd}
              </span>{' '}
              dari <span className="font-semibold text-[#0F172A]">{cfConfig.total_areas}</span>{' '}
              area operasional terdaftar
              {rankedRows.length > 0 && (
                <span className="text-[#94A3B8]">
                  {' '}
                  ({rankedRows.length} hasil sesuai filter)
                </span>
              )}
            </p>

            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Sebelumnya
              </Button>
              {Array.from({ length: totalPages }, (_, idx) => {
                const pageNum = idx + 1;
                const isActive = pageNum === safePage;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setPage(pageNum)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-[10px] px-2.5 text-[12px] font-semibold transition-colors ${
                      isActive
                        ? 'bg-[#1D4ED8] text-white shadow-[0_1px_2px_rgba(29,78,216,0.25)]'
                        : 'border border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
              <Button
                variant="secondary"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Selanjutnya
              </Button>
            </div>
          </div>
        </Card>
      </main>

      {/* Detail / Action Modal */}
      <Modal
        isOpen={selectedRec !== null}
        onClose={() => setSelectedRec(null)}
        size="lg"
        title={
          selectedArea
            ? `Detail Analisis CF — ${selectedArea.name}`
            : 'Detail Analisis Collaborative Filtering'
        }
        description={
          selectedArea
            ? `Kode: ${selectedArea.code} • ${selectedCategory?.name ?? '-'} • ${selectedArea.building}, ${selectedArea.floor}`
            : undefined
        }
        footer={
          selectedRec && (
            <>
              <Button variant="ghost" onClick={() => setSelectedRec(null)}>
                Tutup
              </Button>
              {selectedRec.data_sufficient && (
                <Button
                  variant="secondary"
                  icon={Check}
                  disabled={isSelectedApplied}
                  onClick={() => handleApplyPriority(selectedRec)}
                >
                  {isSelectedApplied ? 'Prioritas Diterapkan' : 'Terapkan Prioritas'}
                </Button>
              )}
              {selectedArea && (
                <Button
                  variant={selectedRec.priority_label === 'Tinggi' ? 'danger' : 'primary'}
                  icon={ArrowRight}
                  onClick={() => {
                    const targetId = selectedArea.id;
                    setSelectedRec(null);
                    navigate(`/supervisor/inspection/${targetId}`);
                  }}
                >
                  Buka Inspeksi Area
                </Button>
              )}
            </>
          )
        }
      >
        {selectedRec && (
          <div className="space-y-5">
            {/* Top summary badges */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EEF2F6] bg-[#F8FAFC] px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className={getPriorityPillClass(selectedRec.priority_label)}>
                  {selectedRec.priority_label === 'Data Belum Cukup'
                    ? 'Data Belum Cukup'
                    : `Prioritas ${selectedRec.priority_label}`}
                </Badge>
                <Badge className="bg-white text-[#475569] ring-[#E2E8F0]">
                  {selectedRec.day_type === 'weekday'
                    ? 'Hari Kerja (Senin–Jumat)'
                    : 'Akhir Pekan (Sabtu–Minggu)'}
                </Badge>
                {isSelectedApplied && (
                  <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Prioritas Aktif
                  </Badge>
                )}
              </div>

              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#334155]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    selectedRec.data_sufficient ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                  aria-hidden="true"
                />
                {selectedRec.data_sufficient ? 'Data Cukup' : 'Data Kurang'} (
                {selectedRec.sample_count} sampel)
              </span>
            </div>

            {/* Score Comparison or Insufficient Data Notice */}
            {selectedRec.data_sufficient &&
            selectedRec.actual_score !== null &&
            selectedRec.predicted_score !== null &&
            selectedRec.priority_score !== null ? (
              <div className="space-y-3 rounded-xl border border-[#E6EBF2] p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13px] font-bold text-[#0F172A]">
                    Perbandingan Skor Model CF
                  </h3>
                  <span className="font-mono text-[11px] text-[#64748B]">
                    Skala urgensi 0.00 – 1.00
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[12px]">
                      <span className="font-medium text-[#475569]">Skor Aktual (Histori)</span>
                      <span className="font-mono font-semibold text-[#0F172A]">
                        {selectedRec.actual_score.toFixed(2)}
                      </span>
                    </div>
                    <ProgressBar value={selectedRec.actual_score * 100} tone="blue" />
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-[12px]">
                      <span className="font-medium text-[#475569]">
                        Skor Prediksi ({cfConfig.method})
                      </span>
                      <span className="font-mono font-semibold text-[#0F172A]">
                        {selectedRec.predicted_score.toFixed(2)}
                      </span>
                    </div>
                    <ProgressBar
                      value={selectedRec.predicted_score * 100}
                      tone={getScoreBarTone(selectedRec.priority_label)}
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-[12px]">
                      <span className="font-semibold text-[#0F172A]">
                        Skor Prioritas Gabungan
                      </span>
                      <span className="font-mono font-bold text-[#0F172A]">
                        {selectedRec.priority_score.toFixed(2)}
                      </span>
                    </div>
                    <ProgressBar
                      value={selectedRec.priority_score * 100}
                      tone={getScoreBarTone(selectedRec.priority_label)}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />
                  <div className="flex-1 space-y-2">
                    <p className="text-[13px] font-bold text-amber-900">
                      Sampel Inspeksi Belum Memenuhi Ambang Minimum
                    </p>
                    <p className="text-[12.5px] leading-relaxed text-amber-800">
                      Area ini baru memiliki{' '}
                      <span className="font-semibold">{selectedRec.sample_count} sampel</span>{' '}
                      penilaian, sedangkan model Collaborative Filtering membutuhkan minimal{' '}
                      <span className="font-semibold">{MIN_SAMPLES} sampel</span> untuk
                      menghasilkan skor prediksi yang akurat.
                    </p>
                    <div className="pt-1">
                      <div className="mb-1 flex items-center justify-between text-[11.5px] font-medium text-amber-800">
                        <span>Progres Kecukupan Sampel</span>
                        <span className="font-mono">
                          {selectedRec.sample_count} / {MIN_SAMPLES} sampel
                        </span>
                      </div>
                      <ProgressBar
                        value={(selectedRec.sample_count / MIN_SAMPLES) * 100}
                        tone="amber"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Recommendation Note */}
            <div className="rounded-xl border border-[#E6EBF2] bg-white p-4">
              <p className="text-[11.5px] font-bold tracking-[0.04em] text-[#64748B] uppercase">
                Catatan Rekomendasi
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#334155]">
                {selectedRec.recommendation_note}
              </p>
            </div>

            {/* Similar Areas from Collaborative Filtering Matrix */}
            <div className="rounded-xl border border-[#E6EBF2] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11.5px] font-bold tracking-[0.04em] text-[#64748B] uppercase">
                  Area Serupa ({cfConfig.similarity})
                </p>
                <span className="font-mono text-[11px] text-[#94A3B8]">
                  k = {cfConfig.neighbors} tetangga terdekat
                </span>
              </div>

              {selectedMatrixInfo && selectedMatrixInfo.topNeighbors.length > 0 ? (
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {selectedMatrixInfo.topNeighbors.map((neighbor) => {
                    const neighborArea = getAreaById(neighbor.areaId);
                    const neighborCat = getCategoryForArea(neighbor.areaId);
                    return (
                      <div
                        key={neighbor.areaId}
                        className="rounded-xl border border-[#EEF2F6] bg-[#F8FAFC] p-3"
                      >
                        <p className="truncate text-[12.5px] font-semibold text-[#0F172A]">
                          {neighborArea?.name ?? `Area #${neighbor.areaId}`}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#64748B]">
                          {neighborArea?.code ?? '-'} • {neighborCat?.name ?? '-'}
                        </p>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-[11px] text-[#64748B]">Kemiripan</span>
                          <span className="font-mono text-[11.5px] font-bold text-[#1D4ED8]">
                            {neighbor.similarity.toFixed(3)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-2 text-[12.5px] text-[#64748B]">
                  Area ini belum termasuk dalam matriks kemiripan aktif karena histori rating
                  lintas penilai belum mencukupi.
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

export default CollaborativeFilteringPage;
