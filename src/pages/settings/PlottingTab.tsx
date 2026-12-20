import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  CalendarCheck,
  Check,
  Clock,
  ClipboardList,
  Info,
  Layers,
  Plus,
  Settings2,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type { Area, AreaCategory, CleanerPlotting, DummyUser } from '../../types/data';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Modal,
  NativeSelect,
  SelectInput,
  Toggle,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { Pagination } from './Pagination';

const PAGE_SIZE = 3;

const PERIOD_OPTIONS = [
  { value: 'November 2026', short: 'Nov 2026' },
  { value: 'Desember 2026', short: 'Des 2026' },
];

interface PlottingTabProps {
  plottings: CleanerPlotting[];
  areas: Area[];
  categories: AreaCategory[];
  users: DummyUser[];
  onAddPlotting: (plotting: CleanerPlotting) => void;
  onUpdatePlotting: (plotting: CleanerPlotting) => void;
  onDeletePlotting: (plottingId: number) => void;
}

export function PlottingTab({
  plottings,
  areas,
  categories,
  users,
  onAddPlotting,
  onUpdatePlotting,
  onDeletePlotting,
}: PlottingTabProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();

  // Filters & pagination
  const [periodFilter, setPeriodFilter] = useState<string>('November 2026');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [page, setPage] = useState(1);

  // Popup 3a: Tambah Plotting Baru
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newAreaId, setNewAreaId] = useState<number>(areas[0]?.id ?? 1);
  const [newCleanerId, setNewCleanerId] = useState<number>(
    users.find((u) => u.role === 'cleaner')?.id ?? 100,
  );
  const [newPeriod, setNewPeriod] = useState<string>('November 2026');
  const [newIsActive, setNewIsActive] = useState<boolean>(true);

  // Popup 3b: Kelola Plotting Cleaner
  const [editingPlotting, setEditingPlotting] = useState<CleanerPlotting | null>(null);
  const [editPeriod, setEditPeriod] = useState<string>('November 2026');
  const [editCleanerId, setEditCleanerId] = useState<number>(100);
  const [editIsActive, setEditIsActive] = useState<boolean>(true);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);

  const areaMap = useMemo(() => new Map(areas.map((a) => [a.id, a])), [areas]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const cleaners = useMemo(() => users.filter((u) => u.role === 'cleaner'), [users]);

  const filteredPlottings = useMemo(() => {
    return plottings.filter((p) => {
      if (periodFilter && p.period !== periodFilter) return false;
      const area = areaMap.get(p.area_id);
      if (categoryFilter !== 'all' && area && String(area.category_id) !== categoryFilter) {
        return false;
      }
      return true;
    });
  }, [plottings, periodFilter, categoryFilter, areaMap]);

  const totalPages = Math.max(1, Math.ceil(filteredPlottings.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedPlottings = filteredPlottings.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const openAddModal = () => {
    setNewAreaId(areas[0]?.id ?? 1);
    setNewCleanerId(cleaners[0]?.id ?? 100);
    setNewPeriod(periodFilter);
    setNewIsActive(true);
    setIsAddOpen(true);
  };

  const handleAddPlotting = () => {
    const area = areaMap.get(newAreaId);
    const cleaner = userMap.get(newCleanerId);
    if (!area || !cleaner) {
      showToast('Pilih area dan petugas kebersihan terlebih dahulu.', 'error');
      return;
    }
    const periodMeta = PERIOD_OPTIONS.find((p) => p.value === newPeriod) ?? PERIOD_OPTIONS[0];
    const maxId = plottings.reduce((m, p) => Math.max(m, p.id), 0);
    const created: CleanerPlotting = {
      id: maxId + 1,
      area_id: newAreaId,
      cleaner_id: newCleanerId,
      period: periodMeta.value,
      period_short: periodMeta.short,
      is_active: newIsActive,
      attendance_status: newIsActive ? 'Hadir / Aktif' : 'Nonaktif / Dijeda',
      last_inspected_label: 'Belum diinspeksi',
    };
    onAddPlotting(created);
    setPeriodFilter(periodMeta.value);
    setIsAddOpen(false);
    setPage(1);
    showToast(`Plotting ${cleaner.full_name} di ${area.name} (${periodMeta.short}) tersimpan.`);
  };

  const openEditModal = (plotting: CleanerPlotting) => {
    setEditingPlotting(plotting);
    setEditPeriod(plotting.period);
    setEditCleanerId(plotting.cleaner_id);
    setEditIsActive(plotting.is_active);
    setConfirmDelete(false);
  };

  const handleSaveEdit = () => {
    if (!editingPlotting) return;
    const area = areaMap.get(editingPlotting.area_id);
    const cleaner = userMap.get(editCleanerId);
    const periodMeta = PERIOD_OPTIONS.find((p) => p.value === editPeriod) ?? PERIOD_OPTIONS[0];
    onUpdatePlotting({
      ...editingPlotting,
      period: periodMeta.value,
      period_short: periodMeta.short,
      cleaner_id: editCleanerId,
      is_active: editIsActive,
      attendance_status: editIsActive ? 'Hadir / Aktif' : 'Nonaktif / Dijeda',
    });
    setEditingPlotting(null);
    showToast(
      `Plotting ${area?.name ?? 'area'} diperbarui ke ${cleaner?.full_name ?? 'petugas'}.`,
    );
  };

  const handleDelete = () => {
    if (!editingPlotting) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    const areaName = areaMap.get(editingPlotting.area_id)?.name ?? 'Area';
    onDeletePlotting(editingPlotting.id);
    setEditingPlotting(null);
    setConfirmDelete(false);
    showToast(`Plotting untuk ${areaName} telah dibatalkan.`, 'info');
  };

  const editingArea = editingPlotting ? areaMap.get(editingPlotting.area_id) : undefined;
  const editingCategoryName = editingArea
    ? categoryMap.get(editingArea.category_id)?.name ?? 'Area'
    : 'Area';

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Plotting Penugasan Cleaner"
          description="Penjadwalan shift harian petugas kebersihan per area dan lantai."
          action={
            <Button variant="primary" icon={Plus} onClick={openAddModal}>
              Tambah Plotting
            </Button>
          }
        />

        {/* Filter Bar */}
        <div className="mt-4 flex flex-wrap items-center gap-2.5 border-y border-[#EEF2F6] bg-[#FBFCFE] px-5 py-3">
          <SelectInput
            icon={Calendar}
            aria-label="Filter periode"
            value={periodFilter}
            onChange={(e) => {
              setPeriodFilter(e.target.value);
              setPage(1);
            }}
            className="w-full sm:w-52"
          >
            {PERIOD_OPTIONS.map((p) => (
              <option key={p.value} value={p.value}>
                Periode: {p.short}
              </option>
            ))}
          </SelectInput>

          <SelectInput
            icon={Layers}
            aria-label="Filter kategori area"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="w-full sm:w-64"
          >
            <option value="all">Kategori: Semua Kategori Area</option>
            {categories.map((cat) => (
              <option key={cat.id} value={String(cat.id)}>
                Kategori: {cat.name}
              </option>
            ))}
          </SelectInput>
        </div>

        {/* Plotting Cards */}
        <div className="space-y-3.5 p-5">
          {paginatedPlottings.length === 0 ? (
            <EmptyState
              icon={CalendarCheck}
              title="Belum ada plotting pada periode ini"
              description="Klik tombol '+ Tambah Plotting' untuk menugaskan cleaner pada area tertentu."
            />
          ) : (
            paginatedPlottings.map((plotting) => {
              const area = areaMap.get(plotting.area_id);
              const category = area ? categoryMap.get(area.category_id) : undefined;
              const cleaner = userMap.get(plotting.cleaner_id);

              return (
                <div
                  key={plotting.id}
                  className="rounded-xl border border-[#E6EBF2] bg-white p-4 transition-colors hover:border-[#CBD5E1]"
                >
                  {/* Header row */}
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
                        <h3 className="text-[14.5px] font-bold text-[#0F172A]">
                          {area?.name ?? `Area #${plotting.area_id}`}
                        </h3>
                        {category && (
                          <Badge className="bg-[#EFF6FF] text-[#1D4ED8] ring-blue-200/80">
                            Kategori: {category.name}
                          </Badge>
                        )}
                      </div>
                      <p className="pl-4.5 text-[12px] text-[#64748B]">
                        <span className="font-mono font-semibold text-[#334155]">
                          {area?.code ?? '-'}
                        </span>{' '}
                        • Luas: {area?.area_sqm ?? 0} m²
                      </p>
                    </div>

                    {plotting.is_active ? (
                      <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Aktif (Periode Berjalan)
                      </Badge>
                    ) : (
                      <Badge className="bg-slate-100 text-slate-600 ring-slate-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                        Nonaktif
                      </Badge>
                    )}
                  </div>

                  {/* Inset light-gray box */}
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-[12px] font-medium text-[#475569]">
                        Periode Penugasan:{' '}
                        <strong className="font-semibold text-[#0F172A]">{plotting.period}</strong>
                      </span>
                      <Badge className="bg-[#EFF6FF] text-[#1D4ED8] ring-blue-200/80">
                        <UserCheck className="h-3 w-3" aria-hidden="true" />
                        Petugas: {cleaner?.full_name ?? 'Belum ditentukan'}
                      </Badge>
                      <span
                        className={`inline-flex items-center gap-1.5 text-[12px] font-semibold ${
                          plotting.is_active ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            plotting.is_active ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                        />
                        {plotting.attendance_status}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => openEditModal(plotting)}
                      className="cursor-pointer text-[12.5px] font-semibold text-[#1D4ED8] hover:underline"
                    >
                      Ganti
                    </button>
                  </div>

                  {/* Footer row */}
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F5F9] pt-3">
                    <div className="inline-flex items-center gap-1.5 text-[12px] text-[#64748B]">
                      <Clock className="h-3.5 w-3.5 text-[#94A3B8]" aria-hidden="true" />
                      <span>
                        Terakhir diinspeksi:{' '}
                        <strong className="font-medium text-[#334155]">
                          {plotting.last_inspected_label}
                        </strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={ClipboardList}
                        onClick={() => navigate('/dashboard/checklist')}
                      >
                        Log Inspeksi
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        icon={Settings2}
                        onClick={() => openEditModal(plotting)}
                      >
                        Kelola Plotting
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <Pagination
          page={safePage}
          totalPages={totalPages}
          totalItems={filteredPlottings.length}
          pageSize={PAGE_SIZE}
          itemLabel="penugasan area"
          onPageChange={setPage}
        />
      </Card>

      {/* Bottom blue info box */}
      <div className="flex items-start gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/70 p-4">
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#1D4ED8]/10 text-[#1D4ED8]">
          <Info className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h3 className="text-[13px] font-bold text-[#1E3A8A]">
            Aturan Penugasan Bulanan Cleaner
          </h3>
          <p className="mt-0.5 text-[12px] leading-relaxed text-[#3B5998]">
            Setiap area yang aktif wajib memiliki minimal satu petugas kebersihan penanggung jawab
            pada periode berjalan. Perubahan petugas di tengah bulan akan langsung menyinkronkan hak
            akses scan QR checklist tanpa menghapus riwayat inspeksi sebelumnya.
          </p>
        </div>
      </div>

      {/* Popup 3a — Tambah Plotting Baru */}
      <Modal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Tambah Plotting Baru"
        description="Tetapkan petugas kebersihan penanggung jawab untuk area pada periode tertentu."
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsAddOpen(false)}>
              Batal
            </Button>
            <Button variant="primary" icon={Check} onClick={handleAddPlotting}>
              Simpan Plotting
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Pilih Area *">
            <NativeSelect
              value={newAreaId}
              onChange={(e) => setNewAreaId(Number(e.target.value))}
            >
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.code} — {area.name} ({categoryMap.get(area.category_id)?.name ?? 'Area'})
                </option>
              ))}
            </NativeSelect>
          </Field>

          <Field label="Petugas Kebersihan (Cleaner) *">
            <NativeSelect
              value={newCleanerId}
              onChange={(e) => setNewCleanerId(Number(e.target.value))}
            >
              {cleaners.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name} (@{c.username})
                </option>
              ))}
            </NativeSelect>
          </Field>

          <Field label="Periode Bulan *">
            <NativeSelect value={newPeriod} onChange={(e) => setNewPeriod(e.target.value)}>
              {PERIOD_OPTIONS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.value}
                </option>
              ))}
            </NativeSelect>
          </Field>

          <div className="rounded-xl border border-[#E6EBF2] bg-white p-3.5">
            <Toggle
              checked={newIsActive}
              onChange={setNewIsActive}
              label="Status Penugasan Aktif"
              description="Aktifkan agar petugas langsung dapat melakukan scan QR di area ini."
            />
          </div>
        </div>
      </Modal>

      {/* Popup 3b — Kelola Plotting Cleaner */}
      <Modal
        isOpen={editingPlotting !== null}
        onClose={() => {
          setEditingPlotting(null);
          setConfirmDelete(false);
        }}
        title="Kelola Plotting Cleaner"
        description="Ubah petugas penanggung jawab, periode bulan, atau status penugasan area."
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingPlotting(null)}>
              Batal
            </Button>
            <Button variant="primary" icon={Check} onClick={handleSaveEdit}>
              Simpan Plotting
            </Button>
          </>
        }
      >
        {editingPlotting && (
          <div className="space-y-4">
            {/* Area summary blue pill */}
            <div className="inline-flex w-full items-center gap-2 rounded-xl border border-blue-200/80 bg-[#EFF6FF] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#1D4ED8]">
              <CalendarCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {editingArea?.code ?? 'AR'} • {editingArea?.name ?? 'Area'} ({editingCategoryName})
              </span>
            </div>

            <Field label="Periode Bulan *">
              <NativeSelect value={editPeriod} onChange={(e) => setEditPeriod(e.target.value)}>
                {PERIOD_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.value}
                  </option>
                ))}
              </NativeSelect>
            </Field>

            <Field label="Petugas Kebersihan (Cleaner) *">
              <NativeSelect
                value={editCleanerId}
                onChange={(e) => setEditCleanerId(Number(e.target.value))}
              >
                {cleaners.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} (@{c.username})
                  </option>
                ))}
              </NativeSelect>
            </Field>

            {/* Status Penugasan: 2 radio cards side-by-side */}
            <div>
              <span className="mb-2 block text-[12.5px] font-semibold text-[#334155]">
                Status Penugasan
              </span>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setEditIsActive(true)}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                    editIsActive
                      ? 'border-[#1D4ED8] bg-[#EFF6FF]/60 ring-2 ring-[#1D4ED8]/15'
                      : 'border-[#E2E8F0] bg-white hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      editIsActive ? 'border-[#1D4ED8] bg-[#1D4ED8]' : 'border-slate-300 bg-white'
                    }`}
                  >
                    {editIsActive && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                  </span>
                  <div>
                    <p className="text-[12.5px] font-bold text-[#0F172A]">Aktif</p>
                    <p className="text-[11px] text-[#64748B]">Shift berjalan normal</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setEditIsActive(false)}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                    !editIsActive
                      ? 'border-[#1D4ED8] bg-[#EFF6FF]/60 ring-2 ring-[#1D4ED8]/15'
                      : 'border-[#E2E8F0] bg-white hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      !editIsActive ? 'border-[#1D4ED8] bg-[#1D4ED8]' : 'border-slate-300 bg-white'
                    }`}
                  >
                    {!editIsActive && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                  </span>
                  <div>
                    <p className="text-[12.5px] font-bold text-[#0F172A]">Nonaktif</p>
                    <p className="text-[11px] text-[#64748B]">Cuti / dijeda sementara</p>
                  </div>
                </button>
              </div>
            </div>

            {/* Danger box */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/70 p-3.5">
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-[12.5px] font-bold text-red-800">
                    Batalkan penugasan pada periode ini
                  </p>
                  <p className="text-[11.5px] text-red-700/85">
                    Plotting akan dihapus dari jadwal periode {editingPlotting.period}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDelete}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold transition-colors ${
                  confirmDelete
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'border border-red-300 bg-white text-red-600 hover:bg-red-50'
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {confirmDelete ? 'Konfirmasi Hapus' : 'Hapus Plotting'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
