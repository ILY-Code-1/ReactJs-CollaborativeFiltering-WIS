import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  Eye,
  FolderCog,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { Area, AreaCategory, MasterMaterial } from '../../types/data';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Modal,
  NativeSelect,
  SearchInput,
  TextInput,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { Pagination } from './Pagination';

const PAGE_SIZE = 4;

interface MasterAreaTabProps {
  areas: Area[];
  categories: AreaCategory[];
  materials: MasterMaterial[];
  onSaveCategories: (categories: AreaCategory[]) => void;
  onSaveMaterials: (materials: MasterMaterial[]) => void;
  onAddArea: (area: Area) => void;
  onUpdateArea: (area: Area) => void;
  onDeleteArea: (areaId: number) => void;
}

function getMaterialStatusBadge(status: Area['material_status']) {
  if (status === 'Standar Lengkap') {
    return (
      <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Standar Lengkap
      </Badge>
    );
  }
  return (
    <Badge className="bg-amber-50 text-amber-800 ring-amber-200">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
      {status}
    </Badge>
  );
}

export function MasterAreaTab({
  areas,
  categories,
  materials,
  onSaveCategories,
  onSaveMaterials,
  onAddArea,
  onUpdateArea,
  onDeleteArea,
}: MasterAreaTabProps) {
  const { showToast } = useToast();

  // Filters & pagination
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'all'>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // Popup 2a: Kelola Kategori Area
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [draftCategories, setDraftCategories] = useState<AreaCategory[]>([]);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCatId, setEditingCatId] = useState<number | null>(null);
  const [editingCatName, setEditingCatName] = useState('');

  // Popup 2b: Kelola Master Material
  const [isMaterialModalOpen, setIsMaterialModalOpen] = useState(false);
  const [draftMaterials, setDraftMaterials] = useState<MasterMaterial[]>([]);
  const [newMaterialName, setNewMaterialName] = useState('');
  const [editingMatId, setEditingMatId] = useState<number | null>(null);
  const [editingMatName, setEditingMatName] = useState('');

  // Popup 2c: Detail & Pengaturan Area
  const [editingArea, setEditingArea] = useState<Area | null>(null);
  const [editAreaName, setEditAreaName] = useState('');
  const [editAreaCategoryId, setEditAreaCategoryId] = useState<number>(1);
  const [editAreaMaterialIds, setEditAreaMaterialIds] = useState<number[]>([]);
  const [confirmDeleteArea, setConfirmDeleteArea] = useState(false);

  // Popup 2d: Tambah Area Baru
  const [isAddAreaOpen, setIsAddAreaOpen] = useState(false);
  const [newAreaName, setNewAreaName] = useState('');
  const [newAreaCategoryId, setNewAreaCategoryId] = useState<number>(categories[0]?.id ?? 1);
  const [newAreaMaterialIds, setNewAreaMaterialIds] = useState<number[]>([]);

  const materialMap = useMemo(() => new Map(materials.map((m) => [m.id, m])), [materials]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<number, number>();
    areas.forEach((a) => counts.set(a.category_id, (counts.get(a.category_id) ?? 0) + 1));
    return counts;
  }, [areas]);

  const filteredAreas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return areas.filter((a) => {
      if (selectedCategoryId !== 'all' && a.category_id !== selectedCategoryId) return false;
      if (q) {
        const matchName = a.name.toLowerCase().includes(q);
        const matchCode = a.code.toLowerCase().includes(q);
        if (!matchName && !matchCode) return false;
      }
      return true;
    });
  }, [areas, selectedCategoryId, search]);

  const totalPages = Math.max(1, Math.ceil(filteredAreas.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedAreas = filteredAreas.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  /* ----------------------- Popup 2a: Kelola Kategori ----------------------- */

  const openCategoryModal = () => {
    setDraftCategories(categories.map((c) => ({ ...c })));
    setNewCategoryName('');
    setEditingCatId(null);
    setEditingCatName('');
    setIsCategoryModalOpen(true);
  };

  const handleAddDraftCategory = () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    const maxId = draftCategories.reduce((m, c) => Math.max(m, c.id), 0);
    setDraftCategories((prev) => [
      ...prev,
      {
        id: maxId + 1,
        name: trimmed,
        description: `Kategori area ${trimmed}.`,
        color: '#2563EB',
      },
    ]);
    setNewCategoryName('');
  };

  const handleSaveInlineCategory = (id: number) => {
    const trimmed = editingCatName.trim();
    if (!trimmed) return;
    setDraftCategories((prev) =>
      prev.map((c) => (c.id === id ? { ...c, name: trimmed } : c)),
    );
    setEditingCatId(null);
    setEditingCatName('');
  };

  const handleDeleteDraftCategory = (id: number) => {
    setDraftCategories((prev) => prev.filter((c) => c.id !== id));
  };

  const handleCommitCategories = () => {
    onSaveCategories(draftCategories);
    setIsCategoryModalOpen(false);
    showToast('Daftar kategori area berhasil diperbarui.');
  };

  /* ----------------------- Popup 2b: Kelola Material ----------------------- */

  const openMaterialModal = () => {
    setDraftMaterials(materials.map((m) => ({ ...m })));
    setNewMaterialName('');
    setEditingMatId(null);
    setEditingMatName('');
    setIsMaterialModalOpen(true);
  };

  const handleAddDraftMaterial = () => {
    const trimmed = newMaterialName.trim();
    if (!trimmed) return;
    const maxId = draftMaterials.reduce((m, item) => Math.max(m, item.id), 0);
    setDraftMaterials((prev) => [{ id: maxId + 1, name: trimmed, icon: 'sparkles' }, ...prev]);
    setNewMaterialName('');
  };

  const handleSaveInlineMaterial = (id: number) => {
    const trimmed = editingMatName.trim();
    if (!trimmed) return;
    setDraftMaterials((prev) =>
      prev.map((m) => (m.id === id ? { ...m, name: trimmed } : m)),
    );
    setEditingMatId(null);
    setEditingMatName('');
  };

  const handleDeleteDraftMaterial = (id: number) => {
    setDraftMaterials((prev) => prev.filter((m) => m.id !== id));
  };

  const handleCommitMaterials = () => {
    onSaveMaterials(draftMaterials);
    setIsMaterialModalOpen(false);
    showToast('Daftar master material berhasil diperbarui.');
  };

  /* -------------------- Popup 2c: Detail & Pengaturan Area ----------------- */

  const openEditAreaModal = (area: Area) => {
    setEditingArea(area);
    setEditAreaName(area.name);
    setEditAreaCategoryId(area.category_id);
    setEditAreaMaterialIds([...area.material_ids]);
    setConfirmDeleteArea(false);
  };

  const handleSaveAreaEdit = () => {
    if (!editingArea) return;
    const trimmed = editAreaName.trim();
    if (!trimmed) {
      showToast('Nama area wajib diisi.', 'error');
      return;
    }
    onUpdateArea({
      ...editingArea,
      name: trimmed,
      category_id: editAreaCategoryId,
      material_ids: editAreaMaterialIds,
    });
    showToast(`Pengaturan area ${trimmed} berhasil disimpan.`);
    setEditingArea(null);
  };

  const handleDeleteArea = () => {
    if (!editingArea) return;
    if (!confirmDeleteArea) {
      setConfirmDeleteArea(true);
      return;
    }
    const name = editingArea.name;
    onDeleteArea(editingArea.id);
    setEditingArea(null);
    setConfirmDeleteArea(false);
    showToast(`Area ${name} telah dihapus permanen.`, 'info');
  };

  /* ------------------------ Popup 2d: Tambah Area Baru --------------------- */

  const openAddAreaModal = () => {
    setNewAreaName('');
    setNewAreaCategoryId(categories[0]?.id ?? 1);
    setNewAreaMaterialIds([]);
    setIsAddAreaOpen(true);
  };

  const handleCreateArea = () => {
    const trimmed = newAreaName.trim();
    if (!trimmed) {
      showToast('Nama area wajib diisi.', 'error');
      return;
    }
    const maxId = areas.reduce((m, a) => Math.max(m, a.id), 0);
    const nextNum = String(areas.length + 1).padStart(3, '0');
    const hexPart = Math.random().toString(16).slice(2, 10);
    const created: Area = {
      id: maxId + 1,
      code: `AR-${nextNum}`,
      name: trimmed,
      category_id: newAreaCategoryId,
      building: 'GEDUNG A',
      floor: 'LANTAI 1',
      area_sqm: 50,
      qr_token: `qr_${hexPart}`,
      qr_expires_at: '2026-12-31',
      qr_expires_label: '31 Des 2026',
      qr_token_status: 'aktif',
      qr_sha256: `${hexPart.slice(0, 4).toUpperCase()}...${hexPart.slice(4, 8).toUpperCase()}`,
      qr_last_scan_by: 'Belum ada scan',
      qr_last_scan_at: '-',
      priority_label: 'Sedang',
      priority_updated_at: 'Baru ditambahkan',
      material_status: 'Standar Lengkap',
      material_ids: newAreaMaterialIds,
      target_sessions_per_day: 6,
      is_active: true,
    };
    onAddArea(created);
    setIsAddAreaOpen(false);
    setPage(1);
    showToast(`Area baru "${trimmed}" (${created.code}) berhasil ditambahkan.`);
  };

  return (
    <>
      <Card>
        <CardHeader
          title="Daftar Master Area"
          description="Konfigurasi spesifikasi material, frekuensi pembersihan, dan penanggung jawab per area."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" icon={FolderCog} onClick={openCategoryModal}>
                Kelola Kategori
              </Button>
              <Button variant="secondary" icon={Plus} onClick={openMaterialModal}>
                Tambah Material
              </Button>
              <Button variant="primary" icon={Plus} onClick={openAddAreaModal}>
                Tambah Area
              </Button>
            </div>
          }
        />

        {/* Category Filter Pill Bar + Search */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-[#EEF2F6] bg-[#FBFCFE] px-5 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSelectedCategoryId('all');
                setPage(1);
              }}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                selectedCategoryId === 'all'
                  ? 'bg-[#1D4ED8] text-white shadow-[0_1px_2px_rgba(29,78,216,0.25)]'
                  : 'border border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50'
              }`}
            >
              Semua Kategori ({areas.length})
            </button>
            {categories.map((cat) => {
              const active = selectedCategoryId === cat.id;
              const count = categoryCounts.get(cat.id) ?? 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategoryId(cat.id);
                    setPage(1);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#1D4ED8] text-white shadow-[0_1px_2px_rgba(29,78,216,0.25)]'
                      : 'border border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50'
                  }`}
                >
                  {cat.name} ({count})
                </button>
              );
            })}
          </div>

          <SearchInput
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama area / kode..."
            className="w-full sm:w-60"
          />
        </div>

        {/* List of Area Cards */}
        <div className="space-y-3.5 p-5">
          {paginatedAreas.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="Area tidak ditemukan"
              description="Ubah filter kategori atau kata kunci pencarian untuk melihat daftar area."
            />
          ) : (
            paginatedAreas.map((area) => {
              const catName = categoryMap.get(area.category_id)?.name ?? 'Tanpa Kategori';
              const attachedMaterials = area.material_ids
                .map((id) => materialMap.get(id))
                .filter((m): m is MasterMaterial => Boolean(m));

              return (
                <div
                  key={area.id}
                  className="rounded-xl border border-[#E6EBF2] bg-white p-4 transition-colors hover:border-[#CBD5E1]"
                >
                  {/* Top row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center rounded-md bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[11.5px] font-bold text-[#1D4ED8] ring-1 ring-blue-200/80 ring-inset">
                        {area.code}
                      </span>
                      <h3 className="text-[14.5px] font-bold text-[#0F172A]">{area.name}</h3>
                      <span className="text-[11.5px] font-medium text-[#64748B]">
                        • {catName}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {getMaterialStatusBadge(area.material_status)}
                    </div>
                  </div>

                  {/* Gray inset panel */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-[10.5px] font-bold tracking-[0.04em] text-[#64748B] uppercase">
                        SPESIFIKASI MATERIAL TERPASANG:
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {attachedMaterials.length === 0 ? (
                          <span className="text-[12px] text-[#94A3B8]">
                            Belum ada material terpasang
                          </span>
                        ) : (
                          attachedMaterials.map((mat) => (
                            <span
                              key={mat.id}
                              className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#334155]"
                            >
                              {mat.name}
                            </span>
                          ))
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openEditAreaModal(area)}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#EFF6FF] px-3 py-1.5 text-[12px] font-semibold text-[#1D4ED8] transition-colors hover:bg-blue-100"
                    >
                      <Eye className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                      View
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <Pagination
          page={safePage}
          totalPages={totalPages}
          totalItems={filteredAreas.length}
          pageSize={PAGE_SIZE}
          itemLabel="master area"
          onPageChange={setPage}
        />
      </Card>

      {/* Popup 2a — Kelola Kategori Area */}
      <Modal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        title="Kelola Kategori Area"
        description="Tambah, ubah, atau hapus kategori pengelompokan area gedung."
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsCategoryModalOpen(false)}>
              Batal
            </Button>
            <Button variant="primary" icon={Check} onClick={handleCommitCategories}>
              Simpan Perubahan
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-[11px] font-bold tracking-[0.04em] text-[#64748B] uppercase">
              TAMBAH KATEGORI BARU
            </p>
            <div className="flex gap-2">
              <TextInput
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddDraftCategory();
                  }
                }}
                placeholder="Nama kategori baru (cth: Area Parkir VIP)..."
                className="flex-1"
              />
              <Button variant="primary" icon={Plus} onClick={handleAddDraftCategory}>
                Tambah
              </Button>
            </div>
          </div>

          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <p className="text-[11px] font-bold tracking-[0.04em] text-[#64748B] uppercase">
                KATEGORI AREA TERDAFTAR
              </p>
              <Badge className="bg-[#EFF6FF] text-[#1D4ED8] ring-blue-200/80">
                {draftCategories.length} KATEGORI
              </Badge>
            </div>

            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {draftCategories.map((cat) => {
                const isEditing = editingCatId === cat.id;
                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E6EBF2] bg-[#F8FAFC] px-3.5 py-2.5"
                  >
                    {isEditing ? (
                      <div className="flex flex-1 items-center gap-2">
                        <TextInput
                          value={editingCatName}
                          onChange={(e) => setEditingCatName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveInlineCategory(cat.id);
                            }
                          }}
                          className="h-8 flex-1 !text-[12.5px]"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveInlineCategory(cat.id)}
                          aria-label="Simpan nama kategori"
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCatId(null)}
                          aria-label="Batal ubah kategori"
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-slate-50"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: cat.color }}
                          />
                          <span className="truncate text-[13px] font-semibold text-[#0F172A]">
                            {cat.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCatId(cat.id);
                              setEditingCatName(cat.name);
                            }}
                            aria-label={`Edit kategori ${cat.name}`}
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-blue-50 hover:text-[#1D4ED8]"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDraftCategory(cat.id)}
                            aria-label={`Hapus kategori ${cat.name}`}
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Modal>

      {/* Popup 2b — Kelola Master Material */}
      <Modal
        isOpen={isMaterialModalOpen}
        onClose={() => setIsMaterialModalOpen(false)}
        title="Kelola Master Material"
        description="Kelola daftar objek material yang menjadi titik pemeriksaan kebersihan."
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsMaterialModalOpen(false)}>
              Batal
            </Button>
            <Button variant="primary" onClick={handleCommitMaterials}>
              Simpan Perubahan
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-[11px] font-bold tracking-[0.04em] text-[#64748B] uppercase">
              TAMBAH MATERIAL BARU
            </p>
            <div className="flex gap-2">
              <TextInput
                value={newMaterialName}
                onChange={(e) => setNewMaterialName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddDraftMaterial();
                  }
                }}
                placeholder="Nama objek material baru (cth: Dispenser Sabun)..."
                className="flex-1"
              />
              <Button variant="primary" icon={Plus} onClick={handleAddDraftMaterial}>
                Tambah
              </Button>
            </div>
          </div>

          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <p className="text-[11px] font-bold tracking-[0.04em] text-[#64748B] uppercase">
                MASTER MATERIAL TERDAFTAR
              </p>
              <Badge className="bg-[#EFF6FF] text-[#1D4ED8] ring-blue-200/80">
                {draftMaterials.length} ITEM
              </Badge>
            </div>

            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {draftMaterials.map((mat) => {
                const isEditing = editingMatId === mat.id;
                return (
                  <div
                    key={mat.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E6EBF2] bg-[#F8FAFC] px-3.5 py-2.5"
                  >
                    {isEditing ? (
                      <div className="flex flex-1 items-center gap-2">
                        <TextInput
                          value={editingMatName}
                          onChange={(e) => setEditingMatName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveInlineMaterial(mat.id);
                            }
                          }}
                          className="h-8 flex-1 !text-[12.5px]"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveInlineMaterial(mat.id)}
                          aria-label="Simpan material"
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMatId(null)}
                          aria-label="Batal ubah material"
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-slate-50"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="truncate text-[13px] font-medium text-[#0F172A]">
                          {mat.name}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMatId(mat.id);
                              setEditingMatName(mat.name);
                            }}
                            aria-label={`Edit material ${mat.name}`}
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-blue-50 hover:text-[#1D4ED8]"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDraftMaterial(mat.id)}
                            aria-label={`Hapus material ${mat.name}`}
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Modal>

      {/* Popup 2c — Detail & Pengaturan Area */}
      <Modal
        isOpen={editingArea !== null}
        onClose={() => {
          setEditingArea(null);
          setConfirmDeleteArea(false);
        }}
        title="Detail & Pengaturan Area"
        description="Ubah profil area dan daftar spesifikasi material yang terpasang."
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingArea(null)}>
              Batal
            </Button>
            <Button variant="primary" icon={Check} onClick={handleSaveAreaEdit}>
              Simpan Perubahan
            </Button>
          </>
        }
      >
        {editingArea && (
          <div className="space-y-5">
            {/* Code & Status bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6EBF2] bg-[#F8FAFC] px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center rounded-md bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[11.5px] font-bold text-[#1D4ED8] ring-1 ring-blue-200/80 ring-inset">
                  {editingArea.code}
                </span>
                <span className="text-[12px] font-medium text-[#64748B]">
                  {editingArea.building} • {editingArea.floor}
                </span>
              </div>
              {getMaterialStatusBadge(editingArea.material_status)}
            </div>

            {/* INFORMASI AREA */}
            <div className="space-y-3">
              <p className="text-[11px] font-bold tracking-[0.04em] text-[#64748B] uppercase">
                INFORMASI AREA
              </p>
              <Field label="Nama Area *">
                <TextInput
                  value={editAreaName}
                  onChange={(e) => setEditAreaName(e.target.value)}
                  placeholder="Contoh: Lobby Utama"
                />
              </Field>
              <Field label="Kategori Area *">
                <NativeSelect
                  value={editAreaCategoryId}
                  onChange={(e) => setEditAreaCategoryId(Number(e.target.value))}
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>

            {/* DAFTAR MATERIAL TERPASANG */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold tracking-[0.04em] text-[#64748B] uppercase">
                  DAFTAR MATERIAL TERPASANG
                </p>
                <Badge className="bg-[#EFF6FF] text-[#1D4ED8] ring-blue-200/80">
                  {editAreaMaterialIds.length} Material
                </Badge>
              </div>

              <NativeSelect
                value=""
                onChange={(e) => {
                  const id = Number(e.target.value);
                  if (id && !editAreaMaterialIds.includes(id)) {
                    setEditAreaMaterialIds((prev) => [...prev, id]);
                  }
                }}
              >
                <option value="">Pilih material dari master data...</option>
                {materials
                  .filter((m) => !editAreaMaterialIds.includes(m.id))
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
              </NativeSelect>

              <div className="max-h-48 space-y-1.5 overflow-y-auto">
                {editAreaMaterialIds.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#CBD5E1] py-4 text-center text-[12px] text-[#94A3B8]">
                    Belum ada material dipilih. Pilih dari dropdown di atas.
                  </p>
                ) : (
                  editAreaMaterialIds.map((matId, idx) => {
                    const mat = materialMap.get(matId);
                    if (!mat) return null;
                    return (
                      <div
                        key={matId}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#E6EBF2] bg-white px-3 py-2"
                      >
                        <div className="flex items-center gap-2.5">
                          <GripVertical
                            className="h-3.5 w-3.5 text-[#94A3B8]"
                            aria-hidden="true"
                          />
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-slate-100 text-[11px] font-bold text-[#475569]">
                            {idx + 1}
                          </span>
                          <span className="text-[13px] font-medium text-[#0F172A]">
                            {mat.name}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setEditAreaMaterialIds((prev) => prev.filter((id) => id !== matId))
                          }
                          aria-label={`Hapus ${mat.name}`}
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-red-500 transition-colors hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })
                )}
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
                  <p className="text-[12.5px] font-bold text-red-800">Hapus Area Permanen</p>
                  <p className="text-[11.5px] text-red-700/85">
                    Konfigurasi material dan token QR area ini akan dihapus
                  </p>
                </div>
              </div>
              <Button variant="danger" size="sm" icon={Trash2} onClick={handleDeleteArea}>
                {confirmDeleteArea ? 'Konfirmasi Hapus' : 'Hapus Area'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Popup 2d — Tambah Area Baru */}
      <Modal
        isOpen={isAddAreaOpen}
        onClose={() => setIsAddAreaOpen(false)}
        title="Tambah Area Baru"
        description="Daftarkan area gedung baru beserta daftar material yang wajib dibersihkan."
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsAddAreaOpen(false)}>
              Batal
            </Button>
            <Button variant="primary" icon={Check} onClick={handleCreateArea}>
              Simpan Area
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Nama Area *">
            <TextInput
              value={newAreaName}
              onChange={(e) => setNewAreaName(e.target.value)}
              placeholder="Contoh: Toilet Pria Lt. 2"
            />
          </Field>

          <Field label="Kategori Area *">
            <NativeSelect
              value={newAreaCategoryId}
              onChange={(e) => setNewAreaCategoryId(Number(e.target.value))}
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </NativeSelect>
          </Field>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-semibold text-[#334155]">
                Daftar Material Terpasang
              </span>
              <Badge className="bg-[#EFF6FF] text-[#1D4ED8] ring-blue-200/80">
                {newAreaMaterialIds.length} Material
              </Badge>
            </div>

            <NativeSelect
              value=""
              onChange={(e) => {
                const id = Number(e.target.value);
                if (id && !newAreaMaterialIds.includes(id)) {
                  setNewAreaMaterialIds((prev) => [...prev, id]);
                }
              }}
            >
              <option value="">Pilih material dari master data...</option>
              {materials
                .filter((m) => !newAreaMaterialIds.includes(m.id))
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </NativeSelect>

            <div className="max-h-48 space-y-1.5 overflow-y-auto">
              {newAreaMaterialIds.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#CBD5E1] py-4 text-center text-[12px] text-[#94A3B8]">
                  Belum ada material ditambahkan.
                </p>
              ) : (
                newAreaMaterialIds.map((matId, idx) => {
                  const mat = materialMap.get(matId);
                  if (!mat) return null;
                  return (
                    <div
                      key={matId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#E6EBF2] bg-white px-3 py-2"
                    >
                      <div className="flex items-center gap-2.5">
                        <GripVertical
                          className="h-3.5 w-3.5 text-[#94A3B8]"
                          aria-hidden="true"
                        />
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-slate-100 text-[11px] font-bold text-[#475569]">
                          {idx + 1}
                        </span>
                        <span className="text-[13px] font-medium text-[#0F172A]">{mat.name}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setNewAreaMaterialIds((prev) => prev.filter((id) => id !== matId))
                        }
                        aria-label={`Hapus ${mat.name}`}
                        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-red-500 transition-colors hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
