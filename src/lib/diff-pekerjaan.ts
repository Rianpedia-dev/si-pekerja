import {
  formatPersen,
  formatRupiah,
  formatTanggalID,
  KATEGORI_META,
  STATUS_META,
} from "@/lib/format";
import type {
  PengajuanFieldDiff,
  PengajuanGambarCaptionDiff,
  PengajuanGambarItem,
  Pekerjaan,
  PekerjaanInput,
  PekerjaanGambar,
} from "@/types/domain";

export interface DiffLookups {
  instansiName?: (id: string) => string;
  perusahaanName?: (id: string) => string;
}

export interface PekerjaanDiffGambar {
  added: PengajuanGambarItem[];
  removed: PengajuanGambarItem[];
  captionChanged: PengajuanGambarCaptionDiff[];
}

export interface PekerjaanDiff {
  fields: PengajuanFieldDiff[];
  allFields: PengajuanFieldDiff[];
  gambar: PekerjaanDiffGambar;
  summary: string;
  hasChanges: boolean;
}

type GambarLike = {
  id?: string;
  fileUrl: string;
  fileName: string;
  caption?: string | null;
};

const SHORT_LABEL: Record<string, string> = {
  kategori: "Kategori",
  nomer: "No.",
  namaPekerjaan: "Nama",
  instansiId: "Instansi",
  perusahaanId: "Perusahaan",
  nomorSpk: "No. SPK",
  rabNominal: "RAB",
  rabFileName: "File RAB",
  dokumentasiFileName: "Dokumentasi",
  nilaiKontrak: "Nilai",
  masaMulai: "Mulai",
  masaSelesai: "Selesai",
  bobotProgres: "Bobot",
  status: "Status",
  keterangan: "Keterangan",
  gambar: "Foto",
};

function cleanText(value: string | null | undefined): string {
  return (value ?? "").trim();
}

function num(value: number | null | undefined): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

function sameNum(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.001;
}

function gambarItems(list: GambarLike[] | null | undefined): PengajuanGambarItem[] {
  return (list ?? [])
    .filter((g) => cleanText(g.fileUrl).length > 0)
    .map((g) => ({
      id: g.id,
      fileUrl: g.fileUrl,
      fileName: cleanText(g.fileName) || "foto",
      caption: cleanText(g.caption),
    }));
}

function diffGambar(
  before: GambarLike[],
  after: GambarLike[]
): PekerjaanDiffGambar {
  const beforeItems = gambarItems(before);
  const afterItems = gambarItems(after);
  const beforeByUrl = new Map(beforeItems.map((g) => [g.fileUrl, g]));
  const afterByUrl = new Map(afterItems.map((g) => [g.fileUrl, g]));

  const added = afterItems.filter((g) => !beforeByUrl.has(g.fileUrl));
  const removed = beforeItems.filter((g) => !afterByUrl.has(g.fileUrl));
  const captionChanged: PengajuanGambarCaptionDiff[] = [];

  for (const next of afterItems) {
    const prev = beforeByUrl.get(next.fileUrl);
    if (!prev) continue;
    if (prev.caption !== next.caption) {
      captionChanged.push({
        fileUrl: next.fileUrl,
        fileName: next.fileName || prev.fileName,
        sebelum: prev.caption || "(tanpa caption)",
        sesudah: next.caption || "(tanpa caption)",
      });
    }
  }

  return { added, removed, captionChanged };
}

function fileChanged(
  beforeName: string | null | undefined,
  beforeUrl: string | null | undefined,
  afterName: string | null | undefined,
  afterUrl: string | null | undefined
): boolean {
  return (
    cleanText(beforeName) !== cleanText(afterName) ||
    cleanText(beforeUrl) !== cleanText(afterUrl)
  );
}

