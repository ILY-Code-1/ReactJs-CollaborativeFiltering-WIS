import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Copy,
  Download,
  Droplets,
  ExternalLink,
  Eye,
  Printer,
  QrCode,
  RefreshCw,
  Ruler,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import type { Area, AreaCategory, QrTokenStatus } from '../../types/data';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  SearchInput,
  SelectInput,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { Pagination } from './Pagination';

const PAGE_SIZE = 6;

interface QrCodeTabProps {
  areas: Area[];
  categories: AreaCategory[];
  onRotateToken: (areaId: number) => void;
}

/** Deterministic pseudo-random bit matrix for a crisp 21x21 QR-like SVG. */
function buildQrMatrix(seed: string, size = 21): boolean[][] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const nextBit = () => {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    return (hash >>> 0) % 100 < 52;
  };

  const matrix: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false),
  );

  const drawFinder = (ox: number, oy: number) => {
    for (let y = 0; y < 7; y += 1) {
      for (let x = 0; x < 7; x += 1) {
        const border = x === 0 || x === 6 || y === 0 || y === 6;
        const inner = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        matrix[oy + y][ox + x] = border || inner;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(size - 7, 0);
  drawFinder(0, size - 7);

  const isReserved = (x: number, y: number) => {
    const topLeft = x < 8 && y < 8;
    const topRight = x >= size - 8 && y < 8;
    const bottomLeft = x < 8 && y >= size - 8;
    const centerBadge = x >= 7 && x <= 13 && y >= 8 && y <= 12;
    return topLeft || topRight || bottomLeft || centerBadge;
  };

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (!isReserved(x, y)) {
        matrix[y][x] = nextBit();
      }
    }
  }

  return matrix;
}

