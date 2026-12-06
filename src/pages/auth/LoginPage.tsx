import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { ApiErrorResponse } from '../../types/auth';
import WisLogo from '../../components/WisLogo';
import loginHeroImg from '../../assets/login-hero.jpg';

interface FieldErrors {
  username?: string;
  pin?: string;
}

function validateUsername(value: string): string | undefined {
  const normalized = value.trim().toLowerCase();
  if (!normalized) {
    return 'Username wajib diisi.';
  }
  if (normalized.length < 5) {
    return 'Username minimal terdiri dari 5 karakter.';
  }
  return undefined;
}

function validatePin(value: string): string | undefined {
  if (!value) {
    return 'PIN 6 digit wajib diisi.';
  }
  if (!/^\d{6}$/.test(value)) {
    return 'PIN harus berupa tepat 6 digit angka (0–9).';
  }
  return undefined;
}

function resolveLoginErrorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const status = error.response?.status;
    const serverMessage = error.response?.data?.message;

    if (status === 401) {
      return serverMessage || 'Username atau PIN yang Anda masukkan salah.';
    }
    if (status === 403) {
      return (
        serverMessage ||
        'Akses ditolak. Pastikan akun Anda aktif dan memiliki peran Admin atau Supervisor.'
      );
    }
    if (status === 429) {
      return 'Terlalu banyak percobaan login. Silakan tunggu beberapa saat lagi.';
    }
    return serverMessage || 'Gagal terhubung ke server. Silakan coba kembali.';
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Terjadi kesalahan saat memproses login. Silakan coba kembali.';
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginWeb } = useAuth();

  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [touched, setTouched] = useState({ username: false, pin: false });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showLogoutToast, setShowLogoutToast] = useState<boolean>(() => {
    const fromState = Boolean(
      (location.state as { logoutSuccess?: boolean } | null)?.logoutSuccess,
    );
    const fromStorage = sessionStorage.getItem('wis_logout_toast') === '1';
    return fromState || fromStorage;
  });

  const usernameRef = useRef<HTMLInputElement>(null);
  const pinRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const state = location.state as { logoutSuccess?: boolean } | null;
    const fromStorage = sessionStorage.getItem('wis_logout_toast') === '1';

    if (fromStorage) {
      sessionStorage.removeItem('wis_logout_toast');
      setShowLogoutToast(true);
    }

    if (state?.logoutSuccess) {
      setShowLogoutToast(true);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    if (!showLogoutToast) return;
    const timer = window.setTimeout(() => setShowLogoutToast(false), 4500);
    return () => window.clearTimeout(timer);
  }, [showLogoutToast]);

  const handleUsernameChange = (rawValue: string) => {
    const normalized = rawValue.replace(/\s+/g, '').toLowerCase();
    setUsername(normalized);
    setServerError(null);

    if (fieldErrors.username && !validateUsername(normalized)) {
      setFieldErrors((prev) => ({ ...prev, username: undefined }));
    }
  };

  const handleUsernameBlur = () => {
    const normalized = username.trim().toLowerCase();
    setUsername(normalized);
    if (normalized.length > 0 || touched.username) {
      setTouched((prev) => ({ ...prev, username: true }));
      setFieldErrors((prev) => ({
        ...prev,
        username: validateUsername(normalized),
      }));
    }
  };

  const handlePinChange = (rawValue: string) => {
    const digitsOnly = rawValue.replace(/\D/g, '').slice(0, 6);
    setPin(digitsOnly);
    setServerError(null);

    if (fieldErrors.pin && !validatePin(digitsOnly)) {
      setFieldErrors((prev) => ({ ...prev, pin: undefined }));
    }
  };

  const handlePinBlur = () => {
    if (pin.length > 0 || touched.pin) {
      setTouched((prev) => ({ ...prev, pin: true }));
      setFieldErrors((prev) => ({
        ...prev,
        pin: validatePin(pin),
      }));
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);

    const normalizedUsername = username.trim().toLowerCase();
    setUsername(normalizedUsername);

    const usernameError = validateUsername(normalizedUsername);
    const pinError = validatePin(pin);

    setTouched({ username: true, pin: true });
    setFieldErrors({ username: usernameError, pin: pinError });

    if (usernameError) {
      usernameRef.current?.focus();
      return;
    }
    if (pinError) {
      pinRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      // TODO: Integrate with backend API (POST /auth/login)
      await loginWeb({
        username: normalizedUsername,
        pin,
      });
      navigate('/dashboard', { replace: true });
    } catch (error) {
      setServerError(resolveLoginErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-white lg:flex">
      {/* Logout Success Toast Pop-up */}
      {showLogoutToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-5 right-5 z-50 flex w-[min(92vw,22rem)] items-start gap-3 rounded-xl border border-emerald-200 bg-white p-4 shadow-xl shadow-slate-900/10"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900">Berhasil Keluar</p>
            <p className="mt-0.5 text-xs text-slate-600">
              Sesi Anda telah diakhiri dengan aman.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowLogoutToast(false)}
            aria-label="Tutup notifikasi"
            className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Left Hero Illustration Panel (58.4% width matching reference) */}
      <aside className="relative hidden shrink-0 overflow-hidden bg-[#1e293b] lg:block lg:w-[58.4%]">
        <img
          src={loginHeroImg}
          alt="Tim PT WIS Indonesia Services menjaga kebersihan area perkantoran"
          className="h-screen w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/65 via-slate-950/25 to-transparent"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between px-7 py-5">
          <p className="text-xs font-medium tracking-wide text-white/90">
            &copy; 2026 PT WIS.
          </p>
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-white/80"
          />
        </div>
      </aside>

      {/* Right Login Panel (41.6% width, pure white centered form) */}
      <main className="flex min-h-screen flex-1 flex-col items-center justify-center bg-slate-50 px-5 py-10 sm:px-8 lg:bg-white lg:px-12 xl:px-14">
        <div className="w-full max-w-[385px] rounded-2xl border border-slate-200/80 bg-white p-7 shadow-lg shadow-slate-200/40 sm:p-8 lg:border-none lg:p-0 lg:shadow-none">
          {/* Branding Header */}
          <header>
            <WisLogo size="md" className="h-[34px] w-auto" />
            <h1 className="mt-6 text-[36px] font-extrabold leading-[1.08] tracking-[-0.025em] text-[#172033]">
              Portal
            </h1>
            <p className="mt-2 text-[24px] font-bold leading-[1.2] tracking-[-0.015em] text-[#1E47B8]">
              Sistem Monitoring
              <br />
              Kebersihan
            </p>
            <p className="mt-4 text-[13px] italic text-[#64748B]">
              Terdepan dalam pelayanan, terpercaya dalam kualitas
            </p>
          </header>

          {/* Server / Auth Error Banner */}
          {serverError && (
            <div
              role="alert"
              aria-live="assertive"
              className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} method="POST" noValidate className="mt-8 space-y-5">
            {/* Username Field */}
            <div>
              <label
                htmlFor="login-username"
                className="mb-1.5 block text-[13px] font-semibold text-[#334155]"
              >
                Username
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <input
                  ref={usernameRef}
                  id="login-username"
                  name="username"
                  type="text"
                  value={username}
                  onChange={(e) => handleUsernameChange(e.target.value)}
                  onBlur={handleUsernameBlur}
                  autoComplete="username"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  required
                  minLength={5}
                  placeholder="Masukkan Username"
                  aria-invalid={Boolean(fieldErrors.username)}
                  aria-describedby={
                    fieldErrors.username ? 'login-username-error' : undefined
                  }
                  className={`h-[42px] w-full rounded-[8px] border bg-white py-2 pr-4 pl-10 text-base text-slate-900 placeholder:text-[#9CA3AF] transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 sm:text-[13.5px] ${
                    fieldErrors.username
                      ? 'border-red-400 focus-visible:border-red-500 focus-visible:outline-red-500'
                      : 'border-[#E2E8F0] focus-visible:border-[#203A87] focus-visible:outline-[#203A87]'
                  }`}
                />
              </div>
              {fieldErrors.username && (
                <p
                  id="login-username-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-red-600"
                >
                  {fieldErrors.username}
                </p>
              )}
            </div>

            {/* PIN Field */}
            <div>
              <label
                htmlFor="login-pin"
                className="mb-1.5 block text-[13px] font-semibold text-[#334155]"
              >
                PIN
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <input
                  ref={pinRef}
                  id="login-pin"
                  name="pin"
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => handlePinChange(e.target.value)}
                  onBlur={handlePinBlur}
                  autoComplete="current-password"
                  enterKeyHint="done"
                  required
                  placeholder="Masukkan 6 Digit PIN"
                  aria-invalid={Boolean(fieldErrors.pin)}
                  aria-describedby={fieldErrors.pin ? 'login-pin-error' : undefined}
                  className={`h-[42px] w-full rounded-[8px] border bg-white py-2 pr-11 pl-10 text-base tracking-widest text-slate-900 placeholder:tracking-normal placeholder:text-[#9CA3AF] transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 sm:text-[13.5px] ${
                    fieldErrors.pin
                      ? 'border-red-400 focus-visible:border-red-500 focus-visible:outline-red-500'
                      : 'border-[#E2E8F0] focus-visible:border-[#203A87] focus-visible:outline-[#203A87]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPin((prev) => !prev)}
                  aria-pressed={showPin}
                  aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                  className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-[#94A3B8] transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#203A87]"
                >
                  {showPin ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.pin && (
                <p
                  id="login-pin-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-red-600"
                >
                  {fieldErrors.pin}
                </p>
              )}
            </div>

            {/* Submit Button (extra top spacing matching reference layout) */}
            <div className="pt-8">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex h-[45px] w-full cursor-pointer items-center justify-center gap-2 rounded-[8px] bg-[#203A87] px-5 text-[14px] font-semibold text-white shadow-[0_2px_6px_rgba(32,58,135,0.22)] transition-colors hover:bg-[#192F70] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#203A87] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Memverifikasi...</span>
                  </>
                ) : (
                  <span>Login</span>
                )}
              </button>
            </div>
          </form>

          {/* Security Footer */}
          <div className="mt-7 border-t border-slate-100 pt-5 text-center">
            <p className="inline-flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-[#94A3B8]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#203A87]" aria-hidden="true" />
              <span>Akses Terproteksi SSL 256-Bit &bull; Admin</span>
            </p>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400 lg:hidden">
          &copy; 2026 PT WIS Indonesia Services.
        </p>
      </main>
    </div>
  );
}

export default LoginPage;