export function pekerjaanToInput(p: Pekerjaan): PekerjaanInput {
  return {
    kategori: p.kategori,
    nomer: p.nomer,
    namaPekerjaan: p.namaPekerjaan,
    instansiId: p.instansiId,
    perusahaanId: p.perusahaanId,
    nomorSpk: p.nomorSpk ?? null,
    rabNominal: p.rabNominal,
    rabFileName: p.rabFileName ?? null,
    rabFileUrl: p.rabFileUrl ?? null,
    dokumentasiFileName: p.dokumentasiFileName ?? null,
    dokumentasiFileUrl: p.dokumentasiFileUrl ?? null,
    nilaiKontrak: p.nilaiKontrak,
    masaMulai: p.masaMulai,
    masaSelesai: p.masaSelesai,
    bobotProgres: p.bobotProgres,
    status: p.status,
    keterangan: p.keterangan ?? "",
    gambar: p.gambar.map((g) => ({
      id: g.id,
      fileUrl: g.fileUrl,
      fileName: g.fileName,
      mimeType: g.mimeType,
      fileSize: g.fileSize,
      caption: g.caption,
      urutan: g.urutan,
      uploadedBy: g.uploadedBy,
      createdAt: g.createdAt,
    })),
  };
}

export function summarizeDaftarPerubahan(items: PengajuanFieldDiff[]): string {
  const bits: string[] = [];
  for (const item of items) {
    if (!item.changed) continue;
    if (item.field === "gambar") {
      if ((item.gambarAdded ?? 0) > 0) bits.push(`+${item.gambarAdded} Foto`);
      if ((item.gambarRemoved ?? 0) > 0) bits.push(`-${item.gambarRemoved} Foto`);
      if ((item.captionChanged ?? 0) > 0) bits.push("Caption");
      continue;
    }
    bits.push(SHORT_LABEL[item.field] ?? item.label);
  }
  if (bits.length === 0) return "Tidak ada perubahan";
  const shown = bits.slice(0, 3).join(", ");
  const rest = bits.length - 3;
  const tail = rest > 0 ? `, +${rest} lainnya` : "";
  return `${bits.length} perubahan: ${shown}${tail}`;
}

