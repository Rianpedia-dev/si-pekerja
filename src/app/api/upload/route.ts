import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { getServerSession } from "@/lib/auth-server";
import {
  isSupabaseStorageConfigured,
  uploadToSupabaseStorage,
} from "@/lib/supabase-storage";
import { generateUuidV7 } from "@/lib/uuid";

const UPLOAD_ROOT = path.resolve(
  /*turbopackIgnore: true*/ process.cwd(),
  process.env.UPLOAD_DIR || "./storage/uploads"
);

const IMAGE_LIMIT_BYTES = 5 * 1024 * 1024; // 5 MB
const RAB_LIMIT_BYTES = 10 * 1024 * 1024; // 10 MB
const KELENGKAPAN_LIMIT_BYTES = 25 * 1024 * 1024; // 25 MB

const BLOCKED_KELENGKAPAN_EXTS = new Set([
  ".exe",
  ".bat",
  ".cmd",
  ".sh",
  ".ps1",
  ".js",
  ".mjs",
  ".cjs",
  ".vbs",
  ".msi",
  ".html",
  ".htm",
  ".svg",
  ".php",
  ".py",
]);

function detectExtensionFallback(originalName: string, rawMime: string): DetectedFile | null {
  const lower = originalName.toLowerCase();
  const dotIdx = lower.lastIndexOf(".");
  const ext = dotIdx >= 0 ? lower.slice(dotIdx) : "";
  if (!ext || BLOCKED_KELENGKAPAN_EXTS.has(ext)) {
    return null;
  }
  const safeExt = /^\.[a-z0-9]{1,10}$/.test(ext) ? ext : ".bin";
  const mime =
    rawMime && rawMime !== "text/html" && rawMime !== "image/svg+xml"
      ? rawMime
      : "application/octet-stream";
  return { ext: safeExt, mime };
}

type DetectedFile = { ext: string; mime: string };

function detectIsobmffImage(buf: Buffer): DetectedFile | null {
  if (buf.length < 12) return null;
  if (buf.subarray(4, 8).toString("ascii") !== "ftyp") return null;

  const boxSize = Math.min(buf.readUInt32BE(0), buf.length);
  const majorBrand = buf.subarray(8, 12).toString("ascii").toLowerCase();
  const brands = new Set<string>([majorBrand]);

  // Compatible brands start at byte 16 in 4-byte chunks
  for (let offset = 16; offset + 4 <= boxSize; offset += 4) {
    brands.add(buf.subarray(offset, offset + 4).toString("ascii").toLowerCase());
  }

  // Prioritaskan AVIF / HEIC sebelum mif1/msf1 generik
  if (brands.has("avif") || brands.has("avis")) {
    return { ext: ".avif", mime: "image/avif" };
  }
  const heicBrands = [
    "heic",
    "heix",
    "hevc",
    "hevx",
    "heim",
    "heis",
    "hevm",
    "hevs",
  ];
  if (heicBrands.some((b) => brands.has(b))) {
    return { ext: ".heic", mime: "image/heic" };
  }
  if (brands.has("mif1") || brands.has("msf1")) {
    return { ext: ".heif", mime: "image/heif" };
  }

  return null;
}

