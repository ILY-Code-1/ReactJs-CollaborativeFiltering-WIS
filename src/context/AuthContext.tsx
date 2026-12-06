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
  WebLoginRequest,
  WebLoginResponse,
} from '../types/auth';
import {
  AUTH_CLEARED_EVENT,
  AUTH_TOKENS_UPDATED_EVENT,
  clearAuthSession,
  getStoredSession,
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

      if (!stored.user || (!stored.accessToken && !stored.refreshToken)) {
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
    // TODO: Integrate with backend API
    const { data } = await apiClient.post<WebLoginResponse>('/auth/login', payload);

    if (data.user.role !== 'admin' && data.user.role !== 'supervisor') {
      throw new Error('Username atau PIN salah');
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
    // TODO: Integrate with backend API
    const { data } = await apiClient.post<QrAreaLoginResponse>(
      '/auth/qr-area/login',
      payload,
    );

    if (data.user.is_active === false) {
      throw new Error('Akun Anda saat ini tidak aktif. Hubungi Supervisor.');
    }

    saveLastQrToken(payload.qr_token);

    saveAuthSession({
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      user: data.user,
      authSource: 'qr',
      activeAreaId: data.area_id,
      activeAreaName: data.area_name ?? null,
    });

    setUser(data.user);
    setAccessToken(data.access_token);
    setRefreshToken(data.refresh_token);
    setAuthSource('qr');
    setActiveAreaId(data.area_id);
    setActiveAreaName(data.area_name ?? null);

    return data;
  }, []);

  const logout = useCallback(async () => {
    const currentRefreshToken = refreshToken ?? getStoredSession().refreshToken;

    // Immediately revoke local session so Back button / other tabs can never re-enter
    clearAuthSession();
    resetLocalState();

    try {
      if (currentRefreshToken) {
        // TODO: Integrate with backend API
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
