import {
  DOKUMEN_KELENGKAPAN_META,
  DOKUMEN_KELENGKAPAN_OPTIONS,
  formatPersen,
  formatRupiah,
  formatTanggalID,
  KATEGORI_META,
  STATUS_META,
} from "@/lib/format";
import type {
  DokumenKelengkapanJenis,
  PengajuanDokumentasiItem,
  PengajuanFieldDiff,
  PengajuanGambarCaptionDiff,
  PengajuanGambarItem,
  Pekerjaan,
  PekerjaanDokumenKelengkapan,
  PekerjaanDokumentasi,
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

export interface PekerjaanDiffDokumentasi {
  added: PengajuanDokumentasiItem[];
  removed: PengajuanDokumentasiItem[];
}

export interface PekerjaanDiff {
  fields: PengajuanFieldDiff[];
  allFields: PengajuanFieldDiff[];
  gambar: PekerjaanDiffGambar;
  dokumentasi: PekerjaanDiffDokumentasi;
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
  jaminanPelaksanaan: "Jaminan Pelaksanaan",
  jaminanPemeliharaan: "Jaminan Pemeliharaan",
  noSpm: "No. SPM",
  noSp2d: "No. SP2D",
  bpjsKetenagakerjaan: "BPJS Ketenagakerjaan",
  rabNominal: "RAB",
  rabFileName: "File RAB",
  dokumentasiFileName: "Foto Pekerjaan",
  kelengkapan_LAPORAN: "Laporan",
  kelengkapan_SHOP_DRAWING: "Shop Drawing",
  kelengkapan_AS_BUILT_DRAWING: "As Built Drawing",
  kelengkapan_CCO: "CCO",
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

function dokumentasiItemsFromInput(
  input: Pick<PekerjaanInput, "dokumentasi" | "dokumentasiFileName" | "dokumentasiFileUrl">
): PengajuanDokumentasiItem[] {
  const fromArray = (input.dokumentasi ?? [])
    .filter((d) => cleanText(d.fileUrl).length > 0)
    .map((d) => ({
      id: d.id,
      fileUrl: d.fileUrl,
      fileName: cleanText(d.fileName) || "dokumentasi",
      mimeType: d.mimeType,
      fileSize: d.fileSize,
    }));
  if (fromArray.length > 0) return fromArray;
  // Backward compatibility untuk snapshot lama yang hanya punya kolom tunggal
  if (cleanText(input.dokumentasiFileUrl).length > 0) {
    return [
      {
        fileUrl: cleanText(input.dokumentasiFileUrl),
        fileName: cleanText(input.dokumentasiFileName) || "dokumentasi",
      },
    ];
  }
  return [];
}

function diffDokumentasi(
  before: PengajuanDokumentasiItem[],
  after: PengajuanDokumentasiItem[]
): PekerjaanDiffDokumentasi {
  const beforeUrls = new Set(before.map((d) => d.fileUrl));
  const afterUrls = new Set(after.map((d) => d.fileUrl));
  return {
    added: after.filter((d) => !beforeUrls.has(d.fileUrl)),
    removed: before.filter((d) => !afterUrls.has(d.fileUrl)),
  };
}

export function getEffectiveDokumentasi(
  p: Pick<Pekerjaan, "id" | "dokumentasi" | "dokumentasiFileName" | "dokumentasiFileUrl" | "createdBy" | "createdAt">
): PekerjaanDokumentasi[] {
  if (p.dokumentasi && p.dokumentasi.length > 0) {
    return p.dokumentasi;
  }
  if (p.dokumentasiFileUrl?.trim()) {
    return [
      {
        id: `legacy-${p.id}`,
        pekerjaanId: p.id,
        fileUrl: p.dokumentasiFileUrl,
        fileName: p.dokumentasiFileName?.trim() || "dokumentasi",
        mimeType: "application/octet-stream",
        fileSize: 0,
        urutan: 1,
        uploadedBy: p.createdBy,
        createdAt: p.createdAt,
      },
    ];
  }
  return [];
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
    jaminanPelaksanaan: p.jaminanPelaksanaan ?? null,
    jaminanPelaksanaanFileName: p.jaminanPelaksanaanFileName ?? null,
    jaminanPelaksanaanFileUrl: p.jaminanPelaksanaanFileUrl ?? null,
    jaminanPemeliharaan: p.jaminanPemeliharaan ?? null,
    jaminanPemeliharaanFileName: p.jaminanPemeliharaanFileName ?? null,
    jaminanPemeliharaanFileUrl: p.jaminanPemeliharaanFileUrl ?? null,
    noSpm: p.noSpm ?? null,
    noSp2d: p.noSp2d ?? null,
    bpjsKetenagakerjaan: p.bpjsKetenagakerjaan ?? null,
    bpjsKetenagakerjaanFileName: p.bpjsKetenagakerjaanFileName ?? null,
    bpjsKetenagakerjaanFileUrl: p.bpjsKetenagakerjaanFileUrl ?? null,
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
    dokumentasi: getEffectiveDokumentasi(p).map((d) => ({
      id: d.id,
      fileUrl: d.fileUrl,
      fileName: d.fileName,
      mimeType: d.mimeType,
      fileSize: d.fileSize,
      urutan: d.urutan,
      uploadedBy: d.uploadedBy,
      createdAt: d.createdAt,
    })),
    dokumenKelengkapan: (p.dokumenKelengkapan ?? []).map((k) => ({
      id: k.id,
      jenis: k.jenis,
      fileUrl: k.fileUrl,
      fileName: k.fileName,
      mimeType: k.mimeType,
      fileSize: k.fileSize,
      urutan: k.urutan,
      uploadedBy: k.uploadedBy,
      createdAt: k.createdAt,
    })),
  };
}

export function groupDokumenKelengkapanByJenis(
  items: ReadonlyArray<Omit<PekerjaanDokumenKelengkapan, "pekerjaanId">> | undefined
): Record<DokumenKelengkapanJenis, Omit<PekerjaanDokumenKelengkapan, "pekerjaanId">[]> {
  const result: Record<
    DokumenKelengkapanJenis,
    Omit<PekerjaanDokumenKelengkapan, "pekerjaanId">[]
  > = {
    LAPORAN: [],
    SHOP_DRAWING: [],
    AS_BUILT_DRAWING: [],
    CCO: [],
  };
  for (const item of items ?? []) {
    if (result[item.jenis]) {
      result[item.jenis].push(item);
    }
  }
  return result;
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
    if (item.field === "dokumentasiFileName") {
      if ((item.dokumentasiAdded ?? 0) > 0) {
        bits.push(`+${item.dokumentasiAdded} Foto Pekerjaan`);
      }
      if ((item.dokumentasiRemoved ?? 0) > 0) {
        bits.push(`-${item.dokumentasiRemoved} Foto Pekerjaan`);
      }
      if ((item.dokumentasiAdded ?? 0) === 0 && (item.dokumentasiRemoved ?? 0) === 0) {
        bits.push("Foto Pekerjaan");
      }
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

  const beforeDok = dokumentasiItemsFromInput(before);
  const afterDok = dokumentasiItemsFromInput(after);
  const dokumentasi = diffDokumentasi(beforeDok, afterDok);
  const dokumentasiChanged =
    dokumentasi.added.length > 0 || dokumentasi.removed.length > 0;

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
      label: "Foto Pekerjaan",
      sebelum: beforeDok.length > 0 ? `${beforeDok.length} file` : "-",
      sesudah: afterDok.length > 0 ? `${afterDok.length} file` : "-",
      kind: "dokumentasi",
      changed: dokumentasiChanged,
      sebelumUrl: beforeDok[0]?.fileUrl ?? null,
      sesudahUrl: afterDok[0]?.fileUrl ?? null,
      dokumentasiAdded: dokumentasi.added.length,
      dokumentasiRemoved: dokumentasi.removed.length,
    },
    fieldText("nilaiKontrak", "Nilai Kontrak", formatRupiah(num(before.nilaiKontrak)), formatRupiah(num(after.nilaiKontrak)), "money", !sameNum(num(before.nilaiKontrak), num(after.nilaiKontrak))),
    fieldText("masaMulai", "Masa Mulai", formatTanggalID(before.masaMulai), formatTanggalID(after.masaMulai), "date", before.masaMulai !== after.masaMulai),
    fieldText("masaSelesai", "Masa Selesai", formatTanggalID(before.masaSelesai), formatTanggalID(after.masaSelesai), "date", before.masaSelesai !== after.masaSelesai),
    fieldText("bobotProgres", "Bobot Progres", formatPersen(num(before.bobotProgres)), formatPersen(num(after.bobotProgres)), "percent", !sameNum(num(before.bobotProgres), num(after.bobotProgres))),
    fieldText("status", "Status", STATUS_META[before.status].label, STATUS_META[after.status].label, "status", before.status !== after.status),
    {
      field: "jaminanPelaksanaan",
      label: "Jaminan Pelaksanaan",
      sebelum: cleanText(before.jaminanPelaksanaanFileName) || "-",
      sesudah: cleanText(after.jaminanPelaksanaanFileName) || "-",
      kind: "file",
      changed: fileChanged(
        before.jaminanPelaksanaanFileName,
        before.jaminanPelaksanaanFileUrl,
        after.jaminanPelaksanaanFileName,
        after.jaminanPelaksanaanFileUrl
      ),
      sebelumUrl: before.jaminanPelaksanaanFileUrl ?? null,
      sesudahUrl: after.jaminanPelaksanaanFileUrl ?? null,
    },
    {
      field: "jaminanPemeliharaan",
      label: "Jaminan Pemeliharaan",
      sebelum: cleanText(before.jaminanPemeliharaanFileName) || "-",
      sesudah: cleanText(after.jaminanPemeliharaanFileName) || "-",
      kind: "file",
      changed: fileChanged(
        before.jaminanPemeliharaanFileName,
        before.jaminanPemeliharaanFileUrl,
        after.jaminanPemeliharaanFileName,
        after.jaminanPemeliharaanFileUrl
      ),
      sebelumUrl: before.jaminanPemeliharaanFileUrl ?? null,
      sesudahUrl: after.jaminanPemeliharaanFileUrl ?? null,
    },
    fieldText("noSpm", "No. SPM", cleanText(before.noSpm) || "-", cleanText(after.noSpm) || "-", "text", cleanText(before.noSpm) !== cleanText(after.noSpm)),
    fieldText("noSp2d", "No. SP2D", cleanText(before.noSp2d) || "-", cleanText(after.noSp2d) || "-", "text", cleanText(before.noSp2d) !== cleanText(after.noSp2d)),
    {
      field: "bpjsKetenagakerjaan",
      label: "BPJS Ketenagakerjaan",
      sebelum: cleanText(before.bpjsKetenagakerjaanFileName) || "-",
      sesudah: cleanText(after.bpjsKetenagakerjaanFileName) || "-",
      kind: "file",
      changed: fileChanged(
        before.bpjsKetenagakerjaanFileName,
        before.bpjsKetenagakerjaanFileUrl,
        after.bpjsKetenagakerjaanFileName,
        after.bpjsKetenagakerjaanFileUrl
      ),
      sebelumUrl: before.bpjsKetenagakerjaanFileUrl ?? null,
      sesudahUrl: after.bpjsKetenagakerjaanFileUrl ?? null,
    },
    ...DOKUMEN_KELENGKAPAN_OPTIONS.map((jenis): PengajuanFieldDiff => {
      const bList = (before.dokumenKelengkapan ?? []).filter(
        (k) => k.jenis === jenis && cleanText(k.fileUrl).length > 0
      );
      const aList = (after.dokumenKelengkapan ?? []).filter(
        (k) => k.jenis === jenis && cleanText(k.fileUrl).length > 0
      );
      const bUrls = new Set(bList.map((k) => k.fileUrl));
      const aUrls = new Set(aList.map((k) => k.fileUrl));
      const added = aList.filter((k) => !bUrls.has(k.fileUrl)).length;
      const removed = bList.filter((k) => !aUrls.has(k.fileUrl)).length;
      return {
        field: `kelengkapan_${jenis}`,
        label: `Kelengkapan: ${DOKUMEN_KELENGKAPAN_META[jenis].label}`,
        sebelum: bList.length > 0 ? `${bList.length} file` : "-",
        sesudah: aList.length > 0 ? `${aList.length} file` : "-",
        kind: "file",
        changed: added > 0 || removed > 0,
        sebelumUrl: bList[0]?.fileUrl ?? null,
        sesudahUrl: aList[0]?.fileUrl ?? null,
        kelengkapanAdded: added,
        kelengkapanRemoved: removed,
      };
    }),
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
    dokumentasi,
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