function DeterministicQrSvg({
  token,
  size = 176,
  withBadge = true,
}: {
  token: string;
  size?: number;
  withBadge?: boolean;
}) {
  const modules = 21;
  const matrix = useMemo(() => buildQrMatrix(token, modules), [token]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${modules} ${modules}`}
      role="img"
      aria-label={`QR Code untuk token ${token}`}
      className="block"
    >
      <rect width={modules} height={modules} fill="#FFFFFF" rx="1" />
      {matrix.map((row, y) =>
        row.map((filled, x) =>
          filled ? (
            <rect
              key={`${x}-${y}`}
              x={x + 0.08}
              y={y + 0.08}
              width={0.86}
              height={0.86}
              rx={0.18}
              fill="#0F172A"
            />
          ) : null,
        ),
      )}
      {withBadge && (
        <g>
          <rect
            x={6.9}
            y={8.2}
            width={7.2}
            height={4.6}
            rx={1.1}
            fill="#1D4ED8"
            stroke="#FFFFFF"
            strokeWidth={0.55}
          />
          <text
            x={10.5}
            y={11.35}
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="2.55"
            fontWeight="800"
            fontFamily="Inter, ui-sans-serif, system-ui, sans-serif"
            letterSpacing="0.2"
          >
            WIS
          </text>
        </g>
      )}
    </svg>
  );
}

export function QrCodeTab({ areas, categories, onRotateToken }: QrCodeTabProps) {
  const { showToast } = useToast();

  // Filters & pagination
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | QrTokenStatus>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // Selected area for right preview column
  const [selectedAreaId, setSelectedAreaId] = useState<number>(areas[0]?.id ?? 0);

  // QR Detail Modal
  const [detailArea, setDetailArea] = useState<Area | null>(null);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filteredAreas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return areas.filter((a) => {
      if (categoryFilter !== 'all' && String(a.category_id) !== categoryFilter) return false;
      if (statusFilter !== 'all' && a.qr_token_status !== statusFilter) return false;
      if (q) {
        const matchName = a.name.toLowerCase().includes(q);
        const matchCode = a.code.toLowerCase().includes(q);
        const matchToken = a.qr_token.toLowerCase().includes(q);
        if (!matchName && !matchCode && !matchToken) return false;
      }
      return true;
    });
  }, [areas, categoryFilter, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredAreas.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedAreas = filteredAreas.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const selectedArea =
    areas.find((a) => a.id === selectedAreaId) ?? filteredAreas[0] ?? areas[0] ?? null;

  const handleCopyTokenUrl = async (area: Area) => {
    const url = `${window.location.origin}/area/${area.qr_token}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(`URL token ${area.code} berhasil disalin ke clipboard.`);
    } catch {
      showToast(`URL token: ${url}`, 'info');
    }
  };

  const handlePrintSheet = (area: Area) => {
    setSelectedAreaId(area.id);
    showToast(`Menyiapkan lembar cetak A5 untuk ${area.name} (${area.code})...`, 'info');
    window.setTimeout(() => {
      window.print();
    }, 150);
  };

  const handleDownloadSheet = (area: Area) => {
    const modules = 21;
    const matrix = buildQrMatrix(area.qr_token, modules);
    const rects = matrix
      .flatMap((row, y) =>
        row.map((filled, x) =>
          filled
            ? `<rect x="${(90 + x * 10).toFixed(1)}" y="${(140 + y * 10).toFixed(
                1,
              )}" width="8.6" height="8.6" rx="1.6" fill="#0F172A" />`
            : '',
        ),
      )
      .filter(Boolean)
      .join('');

    const svgContent = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="390" height="540" viewBox="0 0 390 540">
  <rect width="390" height="540" rx="16" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
  <text x="195" y="42" text-anchor="middle" font-family="Inter, sans-serif" font-size="11" font-weight="700" fill="#2563EB" letter-spacing="1.2">WIS FACILITY MANAGEMENT</text>
  <text x="195" y="60" text-anchor="middle" font-family="Inter, sans-serif" font-size="10" font-weight="600" fill="#64748B">TITIK INSPEKSI KEBERSIHAN RESMI</text>
  <rect x="115" y="72" width="160" height="22" rx="11" fill="#EFF6FF"/>
  <text x="195" y="87" text-anchor="middle" font-family="Inter, sans-serif" font-size="10.5" font-weight="700" fill="#1D4ED8">ZONA CHECKLIST #${area.code}</text>
  <text x="195" y="114" text-anchor="middle" font-family="Inter, sans-serif" font-size="18" font-weight="800" fill="#0F172A">${area.name.toUpperCase()}</text>
  <text x="195" y="130" text-anchor="middle" font-family="Inter, sans-serif" font-size="11" font-weight="600" fill="#64748B">${area.building} — ${area.floor}</text>
  ${rects}
  <rect x="159" y="222" width="72" height="46" rx="10" fill="#1D4ED8" stroke="#FFFFFF" stroke-width="4"/>
  <text x="195" y="252" text-anchor="middle" font-family="Inter, sans-serif" font-size="20" font-weight="800" fill="#FFFFFF">WIS</text>
  <text x="195" y="385" text-anchor="middle" font-family="Inter, sans-serif" font-size="11" fill="#475569">Pindai QR ini menggunakan aplikasi WIS Cleaner</text>
  <text x="195" y="402" text-anchor="middle" font-family="Inter, sans-serif" font-size="11" fill="#475569">untuk memulai atau menyelesaikan sesi checklist.</text>
  <line x1="32" y1="485" x2="358" y2="485" stroke="#E2E8F0" stroke-width="1"/>
  <text x="32" y="510" font-family="monospace" font-size="10" fill="#64748B">SHA256: ${area.qr_sha256}</text>
  <text x="358" y="510" text-anchor="end" font-family="Inter, sans-serif" font-size="10" font-weight="700" fill="#64748B">VERSI 3.2.0</text>
</svg>`;

    const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `QR-A5-${area.code}-${area.qr_token}.svg`;
    link.click();
    URL.revokeObjectURL(url);
    showToast(`Lembar siap cetak A5 (${area.code}) berhasil diunduh.`);
  };

  const handleRotate = (area: Area) => {
    onRotateToken(area.id);
    showToast(`Token QR untuk ${area.name} (${area.code}) berhasil diperbarui & diaktifkan.`);
  };

  return (
    <>
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* LEFT COLUMN: Filter + 2-col QR Area Grid */}
        <Card>
          <div className="flex flex-wrap items-center gap-2.5 border-b border-[#EEF2F6] p-5">
            <SelectInput
              aria-label="Filter kategori QR"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-44"
            >
              <option value="all">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={String(cat.id)}>
                  {cat.name}
                </option>
              ))}
            </SelectInput>

            <SelectInput
              aria-label="Filter status token"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | QrTokenStatus);
                setPage(1);
              }}
              className="w-full sm:w-48"
            >
              <option value="all">Semua Status Token</option>
              <option value="aktif">Aktif</option>
              <option value="segera_berakhir">Segera Berakhir</option>
            </SelectInput>

            <SearchInput
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama area atau ID token..."
              className="min-w-[200px] flex-1"
            />
          </div>

          <div className="p-5">
            {paginatedAreas.length === 0 ? (
              <EmptyState
                icon={QrCode}
                title="Titik QR tidak ditemukan"
                description="Sesuaikan filter kategori, status token, atau kata kunci pencarian."
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {paginatedAreas.map((area) => {
                  const isSelected = selectedArea?.id === area.id;
                  const isExpiring = area.qr_token_status === 'segera_berakhir';
                  const catName = categoryMap.get(area.category_id)?.name ?? 'Area';

                  return (
                    <div
                      key={area.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedAreaId(area.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedAreaId(area.id);
                        }
                      }}
                      className={`flex cursor-pointer flex-col justify-between rounded-2xl border p-4 transition-all ${
                        isSelected
                          ? 'border-[#2563EB] bg-[#F8FBFF] ring-2 ring-[#2563EB]/15'
                          : 'border-[#E6EBF2] bg-white hover:border-[#CBD5E1]'
                      }`}
                    >
                      <div>
                        {/* Top row */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center rounded-md bg-[#EFF6FF] px-2 py-0.5 font-mono text-[11px] font-bold text-[#1D4ED8] ring-1 ring-blue-200/80 ring-inset">
                              {area.code}
                            </span>
                            {isExpiring ? (
                              <Badge className="bg-amber-50 text-amber-800 ring-amber-200">
                                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                                Segera Berakhir
                              </Badge>
                            ) : (
                              <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                Aktif
                              </Badge>
                            )}
                          </div>

                          <div className="shrink-0 rounded-lg border border-[#E2E8F0] bg-white p-1">
                            <DeterministicQrSvg
                              token={area.qr_token}
                              size={32}
                              withBadge={false}
                            />
                          </div>
                        </div>

                        {/* Area name & category */}
                        <div className="mt-2.5">
                          <h3 className="text-[14px] font-bold text-[#0F172A]">{area.name}</h3>
                          <p className="text-[11.5px] text-[#64748B]">Kategori: {catName}</p>
                        </div>

                        {/* Inset metadata box */}
                        <div className="mt-3 space-y-1.5 rounded-xl bg-slate-50 p-3 text-[11.5px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#64748B]">Token Enkripsi:</span>
                            <span className="truncate font-mono font-semibold text-[#1D4ED8]">
                              {area.qr_token}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#64748B]">Masa Berlaku:</span>
                            <span
                              className={`font-semibold ${
                                isExpiring ? 'text-red-600' : 'text-[#0F172A]'
                              }`}
                            >
                              {area.qr_expires_label}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#64748B]">Log Scan Terakhir:</span>
                            <span className="truncate font-medium text-[#334155]">
                              {area.qr_last_scan_by} ({area.qr_last_scan_at})
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Bottom buttons */}
                      <div
                        className="mt-3.5 flex items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isExpiring ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleRotate(area)}
                              className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-amber-700 px-3 text-[11.5px] font-semibold text-white transition-colors hover:bg-amber-800"
                            >
                              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                              Perbarui Token Sekarang
                            </button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handlePrintSheet(area)}
                            >
                              Cetak A5
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              variant="primary"
                              size="sm"
                              icon={Printer}
                              className="flex-1"
                              onClick={() => handlePrintSheet(area)}
                            >
                              Cetak Akrilik (A5)
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              icon={Eye}
                              onClick={() => setDetailArea(area)}
                            >
                              Detail
                            </Button>
                            <button
                              type="button"
                              title="Rotasi token QR"
                              aria-label={`Rotasi token ${area.name}`}
                              onClick={() => handleRotate(area)}
                              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-[#E2E8F0] bg-white text-[#475569] transition-colors hover:bg-slate-50 hover:text-[#1D4ED8]"
                            >
                              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalItems={filteredAreas.length}
            pageSize={PAGE_SIZE}
            itemLabel="titik QR terpasang"
            onPageChange={setPage}
          />
        </Card>

        {/* RIGHT COLUMN: Sticky Preview + Pemasangan Fisik */}
        <div className="space-y-4 xl:sticky xl:top-5">
          {/* Card 1: Pratinjau Lembar Fisik */}
          <Card className="p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-bold text-[#0F172A]">Pratinjau Lembar Fisik</h2>
              <Badge className="bg-[#EFF6FF] text-[#1D4ED8] ring-blue-200/80">Format A5</Badge>
            </div>

            {selectedArea ? (
              <>
                {/* Inner crisp A5 physical sheet card */}
                <div className="mt-4 rounded-2xl border border-[#CBD5E1] bg-white p-5 text-center shadow-sm">
                  <p className="text-[10px] font-extrabold tracking-[0.1em] text-[#2563EB] uppercase">
                    WIS FACILITY MANAGEMENT
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold tracking-[0.04em] text-[#64748B] uppercase">
                    TITIK INSPEKSI KEBERSIHAN RESMI
                  </p>

                  <div className="mt-3 inline-flex items-center rounded-full bg-[#EFF6FF] px-3 py-0.5 text-[10.5px] font-bold text-[#1D4ED8] ring-1 ring-blue-200/80 ring-inset">
                    ZONA CHECKLIST #{selectedArea.code}
                  </div>

                  <h3 className="mt-2.5 text-[16px] font-extrabold tracking-tight text-[#0F172A] uppercase">
                    {selectedArea.name}
                  </h3>
                  <p className="mt-0.5 text-[11px] font-semibold text-[#64748B]">
                    {selectedArea.building} — {selectedArea.floor}
                  </p>

                  {/* QR Code box */}
                  <div className="mx-auto mt-4 inline-flex rounded-xl border border-[#E2E8F0] bg-white p-2.5 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
                    <DeterministicQrSvg token={selectedArea.qr_token} size={164} withBadge />
                  </div>

                  <p className="mt-3.5 text-[11px] leading-relaxed text-[#475569]">
                    Pindai QR ini menggunakan aplikasi WIS Cleaner untuk memulai atau menyelesaikan
                    sesi checklist kebersihan.
                  </p>

                  <div className="mt-4 flex items-center justify-between border-t border-[#F1F5F9] pt-2.5 font-mono text-[9.5px] font-semibold text-[#94A3B8]">
                    <span>SHA256: {selectedArea.qr_sha256}</span>
                    <span>VERSI 3.2.0</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 space-y-2">
                  <Button
                    variant="primary"
                    icon={Download}
                    className="w-full"
                    onClick={() => handleDownloadSheet(selectedArea)}
                  >
                    Unduh Lembar Siap Cetak (PDF / PNG)
                  </Button>
                  <Button
                    variant="secondary"
                    icon={Copy}
                    className="w-full"
                    onClick={() => handleCopyTokenUrl(selectedArea)}
                  >
                    Salin URL Token Otentikasi
                  </Button>
                </div>
              </>
            ) : (
              <EmptyState title="Pilih area" description="Klik kartu area untuk melihat pratinjau QR." />
            )}
          </Card>

          {/* Card 2: Panduan Pemasangan Fisik */}
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
              <h2 className="text-[13.5px] font-bold text-[#0F172A]">Panduan Pemasangan Fisik</h2>
            </div>

            <ul className="mt-3.5 space-y-3">
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8]">
                  <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <p className="text-[12px] leading-relaxed text-[#475569]">
                  Pasang lembar QR pada ketinggian ideal{' '}
                  <strong className="font-semibold text-[#0F172A]">140–150 cm</strong> dari
                  permukaan lantai di dekat pintu masuk area.
                </p>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                  <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <p className="text-[12px] leading-relaxed text-[#475569]">
                  Gunakan{' '}
                  <strong className="font-semibold text-[#0F172A]">
                    pelindung akrilik tahan air
                  </strong>{' '}
                  atau laminasi doff untuk area basah seperti toilet, pantry, dan area wudhu.
                </p>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <p className="text-[12px] leading-relaxed text-[#475569]">
                  <strong className="font-semibold text-[#0F172A]">
                    Hindari pantulan cahaya lampu
                  </strong>{' '}
                  langsung agar kamera petugas dapat memindai QR dengan cepat tanpa silau.
                </p>
              </li>
            </ul>
          </Card>
        </div>
      </div>

      {/* QR Detail Modal */}
      <Modal
        isOpen={detailArea !== null}
        onClose={() => setDetailArea(null)}
        title="Detail Token QR Area"
        description="Informasi keamanan token QR dan tautan langsung simulasi pemindaian."
        footer={
          detailArea ? (
            <>
              <Button variant="secondary" onClick={() => setDetailArea(null)}>
                Tutup
              </Button>
              <Button
                variant="secondary"
                icon={Copy}
                onClick={() => handleCopyTokenUrl(detailArea)}
              >
                Salin URL
              </Button>
              <Link
                to={`/area/${detailArea.qr_token}`}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] bg-[#1D4ED8] px-3.5 text-[12.5px] font-semibold text-white shadow-[0_1px_2px_rgba(29,78,216,0.25)] transition-colors hover:bg-[#1E40AF]"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Buka Halaman QR
              </Link>
            </>
          ) : null
        }
      >
        {detailArea && (
          <div className="space-y-4">
            <div className="flex items-center gap-4 rounded-xl border border-[#E6EBF2] bg-[#F8FAFC] p-4">
              <div className="shrink-0 rounded-xl border border-[#E2E8F0] bg-white p-2">
                <DeterministicQrSvg token={detailArea.qr_token} size={92} withBadge />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center rounded-md bg-[#EFF6FF] px-2 py-0.5 font-mono text-[11px] font-bold text-[#1D4ED8] ring-1 ring-blue-200/80 ring-inset">
                    {detailArea.code}
                  </span>
                  <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    {detailArea.qr_token_status === 'segera_berakhir'
                      ? 'Segera Berakhir'
                      : 'Aktif'}
                  </Badge>
                </div>
                <p className="text-[15px] font-bold text-[#0F172A]">{detailArea.name}</p>
                <p className="text-[12px] text-[#64748B]">
                  {detailArea.building} — {detailArea.floor} •{' '}
                  {categoryMap.get(detailArea.category_id)?.name ?? 'Area'}
                </p>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-[#E6EBF2] bg-white p-4 text-[12.5px]">
              <div className="flex justify-between gap-3">
                <span className="text-[#64748B]">Token Enkripsi</span>
                <span className="font-mono font-semibold text-[#1D4ED8]">
                  {detailArea.qr_token}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#64748B]">URL Otentikasi</span>
                <Link
                  to={`/area/${detailArea.qr_token}`}
                  className="truncate font-mono font-semibold text-[#1D4ED8] hover:underline"
                >
                  /area/{detailArea.qr_token}
                </Link>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#64748B]">Checksum SHA256</span>
                <span className="font-mono font-medium text-[#334155]">
                  {detailArea.qr_sha256}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#64748B]">Masa Berlaku</span>
                <span className="font-semibold text-[#0F172A]">{detailArea.qr_expires_label}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#64748B]">Scan Terakhir</span>
                <span className="font-medium text-[#334155]">
                  {detailArea.qr_last_scan_by} ({detailArea.qr_last_scan_at})
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