function detectMagicBytes(buf: Buffer, originalName: string): DetectedFile | null {
  if (buf.length < 4) return null;

  const lowerName = originalName.toLowerCase();

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: ".jpg", mime: "image/jpeg" };
  }
  // PNG: 89 50 4E 47
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return { ext: ".png", mime: "image/png" };
  }
  // WEBP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: ".webp", mime: "image/webp" };
  }
  // GIF: GIF87a / GIF89a
  if (buf.length >= 6) {
    const gifHeader = buf.subarray(0, 6).toString("ascii");
    if (gifHeader === "GIF87a" || gifHeader === "GIF89a") {
      return { ext: ".gif", mime: "image/gif" };
    }
  }
  // BMP: 42 4D ("BM")
  if (buf[0] === 0x42 && buf[1] === 0x4d) {
    return { ext: ".bmp", mime: "image/bmp" };
  }
  // TIFF / DNG (Apple ProRAW): II*\0 or MM\0*
  const isTiffLE =
    buf[0] === 0x49 && buf[1] === 0x49 && buf[2] === 0x2a && buf[3] === 0x00;
  const isTiffBE =
    buf[0] === 0x4d && buf[1] === 0x4d && buf[2] === 0x00 && buf[3] === 0x2a;
  if (isTiffLE || isTiffBE) {
    if (lowerName.endsWith(".dng")) {
      return { ext: ".dng", mime: "image/x-adobe-dng" };
    }
    return { ext: ".tiff", mime: "image/tiff" };
  }
  // ICO: 00 00 01 00
  if (buf[0] === 0x00 && buf[1] === 0x00 && buf[2] === 0x01 && buf[3] === 0x00) {
    return { ext: ".ico", mime: "image/x-icon" };
  }
  // JPEG XL: FF 0A or container signature
  if (
    (buf[0] === 0xff && buf[1] === 0x0a) ||
    (buf.length >= 12 &&
      buf[0] === 0x00 &&
      buf[1] === 0x00 &&
      buf[2] === 0x00 &&
      buf[3] === 0x0c &&
      buf[4] === 0x4a &&
      buf[5] === 0x58 &&
      buf[6] === 0x4c &&
      buf[7] === 0x20 &&
      buf[8] === 0x0d &&
      buf[9] === 0x0a &&
      buf[10] === 0x87 &&
      buf[11] === 0x0a)
  ) {
    return { ext: ".jxl", mime: "image/jxl" };
  }
  // HEIC / HEIF / AVIF (iPhone & modern devices ISOBMFF ftyp container)
  const isobmffImage = detectIsobmffImage(buf);
  if (isobmffImage) {
    return isobmffImage;
  }
  // PDF: %PDF
  if (buf.subarray(0, 4).toString("ascii") === "%PDF") {
    return { ext: ".pdf", mime: "application/pdf" };
  }
  // ZIP / XLSX / DOCX: PK\x03\x04
  if (
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    buf[2] === 0x03 &&
    buf[3] === 0x04
  ) {
    if (lowerName.endsWith(".xlsx")) {
      return {
        ext: ".xlsx",
        mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      };
    }
    if (lowerName.endsWith(".docx")) {
      return {
        ext: ".docx",
        mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      };
    }
  }
  // OLE2 / XLS / DOC: D0 CF 11 E0
  if (
    buf[0] === 0xd0 &&
    buf[1] === 0xcf &&
    buf[2] === 0x11 &&
    buf[3] === 0xe0
  ) {
    if (lowerName.endsWith(".xls")) {
      return { ext: ".xls", mime: "application/vnd.ms-excel" };
    }
    if (lowerName.endsWith(".doc")) {
      return { ext: ".doc", mime: "application/msword" };
    }
  }

  return null;
}

