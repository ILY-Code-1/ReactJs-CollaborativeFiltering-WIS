import type { AuthSource, AuthUser, StoredAuthSession } from '../types/auth';

const STORAGE_KEYS = {
  ACCESS_TOKEN: 'wis_access_token',
  REFRESH_TOKEN: 'wis_refresh_token',
  USER: 'wis_user',
  AUTH_SOURCE: 'wis_auth_source',
  ACTIVE_AREA_ID: 'wis_active_area_id',
  ACTIVE_AREA_NAME: 'wis_active_area_name',
  LAST_QR_TOKEN: 'wis_last_qr_token',
} as const;

export function saveLastQrToken(token: string): void {
  if (token.trim()) {
    sessionStorage.setItem(STORAGE_KEYS.LAST_QR_TOKEN, token.trim());
  }
}

export function getLastQrToken(): string | null {
  return sessionStorage.getItem(STORAGE_KEYS.LAST_QR_TOKEN);
}

export const AUTH_CLEARED_EVENT = 'wis:auth-cleared';
export const AUTH_TOKENS_UPDATED_EVENT = 'wis:auth-tokens-updated';

export function getAccessToken(): string | null {
  return localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
}

export function getAuthSource(): AuthSource {
  const source = localStorage.getItem(STORAGE_KEYS.AUTH_SOURCE);
  return source === 'qr' ? 'qr' : 'web';
}

export function getStoredUser(): AuthUser | null {
  const raw = localStorage.getItem(STORAGE_KEYS.USER);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function getActiveAreaId(): number | null {
  const raw = localStorage.getItem(STORAGE_KEYS.ACTIVE_AREA_ID);
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

export function getActiveAreaName(): string | null {
  return localStorage.getItem(STORAGE_KEYS.ACTIVE_AREA_NAME);
}

export function getStoredSession(): StoredAuthSession {
  return {
    accessToken: getAccessToken(),
    refreshToken: getRefreshToken(),
    user: getStoredUser(),
    authSource: getAuthSource(),
    activeAreaId: getActiveAreaId(),
    activeAreaName: getActiveAreaName(),
  };
}

export function saveTokens(accessToken: string, refreshToken: string): void {
  localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
  localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
  window.dispatchEvent(
    new CustomEvent(AUTH_TOKENS_UPDATED_EVENT, {
      detail: { accessToken, refreshToken },
    }),
  );
}

export function saveAuthSession(params: {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
  authSource: AuthSource;
  activeAreaId?: number | null;
  activeAreaName?: string | null;
}): void {
  localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, params.accessToken);
  localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, params.refreshToken);
  localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(params.user));
  localStorage.setItem(STORAGE_KEYS.AUTH_SOURCE, params.authSource);

  if (typeof params.activeAreaId === 'number') {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_AREA_ID, String(params.activeAreaId));
  } else {
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_AREA_ID);
  }

  if (params.activeAreaName) {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_AREA_NAME, params.activeAreaName);
  } else {
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_AREA_NAME);
  }
}

export function clearAuthSession(): void {
  localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.USER);
  localStorage.removeItem(STORAGE_KEYS.AUTH_SOURCE);
  localStorage.removeItem(STORAGE_KEYS.ACTIVE_AREA_ID);
  localStorage.removeItem(STORAGE_KEYS.ACTIVE_AREA_NAME);
  window.dispatchEvent(new CustomEvent(AUTH_CLEARED_EVENT));
}

export function isMockToken(token: string | null): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  return parts[2].startsWith('bW9ja19zaWdf');
}

/**
 * Checks whether a JWT access token is expired (with 15-second clock skew buffer).
 * Returns true if the token cannot be decoded, is an old mock token, or its `exp` claim has passed.
 */
export function isTokenExpired(token: string | null): boolean {
  if (!token || isMockToken(token)) return true;
  const parts = token.split('.');
  if (parts.length !== 3) return true;

  try {
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded)) as { exp?: number };

    if (typeof payload.exp !== 'number') {
      return false;
    }

    const nowInSeconds = Math.floor(Date.now() / 1000);
    return payload.exp <= nowInSeconds + 15;
  } catch {
    return true;
  }
}
