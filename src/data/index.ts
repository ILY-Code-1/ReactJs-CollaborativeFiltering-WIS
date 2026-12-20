/**
 * Single source of truth for all dummy data used across the UI.
 * Semua data dummy berasal dari `dummy-data.json` agar mudah diganti
 * dengan respons API backend nantinya.
 */
import rawData from './dummy-data.json';
import type {
  Area,
  AreaCategory,
  ChecklistItemTemplate,
  ChecklistSession,
  DummyDatabase,
  DummyUser,
  MasterMaterial,
  SessionStatus,
} from '../types/data';

export const db = rawData as unknown as DummyDatabase;

/* ---------------------------------- Lookups --------------------------------- */

const areaMap = new Map(db.areas.map((a) => [a.id, a]));
const userMap = new Map(db.users.map((u) => [u.id, u]));
const categoryMap = new Map(db.area_categories.map((c) => [c.id, c]));
const materialMap = new Map(db.master_materials.map((m) => [m.id, m]));

export function getMaterialById(id: number): MasterMaterial | undefined {
  return materialMap.get(id);
}

export function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function getAreaById(id: number | null | undefined): Area | undefined {
  return id == null ? undefined : areaMap.get(id);
}

export function getAreaByQrToken(token: string): Area | undefined {
  return db.areas.find((a) => a.qr_token === token);
}

export function getUserById(id: number | null | undefined): DummyUser | undefined {
  return id == null ? undefined : userMap.get(id);
}

export function getCategoryById(id: number | null | undefined): AreaCategory | undefined {
  return id == null ? undefined : categoryMap.get(id);
}

export function getCategoryForArea(areaId: number): AreaCategory | undefined {
  return getCategoryById(getAreaById(areaId)?.category_id);
}

export function getChecklistItemsForCategory(categoryId: number): ChecklistItemTemplate[] {
  return db.checklist_items
    .filter((item) => item.category_id === categoryId)
    .sort((a, b) => a.order - b.order);
}

export function getChecklistItemsForArea(areaId: number): ChecklistItemTemplate[] {
  const area = getAreaById(areaId);
  return area ? getChecklistItemsForCategory(area.category_id) : [];
}

export function getChecklistItemById(id: number): ChecklistItemTemplate | undefined {
  return db.checklist_items.find((item) => item.id === id);
}

export function getSessionById(id: string): ChecklistSession | undefined {
  return db.checklist_sessions.find((s) => s.id === id);
}

export function getActiveAreas(): Area[] {
  return db.areas.filter((a) => a.is_active);
}

/** Session terbaru yang menunggu inspeksi untuk area tertentu (dipakai form inspeksi QR). */
export function getPendingSessionForArea(areaId: number): ChecklistSession | undefined {
  return db.checklist_sessions
    .filter((s) => s.area_id === areaId && s.status === 'menunggu_inspeksi')
    .sort((a, b) => (b.date + b.finished_at).localeCompare(a.date + a.finished_at))[0];
}

/* ------------------------------ Status metadata ----------------------------- */

export const SESSION_STATUS_META: Record<
  SessionStatus,
  { label: string; className: string; dotClassName: string }
> = {
  berlangsung: {
    label: 'Sedang dikerjakan',
    className: 'bg-sky-50 text-sky-700 ring-sky-200',
    dotClassName: 'bg-sky-500',
  },
  menunggu_inspeksi: {
    label: 'Menunggu inspeksi',
    className: 'bg-amber-50 text-amber-800 ring-amber-200',
    dotClassName: 'bg-amber-500',
  },
  disetujui: {
    label: 'Disetujui',
    className: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    dotClassName: 'bg-emerald-500',
  },
  perlu_revisi: {
    label: 'Perlu revisi',
    className: 'bg-red-50 text-red-700 ring-red-200',
    dotClassName: 'bg-red-500',
  },
  superseded: {
    label: 'Superseded',
    className: 'bg-slate-100 text-slate-600 ring-slate-200',
    dotClassName: 'bg-slate-400',
  },
};

export const ROLE_LABEL: Record<string, string> = {
  admin: 'Admin',
  supervisor: 'Supervisor',
  cleaner: 'Cleaner',
};

/* ------------------------------- Time helpers ------------------------------- */

/** Menit antara jam `HH:mm` dan waktu "sekarang" dummy (meta.now). */
export function minutesSinceNow(time: string | null, date: string = db.meta.today): number {
  if (!time) return 0;
  const now = new Date(db.meta.now);
  const target = new Date(`${date}T${time}:00+07:00`);
  return Math.max(0, Math.round((now.getTime() - target.getTime()) / 60000));
}

/** Durasi menit antara dua jam `HH:mm`. */
export function durationMinutes(start: string, end: string | null): number {
  if (!end) return 0;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  return eh * 60 + em - (sh * 60 + sm);
}

export function formatDateId(
  date: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
): string {
  return new Intl.DateTimeFormat('id-ID', { ...options, timeZone: 'Asia/Jakarta' }).format(
    new Date(`${date}T12:00:00+07:00`),
  );
}

export function formatTodayLabel(): string {
  return formatDateId(db.meta.today, {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTimeId(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(iso));
}

/** Download array of rows as CSV file (dipakai tombol "Ekspor Data"). */
export function downloadCsv(filename: string, rows: (string | number)[][]): void {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => {
          const value = String(cell ?? '');
          return /[",\n;]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
        })
        .join(','),
    )
    .join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