export async function POST(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role === "observer") {
    return NextResponse.json(
      { error: "Forbidden: Role Observer tidak dapat mengunggah file." },
      { status: 403 }
    );
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const kind = String(formData.get("kind") || "image"); // "image" | "rab" | "dokumentasi" | "kelengkapan"

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File wajib dikirim." }, { status: 400 });
  }

  const maxBytes =
    kind === "kelengkapan"
      ? KELENGKAPAN_LIMIT_BYTES
      : kind === "rab" || kind === "dokumentasi"
        ? RAB_LIMIT_BYTES
        : IMAGE_LIMIT_BYTES;
  if (file.size === 0 || file.size > maxBytes) {
    return NextResponse.json(
      {
        error: `Ukuran file harus antara 1 byte hingga ${Math.round(maxBytes / (1024 * 1024))} MB.`,
      },
      { status: 400 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const magicDetected = detectMagicBytes(buffer, file.name);
  const detected =
    magicDetected ??
    (kind === "kelengkapan"
      ? detectExtensionFallback(file.name, file.type)
      : null);

  if (!detected) {
    return NextResponse.json(
      {
        error:
          kind === "kelengkapan"
            ? "Ekstensi file tidak diizinkan demi keamanan (mis. file executable/script/HTML/SVG)."
            : "Format file tidak didukung atau signature file tidak valid (Magic Bytes mismatch).",
      },
      { status: 400 }
    );
  }

  if (kind === "kelengkapan") {
    const dotIdx = file.name.toLowerCase().lastIndexOf(".");
    const ext = dotIdx >= 0 ? file.name.toLowerCase().slice(dotIdx) : "";
    if (BLOCKED_KELENGKAPAN_EXTS.has(ext)) {
      return NextResponse.json(
        {
          error:
            "Ekstensi file tidak diizinkan demi keamanan (file executable/script/HTML/SVG).",
        },
        { status: 400 }
      );
    }
  }

  if (kind === "image" && !detected.mime.startsWith("image/")) {
    return NextResponse.json(
      {
        error:
          "Dokumentasi gambar hanya menerima file gambar (JPG, PNG, WEBP, HEIC/HEIF, AVIF, GIF, BMP, TIFF, DNG, dll).",
      },
      { status: 400 }
    );
  }

  if (
    kind === "rab" &&
    ![
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
    ].includes(detected.mime)
  ) {
    return NextResponse.json(
      { error: "Lampiran RAB hanya menerima PDF, XLSX, atau XLS." },
      { status: 400 }
    );
  }

  if (
    kind === "dokumentasi" &&
    !detected.mime.startsWith("image/") &&
    ![
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
    ].includes(detected.mime)
  ) {
    return NextResponse.json(
      {
        error:
          "Lampiran dokumentasi hanya menerima PDF, DOC/DOCX, XLS/XLSX, atau file gambar.",
      },
      { status: 400 }
    );
  }

  const folder =
    kind === "rab"
      ? "rab"
      : kind === "dokumentasi"
        ? "dokumentasi"
        : kind === "kelengkapan"
          ? "kelengkapan"
          : "images";
  const storedName = `${generateUuidV7()}${detected.ext}`;
  const objectPath = `${folder}/${storedName}`;

  // Prioritaskan Supabase Storage bila sudah dikonfigurasi (aman & persisten di Vercel maupun lokal)
  if (isSupabaseStorageConfigured()) {
    try {
      await uploadToSupabaseStorage(objectPath, buffer, detected.mime);
    } catch (err) {
      console.error("[Upload][SupabaseStorage]", err);
      return NextResponse.json(
        { error: "Gagal menyimpan file ke storage. Silakan coba lagi." },
        { status: 500 }
      );
    }
    return NextResponse.json({
      fileUrl: `/api/files/${objectPath}`,
      fileName: file.name,
      mimeType: detected.mime,
      fileSize: file.size,
    });
  }

  // Fallback Vercel serverless tanpa Supabase Storage: blokir di production kecuali opt-in eksplisit
  if (process.env.VERCEL === "1") {
    if (
      process.env.VERCEL_ENV === "production" &&
      process.env.ALLOW_INLINE_UPLOAD_FALLBACK !== "true"
    ) {
      return NextResponse.json(
        {
          error:
            "Supabase Storage belum dikonfigurasi untuk environment production (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).",
        },
        { status: 503 }
      );
    }

    const vercelSafeLimit = 4 * 1024 * 1024;
    if (file.size > vercelSafeLimit) {
      return NextResponse.json(
        { error: "Pada mode demo Vercel tanpa storage, ukuran file maksimal 4 MB." },
        { status: 400 }
      );
    }
    const base64 = buffer.toString("base64");
    return NextResponse.json({
      fileUrl: `data:${detected.mime};base64,${base64}`,
      fileName: file.name,
      mimeType: detected.mime,
      fileSize: file.size,
    });
  }

  const targetDir = path.join(/*turbopackIgnore: true*/ UPLOAD_ROOT, folder);
  await mkdir(targetDir, { recursive: true });

  const fullPath = path.join(/*turbopackIgnore: true*/ targetDir, storedName);
  await writeFile(fullPath, buffer);

  return NextResponse.json({
    fileUrl: `/api/files/${objectPath}`,
    fileName: file.name,
    mimeType: detected.mime,
    fileSize: file.size,
  });
}
