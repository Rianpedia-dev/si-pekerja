import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const { mockSelectQueue, mockGetServerSession } = vi.hoisted(() => ({
  mockSelectQueue: [] as unknown[][],
  mockGetServerSession: vi.fn(),
}));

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

vi.mock("@/lib/auth-server", () => ({
  getServerSession: mockGetServerSession,
}));

function makeSelectChain(result: unknown[]) {
  const chain: Record<string, unknown> = {
    from: () => chain,
    innerJoin: () => chain,
    where: () => chain,
    limit: () => chain,
    then: (resolve: (value: unknown[]) => unknown) =>
      Promise.resolve(result).then(resolve),
  };
  return chain;
}

vi.mock("@/db", () => ({
  db: {
    select: () => makeSelectChain(mockSelectQueue.shift() ?? []),
  },
}));

describe("API publik /api/public/files/[...path]", () => {
  let tempDir = "";
  let publicFilesGET: typeof import("@/app/api/public/files/[...path]/route").GET;
  const pngBytes = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ]);

  beforeAll(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "sipekerja-public-files-test-"));
    process.env.UPLOAD_DIR = tempDir;
    await mkdir(path.join(tempDir, "images"), { recursive: true });
    await writeFile(path.join(tempDir, "images", "pic.png"), pngBytes);
    vi.resetModules();
    publicFilesGET = (await import("@/app/api/public/files/[...path]/route"))
      .GET;
  });

  afterAll(async () => {
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockSelectQueue.length = 0;
    mockGetServerSession.mockResolvedValue(observerSession);
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.SUPABASE_STORAGE_BUCKET;
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetServerSession.mockResolvedValue(null);

    const res = await publicFilesGET(
      new NextRequest("http://localhost:3000/api/public/files/images/pic.png"),
      { params: Promise.resolve({ path: ["images", "pic.png"] }) }
    );

    expect(res.status).toBe(401);
  });

  it("serves referenced image to authenticated observer using private cache headers", async () => {
    mockSelectQueue.push([{ id: "gambar-1" }]);

    const res = await publicFilesGET(
      new NextRequest("http://localhost:3000/api/public/files/images/pic.png"),
      { params: Promise.resolve({ path: ["images", "pic.png"] }) }
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("image/png");
    expect(res.headers.get("Cache-Control")).toBe("private, max-age=3600");
    expect(
      Buffer.from(await res.arrayBuffer()).equals(pngBytes)
    ).toBe(true);
  });

  it("returns 404 when image is not referenced by an active pekerjaan", async () => {
    mockSelectQueue.push([]);

    const res = await publicFilesGET(
      new NextRequest("http://localhost:3000/api/public/files/images/pic.png"),
      { params: Promise.resolve({ path: ["images", "pic.png"] }) }
    );

    expect(res.status).toBe(404);
  });

  it("returns 404 when referenced file is missing on storage/disk", async () => {
    mockSelectQueue.push([{ id: "gambar-1" }]);

    const res = await publicFilesGET(
      new NextRequest("http://localhost:3000/api/public/files/images/missing.png"),
      { params: Promise.resolve({ path: ["images", "missing.png"] }) }
    );

    expect(res.status).toBe(404);
  });

  it("rejects traversal, non-image folders, and non-image extensions", async () => {
    const traversal = await publicFilesGET(
      new NextRequest("http://localhost:3000/api/public/files/images/../../.env"),
      { params: Promise.resolve({ path: ["images", "..", "..", ".env"] }) }
    );
    expect(traversal.status).toBe(404);

    const rab = await publicFilesGET(
      new NextRequest("http://localhost:3000/api/public/files/rab/file.pdf"),
      { params: Promise.resolve({ path: ["rab", "file.pdf"] }) }
    );
    expect(rab.status).toBe(404);

    const docs = await publicFilesGET(
      new NextRequest("http://localhost:3000/api/public/files/dokumentasi/file.pdf"),
      { params: Promise.resolve({ path: ["dokumentasi", "file.pdf"] }) }
    );
    expect(docs.status).toBe(404);

    const fakeImage = await publicFilesGET(
      new NextRequest("http://localhost:3000/api/public/files/images/file.pdf"),
      { params: Promise.resolve({ path: ["images", "file.pdf"] }) }
    );
    expect(fakeImage.status).toBe(404);
    expect(mockSelectQueue).toHaveLength(0);
  });
});
