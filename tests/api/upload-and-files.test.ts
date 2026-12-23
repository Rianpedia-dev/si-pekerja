import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const { mockGetServerSession } = vi.hoisted(() => ({
  mockGetServerSession: vi.fn(),
}));

vi.mock("@/lib/auth-server", () => ({
  getServerSession: mockGetServerSession,
}));

const adminSession = {
  sessionId: "sess-1",
  user: {
    id: "usr-admin-1",
    name: "Budi",
    email: "admin@sipekerja.go.id",
    role: "admin" as const,
    banned: false,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
};

const observerSession = {
  sessionId: "sess-obs-1",
  user: {
    id: "usr-obs-1",
    name: "Observer",
    email: "observer@sipekerja.go.id",
    role: "observer" as const,
    banned: false,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
};

describe("API /api/upload and /api/files/[...path]", () => {
  let tempDir = "";
  let uploadPOST: typeof import("@/app/api/upload/route").POST;
  let filesGET: typeof import("@/app/api/files/[...path]/route").GET;

  beforeAll(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "sipekerja-upload-test-"));
    process.env.UPLOAD_DIR = tempDir;
    vi.resetModules();
    uploadPOST = (await import("@/app/api/upload/route")).POST;
    filesGET = (await import("@/app/api/files/[...path]/route")).GET;
  });

  afterAll(async () => {
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetServerSession.mockResolvedValue(adminSession);
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.SUPABASE_STORAGE_BUCKET;
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    delete process.env.ALLOW_INLINE_UPLOAD_FALLBACK;
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetServerSession.mockResolvedValue(null);
    const fd = new FormData();
    const req = new NextRequest("http://localhost:3000/api/upload", {
      method: "POST",
      body: fd,
    });
    const res = await uploadPOST(req);
    expect(res.status).toBe(401);
  });

  it("rejects spoofed file extension (magic bytes mismatch)", async () => {
    const fakePng = new File([Buffer.from("not-a-real-png-header")], "fake.png", {
      type: "image/png",
    });
    const fd = new FormData();
    fd.append("file", fakePng);
    fd.append("kind", "image");

    const req = new NextRequest("http://localhost:3000/api/upload", {
      method: "POST",
      body: fd,
    });
    const res = await uploadPOST(req);
    expect(res.status).toBe(400);
  });

  it("rejects PDF file when kind=image", async () => {
    const pdfBytes = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n");
    const pdfFile = new File([pdfBytes], "doc.pdf", {
      type: "application/pdf",
    });
    const fd = new FormData();
    fd.append("file", pdfFile);
    fd.append("kind", "image");

    const req = new NextRequest("http://localhost:3000/api/upload", {
      method: "POST",
      body: fd,
    });
    const res = await uploadPOST(req);
    expect(res.status).toBe(400);
  });

  it("uploads valid PNG image and serves it via /api/files with UUID filename", async () => {
    // Valid PNG magic header + dummy payload
    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const file = new File([pngBytes], "progress.png", { type: "image/png" });
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", "image");

    const uploadReq = new NextRequest("http://localhost:3000/api/upload", {
      method: "POST",
      body: fd,
    });
    const uploadRes = await uploadPOST(uploadReq);
    expect(uploadRes.status).toBe(200);
    const json = (await uploadRes.json()) as {
      fileUrl: string;
      fileName: string;
      mimeType: string;
      fileSize: number;
    };

    expect(json.fileUrl).toMatch(/^\/api\/files\/images\/[0-9a-f-]+\.png$/);
    expect(json.fileName).toBe("progress.png");
    expect(json.mimeType).toBe("image/png");

    // Serve the uploaded file back
    const segments = json.fileUrl.replace("/api/files/", "").split("/");
    const getRes = await filesGET(
      new NextRequest(`http://localhost:3000${json.fileUrl}`),
      { params: Promise.resolve({ path: segments }) }
    );
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get("Content-Type")).toBe("image/png");
    const servedBuf = Buffer.from(await getRes.arrayBuffer());
    expect(servedBuf.equals(pngBytes)).toBe(true);
  });

  it("returns base64 data URI when running on Vercel serverless", async () => {
    process.env.VERCEL = "1";
    try {
      const pngBytes = Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
      ]);
      const file = new File([pngBytes], "vercel.png", { type: "image/png" });
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "image");

      const res = await uploadPOST(
        new NextRequest("http://localhost:3000/api/upload", {
          method: "POST",
          body: fd,
        })
      );
      expect(res.status).toBe(200);
      const json = (await res.json()) as { fileUrl: string };
      expect(json.fileUrl.startsWith("data:image/png;base64,")).toBe(true);
    } finally {
      delete process.env.VERCEL;
    }
  });

  it("rejects upload with 503 in Vercel production when Supabase Storage is missing", async () => {
    process.env.VERCEL = "1";
    process.env.VERCEL_ENV = "production";
    try {
      const pngBytes = Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
      ]);
      const file = new File([pngBytes], "prod.png", { type: "image/png" });
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "image");

      const res = await uploadPOST(
        new NextRequest("http://localhost:3000/api/upload", {
          method: "POST",
          body: fd,
        })
      );
      expect(res.status).toBe(503);
    } finally {
      delete process.env.VERCEL;
      delete process.env.VERCEL_ENV;
    }
  });

  it("accepts iPhone HEIC/HEIF, AVIF, GIF, BMP, TIFF, and DNG formats", async () => {
    const cases: Array<{
      name: string;
      bytes: Buffer;
      mime: string;
      expectedExt: string;
      expectedMime: string;
    }> = [
      {
        name: "IMG_1234.HEIC",
        bytes: Buffer.from([
          0x00, 0x00, 0x00, 0x18, ...Buffer.from("ftypheic"),
          0x00, 0x00, 0x00, 0x00, ...Buffer.from("mif1heic"),
        ]),
        mime: "image/heic",
        expectedExt: ".heic",
        expectedMime: "image/heic",
      },
      {
        name: "IMG_5678.heic",
        // Major brand mif1 with compatible brand heic
        bytes: Buffer.from([
          0x00, 0x00, 0x00, 0x18, ...Buffer.from("ftypmif1"),
          0x00, 0x00, 0x00, 0x00, ...Buffer.from("mif1heic"),
        ]),
        mime: "",
        expectedExt: ".heic",
        expectedMime: "image/heic",
      },
      {
        name: "photo.heif",
        bytes: Buffer.from([
          0x00, 0x00, 0x00, 0x14, ...Buffer.from("ftypmif1"),
          0x00, 0x00, 0x00, 0x00, ...Buffer.from("mif1"),
        ]),
        mime: "image/heif",
        expectedExt: ".heif",
        expectedMime: "image/heif",
      },
      {
        name: "modern.avif",
        bytes: Buffer.from([
          0x00, 0x00, 0x00, 0x18, ...Buffer.from("ftypavif"),
          0x00, 0x00, 0x00, 0x00, ...Buffer.from("avifmif1"),
        ]),
        mime: "image/avif",
        expectedExt: ".avif",
        expectedMime: "image/avif",
      },
      {
        name: "anim.gif",
        bytes: Buffer.from("GIF89a\x01\x00\x01\x00\x00\x00\x00;"),
        mime: "image/gif",
        expectedExt: ".gif",
        expectedMime: "image/gif",
      },
      {
        name: "scan.bmp",
        bytes: Buffer.from([0x42, 0x4d, 0x00, 0x00, 0x00, 0x00]),
        mime: "image/bmp",
        expectedExt: ".bmp",
        expectedMime: "image/bmp",
      },
      {
        name: "raw.tiff",
        bytes: Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00]),
        mime: "image/tiff",
        expectedExt: ".tiff",
        expectedMime: "image/tiff",
      },
      {
        name: "IMG_PRORAW.DNG",
        bytes: Buffer.from([0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08]),
        mime: "",
        expectedExt: ".dng",
        expectedMime: "image/x-adobe-dng",
      },
    ];

    for (const c of cases) {
      const file = new File([new Uint8Array(c.bytes)], c.name, { type: c.mime });
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "image");

      const uploadRes = await uploadPOST(
        new NextRequest("http://localhost:3000/api/upload", {
          method: "POST",
          body: fd,
        })
      );
      expect(uploadRes.status, `upload failed for ${c.name}`).toBe(200);
      const json = (await uploadRes.json()) as {
        fileUrl: string;
        mimeType: string;
      };
      expect(json.fileUrl.endsWith(c.expectedExt), `ext mismatch for ${c.name}`).toBe(true);
      expect(json.mimeType, `mime mismatch for ${c.name}`).toBe(c.expectedMime);

      const segments = json.fileUrl.replace("/api/files/", "").split("/");
      const getRes = await filesGET(
        new NextRequest(`http://localhost:3000${json.fileUrl}`),
        { params: Promise.resolve({ path: segments }) }
      );
      expect(getRes.status, `serve failed for ${c.name}`).toBe(200);
      expect(getRes.headers.get("Content-Type")).toBe(c.expectedMime);
    }
  });

  it("still rejects SVG uploads to prevent XSS", async () => {
    const svg = new File(
      [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')],
      "evil.svg",
      { type: "image/svg+xml" }
    );
    const fd = new FormData();
    fd.append("file", svg);
    fd.append("kind", "image");

    const res = await uploadPOST(
      new NextRequest("http://localhost:3000/api/upload", {
        method: "POST",
        body: fd,
      })
    );
    expect(res.status).toBe(400);
  });

  it("uploads and serves files via Supabase Storage when configured", async () => {
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
    process.env.SUPABASE_STORAGE_BUCKET = "sipekerja-uploads";

    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ Key: "sipekerja-uploads/images/x.png" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(pngBytes, {
          status: 200,
          headers: { "Content-Type": "image/png" },
        })
      );

    try {
      const file = new File([pngBytes], "cloud.png", { type: "image/png" });
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "image");

      const uploadRes = await uploadPOST(
        new NextRequest("http://localhost:3000/api/upload", {
          method: "POST",
          body: fd,
        })
      );
      expect(uploadRes.status).toBe(200);
      const json = (await uploadRes.json()) as { fileUrl: string };
      expect(json.fileUrl).toMatch(/^\/api\/files\/images\/[0-9a-f-]+\.png$/);
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(String(fetchSpy.mock.calls[0]?.[0])).toContain(
        "https://example.supabase.co/storage/v1/object/sipekerja-uploads/images/"
      );

      const segments = json.fileUrl.replace("/api/files/", "").split("/");
      const getRes = await filesGET(
        new NextRequest(`http://localhost:3000${json.fileUrl}`),
        { params: Promise.resolve({ path: segments }) }
      );
      expect(getRes.status).toBe(200);
      expect(getRes.headers.get("Content-Type")).toBe("image/png");
      expect(Buffer.from(await getRes.arrayBuffer()).equals(pngBytes)).toBe(true);
    } finally {
      fetchSpy.mockRestore();
      delete process.env.SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      delete process.env.SUPABASE_STORAGE_BUCKET;
    }
  });

  it("blocks path traversal and returns 404 for missing files", async () => {
    const traversalRes = await filesGET(
      new NextRequest("http://localhost:3000/api/files/../../.env"),
      { params: Promise.resolve({ path: ["..", "..", ".env"] }) }
    );
    expect(traversalRes.status).toBe(403);

    const missingRes = await filesGET(
      new NextRequest("http://localhost:3000/api/files/images/missing.png"),
      { params: Promise.resolve({ path: ["images", "missing.png"] }) }
    );
    expect(missingRes.status).toBe(404);
  });

  it("blocks observer from uploading files and accessing non-image documents", async () => {
    mockGetServerSession.mockResolvedValue(observerSession);

    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const fd = new FormData();
    fd.append("file", new File([pngBytes], "test.png", { type: "image/png" }));
    fd.append("kind", "image");

    const uploadRes = await uploadPOST(
      new NextRequest("http://localhost:3000/api/upload", {
        method: "POST",
        body: fd,
      })
    );
    expect(uploadRes.status).toBe(403);

    const rabRes = await filesGET(
      new NextRequest("http://localhost:3000/api/files/rab/secret.pdf"),
      { params: Promise.resolve({ path: ["rab", "secret.pdf"] }) }
    );
    expect(rabRes.status).toBe(403);

    const docRes = await filesGET(
      new NextRequest("http://localhost:3000/api/files/dokumentasi/doc.pdf"),
      { params: Promise.resolve({ path: ["dokumentasi", "doc.pdf"] }) }
    );
    expect(docRes.status).toBe(403);

    const imgRes = await filesGET(
      new NextRequest("http://localhost:3000/api/files/images/missing.png"),
      { params: Promise.resolve({ path: ["images", "missing.png"] }) }
    );
    expect(imgRes.status).toBe(404);
  });
});
