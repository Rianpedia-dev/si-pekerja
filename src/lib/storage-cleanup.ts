import "server-only";
import { readdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { db } from "@/db";
import {
  pekerjaan,
  pekerjaanDokumenKelengkapan,
  pekerjaanDokumentasi,
  pekerjaanGambar,
  pengajuanPerubahan,
} from "@/db/schema";
import { hasUnsafePathSegment } from "@/lib/file-serving";
import {
  deleteFromSupabaseStorage,
  isSupabaseStorageConfigured,
  listSupabaseStorageObjects,
} from "@/lib/supabase-storage";
import type { PekerjaanInput } from "@/types/domain";

const MANAGED_FOLDERS = ["images", "rab", "dokumentasi", "kelengkapan"] as const;
const FILES_API_PREFIX = "/api/files/";
const DEFAULT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function extractManagedObjectPath(
  fileUrl: string | null | undefined
): string | null {
  const raw = fileUrl?.trim();
  if (!raw || !raw.startsWith(FILES_API_PREFIX)) return null;

  const relative = raw.slice(FILES_API_PREFIX.length);
  const segments = relative.split("/");
  if (segments.length !== 2 || hasUnsafePathSegment(segments)) {
    return null;
  }

  const folder = segments[0];
  if (!(MANAGED_FOLDERS as readonly string[]).includes(folder)) {
    return null;
  }
  return `${segments[0]}/${segments[1]}`;
}

function addInputFileRefs(
  target: Set<string>,
  input: PekerjaanInput | null | undefined
) {
  if (!input) return;
  const rab = extractManagedObjectPath(input.rabFileUrl);
  if (rab) target.add(rab);

  const dok = extractManagedObjectPath(input.dokumentasiFileUrl);
  if (dok) target.add(dok);

  for (const extraUrl of [
    input.jaminanPelaksanaanFileUrl,
    input.jaminanPemeliharaanFileUrl,
    input.bpjsKetenagakerjaanFileUrl,
  ]) {
    const p = extractManagedObjectPath(extraUrl);
    if (p) target.add(p);
  }

  for (const g of input.gambar ?? []) {
    const imgPath = extractManagedObjectPath(g.fileUrl);
    if (imgPath) target.add(imgPath);
  }

  for (const d of input.dokumentasi ?? []) {
    const dokPath = extractManagedObjectPath(d.fileUrl);
    if (dokPath) target.add(dokPath);
  }

  for (const k of input.dokumenKelengkapan ?? []) {
    const kelPath = extractManagedObjectPath(k.fileUrl);
    if (kelPath) target.add(kelPath);
  }
}

export async function collectReferencedObjectPaths(): Promise<Set<string>> {
  const referenced = new Set<string>();

  const [jobRows, gambarRows, dokumentasiRows, kelengkapanRows, pengajuanRows] =
    await Promise.all([
      db
        .select({
          rabFileUrl: pekerjaan.rabFileUrl,
          dokumentasiFileUrl: pekerjaan.dokumentasiFileUrl,
          jaminanPelaksanaanFileUrl: pekerjaan.jaminanPelaksanaanFileUrl,
          jaminanPemeliharaanFileUrl: pekerjaan.jaminanPemeliharaanFileUrl,
          bpjsKetenagakerjaanFileUrl: pekerjaan.bpjsKetenagakerjaanFileUrl,
        })
        .from(pekerjaan),
      db.select({ fileUrl: pekerjaanGambar.fileUrl }).from(pekerjaanGambar),
      db
        .select({ fileUrl: pekerjaanDokumentasi.fileUrl })
        .from(pekerjaanDokumentasi),
      db
        .select({ fileUrl: pekerjaanDokumenKelengkapan.fileUrl })
        .from(pekerjaanDokumenKelengkapan),
      db
        .select({
          dataSebelum: pengajuanPerubahan.dataSebelum,
          dataUsulan: pengajuanPerubahan.dataUsulan,
        })
        .from(pengajuanPerubahan),
    ]);

  for (const row of jobRows) {
    const rab = extractManagedObjectPath(row.rabFileUrl);
    if (rab) referenced.add(rab);
    const dok = extractManagedObjectPath(row.dokumentasiFileUrl);
    if (dok) referenced.add(dok);
    for (const extraUrl of [
      row.jaminanPelaksanaanFileUrl,
      row.jaminanPemeliharaanFileUrl,
      row.bpjsKetenagakerjaanFileUrl,
    ]) {
      const p = extractManagedObjectPath(extraUrl);
      if (p) referenced.add(p);
    }
  }

  for (const row of gambarRows) {
    const img = extractManagedObjectPath(row.fileUrl);
    if (img) referenced.add(img);
  }

  for (const row of dokumentasiRows) {
    const dok = extractManagedObjectPath(row.fileUrl);
    if (dok) referenced.add(dok);
  }

  for (const row of kelengkapanRows) {
    const kel = extractManagedObjectPath(row.fileUrl);
    if (kel) referenced.add(kel);
  }

  for (const row of pengajuanRows) {
    addInputFileRefs(referenced, row.dataSebelum);
    addInputFileRefs(referenced, row.dataUsulan);
  }

  return referenced;
}

export interface StorageCleanupResult {
  scanned: number;
  deleted: number;
  skippedRecent: number;
}

/**
 * Menghapus file upload yatim (tidak lagi direferensikan di DB)
 * yang usianya melebihi masa tenggang (default 24 jam).
 */
export async function cleanupOrphanStorageFiles(options?: {
  maxAgeMs?: number;
  nowMs?: number;
}): Promise<StorageCleanupResult> {
  const maxAgeMs = options?.maxAgeMs ?? DEFAULT_MAX_AGE_MS;
  const nowMs = options?.nowMs ?? Date.now();
  const cutoffMs = nowMs - maxAgeMs;

  const referenced = await collectReferencedObjectPaths();
  let scanned = 0;
  let deleted = 0;
  let skippedRecent = 0;

  if (isSupabaseStorageConfigured()) {
    const toDelete: string[] = [];
    for (const folder of MANAGED_FOLDERS) {
      const objects = await listSupabaseStorageObjects(folder);
      for (const obj of objects) {
        scanned += 1;
        if (referenced.has(obj.path)) continue;
        if (obj.createdAtMs === null || obj.createdAtMs > cutoffMs) {
          skippedRecent += 1;
          continue;
        }
        toDelete.push(obj.path);
      }
    }
    if (toDelete.length > 0) {
      deleted = await deleteFromSupabaseStorage(toDelete);
    }
    return { scanned, deleted, skippedRecent };
  }

  if (process.env.VERCEL === "1") {
    return { scanned, deleted, skippedRecent };
  }

  const uploadRoot = path.resolve(
    /*turbopackIgnore: true*/ process.cwd(),
    process.env.UPLOAD_DIR || "./storage/uploads"
  );

  for (const folder of MANAGED_FOLDERS) {
    const folderDir = path.join(/*turbopackIgnore: true*/ uploadRoot, folder);
    let entries: string[];
    try {
      entries = await readdir(folderDir);
    } catch {
      continue;
    }

    for (const fileName of entries) {
      const objectPath = `${folder}/${fileName}`;
      const fullPath = path.join(/*turbopackIgnore: true*/ folderDir, fileName);
      let fileStat;
      try {
        fileStat = await stat(fullPath);
      } catch {
        continue;
      }
      if (!fileStat.isFile()) continue;

      scanned += 1;
      if (referenced.has(objectPath)) continue;
      if (fileStat.mtimeMs > cutoffMs) {
        skippedRecent += 1;
        continue;
      }

      await unlink(fullPath).catch(() => undefined);
      deleted += 1;
    }
  }

  return { scanned, deleted, skippedRecent };
}
