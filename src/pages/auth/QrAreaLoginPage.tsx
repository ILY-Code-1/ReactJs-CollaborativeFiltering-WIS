import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  QrCode,
  RefreshCw,
  ShieldAlert,
  User,
  X,
} from 'lucide-react';
import apiClient from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { saveLastQrToken } from '../../utils/storage';
import type {
  ApiErrorResponse,
  QrAreaInfo,
} from '../../types/auth';
import WisLogo from '../../components/WisLogo';
import InfoDialogModal, {
  type InfoDialogContent,
} from '../../components/InfoDialogModal';

type FooterTopic = 'compliance' | 'support' | 'privacy';

const FOOTER_DIALOG_CONTENT: Record<FooterTopic, InfoDialogContent> = {
  compliance: {
    title: 'Protokol Kepatuhan Area',
    subtitle: 'Standar Operasional PT WIS Indonesia Services',
    paragraphs: [
      'Setiap petugas kebersihan (Cleaner) dan pengawas (Supervisor) wajib memindai kode QR resmi yang terpasang di lokasi fisik area sebelum memulai checklist atau inspeksi.',
    ],
    bullets: [
      'Gunakan akun dan PIN pribadi; dilarang membagikan PIN kepada petugas lain.',
      'Area berstatus Prioritas Tinggi memerlukan pengecekan ekstra pada titik sanitasi dan frekuensi pembersihan.',
      'Seluruh aktivitas login dan pengisian form tercatat secara otomatis dengan stempel waktu WIB.',
    ],
  },
  support: {
    title: 'Dukungan Teknis Lapangan',
    subtitle: 'Helpdesk Operasional WIS Monitoring Kebersihan',
    paragraphs: [
      'Apabila Anda mengalami kendala saat memindai kode QR, lupa PIN 6 digit, atau status plotting area tidak sesuai jadwal shift Anda, segera hubungi koordinator area.',
    ],
    bullets: [
      'Hubungi Supervisor Shift bertugas untuk verifikasi plotting & reset PIN.',
      'Laporkan stiker QR yang rusak atau tidak terbaca agar dapat diganti oleh tim operasional.',
      'Jam layanan dukungan operasional: Senin–Minggu, 06:00–22:00 WIB.',
    ],
  },
  privacy: {
    title: 'Kebijakan Privasi',
    subtitle: 'Perlindungan Data Internal Petugas',
    paragraphs: [
      'Data autentikasi (username, PIN terenkripsi, waktu pindai QR, dan ID area) digunakan semata-mata untuk pencatatan kehadiran kerja, validasi inspeksi kebersihan, dan peningkatan kualitas layanan.',
      'Sesi perangkat menggunakan token akses sementara dengan rotasi otomatis guna menjaga keamanan akun Anda.',
    ],
  },
};

interface FieldErrors {
  username?: string;
  pin?: string;
}

function validateUsername(value: string): string | undefined {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return 'Username wajib diisi.';
  if (normalized.length < 5) return 'Username minimal terdiri dari 5 karakter.';
  return undefined;
}

function validatePin(value: string): string | undefined {
  if (!value) return 'PIN pribadi 6 digit wajib diisi.';
  if (!/^\d{6}$/.test(value)) return 'PIN harus berupa tepat 6 digit angka (0–9).';
  return undefined;
}

function QrVerificationSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Memverifikasi kode QR area"
      className="w-full max-w-[420px] animate-pulse rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-8"
    >
      <div className="flex flex-col items-center">
        <div className="h-12 w-12 rounded-2xl bg-slate-200" />
        <div className="mt-4 h-6 w-44 rounded-lg bg-slate-200" />
        <div className="mt-2 h-3.5 w-36 rounded bg-slate-100" />
        <div className="mt-5 h-16 w-full rounded-xl bg-slate-100" />
      </div>
      <div className="mt-6 space-y-4">
        <div className="mx-auto h-4 w-36 rounded bg-slate-200" />
        <div className="h-12 w-full rounded-xl bg-slate-100" />
        <div className="h-12 w-full rounded-xl bg-slate-100" />
        <div className="h-12 w-full rounded-xl bg-slate-200" />
      </div>
    </div>
  );
}

