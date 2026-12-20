import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building2, CalendarCheck, QrCode, Users, type LucideIcon } from 'lucide-react';
import type {
  Area,
  AreaCategory,
  CleanerPlotting,
  DummyUser,
  MasterMaterial,
} from '../../types/data';
import { db } from '../../data';
import { PageHeader } from '../../components/layout/PageHeader';
import { UsersTab } from './UsersTab';
import { MasterAreaTab } from './MasterAreaTab';
import { PlottingTab } from './PlottingTab';
import { QrCodeTab } from './QrCodeTab';

type SettingsTabKey = 'users' | 'areas' | 'plotting' | 'qr';

const SETTINGS_TABS: { key: SettingsTabKey; label: string; icon: LucideIcon }[] = [
  { key: 'users', label: 'Manajemen User & PIN', icon: Users },
  { key: 'areas', label: 'Master Area & Material', icon: Building2 },
  { key: 'plotting', label: 'Plotting Cleaner', icon: CalendarCheck },
  { key: 'qr', label: 'QR Code Area', icon: QrCode },
];

function isValidTab(value: string | null): value is SettingsTabKey {
  return value === 'users' || value === 'areas' || value === 'plotting' || value === 'qr';
}

export function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab: SettingsTabKey = isValidTab(tabParam) ? tabParam : 'users';

  // Centralized local interactive state initialized from dummy-data.json via db
  const [users, setUsers] = useState<DummyUser[]>(() => db.users.map((u) => ({ ...u })));
  const [categories, setCategories] = useState<AreaCategory[]>(() =>
    db.area_categories.map((c) => ({ ...c })),
  );
  const [materials, setMaterials] = useState<MasterMaterial[]>(() =>
    db.master_materials.map((m) => ({ ...m })),
  );
  const [areas, setAreas] = useState<Area[]>(() =>
    db.areas.map((a) => ({ ...a, material_ids: [...a.material_ids] })),
  );
  const [plottings, setPlottings] = useState<CleanerPlotting[]>(() =>
    db.cleaner_plottings.map((p) => ({ ...p })),
  );

  const handleTabChange = (nextTab: SettingsTabKey) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', nextTab);
    setSearchParams(nextParams, { replace: true });
  };

  /* ------------------------------ User handlers ----------------------------- */
  const handleAddUser = (created: DummyUser) => {
    setUsers((prev) => [created, ...prev]);
  };

  const handleUpdateUser = (updated: DummyUser) => {
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
  };

  const handleDeleteUser = (userId: number) => {
    setUsers((prev) => prev.filter((u) => u.id !== userId));
  };

  /* ------------------------------ Area handlers ----------------------------- */
  const handleAddArea = (created: Area) => {
    setAreas((prev) => [created, ...prev]);
  };

  const handleUpdateArea = (updated: Area) => {
    setAreas((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
  };

  const handleDeleteArea = (areaId: number) => {
    setAreas((prev) => prev.filter((a) => a.id !== areaId));
    setPlottings((prev) => prev.filter((p) => p.area_id !== areaId));
  };

  /* ---------------------------- Plotting handlers --------------------------- */
  const handleAddPlotting = (created: CleanerPlotting) => {
    setPlottings((prev) => [created, ...prev]);
  };

  const handleUpdatePlotting = (updated: CleanerPlotting) => {
    setPlottings((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleDeletePlotting = (plottingId: number) => {
    setPlottings((prev) => prev.filter((p) => p.id !== plottingId));
  };

  /* ----------------------------- QR Token rotate ---------------------------- */
  const handleRotateToken = (areaId: number) => {
    const hex = Math.random().toString(16).slice(2, 12).padEnd(10, '0');
    const sha = `${hex.slice(0, 4).toUpperCase()}...${hex.slice(6, 10).toUpperCase()}`;
    setAreas((prev) =>
      prev.map((a) =>
        a.id === areaId
          ? {
              ...a,
              qr_token: `qr_${hex}`,
              qr_sha256: sha,
              qr_token_status: 'aktif',
              qr_expires_at: '2026-12-31',
              qr_expires_label: '31 Des 2026',
            }
          : a,
      ),
    );
  };

  const headerTitle = activeTab === 'users' ? 'Manajemen User' : 'Pengaturan & Master Data';

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumb="PENGATURAN / MASTER DATA"
        title={headerTitle}
        description="Kelola akun pengguna, konfigurasi master area, plotting area cleaner, dan cetak QR token inspeksi."
      />

      <main className="flex-1 space-y-5 px-5 pb-6 sm:px-8">
        {/* 4-Tab Navigation Bar */}
        <div
          role="tablist"
          aria-label="Navigasi Pengaturan dan Master Data"
          className="flex gap-1.5 overflow-x-auto rounded-2xl border border-[#E6EBF2] bg-white p-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
        >
          {SETTINGS_TABS.map(({ key, label, icon: Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleTabChange(key)}
                className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold whitespace-nowrap transition-all ${
                  active
                    ? 'bg-[#1D4ED8] text-white shadow-[0_1px_3px_rgba(29,78,216,0.28)]'
                    : 'text-[#64748B] hover:bg-slate-50 hover:text-[#0F172A]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Tab Content */}
        {activeTab === 'users' && (
          <UsersTab
            users={users}
            onAddUser={handleAddUser}
            onUpdateUser={handleUpdateUser}
            onDeleteUser={handleDeleteUser}
          />
        )}

        {activeTab === 'areas' && (
          <MasterAreaTab
            areas={areas}
            categories={categories}
            materials={materials}
            onSaveCategories={setCategories}
            onSaveMaterials={setMaterials}
            onAddArea={handleAddArea}
            onUpdateArea={handleUpdateArea}
            onDeleteArea={handleDeleteArea}
          />
        )}

        {activeTab === 'plotting' && (
          <PlottingTab
            plottings={plottings}
            areas={areas}
            categories={categories}
            users={users}
            onAddPlotting={handleAddPlotting}
            onUpdatePlotting={handleUpdatePlotting}
            onDeletePlotting={handleDeletePlotting}
          />
        )}

        {activeTab === 'qr' && (
          <QrCodeTab
            areas={areas}
            categories={categories}
            onRotateToken={handleRotateToken}
          />
        )}
      </main>
    </div>
  );
}

export default SettingsPage;
