import { format, parseISO, isValid } from "date-fns";
import { id as localeId } from "date-fns/locale";
import type {
  DeadlineLevel,
  DokumenKelengkapanJenis,
  NotifPengajuanEvent,
  PekerjaanKategori,
  PekerjaanStatus,
  PengajuanStatus,
  PengajuanTipe,
} from "@/types/domain";

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatAngkaID(amount: number): string {
  const safe = Number.isFinite(amount) && amount > 0 ? Math.floor(amount) : 0;
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0,
  }).format(safe);
}

export function parseAngkaID(raw: string): number {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return 0;
  const parsed = Number(digits);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(parsed, 999_999_999_999_999);
}

export function formatRupiahCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000_000).toLocaleString("id-ID", { maximumFractionDigits: 2 })} T`;
  }
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toLocaleString("id-ID", { maximumFractionDigits: 2 })} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} Jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${(abs / 1_000).toLocaleString("id-ID", { maximumFractionDigits: 0 })} Rb`;
  }
  return formatRupiah(amount);
}

export function formatPersen(value: number, decimals = 1): string {
  return `${Number(value || 0).toLocaleString("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

export function formatTanggalID(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const d = parseISO(dateStr);
  if (!isValid(d)) return dateStr;
  return format(d, "dd MMM yyyy", { locale: localeId });
}

export function formatTanggalPanjangID(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const d = parseISO(dateStr);
  if (!isValid(d)) return dateStr;
  return format(d, "dd MMMM yyyy", { locale: localeId });
}

export function formatTanggalWaktuID(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const d = parseISO(dateStr);
  if (!isValid(d)) return dateStr;
  return format(d, "dd MMM yyyy, HH:mm", { locale: localeId });
}

export const KATEGORI_OPTIONS: PekerjaanKategori[] = [
  "PENGADAAN_BARANG_JASA",
  "REHAB_RENOVASI",
];

export const KATEGORI_META: Record<
  PekerjaanKategori,
  {
    label: string;
    shortLabel: string;
    description: string;
    defaultPrefix: string;
    namaPlaceholder: string;
    spkPlaceholder: string;
    badgeClass: string;
    chartColor: string;
  }
> = {
  PENGADAAN_BARANG_JASA: {
    label: "Pengadaan Barang & Jasa",
    shortLabel: "Pengadaan",
    description:
      "Pengadaan alat, server, komputer, kendaraan, ATK, dan jasa konsultansi atau operasional.",
    defaultPrefix: "PBJ-2026-",
    namaPlaceholder: "cth: Pengadaan Perangkat Server Backup Multi-Lokasi",
    spkPlaceholder: "cth: SPK/012/PBJ/2026",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
    chartColor: "#0284c7",
  },
  REHAB_RENOVASI: {
    label: "Rehab & Renovasi",
    shortLabel: "Rehab",
    description:
      "Rehabilitasi, renovasi, perbaikan struktur, dan pemeliharaan gedung atau ruang kerja.",
    defaultPrefix: "RHN-2026-",
    namaPlaceholder: "cth: Rehabilitasi Gedung Aula & Ruang Layanan",
    spkPlaceholder: "cth: SPK/008/RHN/2026",
    badgeClass:
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
    chartColor: "#d97706",
  },
};

export const STATUS_OPTIONS: PekerjaanStatus[] = [
  "DRAFT",
  "BERJALAN",
  "TERKENDALA",
  "SELESAI",
  "DIBATALKAN",
];

export const STATUS_META: Record<
  PekerjaanStatus,
  {
    label: string;
    badgeClass: string;
    dotColor: string;
    chartColor: string;
  }
> = {
  DRAFT: {
    label: "Draft",
    badgeClass:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700",
    dotColor: "bg-slate-500",
    chartColor: "#64748b",
  },
  BERJALAN: {
    label: "Berjalan",
    badgeClass:
      "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
    dotColor: "bg-blue-500",
    chartColor: "#2563eb",
  },
  TERKENDALA: {
    label: "Terkendala",
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
    dotColor: "bg-rose-500",
    chartColor: "#e11d48",
  },
  SELESAI: {
    label: "Selesai",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    dotColor: "bg-emerald-500",
    chartColor: "#059669",
  },
  DIBATALKAN: {
    label: "Dibatalkan",
    badgeClass:
      "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800/70 dark:text-zinc-400 dark:border-zinc-700",
    dotColor: "bg-zinc-400",
    chartColor: "#71717a",
  },
};

export const PENGAJUAN_TIPE_META: Record<
  PengajuanTipe,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  UBAH: {
    label: "Perubahan",
    shortLabel: "Perubahan",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
  },
  HAPUS: {
    label: "Hapus",
    shortLabel: "Hapus",
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
  },
};

export const PENGAJUAN_STATUS_META: Record<
  PengajuanStatus,
  { label: string; badgeClass: string }
> = {
  MENUNGGU: {
    label: "Menunggu",
    badgeClass:
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  },
  PERLU_REVISI: {
    label: "Perlu Revisi",
    badgeClass:
      "bg-orange-50 text-orange-800 border-orange-300 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-700",
  },
  DISETUJUI: {
    label: "Disetujui",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  },
  DITOLAK: {
    label: "Ditolak",
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
  },
  DIBATALKAN: {
    label: "Dibatalkan",
    badgeClass:
      "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800/70 dark:text-zinc-400 dark:border-zinc-700",
  },
};

export const DOKUMEN_KELENGKAPAN_OPTIONS: DokumenKelengkapanJenis[] = [
  "LAPORAN",
  "SHOP_DRAWING",
  "AS_BUILT_DRAWING",
  "CCO",
];

export const DOKUMEN_KELENGKAPAN_META: Record<
  DokumenKelengkapanJenis,
  { label: string; shortLabel: string; description: string }
> = {
  LAPORAN: {
    label: "Laporan",
    shortLabel: "Laporan",
    description: "Laporan harian, mingguan, bulanan, atau akhir pekerjaan.",
  },
  SHOP_DRAWING: {
    label: "Shop Drawing",
    shortLabel: "Shop Drawing",
    description: "Gambar kerja pelaksanaan (PDF, DWG/DXF, gambar, ZIP, dll.).",
  },
  AS_BUILT_DRAWING: {
    label: "As Built Drawing",
    shortLabel: "As Built Drawing",
    description: "Gambar terbangun akhir sesuai realisasi lapangan.",
  },
  CCO: {
    label: "CCO",
    shortLabel: "CCO",
    description: "Contract Change Order / dokumen perubahan kontrak.",
  },
};

export const NOTIF_PENGAJUAN_META: Record<
  NotifPengajuanEvent,
  { label: string; badgeClass: string; iconWrapClass: string }
> = {
  DIAJUKAN: {
    label: "Pengajuan Baru",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
    iconWrapClass:
      "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  },
  DIEDIT_ADMIN: {
    label: "Diedit Admin",
    badgeClass:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800",
    iconWrapClass:
      "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
  },
  PERLU_REVISI: {
    label: "Perlu Revisi",
    badgeClass:
      "bg-orange-50 text-orange-800 border-orange-300 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-700",
    iconWrapClass:
      "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300",
  },
  REVISI_DIKIRIM: {
    label: "Revisi Dikirim",
    badgeClass:
      "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
    iconWrapClass:
      "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
  },
  DISETUJUI: {
    label: "Disetujui",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    iconWrapClass:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  },
  DITOLAK: {
    label: "Ditolak",
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
    iconWrapClass:
      "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  },
  DIBATALKAN: {
    label: "Dibatalkan",
    badgeClass:
      "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800/70 dark:text-zinc-400 dark:border-zinc-700",
    iconWrapClass:
      "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
  },
};

export const DEADLINE_META: Record<
  DeadlineLevel,
  {
    label: string;
    badgeClass: string;
    rowClass: string;
    borderClass: string;
  }
> = {
  AMAN: {
    label: "Aman",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
    rowClass: "",
    borderClass: "border-emerald-200 dark:border-emerald-800",
  },
  H7: {
    label: "Mendekati (H-7)",
    badgeClass:
      "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700",
    rowClass: "bg-amber-50/40 dark:bg-amber-950/15",
    borderClass: "border-amber-300 dark:border-amber-700",
  },
  H3: {
    label: "Kritis (H-3)",
    badgeClass:
      "bg-orange-50 text-orange-800 border-orange-300 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-700",
    rowClass: "bg-orange-50/55 dark:bg-orange-950/20",
    borderClass: "border-orange-300 dark:border-orange-700",
  },
  H0: {
    label: "Jatuh Tempo Hari Ini",
    badgeClass:
      "bg-orange-100 text-orange-900 border-orange-400 dark:bg-orange-950/80 dark:text-orange-200 dark:border-orange-600",
    rowClass: "bg-orange-50/75 dark:bg-orange-950/30",
    borderClass: "border-orange-400 dark:border-orange-600",
  },
  OVERDUE: {
    label: "Terlambat",
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-700",
    rowClass: "bg-rose-50/60 dark:bg-rose-950/25",
    borderClass: "border-rose-300 dark:border-rose-700",
  },
  SELESAI: {
    label: "Tuntas",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
    rowClass: "",
    borderClass: "border-emerald-200 dark:border-emerald-800",
  },
  DIBATALKAN: {
    label: "Nonaktif",
    badgeClass:
      "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700",
    rowClass: "opacity-75",
    borderClass: "border-zinc-200 dark:border-zinc-700",
  },
};

export function generateSvgPlaceholder(
  title: string,
  subtitle: string,
  accentHex: string,
  patternIndex = 0
): string {
  const safeTitle = title.replace(/[<>&"']/g, "");
  const safeSub = subtitle.replace(/[<>&"']/g, "");
  const bg2 = patternIndex % 2 === 0 ? "#0f172a" : "#1e293b";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${accentHex}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
      <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
        <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="800" height="520" fill="url(#g)"/>
    <rect width="800" height="520" fill="url(#grid)"/>
    <circle cx="680" cy="110" r="140" fill="rgba(255,255,255,0.06)"/>
    <circle cx="140" cy="440" r="180" fill="rgba(255,255,255,0.05)"/>
    <g fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2">
      <rect x="60" y="70" width="680" height="380" rx="16"/>
      <path d="M90 360 L230 230 L340 310 L470 180 L610 300 L710 220" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="230" cy="230" r="6" fill="rgba(255,255,255,0.45)"/>
      <circle cx="470" cy="180" r="6" fill="rgba(255,255,255,0.45)"/>
      <circle cx="610" cy="300" r="6" fill="rgba(255,255,255,0.45)"/>
    </g>
    <rect x="60" y="340" width="680" height="110" rx="0" fill="rgba(15,23,42,0.55)"/>
    <text x="90" y="388" fill="#ffffff" font-family="system-ui,Segoe UI,Arial,sans-serif" font-size="26" font-weight="700">${safeTitle}</text>
    <text x="90" y="422" fill="rgba(226,232,240,0.9)" font-family="system-ui,Segoe UI,Arial,sans-serif" font-size="16">${safeSub}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
