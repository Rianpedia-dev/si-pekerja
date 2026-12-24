import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth-server";
import {
  getFallbackMimeType,
  loadStoredFile,
  resolveStoredFilePath,
} from "@/lib/file-serving";

export async function GET(
  request: NextRequest,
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

  if (session.user.role === "observer" && segments[0] !== "images") {
    return NextResponse.json(
      { error: "Forbidden: Role Observer hanya dapat mengakses gambar monitoring." },
      { status: 403 }
    );
  }

  const resolved = resolveStoredFilePath(segments);
  if (!resolved) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fallbackMime = getFallbackMimeType(resolved);

  try {
    const file = await loadStoredFile(segments, resolved);
    if (!file) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const contentType = file.contentType || fallbackMime;
    const isKelengkapan = segments[0] === "kelengkapan";
    const forceDownload = request.nextUrl.searchParams.get("download") === "1";
    const headers: Record<string, string> = {
      "Content-Type": contentType,
      "Content-Length": String(file.data.byteLength),
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    };
    if (
      forceDownload ||
      (isKelengkapan &&
        !contentType.startsWith("image/") &&
        contentType !== "application/pdf")
    ) {
      const requestedName = request.nextUrl.searchParams.get("name")?.trim();
      const rawName = requestedName || segments[segments.length - 1];
      const safeName = rawName.replace(/[^a-zA-Z0-9._ -]/g, "_").trim() || "file";
      headers["Content-Disposition"] =
        `attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`;
    }

    return new NextResponse(new Uint8Array(file.data), {
      status: 200,
      headers,
    });
  } catch (err) {
    console.error("[Files]", err);
    return NextResponse.json(
      { error: "Gagal mengambil file dari storage." },
      { status: 500 }
    );
  }
}