export function diffPekerjaan(
  before: PekerjaanInput,
  after: PekerjaanInput,
  lookups: DiffLookups = {}
): PekerjaanDiff {
  const instansiName = lookups.instansiName ?? ((id: string) => id);
  const perusahaanName = lookups.perusahaanName ?? ((id: string) => id);
  const gambar = diffGambar(before.gambar ?? [], after.gambar ?? []);
  const gambarChanged =
    gambar.added.length > 0 ||
    gambar.removed.length > 0 ||
    gambar.captionChanged.length > 0;

  const beforeGambarCount = gambarItems(before.gambar).length;
  const afterGambarCount = gambarItems(after.gambar).length;

  const specs: PengajuanFieldDiff[] = [
    fieldText("kategori", "Kategori", KATEGORI_META[before.kategori].label, KATEGORI_META[after.kategori].label, "kategori", before.kategori !== after.kategori),
    fieldText("nomer", "No. Pekerjaan", cleanText(before.nomer), cleanText(after.nomer), "text"),
    fieldText("namaPekerjaan", "Nama Pekerjaan", cleanText(before.namaPekerjaan), cleanText(after.namaPekerjaan), "text"),
    fieldText("instansiId", "Instansi", instansiName(before.instansiId), instansiName(after.instansiId), "relation", before.instansiId !== after.instansiId),
    fieldText("perusahaanId", "Perusahaan", perusahaanName(before.perusahaanId), perusahaanName(after.perusahaanId), "relation", before.perusahaanId !== after.perusahaanId),
    fieldText("nomorSpk", "Nomor SPK", cleanText(before.nomorSpk) || "-", cleanText(after.nomorSpk) || "-", "text", cleanText(before.nomorSpk) !== cleanText(after.nomorSpk)),
    fieldText("rabNominal", "Nilai RAB", formatRupiah(num(before.rabNominal)), formatRupiah(num(after.rabNominal)), "money", !sameNum(num(before.rabNominal), num(after.rabNominal))),
    {
      field: "rabFileName",
      label: "File RAB",
      sebelum: cleanText(before.rabFileName) || "-",
      sesudah: cleanText(after.rabFileName) || "-",
      kind: "file",
      changed: fileChanged(before.rabFileName, before.rabFileUrl, after.rabFileName, after.rabFileUrl),
      sebelumUrl: before.rabFileUrl ?? null,
      sesudahUrl: after.rabFileUrl ?? null,
    },
    {
      field: "dokumentasiFileName",
      label: "File Dokumentasi",
      sebelum: cleanText(before.dokumentasiFileName) || "-",
      sesudah: cleanText(after.dokumentasiFileName) || "-",
      kind: "file",
      changed: fileChanged(
        before.dokumentasiFileName,
        before.dokumentasiFileUrl,
        after.dokumentasiFileName,
        after.dokumentasiFileUrl
      ),
      sebelumUrl: before.dokumentasiFileUrl ?? null,
      sesudahUrl: after.dokumentasiFileUrl ?? null,
    },
    fieldText("nilaiKontrak", "Nilai Kontrak", formatRupiah(num(before.nilaiKontrak)), formatRupiah(num(after.nilaiKontrak)), "money", !sameNum(num(before.nilaiKontrak), num(after.nilaiKontrak))),
    fieldText("masaMulai", "Masa Mulai", formatTanggalID(before.masaMulai), formatTanggalID(after.masaMulai), "date", before.masaMulai !== after.masaMulai),
    fieldText("masaSelesai", "Masa Selesai", formatTanggalID(before.masaSelesai), formatTanggalID(after.masaSelesai), "date", before.masaSelesai !== after.masaSelesai),
    fieldText("bobotProgres", "Bobot Progres", formatPersen(num(before.bobotProgres)), formatPersen(num(after.bobotProgres)), "percent", !sameNum(num(before.bobotProgres), num(after.bobotProgres))),
    fieldText("status", "Status", STATUS_META[before.status].label, STATUS_META[after.status].label, "status", before.status !== after.status),
    fieldText("keterangan", "Keterangan", cleanText(before.keterangan) || "-", cleanText(after.keterangan) || "-", "text", cleanText(before.keterangan) !== cleanText(after.keterangan)),
    {
      field: "gambar",
      label: "Foto",
      sebelum: `${beforeGambarCount} foto`,
      sesudah: gambar.captionChanged.length > 0 && gambar.added.length === 0 && gambar.removed.length === 0
        ? `${afterGambarCount} foto (caption diubah)`
        : `${afterGambarCount} foto`,
      kind: "gambar",
      changed: gambarChanged,
      gambarAdded: gambar.added.length,
      gambarRemoved: gambar.removed.length,
      captionChanged: gambar.captionChanged.length,
    },
  ];

  const changedFields = specs.filter((item) => item.changed);
  const summary = summarizeDaftarPerubahan(changedFields);

  return {
    fields: changedFields,
    allFields: specs,
    gambar,
    summary,
    hasChanges: changedFields.length > 0,
  };
}

function fieldText(
  field: string,
  label: string,
  sebelum: string,
  sesudah: string,
  kind: PengajuanFieldDiff["kind"],
  changed = sebelum !== sesudah
): PengajuanFieldDiff {
  return { field, label, sebelum, sesudah, kind, changed };
}

export function gambarSnapshot(
  rows: PekerjaanGambar[]
): PekerjaanInput["gambar"] {
  return rows.map((g) => ({
    id: g.id,
    fileUrl: g.fileUrl,
    fileName: g.fileName,
    mimeType: g.mimeType,
    fileSize: g.fileSize,
    caption: g.caption,
    urutan: g.urutan,
    uploadedBy: g.uploadedBy,
    createdAt: g.createdAt,
  }));
}