export function QrAreaLoginPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { loginQrArea } = useAuth();

  const [verifyStatus, setVerifyStatus] = useState<'loading' | 'valid' | 'invalid'>(
    'loading',
  );
  const [areaInfo, setAreaInfo] = useState<QrAreaInfo | null>(null);
  const [invalidMessage, setInvalidMessage] = useState<string>(
    'Kode QR area tidak ditemukan di sistem.',
  );
  const [retryCount, setRetryCount] = useState(0);

  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [touched, setTouched] = useState({ username: false, pin: false });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [activeDialog, setActiveDialog] = useState<InfoDialogContent | null>(null);
  const [showLogoutToast, setShowLogoutToast] = useState<boolean>(
    () => sessionStorage.getItem('wis_logout_toast') === '1',
  );

  const usernameRef = useRef<HTMLInputElement>(null);
  const pinRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sessionStorage.getItem('wis_logout_toast') === '1') {
      sessionStorage.removeItem('wis_logout_toast');
      setShowLogoutToast(true);
    }
  }, []);

  useEffect(() => {
    if (!showLogoutToast) return;
    const timer = window.setTimeout(() => setShowLogoutToast(false), 4500);
    return () => window.clearTimeout(timer);
  }, [showLogoutToast]);

  useEffect(() => {
    let isCancelled = false;

    async function verifyQrToken() {
      if (!token || !token.trim()) {
        setVerifyStatus('invalid');
        setInvalidMessage('Token QR Area tidak ditemukan pada tautan.');
        return;
      }

      setVerifyStatus('loading');
      setAreaInfo(null);
      setSubmitError(null);

      try {
        const { data: rawData } = await apiClient.get<unknown>(
          '/auth/qr-area/verify',
          {
            params: { token },
          },
        );

        const rawObj =
          rawData && typeof rawData === 'object'
            ? (rawData as Record<string, unknown>)
            : {};
        const unwrapped =
          rawObj.data && typeof rawObj.data === 'object'
            ? (rawObj.data as Record<string, unknown>)
            : rawObj;
        const areaObj =
          unwrapped.area && typeof unwrapped.area === 'object'
            ? (unwrapped.area as Record<string, unknown>)
            : unwrapped;

        const hasArea = Boolean(areaObj.area_id ?? areaObj.id ?? areaObj.area_name ?? areaObj.name);
        const isValid = unwrapped.valid !== false && hasArea;

        if (!isCancelled) {
          if (isValid) {
            const building = String(areaObj.building ?? '');
            const floor = String(areaObj.floor ?? '');
            const locationLabel = String(
              areaObj.location_label ??
                ([building, floor].filter(Boolean).join(' • ') || 'Area Operasional'),
            );
            const rawPriority = String(areaObj.priority_label ?? areaObj.priority ?? 'Sedang').toLowerCase();
            const priorityLabel: QrAreaInfo['priority_label'] =
              rawPriority === 'tinggi' || rawPriority === 'high'
                ? 'Tinggi'
                : rawPriority === 'rendah' || rawPriority === 'low'
                  ? 'Rendah'
                  : 'Sedang';

            const normalizedArea: QrAreaInfo = {
              area_id: Number(areaObj.area_id ?? areaObj.id ?? 0),
              qr_token: String(areaObj.qr_token ?? token),
              area_name: String(areaObj.area_name ?? areaObj.name ?? 'Area'),
              building,
              floor,
              location_label: locationLabel,
              priority_label: priorityLabel,
              priority_updated_at:
                typeof areaObj.priority_updated_at === 'string'
                  ? areaObj.priority_updated_at
                  : undefined,
              is_active: areaObj.is_active !== false,
            };

            saveLastQrToken(token);
            setAreaInfo(normalizedArea);
            setVerifyStatus('valid');
          } else {
            setVerifyStatus('invalid');
            setInvalidMessage(
              typeof unwrapped.message === 'string'
                ? unwrapped.message
                : 'Kode QR area tidak ditemukan di sistem.',
            );
          }
        }
      } catch (error) {
        if (!isCancelled) {
          setVerifyStatus('invalid');
          if (axios.isAxiosError<ApiErrorResponse>(error)) {
            const status = error.response?.status;
            const serverMsg = error.response?.data?.message;
            if (status === 404) {
              setInvalidMessage(
                serverMsg ||
                  'Kode QR area tidak ditemukan. Pastikan Anda memindai stiker QR resmi yang terpasang di area.',
              );
            } else {
              setInvalidMessage(
                serverMsg ||
                  'Gagal memverifikasi kode QR Area. Periksa koneksi Anda dan coba lagi.',
              );
            }
          } else {
            setInvalidMessage('Gagal memverifikasi kode QR Area.');
          }
        }
      }
    }

    void verifyQrToken();

    return () => {
      isCancelled = true;
    };
  }, [token, retryCount]);

  const handleUsernameChange = (rawValue: string) => {
    const normalized = rawValue.replace(/\s+/g, '').toLowerCase();
    setUsername(normalized);
    setSubmitError(null);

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
    setSubmitError(null);

    if (fieldErrors.pin && !validatePin(digitsOnly)) {
      setFieldErrors((prev) => ({ ...prev, pin: undefined }));
    }
  };

  const handlePinBlur = () => {
    if (pin.length > 0 || touched.pin) {
      setTouched((prev) => ({ ...prev, pin: true }));
      setFieldErrors((prev) => ({ ...prev, pin: validatePin(pin) }));
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;

    setSubmitError(null);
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
      // TODO: Integrate with backend API (POST /auth/qr-area/login)
      const response = await loginQrArea({
        qr_token: token,
        username: normalizedUsername,
        pin,
      });

      if (response.user.role === 'cleaner') {
        navigate(`/cleaner/checklist/${response.area_id}`, { replace: true });
      } else {
        navigate(`/supervisor/inspection/${response.area_id}`, { replace: true });
      }
    } catch (error) {
      if (axios.isAxiosError<ApiErrorResponse>(error)) {
        const status = error.response?.status;
        if (status === 404) {
          setVerifyStatus('invalid');
          setInvalidMessage(
            error.response?.data?.message || 'Kode QR area tidak ditemukan.',
          );
          return;
        }
        setSubmitError(
          error.response?.data?.message ||
            'Username atau PIN tidak valid, atau plotting area Anda tidak aktif.',
        );
      } else if (error instanceof Error) {
        setSubmitError(error.message);
      } else {
        setSubmitError('Gagal masuk ke form area. Silakan coba kembali.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[radial-gradient(ellipse_at_top,_rgba(224,242,254,0.65),_rgba(248,250,252,1)_60%)]">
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
              Sesi form area Anda telah diakhiri dengan aman.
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

      {/* Top Brand Header */}
      <header className="w-full px-5 pt-5 pb-2 sm:px-8 sm:pt-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-3">
            <WisLogo size="sm" />
            <div>
              <p className="text-sm font-bold leading-tight text-slate-900">
                WIS Indonesia
              </p>
              <p className="text-[10px] font-semibold tracking-widest text-slate-500 uppercase">
                Monitoring Cleaning Service
              </p>
            </div>
          </div>

          <Link
            to="/login"
            className="text-xs font-semibold text-[#0369A1] transition-colors hover:text-[#1D4ED8] hover:underline"
          >
            Portal Web
          </Link>
        </div>
      </header>

      {/* Main Centered Mobile-First Card */}
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-6 sm:px-6">
        {verifyStatus === 'loading' && <QrVerificationSkeleton />}

        {verifyStatus === 'invalid' && (
          <section
            aria-labelledby="qr-invalid-title"
            className="w-full max-w-[420px] rounded-2xl border border-red-200/80 bg-white p-7 text-center shadow-xl shadow-slate-200/50 sm:p-8"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600 ring-1 ring-red-100">
              <ShieldAlert className="h-7 w-7" aria-hidden="true" />
            </div>

            <h1
              id="qr-invalid-title"
              className="mt-5 text-xl font-bold text-slate-900"
            >
              QR Area Tidak Ditemukan
            </h1>

            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              {invalidMessage}
            </p>

            {token && (
              <p className="mt-3 inline-block rounded-lg bg-slate-100 px-3 py-1 font-mono text-xs text-slate-500">
                Token: {token}
              </p>
            )}

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => setRetryCount((c) => c + 1)}
                className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369A1]"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Coba Lagi</span>
              </button>
              <Link
                to="/login"
                className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-[#0369A1] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#025684] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369A1]"
              >
                Login Portal Web
              </Link>
            </div>
          </section>
        )}

        {verifyStatus === 'valid' && areaInfo && (
          <section
            aria-labelledby="qr-area-name"
            className="w-full max-w-[420px] rounded-2xl border border-slate-200/70 bg-white p-6 shadow-xl shadow-slate-200/60 sm:p-8"
          >
            {/* Area Identity */}
            <div className="flex flex-col items-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-[#0369A1] ring-1 ring-sky-100">
                <QrCode className="h-6 w-6" aria-hidden="true" />
              </div>

              <h1
                id="qr-area-name"
                className="mt-3.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
              >
                {areaInfo.area_name}
              </h1>
              <p className="mt-1 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                {areaInfo.location_label}
              </p>

              {/* High Priority Warning Banner (ONLY if priority_label === "Tinggi") */}
              {areaInfo.priority_label === 'Tinggi' && (
                <div
                  role="status"
                  className="mt-4 w-full rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-center"
                >
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-0.5 text-[11px] font-bold tracking-wide text-white uppercase">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-white"
                    />
                    PRIORITAS TINGGI
                  </span>
                  <p className="mt-1.5 text-xs font-medium text-red-900">
                    Beri perhatian ekstra pada area ini
                    {areaInfo.priority_updated_at
                      ? ` (${areaInfo.priority_updated_at})`
                      : ''}
                  </p>
                </div>
              )}
            </div>

            {/* Form Header */}
            <div className="mt-6 text-center">
              <h2 className="text-base font-bold text-slate-900">
                Masuk ke Form Area
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Gunakan username dan PIN pribadi Anda
              </p>
            </div>

            {/* Submit Error */}
            {submitError && (
              <div
                role="alert"
                aria-live="assertive"
                className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                  aria-hidden="true"
                />
                <span>{submitError}</span>
              </div>
            )}

            {/* QR Area Login Form */}
            <form
              onSubmit={handleSubmit}
              method="POST"
              noValidate
              className="mt-5 space-y-4"
            >
              <div>
                <label
                  htmlFor="qr-username"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Username
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    ref={usernameRef}
                    id="qr-username"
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
                    placeholder="Masukkan username"
                    aria-invalid={Boolean(fieldErrors.username)}
                    aria-describedby={
                      fieldErrors.username ? 'qr-username-error' : undefined
                    }
                    className={`min-h-12 w-full rounded-xl border bg-slate-50/90 py-2.5 pr-4 pl-10 text-slate-900 placeholder:text-slate-400 transition-colors focus-visible:bg-white focus-visible:outline-2 focus-visible:outline-offset-0 ${
                      fieldErrors.username
                        ? 'border-red-400 focus-visible:border-red-500 focus-visible:outline-red-500'
                        : 'border-slate-200 focus-visible:border-[#0369A1] focus-visible:outline-[#0369A1]'
                    }`}
                  />
                </div>
                {fieldErrors.username && (
                  <p
                    id="qr-username-error"
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-red-600"
                  >
                    {fieldErrors.username}
                  </p>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="qr-pin"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    PIN Pribadi
                  </label>
                  <span className="text-[11px] font-medium text-slate-400">
                    6 Digit Otentikasi
                  </span>
                </div>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    ref={pinRef}
                    id="qr-pin"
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
                    placeholder="••••••"
                    aria-invalid={Boolean(fieldErrors.pin)}
                    aria-describedby={fieldErrors.pin ? 'qr-pin-error' : undefined}
                    className={`min-h-12 w-full rounded-xl border bg-slate-50/90 py-2.5 pr-12 pl-10 tracking-widest text-slate-900 placeholder:tracking-widest placeholder:text-slate-400 transition-colors focus-visible:bg-white focus-visible:outline-2 focus-visible:outline-offset-0 ${
                      fieldErrors.pin
                        ? 'border-red-400 focus-visible:border-red-500 focus-visible:outline-red-500'
                        : 'border-slate-200 focus-visible:border-[#0369A1] focus-visible:outline-[#0369A1]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((prev) => !prev)}
                    aria-pressed={showPin}
                    aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                    className="absolute top-1/2 right-2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0369A1]"
                  >
                    {showPin ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.pin && (
                  <p
                    id="qr-pin-error"
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-red-600"
                  >
                    {fieldErrors.pin}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-1 inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0369A1] px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-sky-900/15 transition-colors hover:bg-[#025684] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369A1] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Memverifikasi Akses...</span>
                  </>
                ) : (
                  <span>Masuk</span>
                )}
              </button>
            </form>

            <div className="mt-5 border-t border-slate-100 pt-4 text-center">
              <p className="text-xs text-slate-400">
                Sistem otomatis mengenali akses Cleaner atau Supervisor.
              </p>
            </div>
          </section>
        )}
      </main>

      {/* Static Info Footer (Opens Native Modal Overlay without losing :token URL) */}
      <footer className="w-full px-5 py-5 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 border-t border-slate-200/70 pt-4 text-xs text-slate-500 sm:flex-row">
          <p>&copy; 2026 PT WIS Indonesia Services.</p>
          <nav aria-label="Informasi kepatuhan dan dukungan" className="flex flex-wrap items-center justify-center gap-5">
            <button
              type="button"
              onClick={() => setActiveDialog(FOOTER_DIALOG_CONTENT.compliance)}
              className="cursor-pointer font-medium text-slate-500 transition-colors hover:text-[#0369A1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369A1]"
            >
              Protokol Kepatuhan
            </button>
            <button
              type="button"
              onClick={() => setActiveDialog(FOOTER_DIALOG_CONTENT.support)}
              className="cursor-pointer font-medium text-slate-500 transition-colors hover:text-[#0369A1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369A1]"
            >
              Dukungan Teknis
            </button>
            <button
              type="button"
              onClick={() => setActiveDialog(FOOTER_DIALOG_CONTENT.privacy)}
              className="cursor-pointer font-medium text-slate-500 transition-colors hover:text-[#0369A1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369A1]"
            >
              Kebijakan Privasi
            </button>
          </nav>
        </div>
      </footer>

      <InfoDialogModal
        content={activeDialog}
        onClose={() => setActiveDialog(null)}
      />
    </div>
  );
}

export default QrAreaLoginPage;
