import "server-only";
import { asc, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  instansi,
  pekerjaan,
  pekerjaanDokumenKelengkapan,
  pekerjaanDokumentasi,
  pekerjaanGambar,
  pengaturan,
  perusahaan,
} from "@/db/schema";
import type {
  PublicInstansi,
  PublicMonitoringData,
  PublicPekerjaan,
  PublicPengaturan,
  PublicPerusahaan,
} from "@/types/public";

const DEFAULT_PUBLIC_PENGATURAN: PublicPengaturan = {
  thresholdPeringatan: 7,
  thresholdKritis: 3,
  highlightBarisKritis: true,
};

const PUBLIC_IMAGE_PREFIX = "/api/files/images/";
const PUBLIC_IMAGE_ROUTE_PREFIX = "/api/public/files/images/";

export function mapPublicImageUrl(
  fileUrl: string | null | undefined
): string | null {
  const url = fileUrl?.trim();
  if (!url) return null;

  if (url.startsWith("data:image/")) {
    return url;
  }

  if (url.startsWith(PUBLIC_IMAGE_ROUTE_PREFIX)) {
    return url;
  }

  if (url.startsWith(PUBLIC_IMAGE_PREFIX)) {
    const rest = url.slice(PUBLIC_IMAGE_PREFIX.length);
    if (!rest || rest.includes("..") || rest.startsWith("/")) {
      return null;
    }
    return `${PUBLIC_IMAGE_ROUTE_PREFIX}${rest}`;
  }

  return null;
}

function toIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

function toFiniteNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Mengambil data monitoring publik tanpa data sensitif.
 * Hanya bidang yang dibutuhkan tampilan Dashboard & Data Pekerjaan
 * yang diambil dan dikirim ke client.
 */
