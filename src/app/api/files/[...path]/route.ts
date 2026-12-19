import { NextRequest, NextResponse } from "next/server";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { getServerSession } from "@/lib/auth-server";
import {
  downloadFromSupabaseStorage,
  isSupabaseStorageConfigured,
} from "@/lib/supabase-storage";

const UPLOAD_ROOT = path.resolve(
  /*turbopackIgnore: true*/ process.cwd(),
  process.env.UPLOAD_DIR || "./storage/uploads"
);

const MIME_BY_EXT: Record<string, string> = {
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
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".xls": "application/vnd.ms-excel",
};

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { path: segments } = await context.params;
  if (!segments || segments.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const resolved = path.resolve(/*turbopackIgnore: true*/ UPLOAD_ROOT, ...segments);
  if (!resolved.startsWith(UPLOAD_ROOT + path.sep)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const ext = path.extname(resolved).toLowerCase();
  const fallbackMime = MIME_BY_EXT[ext] ?? "application/octet-stream";

  // 1. Coba baca dari Supabase Storage jika sudah dikonfigurasi
  if (isSupabaseStorageConfigured()) {
    try {
      const remote = await downloadFromSupabaseStorage(segments.join("/"));
      if (remote) {
        return new NextResponse(remote.data, {
          status: 200,
          headers: {
            "Content-Type":
              remote.contentType && remote.contentType !== "application/octet-stream"
                ? remote.contentType
                : fallbackMime,
            "Content-Length": String(remote.data.byteLength),
            "Cache-Control": "private, max-age=3600",
          },
        });
      }
    } catch (err) {
      console.error("[Files][SupabaseStorage]", err);
      return NextResponse.json(
        { error: "Gagal mengambil file dari storage." },
        { status: 500 }
      );
    }
  }

  // 2. Fallback ke disk lokal (untuk file lama atau mode lokal tanpa Supabase Storage)
  try {
    const fileStat = await stat(resolved);
    if (!fileStat.isFile()) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const data = await readFile(resolved);

    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": fallbackMime,
        "Content-Length": String(data.length),
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
