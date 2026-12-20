import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  Printer,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { ChecklistSession } from '../../types/data';
import {
  db,
  durationMinutes,
  formatDateId,
  getAreaById,
  getCategoryForArea,
  getChecklistItemsForArea,
  getInitials,
  getSessionById,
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
  CardHeader,
  EmptyState,
  PriorityBadge,
  ProgressBar,
} from '../../components/ui';
import {
  PhotoEvidenceGrid,
  PhotoLightboxModal,
  SupervisorReviewForm,
  SupervisorReviewSummary,
  getAvatarTone,
  getCompactStatusMeta,
  getSessionPhotos,
  type ReviewSubmission,
} from './checklistShared';

export function ChecklistDetailPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [session, setSession] = useState<ChecklistSession | null>(() => {
    const found = sessionId ? getSessionById(sessionId) : undefined;
    return found ? { ...found } : null;
  });
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    const found = sessionId ? getSessionById(sessionId) : undefined;
    setSession(found ? { ...found } : null);
    setLightboxIndex(null);
  }, [sessionId]);

  if (!session) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumb="OPERASIONAL / DATA CHECKLIST & REVIEW"
          title="Sesi Tidak Ditemukan"
          description="Data sesi checklist yang Anda cari tidak tersedia atau telah dihapus."
          actions={
            <Link
              to="/dashboard/checklist"
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#E2E8F0] bg-white px-3.5 text-[12.5px] font-semibold text-[#334155] hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Kembali ke Daftar
            </Link>
          }
        />
        <main className="flex-1 px-5 pb-6 sm:px-8">
          <Card>
            <EmptyState
              title={`Sesi #${sessionId ?? '-'} tidak ditemukan`}
              description="Periksa kembali ID sesi atau buka daftar sesi checklist untuk memilih sesi aktif."
            />
          </Card>
        </main>
      </div>
    );
  }

  const area = getAreaById(session.area_id);
  const category = getCategoryForArea(session.area_id);
  const cleaner = getUserById(session.cleaner_id);
  const checklistItems = getChecklistItemsForArea(session.area_id);
  const photos = getSessionPhotos(session);
  const statusMeta = getCompactStatusMeta(session);

  const totalItems = Math.max(checklistItems.length, session.completed_item_ids.length, 1);
  const doneItems = session.completed_item_ids.length;
  const progressPct = Math.round((doneItems / totalItems) * 100);
  const duration = durationMinutes(session.started_at, session.finished_at);
  const waitMins = minutesSinceNow(session.finished_at, session.date);

  const handleSubmitReview = (submission: ReviewSubmission) => {
    const reviewerId = user?.id ?? 1;
    const slaMins = Math.max(5, waitMins || 20);
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        status: submission.decision,
        sla_kritis: submission.decision === 'perlu_revisi',
        on_time: submission.decision === 'disetujui',
        inspection: {
          supervisor_id: reviewerId,
          inspected_at: '14:00',
          rating: submission.rating,
          sla_minutes: slaMins,
          aspects: submission.aspects,
          decision: submission.decision,
          note: submission.note,
        },
      };
    });

    if (submission.decision === 'disetujui') {
      showToast(`Sesi #${session.id} berhasil diverifikasi dan disetujui.`, 'success');
    } else {
      showToast(`Sesi #${session.id} ditandai perlu perbaikan oleh cleaner.`, 'info');
    }
  };

  const handlePrint = () => {
    showToast(`Menyiapkan tampilan cetak untuk sesi #${session.id}.`, 'info');
    window.print();
  };

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumb={`OPERASIONAL / DATA CHECKLIST & REVIEW / #${session.id}`}
        title={`Detail Sesi #${session.id}`}
        description={`${area?.name ?? 'Area'} • ${category?.name ?? '-'} • ${formatDateId(session.date)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/dashboard/checklist"
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#E2E8F0] bg-white px-3.5 text-[12.5px] font-semibold text-[#334155] transition-colors hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Kembali ke Daftar
            </Link>
            <Button variant="secondary" icon={Printer} onClick={handlePrint}>
              Cetak Laporan
            </Button>
          </div>
        }
      />

      <main className="flex-1 space-y-5 px-5 pb-6 sm:px-8">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
          {/* LEFT COLUMN */}
          <div className="min-w-0 space-y-5">
            {/* Session Summary Card */}
            <Card className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EEF2F6] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[16px] font-bold text-[#0F172A]">
                      {area?.name ?? 'Area'}
                    </h2>
                    <Badge className={statusMeta.badgeClass}>{statusMeta.upperLabel}</Badge>
                    {session.sla_kritis && (
                      <Badge className="bg-red-50 text-red-700 ring-red-200">SLA Kritis</Badge>
                    )}
                    {area && <PriorityBadge priority={area.priority_label} />}
                  </div>
                  <p className="mt-1 text-[12.5px] text-[#64748B]">
                    Kode Area <span className="font-semibold text-[#334155]">{area?.code ?? '-'}</span> •{' '}
                    {area?.building ?? '-'}, {area?.floor ?? '-'} • Kategori{' '}
                    <span className="font-semibold text-[#334155]">{category?.name ?? '-'}</span>
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-[11px] font-semibold text-[#94A3B8] uppercase">
                    Waktu Submit
                  </p>
                  <p className="mt-0.5 text-[13px] font-bold text-[#0F172A]">
                    {formatDateId(session.date)}, {session.finished_at ?? session.started_at} WIB
                  </p>
                </div>
              </div>

              {/* Metadata Grid */}
              <div className="mt-4 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
                <div className="rounded-xl border border-[#EEF2F6] bg-[#FBFCFE] p-3">
                  <p className="text-[10.5px] font-bold text-[#94A3B8] uppercase">Petugas Cleaner</p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${getAvatarTone(
                        session.cleaner_id,
                      )}`}
                    >
                      {getInitials(cleaner?.full_name ?? 'CL')}
                    </span>
                    <span className="truncate text-[12.5px] font-semibold text-[#0F172A]">
                      {cleaner?.full_name ?? '-'}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-[#EEF2F6] bg-[#FBFCFE] p-3">
                  <p className="text-[10.5px] font-bold text-[#94A3B8] uppercase">Shift & Jam</p>
                  <p className="mt-1 text-[13px] font-bold text-[#0F172A]">Shift {session.shift}</p>
                  <p className="text-[11px] text-[#64748B]">
                    {db.settings.operational_start}–{db.settings.operational_end} WIB
                  </p>
                </div>

                <div className="rounded-xl border border-[#EEF2F6] bg-[#FBFCFE] p-3">
                  <p className="text-[10.5px] font-bold text-[#94A3B8] uppercase">Durasi Kerja</p>
                  <p className="mt-1 text-[13px] font-bold text-[#0F172A]">
                    {duration > 0 ? `${duration} menit` : '-'}
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    {session.started_at}–{session.finished_at ?? '...'} WIB
                  </p>
                </div>

                <div className="rounded-xl border border-[#EEF2F6] bg-[#FBFCFE] p-3">
                  <p className="text-[10.5px] font-bold text-[#94A3B8] uppercase">Status Waktu</p>
                  {session.on_time || session.status === 'disetujui' ? (
                    <>
                      <p className="mt-1 text-[13px] font-bold text-emerald-600">Tepat Waktu</p>
                      <p className="text-[11px] text-[#64748B]">Sesuai SLA operasional</p>
                    </>
                  ) : (
                    <>
                      <p
                        className={`mt-1 text-[13px] font-bold ${
                          session.sla_kritis ? 'text-red-600' : 'text-amber-700'
                        }`}
                      >
                        {waitMins} mnt lalu
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Ambang SLA {db.settings.inspection_wait_threshold_minutes} mnt
                      </p>
                    </>
                  )}
                </div>
              </div>

              {/* Overall Progress */}
              <div className="mt-4 space-y-1.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-semibold text-[#475569]">Kelengkapan Checklist</span>
                  <span className="font-bold text-[#0F172A]">
                    {doneItems}/{totalItems} Tugas Selesai ({progressPct}%)
                  </span>
                </div>
                <ProgressBar
                  value={progressPct}
                  tone={session.issues.length > 0 ? 'amber' : 'green'}
                />
              </div>

              {session.cleaner_note && (
                <div className="mt-4 rounded-xl border border-[#E6EBF2] bg-[#F8FAFC] px-3.5 py-2.5 text-[12.5px] text-[#334155]">
                  <span className="font-semibold text-[#0F172A]">Catatan Petugas Cleaner: </span>
                  {session.cleaner_note}
                </div>
              )}
            </Card>

            {/* Full Checklist Items Card */}
            <Card>
              <CardHeader
                title="Daftar Tugas Checklist"
                description={`Standar operasional kebersihan kategori ${category?.name ?? '-'}`}
                action={
                  <Badge className="bg-[#EFF6FF] text-[#1D4ED8] ring-[#BFDBFE]">
                    {doneItems}/{checklistItems.length} Selesai
                  </Badge>
                }
              />
              <div className="p-5">
                <ul className="space-y-2.5">
                  {checklistItems.map((item, idx) => {
                    const issue = session.issues.find((i) => i.item_id === item.id);
                    const completed = session.completed_item_ids.includes(item.id);

                    return (
                      <li
                        key={item.id}
                        className={`rounded-xl border p-3.5 ${
                          issue
                            ? 'border-red-200 bg-red-50/40'
                            : 'border-[#E6EBF2] bg-white'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex min-w-0 items-start gap-2.5">
                            {issue ? (
                              <AlertTriangle
                                className="mt-0.5 h-4 w-4 shrink-0 text-red-500"
                                aria-hidden="true"
                              />
                            ) : completed ? (
                              <CheckCircle2
                                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500"
                                aria-hidden="true"
                              />
                            ) : (
                              <span className="mt-0.5 h-4 w-4 shrink-0 rounded-full border border-slate-300" />
                            )}

                            <div className="min-w-0">
                              <p className="text-[13px] font-semibold text-[#0F172A]">
                                {idx + 1}. {item.label}
                              </p>
                              <p className="mt-0.5 text-[12px] text-[#64748B]">
                                {item.description}
                              </p>
                              {issue && (
                                <p className="mt-1.5 rounded-lg bg-red-100/70 px-2.5 py-1.5 text-[12px] font-medium text-red-800">
                                  Temuan: {issue.note}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {item.requires_photo && (
                              <Badge className="bg-slate-100 text-slate-600 ring-slate-200">
                                <Camera className="h-3 w-3" aria-hidden="true" />
                                Wajib Foto
                              </Badge>
                            )}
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
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </Card>

            {/* Full Photo Evidence Card */}
            <Card>
              <CardHeader
                title="Bukti Foto Pengerjaan"
                description="Klik foto untuk memperbesar dan memeriksa detail kebersihan area."
                action={
                  <Badge className="bg-slate-100 text-slate-700 ring-slate-200">
                    {photos.length} Foto Terlampir
                  </Badge>
                }
              />
              <div className="p-5">
                <PhotoEvidenceGrid
                  photos={photos}
                  onSelectPhoto={(idx) => setLightboxIndex(idx)}
                />
              </div>
            </Card>
          </div>

          {/* RIGHT COLUMN */}
          <div className="space-y-5">
            {/* Supervisor Review Card */}
            <Card>
              <CardHeader
                title="Tinjauan Supervisor"
                description={
                  session.inspection
                    ? 'Hasil verifikasi kepatuhan dan penilaian kualitas kebersihan.'
                    : 'Lakukan verifikasi hasil kerja cleaner dan berikan penilaian.'
                }
              />
              <div className="p-5">
                {session.inspection ? (
                  <SupervisorReviewSummary session={session} />
                ) : session.status === 'menunggu_inspeksi' ? (
                  <SupervisorReviewForm
                    key={session.id}
                    session={session}
                    onSubmit={handleSubmitReview}
                  />
                ) : (
                  <div className="rounded-xl border border-[#E6EBF2] bg-[#F8FAFC] p-3.5 text-[12.5px] text-[#64748B]">
                    Sesi ini berstatus{' '}
                    <span className="font-semibold text-[#0F172A]">{statusMeta.label}</span> dan
                    tidak memerlukan penilaian tambahan.
                  </div>
                )}
              </div>
            </Card>

            {/* Area & SLA Info Card */}
            {area && (
              <Card>
                <CardHeader
                  title="Informasi Area & SLA"
                  description="Detail lokasi fisik dan target sanitasi harian."
                />
                <div className="space-y-2.5 p-5 text-[12.5px]">
                  <div className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] pb-2">
                    <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                      <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Gedung / Lantai
                    </span>
                    <span className="font-semibold text-[#0F172A]">
                      {area.building}, {area.floor}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] pb-2">
                    <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      Luas Area
                    </span>
                    <span className="font-semibold text-[#0F172A]">{area.area_sqm} m²</span>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] pb-2">
                    <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                      Status Material
                    </span>
                    <span className="font-semibold text-[#0F172A]">{area.material_status}</span>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] pb-2">
                    <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      Target Sesi / Hari
                    </span>
                    <span className="font-semibold text-[#0F172A]">
                      {area.target_sessions_per_day} sesi
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] pb-2">
                    <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Scan QR Terakhir
                    </span>
                    <span className="font-semibold text-[#0F172A]">
                      {area.qr_last_scan_by} ({area.qr_last_scan_at})
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Prioritas CF
                    </span>
                    <PriorityBadge priority={area.priority_label} />
                  </div>
                </div>
              </Card>
            )}
          </div>
        </div>
      </main>

      {/* Photo Lightbox Modal */}
      <PhotoLightboxModal
        photos={photos}
        activeIndex={lightboxIndex}
        sessionId={session.id}
        areaName={area?.name ?? 'Area'}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={(idx) => setLightboxIndex(idx)}
      />
    </div>
  );
}

export default ChecklistDetailPage;
