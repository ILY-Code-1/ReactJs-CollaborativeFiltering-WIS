import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import apiClient, { requestTokenRefresh } from '../api/axios';
import type {
  AuthSource,
  AuthUser,
  LogoutRequest,
  LogoutResponse,
  QrAreaLoginRequest,
  QrAreaLoginResponse,
  UserRole,
  WebLoginRequest,
  WebLoginResponse,
} from '../types/auth';
import {
  AUTH_CLEARED_EVENT,
  AUTH_TOKENS_UPDATED_EVENT,
  clearAuthSession,
  getStoredSession,
  isMockToken,
  isTokenExpired,
  saveAuthSession,
  saveLastQrToken,
  saveTokens,
} from '../utils/storage';

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  authSource: AuthSource;
  activeAreaId: number | null;
  activeAreaName: string | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  loginWeb: (payload: WebLoginRequest) => Promise<WebLoginResponse>;
  loginQrArea: (payload: QrAreaLoginRequest) => Promise<QrAreaLoginResponse>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function decodeJwtPayload(token: string): Record<string, unknown> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return {};
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function normalizeRole(rawRole: unknown): UserRole {
  const normalized = String(rawRole ?? '')
    .trim()
    .toLowerCase();
  if (normalized === 'admin') return 'admin';
  if (normalized === 'supervisor') return 'supervisor';
  return 'cleaner';
}

function unwrapApiData(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
      return obj.data as Record<string, unknown>;
    }
    return obj;
  }
  return {};
}

