import axios, { AxiosError } from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';
import type { RefreshTokenRequest, RefreshTokenResponse } from '../types/auth';
import {
  clearAuthSession,
  getAccessToken,
  getAuthSource,
  getLastQrToken,
  getRefreshToken,
  saveTokens,
} from '../utils/storage';
import { mockApiAdapter } from './mockAdapter';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

interface QueuedRequest {
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}

const rawApiBaseUrl = String(import.meta.env.VITE_API_BASE_URL ?? '').trim();
const rawMockFlag = String(import.meta.env.VITE_USE_MOCK_API ?? '')
  .trim()
  .toLowerCase();

const isHttpsOrigin =
  typeof window !== 'undefined' && window.location.protocol === 'https:';

/**
 * Base URL API:
 * - Jika `VITE_API_BASE_URL` diset (misal di `.env` lokal) -> pakai itu.
 * - Jika jalan di HTTPS (Vercel) -> pakai `/api` yang diproxy oleh `vercel.json`
 *   ke `http://202.155.13.189` agar tidak terblokir Mixed Content (HTTPS -> HTTP).
 * - Fallback HTTP lokal -> langsung ke `http://202.155.13.189`.
 */
const API_BASE_URL =
  rawApiBaseUrl || (isHttpsOrigin ? '/api' : 'http://202.155.13.189');

/**
 * Mode Mock API hanya aktif jika `VITE_USE_MOCK_API=true` diset secara eksplisit.
 */
export const IS_MOCK_API_ENABLED = rawMockFlag === 'true';

const axiosConfig = {
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  ...(IS_MOCK_API_ENABLED ? { adapter: mockApiAdapter } : {}),
};

/**
 * Primary Axios client used across the application.
 * Automatically attaches Bearer token and handles 401 token rotation.
 */
export const apiClient = axios.create(axiosConfig);

/**
 * Separate Axios client without response refresh interceptor to avoid
 * infinite recursion when calling refresh-token or logout endpoints.
 */
const refreshClient = axios.create(axiosConfig);

let isRefreshing = false;
let failedQueue: QueuedRequest[] = [];

function processQueue(error: unknown, newAccessToken: string | null = null): void {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error || !newAccessToken) {
      reject(error);
    } else {
      resolve(newAccessToken);
    }
  });
  failedQueue = [];
}

function isAuthEndpoint(url?: string): boolean {
  if (!url) return false;
  return (
    url.includes('/auth/login') ||
    url.includes('/auth/qr-area/login') ||
    url.includes('/auth/qr-area/verify') ||
    url.includes('/auth/refresh-token') ||
    url.includes('/auth/qr-area/refresh-token')
  );
}

/**
 * Calls POST /auth/refresh-token to rotate the access & refresh tokens.
 */
export async function requestTokenRefresh(
  refreshToken: string,
  _source: 'web' | 'qr' = getAuthSource(),
): Promise<RefreshTokenResponse> {
  const { data } = await refreshClient.post<
    RefreshTokenResponse | { data?: RefreshTokenResponse }
  >('/auth/refresh-token', {
    refresh_token: refreshToken,
  } satisfies RefreshTokenRequest);

  const payload =
    data && typeof data === 'object' && 'data' in data && data.data
      ? data.data
      : (data as RefreshTokenResponse);

  return payload;
}

// Request Interceptor: Attach active access token
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getAccessToken();
    if (token && !isAuthEndpoint(config.url)) {
      config.headers.set('Authorization', `Bearer ${token}`);
    }
    return config;
  },
  (error) => Promise.reject(error),
);

function redirectToSessionLogin(source: 'web' | 'qr'): void {
  const lastQrToken = getLastQrToken();
  const targetPath =
    source === 'qr' && lastQrToken ? `/area/${lastQrToken}` : '/login';

  if (window.location.pathname !== targetPath) {
    window.location.replace(targetPath);
  }
}

// Response Interceptor: Handle 401 Unauthorized & token rotation with queueing
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;

    if (
      !originalRequest ||
      error.response?.status !== 401 ||
      originalRequest._retry ||
      isAuthEndpoint(originalRequest.url)
    ) {
      return Promise.reject(error);
    }

    const sessionSource = getAuthSource();
    const storedRefreshToken = getRefreshToken();
    if (!storedRefreshToken) {
      clearAuthSession();
      redirectToSessionLogin(sessionSource);
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise<string>((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then((newAccessToken) => {
        originalRequest.headers.set('Authorization', `Bearer ${newAccessToken}`);
        return apiClient(originalRequest);
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const refreshed = await requestTokenRefresh(storedRefreshToken, sessionSource);
      saveTokens(refreshed.access_token, refreshed.refresh_token);
      processQueue(null, refreshed.access_token);

      originalRequest.headers.set('Authorization', `Bearer ${refreshed.access_token}`);
      return apiClient(originalRequest);
    } catch (refreshError) {
      processQueue(refreshError, null);
      clearAuthSession();

      const refreshStatus = axios.isAxiosError(refreshError)
        ? refreshError.response?.status
        : undefined;

      if (refreshStatus === 401 || refreshStatus === 403 || refreshStatus === undefined) {
        redirectToSessionLogin(sessionSource);
      }

      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  },
);

export default apiClient;
