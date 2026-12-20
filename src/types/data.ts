import type { PriorityLabel, UserRole } from './auth';

export type SessionStatus =
  | 'berlangsung'
  | 'menunggu_inspeksi'
  | 'disetujui'
  | 'perlu_revisi'
  | 'superseded';

export type InspectionDecision = 'disetujui' | 'perlu_revisi';

export type ShiftName = 'Pagi' | 'Siang' | 'Malam';

export type AreaMaterialStatus = 'Standar Lengkap' | 'Perlu Re-stok Sabun' | 'Perlu Perawatan';

export type QrTokenStatus = 'aktif' | 'segera_berakhir' | 'kedaluwarsa';

export interface AppMeta {
  app_name: string;
  company: string;
  today: string; // YYYY-MM-DD
  now: string; // ISO datetime (WIB)
  timezone_label: string;
}

export interface DemoAccount {
  username: string;
  pin: string;
  user_id: number;
}

export interface DummyUser {
  id: number;
  username: string;
  full_name: string;
  role: UserRole;
  phone: string;
  shift: ShiftName | null;
  pin_active: boolean;
  is_active: boolean;
  assigned_area_ids: number[];
  joined_at: string;
}

export interface AreaCategory {
  id: number;
  name: string;
  description: string;
  color: string;
}

export interface MasterMaterial {
  id: number;
  name: string;
  icon: string;
}

export interface Area {
  id: number;
  code: string;
  name: string;
  category_id: number;
  building: string;
  floor: string;
  area_sqm: number;
  qr_token: string;
  qr_expires_at: string;
  qr_expires_label: string;
  qr_token_status: QrTokenStatus;
  qr_sha256: string;
  qr_last_scan_by: string;
  qr_last_scan_at: string;
  priority_label: PriorityLabel;
  priority_updated_at: string;
  material_status: AreaMaterialStatus;
  material_ids: number[];
  target_sessions_per_day: number;
  is_active: boolean;
}

export interface CleanerPlotting {
  id: number;
  area_id: number;
  cleaner_id: number;
  period: string; // e.g. "November 2026"
  period_short: string; // e.g. "Nov 2026"
  is_active: boolean;
  attendance_status: string; // e.g. "Hadir / Aktif"
  last_inspected_label: string; // e.g. "10:30 WIB (Supervisor)"
}

export interface ChecklistItemTemplate {
  id: number;
  category_id: number;
  label: string;
  description: string;
  requires_photo: boolean;
  order: number;
}

export interface SessionIssue {
  item_id: number;
  note: string;
}

export interface SessionPhoto {
  id: string;
  label: string;
  time: string;
  type: 'before' | 'after';
  tone: string;
}

export interface InspectionAspects {
  kebersihan: number;
  kerapian: number;
  kelengkapan: number;
  aroma: number;
}

export interface SessionInspection {
  supervisor_id: number;
  inspected_at: string;
  rating: number;
  sla_minutes: number;
  aspects: InspectionAspects;
  decision: InspectionDecision;
  note: string;
}

export interface ChecklistSession {
  id: string;
  area_id: number;
  cleaner_id: number;
  date: string;
  shift: ShiftName;
  started_at: string;
  finished_at: string | null;
  status: SessionStatus;
  sla_kritis?: boolean;
  on_time?: boolean;
  queue_number?: number;
  completed_item_ids: number[];
  issues: SessionIssue[];
  cleaner_note: string;
  photos: { before: number; after: number };
  photo_items?: SessionPhoto[];
  inspection: SessionInspection | null;
}

export interface DashboardSummary {
  checklist_today: number;
  checklist_target_percent: number;
  completed_today: number;
  avg_rating: number;
  rated_sessions: number;
  trend_range_label: string;
}

export interface TrendPoint {
  date: string;
  label: string;
  completed: number;
}

export interface AreaProgress {
  area_id: number;
  done: number;
  target: number;
}

export interface DashboardData {
  summary: DashboardSummary;
  weekly_trend: TrendPoint[];
  area_progress: AreaProgress[];
}

export interface CfRater {
  id: string;
  name: string;
  type: 'Supervisor' | 'PIC Gedung' | 'QA Klien';
}

export interface CfRatingRow {
  area_id: number;
  ratings: number[];
}

export interface CfAreaRecommendation {
  area_id: number;
  day_type: 'weekday' | 'weekend';
  actual_score: number | null;
  predicted_score: number | null;
  priority_score: number | null;
  priority_label: PriorityLabel | 'Data Belum Cukup';
  sample_count: number;
  data_sufficient: boolean;
  recommendation_note: string;
}

export interface CollaborativeFilteringConfig {
  engine_label: string;
  latency_ms: number;
  mae: number;
  mae_threshold: number;
  coverage_percent: number;
  covered_areas: number;
  total_areas: number;
  method: string;
  similarity: string;
  neighbors: number;
  last_run: string;
  last_run_label: string;
  period_label: string;
  thresholds: { high: number; medium: number };
  raters: CfRater[];
  matrix: CfRatingRow[];
  recommendations: CfAreaRecommendation[];
}

export interface SystemSettings {
  operational_start: string;
  operational_end: string;
  daily_target_percent: number;
  inspection_wait_threshold_minutes: number;
  qr_session_minutes: number;
  min_photo_before: number;
  min_photo_after: number;
  auto_priority_update: boolean;
  notify_supervisor_on_pending: boolean;
}

export interface DummyDatabase {
  meta: AppMeta;
  demo_accounts: DemoAccount[];
  users: DummyUser[];
  area_categories: AreaCategory[];
  master_materials: MasterMaterial[];
  areas: Area[];
  cleaner_plottings: CleanerPlotting[];
  checklist_items: ChecklistItemTemplate[];
  checklist_sessions: ChecklistSession[];
  dashboard: DashboardData;
  collaborative_filtering: CollaborativeFilteringConfig;
  settings: SystemSettings;
}