function normalizeLoginData(
  raw: unknown,
  fallbackUsername: string,
): WebLoginResponse & { area_id?: number; area_name?: string; location_label?: string } {
  const body = unwrapApiData(raw);
  const accessToken = String(body.access_token ?? body.accessToken ?? '');
  const refreshToken = String(body.refresh_token ?? body.refreshToken ?? '');
  const jwt = accessToken ? decodeJwtPayload(accessToken) : {};
  const rawUser =
    body.user && typeof body.user === 'object'
      ? (body.user as Record<string, unknown>)
      : {};

  const username = String(
    rawUser.username ?? jwt.username ?? fallbackUsername,
  );
  const fullName = String(
    rawUser.full_name ?? rawUser.fullName ?? rawUser.name ?? jwt.full_name ?? username,
  );
  const id = Number(rawUser.id ?? jwt.sub ?? jwt.user_id ?? 0);
  const role = normalizeRole(rawUser.role ?? jwt.role);
  const rawActive = rawUser.is_active ?? rawUser.isActive;
  const isActive =
    typeof rawActive === 'boolean'
      ? rawActive
      : typeof rawActive === 'number'
        ? rawActive === 1
        : true;

  const rawArea =
    body.area && typeof body.area === 'object'
      ? (body.area as Record<string, unknown>)
      : {};
  const areaIdRaw = body.area_id ?? body.areaId ?? rawArea.id ?? jwt.area_id;
  const areaId = areaIdRaw !== undefined && areaIdRaw !== null ? Number(areaIdRaw) : undefined;
  const areaName =
    typeof body.area_name === 'string'
      ? body.area_name
      : typeof rawArea.name === 'string'
        ? rawArea.name
        : undefined;
  const locationLabel =
    typeof body.location_label === 'string' ? body.location_label : undefined;

  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    user: {
      id,
      username,
      full_name: fullName,
      role,
      is_active: isActive,
    },
    area_id: areaId,
    area_name: areaName,
    location_label: locationLabel,
    message: typeof body.message === 'string' ? body.message : undefined,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [authSource, setAuthSource] = useState<AuthSource>('web');
  const [activeAreaId, setActiveAreaId] = useState<number | null>(null);
  const [activeAreaName, setActiveAreaName] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);

  const resetLocalState = useCallback(() => {
    setUser(null);
    setAccessToken(null);
    setRefreshToken(null);
    setAuthSource('web');
    setActiveAreaId(null);
    setActiveAreaName(null);
  }, []);

  // On App / Page Load: Check access_token & refresh_token, auto-refresh if expired
  useEffect(() => {
    let isMounted = true;

    async function bootstrapSession() {
      const stored = getStoredSession();

      if (
        !stored.user ||
        (!stored.accessToken && !stored.refreshToken) ||
        isMockToken(stored.accessToken) ||
        isMockToken(stored.refreshToken)
      ) {
        clearAuthSession();
        if (isMounted) {
          resetLocalState();
          setIsInitializing(false);
        }
        return;
      }

      const accessValid =
        stored.accessToken !== null && !isTokenExpired(stored.accessToken);

      if (accessValid) {
        if (isMounted) {
          setUser(stored.user);
          setAccessToken(stored.accessToken);
          setRefreshToken(stored.refreshToken);
          setAuthSource(stored.authSource);
          setActiveAreaId(stored.activeAreaId);
          setActiveAreaName(stored.activeAreaName);
          setIsInitializing(false);
        }
        return;
      }

      // Access token expired (or missing), attempt automatic refresh if refresh_token exists
      if (stored.refreshToken) {
        try {
          const refreshed = await requestTokenRefresh(
            stored.refreshToken,
            stored.authSource,
          );
          saveTokens(refreshed.access_token, refreshed.refresh_token);

          if (isMounted) {
            setUser(refreshed.user ?? stored.user);
            setAccessToken(refreshed.access_token);
            setRefreshToken(refreshed.refresh_token);
            setAuthSource(stored.authSource);
            setActiveAreaId(stored.activeAreaId);
            setActiveAreaName(stored.activeAreaName);
          }
        } catch {
          clearAuthSession();
          if (isMounted) {
            resetLocalState();
          }
        } finally {
          if (isMounted) {
            setIsInitializing(false);
          }
        }
        return;
      }

      // Expired access token without refresh token -> clear stale session
      clearAuthSession();
      if (isMounted) {
        resetLocalState();
        setIsInitializing(false);
      }
    }

    void bootstrapSession();

    return () => {
      isMounted = false;
    };
  }, [resetLocalState]);

  // Keep React state synchronized with Axios interceptor, cross-tab storage, & browser Back/Forward (bfcache)
  useEffect(() => {
    const syncWithStorage = () => {
      const stored = getStoredSession();
      if (!stored.user || !stored.accessToken) {
        resetLocalState();
      }
    };

    const handleAuthCleared = () => {
      resetLocalState();
    };

    const handleTokensUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{
        accessToken: string;
        refreshToken: string;
      }>;
      if (customEvent.detail) {
        setAccessToken(customEvent.detail.accessToken);
        setRefreshToken(customEvent.detail.refreshToken);
      }
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        syncWithStorage();
      }
    };

    window.addEventListener(AUTH_CLEARED_EVENT, handleAuthCleared);
    window.addEventListener(AUTH_TOKENS_UPDATED_EVENT, handleTokensUpdated);
    window.addEventListener('storage', syncWithStorage);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('popstate', syncWithStorage);

    return () => {
      window.removeEventListener(AUTH_CLEARED_EVENT, handleAuthCleared);
      window.removeEventListener(AUTH_TOKENS_UPDATED_EVENT, handleTokensUpdated);
      window.removeEventListener('storage', syncWithStorage);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('popstate', syncWithStorage);
    };
  }, [resetLocalState]);

  const loginWeb = useCallback(async (payload: WebLoginRequest) => {
    const { data: rawData } = await apiClient.post<unknown>('/auth/login', payload);
    const data = normalizeLoginData(rawData, payload.username);

    if (!data.access_token) {
      throw new Error('Respons server tidak menyertakan access token.');
    }

    if (data.user.role !== 'admin' && data.user.role !== 'supervisor') {
      throw new Error('Akun Cleaner hanya dapat masuk melalui pemindaian QR Area.');
    }

    if (data.user.is_active === false) {
      throw new Error('Akun Anda saat ini tidak aktif. Hubungi administrator.');
    }

    saveAuthSession({
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      user: data.user,
      authSource: 'web',
      activeAreaId: null,
      activeAreaName: null,
    });

    setUser(data.user);
    setAccessToken(data.access_token);
    setRefreshToken(data.refresh_token);
    setAuthSource('web');
    setActiveAreaId(null);
    setActiveAreaName(null);

    return data;
  }, []);

  const loginQrArea = useCallback(async (payload: QrAreaLoginRequest) => {
    const { data: rawData } = await apiClient.post<unknown>(
      '/auth/qr-area/login',
      payload,
    );
    const normalized = normalizeLoginData(rawData, payload.username);

    if (!normalized.access_token) {
      throw new Error('Respons server tidak menyertakan access token.');
    }

    if (normalized.user.is_active === false) {
      throw new Error('Akun Anda saat ini tidak aktif. Hubungi Supervisor.');
    }

    const areaId = normalized.area_id ?? 0;
    const response: QrAreaLoginResponse = {
      ...normalized,
      area_id: areaId,
    };

    saveLastQrToken(payload.qr_token);

    saveAuthSession({
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      user: response.user,
      authSource: 'qr',
      activeAreaId: response.area_id,
      activeAreaName: response.area_name ?? null,
    });

    setUser(response.user);
    setAccessToken(response.access_token);
    setRefreshToken(response.refresh_token);
    setAuthSource('qr');
    setActiveAreaId(response.area_id);
    setActiveAreaName(response.area_name ?? null);

    return response;
  }, []);

  const logout = useCallback(async () => {
    const currentRefreshToken = refreshToken ?? getStoredSession().refreshToken;

    // Immediately revoke local session so Back button / other tabs can never re-enter
    clearAuthSession();
    resetLocalState();

    try {
      if (currentRefreshToken) {
        await apiClient.post<LogoutResponse>('/auth/logout', {
          refresh_token: currentRefreshToken,
        } satisfies LogoutRequest);
      }
    } catch {
      // Local session is already cleared; ignore network/token errors during logout
    }
  }, [refreshToken, resetLocalState]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      accessToken,
      refreshToken,
      authSource,
      activeAreaId,
      activeAreaName,
      isAuthenticated: Boolean(user && accessToken),
      isInitializing,
      loginWeb,
      loginQrArea,
      logout,
    }),
    [
      user,
      accessToken,
      refreshToken,
      authSource,
      activeAreaId,
      activeAreaName,
      isInitializing,
      loginWeb,
      loginQrArea,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
