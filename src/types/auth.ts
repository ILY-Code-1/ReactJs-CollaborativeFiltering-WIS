export type UserRole = 'admin' | 'supervisor' | 'cleaner';

export type AuthSource = 'web' | 'qr';

export type PriorityLabel = 'Tinggi' | 'Sedang' | 'Rendah';

export interface AuthUser {
  id: number;
  username: string;
  full_name: string;
  role: UserRole;
  is_active?: boolean;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
}

// POST /auth/login
export interface WebLoginRequest {
  username: string;
  pin: string;
}

export interface WebLoginResponse extends TokenPair {
  user: AuthUser;
  message?: string;
}

// GET /auth/qr-area/verify?token=...
export interface QrAreaInfo {
  area_id: number;
  qr_token: string;
  area_name: string;
  building: string;
  floor: string;
  location_label: string;
  priority_label: PriorityLabel;
  priority_updated_at?: string;
  is_active: boolean;
}

export interface QrAreaVerifyResponse {
  valid: boolean;
  area: QrAreaInfo;
  message?: string;
}

// POST /auth/qr-area/login
export interface QrAreaLoginRequest {
  qr_token: string;
  username: string;
  pin: string;
}

export interface QrAreaLoginResponse extends TokenPair {
  user: AuthUser;
  area_id: number;
  area_name?: string;
  location_label?: string;
  message?: string;
}

// POST /auth/refresh-token & POST /auth/qr-area/refresh-token
export interface RefreshTokenRequest {
  refresh_token: string;
}

export interface RefreshTokenResponse extends TokenPair {
  user?: AuthUser;
  message?: string;
}

// POST /auth/logout
export interface LogoutRequest {
  refresh_token: string;
}

export interface LogoutResponse {
  message: string;
}

// Standard error payload from API
export interface ApiErrorResponse {
  message: string;
  code?: string;
  status?: number;
}

// Persisted auth session snapshot
export interface StoredAuthSession {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
  authSource: AuthSource;
  activeAreaId: number | null;
  activeAreaName: string | null;
}
