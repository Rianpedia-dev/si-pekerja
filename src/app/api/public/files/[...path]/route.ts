import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { pekerjaan, pekerjaanGambar } from "@/db/schema";
import { getServerSession } from "@/lib/auth-server";
import {
  getPublicImageMimeType,
  hasUnsafePathSegment,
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

  if (
    !segments ||
    segments.length < 2 ||
    segments[0] !== "images" ||
    hasUnsafePathSegment(segments)
  ) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const mimeType = getPublicImageMimeType(segments);
  if (!mimeType) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const resolved = resolveStoredFilePath(segments);
  if (!resolved) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fileUrl = `/api/files/${segments.join("/")}`;
  const referenceRows = await db
    .select({ id: pekerjaanGambar.id })
    .from(pekerjaanGambar)
    .innerJoin(pekerjaan, eq(pekerjaanGambar.pekerjaanId, pekerjaan.id))
    .where(
      and(
        eq(pekerjaanGambar.fileUrl, fileUrl),
        isNull(pekerjaan.deletedAt)
      )
    )
    .limit(1);

  if (referenceRows.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const file = await loadStoredFile(segments, resolved);
    if (!file) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const forceDownload = request.nextUrl.searchParams.get("download") === "1";
    const headers: Record<string, string> = {
      "Content-Type": file.contentType || mimeType,
      "Content-Length": String(file.data.byteLength),
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    };
    if (forceDownload) {
      const requestedName = request.nextUrl.searchParams.get("name")?.trim();
      const rawName = requestedName || segments[segments.length - 1];
      const safeName = rawName.replace(/[^a-zA-Z0-9._ -]/g, "_").trim() || "image";
      headers["Content-Disposition"] =
        `attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`;
    }
    return new NextResponse(new Uint8Array(file.data), {
      status: 200,
      headers,
    });
  } catch (err) {
    console.error("[PublicFiles]", err);
    return NextResponse.json(
      { error: "Gagal mengambil file." },
      { status: 500 }
    );
  }
}