export async function fetchPublicMonitoringData(): Promise<PublicMonitoringData> {
  const [pengaturanRows, instansiRows] = await Promise.all([
    db
      .select({ value: pengaturan.value })
      .from(pengaturan)
      .where(eq(pengaturan.key, "sistem"))
      .limit(1),
    db
      .select({ id: instansi.id, nama: instansi.nama })
      .from(instansi)
      .orderBy(asc(instansi.nama)),
  ]);

  const rawSettings = pengaturanRows[0]?.value;
  const publicPengaturan: PublicPengaturan = {
    thresholdPeringatan:
      typeof rawSettings?.thresholdPeringatan === "number"
        ? rawSettings.thresholdPeringatan
        : DEFAULT_PUBLIC_PENGATURAN.thresholdPeringatan,
    thresholdKritis:
      typeof rawSettings?.thresholdKritis === "number"
        ? rawSettings.thresholdKritis
        : DEFAULT_PUBLIC_PENGATURAN.thresholdKritis,
    highlightBarisKritis:
      typeof rawSettings?.highlightBarisKritis === "boolean"
        ? rawSettings.highlightBarisKritis
        : DEFAULT_PUBLIC_PENGATURAN.highlightBarisKritis,
  };

  const [perusahaanRows, pekerjaanRows] = await Promise.all([
    db
      .select({ id: perusahaan.id, nama: perusahaan.nama })
      .from(perusahaan)
      .orderBy(asc(perusahaan.nama)),
    db
      .select({
        id: pekerjaan.id,
        kategori: pekerjaan.kategori,
        nomer: pekerjaan.nomer,
        namaPekerjaan: pekerjaan.namaPekerjaan,
        instansiId: pekerjaan.instansiId,
        perusahaanId: pekerjaan.perusahaanId,
        nomorSpk: pekerjaan.nomorSpk,
        jaminanPelaksanaanFileUrl: pekerjaan.jaminanPelaksanaanFileUrl,
        jaminanPemeliharaanFileUrl: pekerjaan.jaminanPemeliharaanFileUrl,
        noSpm: pekerjaan.noSpm,
        noSp2d: pekerjaan.noSp2d,
        bpjsKetenagakerjaanFileUrl: pekerjaan.bpjsKetenagakerjaanFileUrl,
        rabNominal: pekerjaan.rabNominal,
        rabFileUrl: pekerjaan.rabFileUrl,
        dokumentasiFileUrl: pekerjaan.dokumentasiFileUrl,
        nilaiKontrak: pekerjaan.nilaiKontrak,
        masaMulai: pekerjaan.masaMulai,
        masaSelesai: pekerjaan.masaSelesai,
        bobotProgres: pekerjaan.bobotProgres,
        status: pekerjaan.status,
        createdAt: pekerjaan.createdAt,
        updatedAt: pekerjaan.updatedAt,
      })
      .from(pekerjaan)
      .where(isNull(pekerjaan.deletedAt))
      .orderBy(desc(pekerjaan.updatedAt)),
  ]);

  const [gambarRows, dokumentasiRows, kelengkapanRows] = await Promise.all([
    db
      .select({
        pekerjaanId: pekerjaanGambar.pekerjaanId,
        fileUrl: pekerjaanGambar.fileUrl,
        urutan: pekerjaanGambar.urutan,
        createdAt: pekerjaanGambar.createdAt,
      })
      .from(pekerjaanGambar)
      .innerJoin(pekerjaan, eq(pekerjaanGambar.pekerjaanId, pekerjaan.id))
      .where(isNull(pekerjaan.deletedAt))
      .orderBy(
        asc(pekerjaanGambar.pekerjaanId),
        asc(pekerjaanGambar.urutan),
        asc(pekerjaanGambar.createdAt)
      ),
    db
      .select({
        pekerjaanId: pekerjaanDokumentasi.pekerjaanId,
      })
      .from(pekerjaanDokumentasi)
      .innerJoin(pekerjaan, eq(pekerjaanDokumentasi.pekerjaanId, pekerjaan.id))
      .where(isNull(pekerjaan.deletedAt)),
    db
      .select({
        pekerjaanId: pekerjaanDokumenKelengkapan.pekerjaanId,
        jenis: pekerjaanDokumenKelengkapan.jenis,
      })
      .from(pekerjaanDokumenKelengkapan)
      .innerJoin(
        pekerjaan,
        eq(pekerjaanDokumenKelengkapan.pekerjaanId, pekerjaan.id)
      )
      .where(isNull(pekerjaan.deletedAt)),
  ]);

  const hasDokumentasiByPkj = new Set(
    dokumentasiRows.map((d) => d.pekerjaanId)
  );
  const kelengkapanByPkj = new Map<string, Set<string>>();
  for (const row of kelengkapanRows) {
    const set = kelengkapanByPkj.get(row.pekerjaanId) ?? new Set<string>();
    set.add(row.jenis);
    kelengkapanByPkj.set(row.pekerjaanId, set);
  }

  const thumbnailByPekerjaan = new Map<string, string>();
  for (const gambar of gambarRows) {
    if (thumbnailByPekerjaan.has(gambar.pekerjaanId)) continue;
    const publicUrl = mapPublicImageUrl(gambar.fileUrl);
    if (publicUrl) {
      thumbnailByPekerjaan.set(gambar.pekerjaanId, publicUrl);
    }
  }

  const mappedPekerjaan: PublicPekerjaan[] = pekerjaanRows.map((p) => {
    const kel = kelengkapanByPkj.get(p.id);
    return {
      id: p.id,
      kategori: p.kategori,
      nomer: p.nomer,
      namaPekerjaan: p.namaPekerjaan,
      instansiId: p.instansiId,
      perusahaanId: p.perusahaanId,
      nomorSpk: p.nomorSpk ?? null,
      hasJaminanPelaksanaan: Boolean(p.jaminanPelaksanaanFileUrl),
      hasJaminanPemeliharaan: Boolean(p.jaminanPemeliharaanFileUrl),
      noSpm: p.noSpm ?? null,
      noSp2d: p.noSp2d ?? null,
      hasBpjsKetenagakerjaan: Boolean(p.bpjsKetenagakerjaanFileUrl),
      hasLaporan: Boolean(kel?.has("LAPORAN")),
      hasShopDrawing: Boolean(kel?.has("SHOP_DRAWING")),
      hasAsBuiltDrawing: Boolean(kel?.has("AS_BUILT_DRAWING")),
      hasCco: Boolean(kel?.has("CCO")),
      rabNominal: toFiniteNumber(p.rabNominal),
      nilaiKontrak: toFiniteNumber(p.nilaiKontrak),
      masaMulai: p.masaMulai,
      masaSelesai: p.masaSelesai,
      bobotProgres: toFiniteNumber(p.bobotProgres),
      status: p.status,
      hasRab: Boolean(p.rabFileUrl),
      hasDokumentasi:
        Boolean(p.dokumentasiFileUrl) || hasDokumentasiByPkj.has(p.id),
      thumbnailUrl: thumbnailByPekerjaan.get(p.id) ?? null,
      createdAt: toIsoString(p.createdAt),
      updatedAt: toIsoString(p.updatedAt),
    };
  });

  const lastUpdatedAt = mappedPekerjaan.reduce<string | null>(
    (latest, item) => (!latest || item.updatedAt > latest ? item.updatedAt : latest),
    null
  );

  const mappedInstansi: PublicInstansi[] = instansiRows.map((i) => ({
    id: i.id,
    nama: i.nama,
  }));

  const mappedPerusahaan: PublicPerusahaan[] = perusahaanRows.map((p) => ({
    id: p.id,
    nama: p.nama,
  }));

  return {
    pekerjaan: mappedPekerjaan,
    instansi: mappedInstansi,
    perusahaan: mappedPerusahaan,
    pengaturan: publicPengaturan,
    lastUpdatedAt,
  };
}
