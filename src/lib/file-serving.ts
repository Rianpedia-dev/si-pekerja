import "server-only";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import {
  downloadFromSupabaseStorage,
  isSupabaseStorageConfigured,
} from "@/lib/supabase-storage";

export const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".bmp": "image/bmp",
  ".tif": "image/tiff",
  ".tiff": "image/tiff",
  ".ico": "image/x-icon",
  ".heic": "image/heic",
  ".heif": "image/heif",
  ".avif": "image/avif",
  ".jxl": "image/jxl",
  ".dng": "image/x-adobe-dng",
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".xls": "application/vnd.ms-excel",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".csv": "text/csv",
  ".txt": "text/plain",
  ".zip": "application/zip",
  ".rar": "application/vnd.rar",
  ".7z": "application/x-7z-compressed",
  ".dwg": "application/acad",
  ".dxf": "application/dxf",
};

export const PUBLIC_IMAGE_MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".bmp": "image/bmp",
  ".tif": "image/tiff",
  ".tiff": "image/tiff",
  ".ico": "image/x-icon",
  ".heic": "image/heic",
  ".heif": "image/heif",
  ".avif": "image/avif",
  ".jxl": "image/jxl",
  ".dng": "image/x-adobe-dng",
};

function getUploadRoot(): string {
  return path.resolve(
    /*turbopackIgnore: true*/ process.cwd(),
    process.env.UPLOAD_DIR || "./storage/uploads"
  );
}

export function hasUnsafePathSegment(segments: string[]): boolean {
  return segments.some(
    (segment) =>
      !segment ||
      segment === "." ||
      segment === ".." ||
      segment.includes("/") ||
      segment.includes("\\")
  );
}

/**
 * Resolve path file upload ke dalam UPLOAD_DIR.
 * Mengembalikan null bila path kosong, tidak aman, atau keluar dari root upload.
 */
export function resolveStoredFilePath(segments: string[]): string | null {
  if (!segments || segments.length === 0) return null;
  if (hasUnsafePathSegment(segments)) return null;

  const uploadRoot = getUploadRoot();
  const resolved = path.resolve(/*turbopackIgnore: true*/ uploadRoot, ...segments);
  if (!resolved.startsWith(uploadRoot + path.sep)) {
    return null;
  }
  return resolved;
}

export function getFallbackMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_BY_EXT[ext] ?? "application/octet-stream";
}

export function getPublicImageMimeType(segments: string[]): string | null {
  const last = segments[segments.length - 1];
  if (!last) return null;
  const ext = path.extname(last).toLowerCase();
  return PUBLIC_IMAGE_MIME_BY_EXT[ext] ?? null;
}

/**
 * Membaca file dari Supabase Storage (jika dikonfigurasi) lalu fallback ke disk lokal.
 * Melempar error bila Supabase Storage dikonfigurasi tetapi gagal diakses.
 */
export async function loadStoredFile(
  segments: string[],
  resolvedPath: string
): Promise<{ data: Buffer; contentType: string } | null> {
  const fallbackMime = getFallbackMimeType(resolvedPath);

  if (isSupabaseStorageConfigured()) {
    const remote = await downloadFromSupabaseStorage(segments.join("/"));
    if (remote) {
      return {
        data: Buffer.from(remote.data),
        contentType:
          remote.contentType && remote.contentType !== "application/octet-stream"
            ? remote.contentType
            : fallbackMime,
      };
    }
  }

  try {
    const fileStat = await stat(resolvedPath);
    if (!fileStat.isFile()) {
      return null;
    }
    const data = await readFile(resolvedPath);
    return { data, contentType: fallbackMime };
  } catch {
    return null;
  }
}
