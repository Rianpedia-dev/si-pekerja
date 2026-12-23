import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { access, mkdir, mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const { mockSelectQueue, mockIsSupabaseConfigured } = vi.hoisted(() => ({
  mockSelectQueue: [] as unknown[][],
  mockIsSupabaseConfigured: vi.fn(() => false),
}));

vi.mock("@/db", () => ({
  db: {
    select: () => ({
      from: () => Promise.resolve(mockSelectQueue.shift() ?? []),
    }),
  },
}));

vi.mock("@/lib/supabase-storage", () => ({
  isSupabaseStorageConfigured: mockIsSupabaseConfigured,
  listSupabaseStorageObjects: vi.fn(async () => []),
  deleteFromSupabaseStorage: vi.fn(async () => 0),
}));

import {
  cleanupOrphanStorageFiles,
  extractManagedObjectPath,
} from "@/lib/storage-cleanup";

describe("storage-cleanup", () => {
  let tempDir = "";

  beforeEach(async () => {
    vi.clearAllMocks();
    mockSelectQueue.length = 0;
    mockIsSupabaseConfigured.mockReturnValue(false);
    delete process.env.VERCEL;
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
    }
    tempDir = await mkdtemp(path.join(os.tmpdir(), "sipekerja-cleanup-test-"));
    process.env.UPLOAD_DIR = tempDir;
  });

  afterAll(async () => {
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it("extracts valid managed paths and rejects traversal or external URLs", () => {
    expect(extractManagedObjectPath("/api/files/images/abc.png")).toBe("images/abc.png");
    expect(extractManagedObjectPath("/api/files/rab/doc.pdf")).toBe("rab/doc.pdf");
    expect(extractManagedObjectPath("/api/files/../secret.txt")).toBeNull();
    expect(extractManagedObjectPath("/api/files/other/abc.png")).toBeNull();
    expect(extractManagedObjectPath("data:image/png;base64,AAA")).toBeNull();
    expect(extractManagedObjectPath(null)).toBeNull();
  });

  it("deletes old orphan files while keeping referenced and recent files", async () => {
    const imagesDir = path.join(tempDir, "images");
    const dokDir = path.join(tempDir, "dokumentasi");
    const rabDir = path.join(tempDir, "rab");
    await mkdir(imagesDir, { recursive: true });
    await mkdir(dokDir, { recursive: true });
    await mkdir(rabDir, { recursive: true });

    const referencedFile = path.join(imagesDir, "keep-ref.png");
    const referencedDokFile = path.join(dokDir, "keep-dok.pdf");
    const recentOrphan = path.join(imagesDir, "keep-recent.png");
    const oldOrphan = path.join(rabDir, "delete-old.pdf");

    await writeFile(referencedFile, "a");
    await writeFile(referencedDokFile, "d");
    await writeFile(recentOrphan, "b");
    await writeFile(oldOrphan, "c");

    const nowMs = Date.now();
    const oldDate = new Date(nowMs - 48 * 60 * 60 * 1000);
    await utimes(referencedFile, oldDate, oldDate);
    await utimes(referencedDokFile, oldDate, oldDate);
    await utimes(oldOrphan, oldDate, oldDate);

    // 1) pekerjaan, 2) pekerjaanGambar, 3) pekerjaanDokumentasi, 4) pengajuanPerubahan
    mockSelectQueue.push(
      [
        {
          rabFileUrl: null,
          dokumentasiFileUrl: null,
          jaminanPelaksanaanFileUrl: null,
          jaminanPemeliharaanFileUrl: null,
          bpjsFileUrl: null,
          bpjsKetenagakerjaanFileUrl: null,
        },
      ],
      [{ fileUrl: "/api/files/images/keep-ref.png" }],
      [{ fileUrl: "/api/files/dokumentasi/keep-dok.pdf" }],
      []
    );

    const res = await cleanupOrphanStorageFiles({
      maxAgeMs: 24 * 60 * 60 * 1000,
      nowMs,
    });

    expect(res).toEqual({ scanned: 4, deleted: 1, skippedRecent: 1 });
    await expect(access(referencedFile)).resolves.toBeUndefined();
    await expect(access(referencedDokFile)).resolves.toBeUndefined();
    await expect(access(recentOrphan)).resolves.toBeUndefined();
    await expect(access(oldOrphan)).rejects.toThrow();
  });
});
