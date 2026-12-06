import type {
  AxiosAdapter,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios';
import { AxiosError, AxiosHeaders } from 'axios';
import type {
  ApiErrorResponse,
  AuthUser,
  LogoutResponse,
  QrAreaInfo,
  QrAreaLoginRequest,
  QrAreaLoginResponse,
  QrAreaVerifyResponse,
  RefreshTokenRequest,
  RefreshTokenResponse,
  WebLoginRequest,
  WebLoginResponse,
} from '../types/auth';

const MOCK_DELAY_MS = 350;

const MOCK_QR_AREAS: Record<string, QrAreaInfo> = {
  qr_aktif_01: {
    area_id: 4,
    qr_token: 'qr_aktif_01',
    area_name: 'Toilet Pria Lt. 2',
    building: 'GEDUNG A',
    floor: 'LANTAI 2',
    location_label: 'GEDUNG A • LANTAI 2',
    priority_label: 'Tinggi',
    priority_updated_at: 'Diperbarui 14:00 WIB',
    is_active: true,
  },
  qr_normal_02: {
    area_id: 4,
    qr_token: 'qr_normal_02',
    area_name: 'Lobby Utama',
    building: 'GEDUNG A',
    floor: 'LANTAI 1',
    location_label: 'GEDUNG A • LANTAI 1',
    priority_label: 'Sedang',
    is_active: true,
  },
};

function encodeBase64Url(input: string): string {
  return btoa(input).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function createMockJwt(
  payload: Record<string, unknown>,
  expiresInSeconds: number,
): string {
  const now = Math.floor(Date.now() / 1000);
  const header = encodeBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = encodeBase64Url(
    JSON.stringify({
      ...payload,
      iat: now,
      exp: now + expiresInSeconds,
    }),
  );
  const signature = encodeBase64Url(`mock_sig_${now}_${Math.random().toString(36).slice(2, 8)}`);
  return `${header}.${body}.${signature}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseBody<T>(data: unknown): T {
  if (typeof data === 'string') {
    try {
      return JSON.parse(data) as T;
    } catch {
      return {} as T;
    }
  }
  return (data ?? {}) as T;
}

function buildSuccessResponse<T>(
  config: InternalAxiosRequestConfig,
  status: number,
  data: T,
): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: status === 200 ? 'OK' : 'Created',
    headers: new AxiosHeaders({ 'content-type': 'application/json' }),
    config,
  };
}

function buildErrorResponse(
  config: InternalAxiosRequestConfig,
  status: number,
  message: string,
  code?: string,
): AxiosError<ApiErrorResponse> {
  const payload: ApiErrorResponse = { message, status, code };
  const response: AxiosResponse<ApiErrorResponse> = {
    data: payload,
    status,
    statusText: message,
    headers: new AxiosHeaders({ 'content-type': 'application/json' }),
    config,
  };

  return new AxiosError<ApiErrorResponse>(
    message,
    code ?? `ERR_MOCK_${status}`,
    config,
    undefined,
    response,
  );
}

function normalizeUrlPath(config: InternalAxiosRequestConfig): {
  pathname: string;
  searchParams: URLSearchParams;
} {
  const rawUrl = config.url ?? '';
  const fakeOrigin = 'http://mock.local';
  const parsed = new URL(rawUrl, fakeOrigin);

  if (config.params && typeof config.params === 'object') {
    for (const [key, value] of Object.entries(config.params as Record<string, unknown>)) {
      if (value !== undefined && value !== null) {
        parsed.searchParams.set(key, String(value));
      }
    }
  }

  // Strip `/api` prefix if present in relative or full URL
  const pathname = parsed.pathname.replace(/^\/api(?=\/|$)/, '');
  return { pathname, searchParams: parsed.searchParams };
}

/**
 * Mock Axios Adapter for Week 1 development & browser testing.
 * Active ONLY when `import.meta.env.VITE_USE_MOCK_API === 'true'`.
 */
export const mockApiAdapter: AxiosAdapter = async (config) => {
  await sleep(MOCK_DELAY_MS);

  const method = (config.method ?? 'get').toUpperCase();
  const { pathname, searchParams } = normalizeUrlPath(config);

  // 1. POST /auth/login (Web Portal)
  if (method === 'POST' && pathname === '/auth/login') {
    const body = parseBody<WebLoginRequest>(config.data);
    const username = (body.username ?? '').trim().toLowerCase();
    const pin = (body.pin ?? '').trim();

    if (username === 'admin' && pin === '123456') {
      const user: AuthUser = {
        id: 1,
        username: 'admin',
        full_name: 'Admin WIS',
        role: 'supervisor',
        is_active: true,
      };

      const response: WebLoginResponse = {
        access_token: createMockJwt(
          { sub: user.id, username: user.username, role: user.role, source: 'web' },
          900, // 15 minutes
        ),
        refresh_token: createMockJwt(
          { sub: user.id, username: user.username, type: 'refresh', source: 'web' },
          60 * 60 * 24 * 7, // 7 days
        ),
        user,
        message: 'Login berhasil',
      };

      return buildSuccessResponse(config, 200, response);
    }

    throw buildErrorResponse(config, 401, 'Username atau PIN salah', 'INVALID_CREDENTIALS');
  }

  // 2. GET /auth/qr-area/verify?token=...
  if (method === 'GET' && pathname === '/auth/qr-area/verify') {
    const token = (searchParams.get('token') ?? '').trim();
    const area = MOCK_QR_AREAS[token];

    if (area) {
      const response: QrAreaVerifyResponse = {
        valid: true,
        area,
        message: 'QR Area valid',
      };
      return buildSuccessResponse(config, 200, response);
    }

    throw buildErrorResponse(
      config,
      404,
      'Kode QR area tidak ditemukan. Pastikan Anda memindai stiker QR resmi pada area.',
      'QR_NOT_FOUND',
    );
  }

  // 3. POST /auth/qr-area/login
  if (method === 'POST' && pathname === '/auth/qr-area/login') {
    const body = parseBody<QrAreaLoginRequest>(config.data);
    const username = (body.username ?? '').trim().toLowerCase();
    const pin = (body.pin ?? '').trim();
    const qrToken = (body.qr_token ?? '').trim();

    const area = MOCK_QR_AREAS[qrToken];
    if (!area) {
      throw buildErrorResponse(
        config,
        404,
        'Kode QR area tidak ditemukan.',
        'QR_NOT_FOUND',
      );
    }

    if (pin === '123456' && username === 'cleaner') {
      const user: AuthUser = {
        id: 101,
        username: 'cleaner',
        full_name: 'Cleaner WIS',
        role: 'cleaner',
        is_active: true,
      };

      const response: QrAreaLoginResponse = {
        access_token: createMockJwt(
          { sub: user.id, username: user.username, role: user.role, area_id: 4, source: 'qr' },
          900,
        ),
        refresh_token: createMockJwt(
          { sub: user.id, username: user.username, type: 'refresh', source: 'qr' },
          60 * 60 * 24,
        ),
        user,
        area_id: 4,
        area_name: area.area_name,
        location_label: area.location_label,
        message: 'Login QR Area berhasil',
      };

      return buildSuccessResponse(config, 200, response);
    }

    if (pin === '123456' && username === 'admin') {
      const user: AuthUser = {
        id: 1,
        username: 'admin',
        full_name: 'Admin WIS',
        role: 'supervisor',
        is_active: true,
      };

      const response: QrAreaLoginResponse = {
        access_token: createMockJwt(
          { sub: user.id, username: user.username, role: user.role, area_id: 4, source: 'qr' },
          900,
        ),
        refresh_token: createMockJwt(
          { sub: user.id, username: user.username, type: 'refresh', source: 'qr' },
          60 * 60 * 24,
        ),
        user,
        area_id: 4,
        area_name: area.area_name,
        location_label: area.location_label,
        message: 'Login QR Area berhasil',
      };

      return buildSuccessResponse(config, 200, response);
    }

    throw buildErrorResponse(config, 401, 'Username atau PIN salah', 'INVALID_CREDENTIALS');
  }

  // 4. POST /auth/refresh-token & POST /auth/qr-area/refresh-token
  if (
    method === 'POST' &&
    (pathname === '/auth/refresh-token' || pathname === '/auth/qr-area/refresh-token')
  ) {
    const body = parseBody<RefreshTokenRequest>(config.data);
    const refreshToken = (body.refresh_token ?? '').trim();

    if (!refreshToken) {
      throw buildErrorResponse(
        config,
        401,
        'Refresh token tidak ditemukan atau tidak valid.',
        'INVALID_REFRESH_TOKEN',
      );
    }

    const source = pathname.includes('qr-area') ? 'qr' : 'web';
    const response: RefreshTokenResponse = {
      access_token: createMockJwt({ type: 'access', source, rotated: true }, 900),
      refresh_token: createMockJwt({ type: 'refresh', source, rotated: true }, 60 * 60 * 24 * 7),
      message: 'Token berhasil diperbarui',
    };

    return buildSuccessResponse(config, 200, response);
  }

  // 5. POST /auth/logout
  if (method === 'POST' && pathname === '/auth/logout') {
    const response: LogoutResponse = {
      message: 'Logout berhasil',
    };
    return buildSuccessResponse(config, 200, response);
  }

  throw buildErrorResponse(
    config,
    404,
    `Mock endpoint tidak ditemukan: ${method} ${pathname}`,
    'MOCK_NOT_FOUND',
  );
};
