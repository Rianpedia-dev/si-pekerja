import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { mockGetSession } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers()),
}));

vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: mockGetSession,
    },
  },
}));

import { proxy } from "@/proxy";

describe("Next.js 16 proxy.ts route guard", () => {
  it("redirects unauthenticated requests to /login", async () => {
    mockGetSession.mockResolvedValue(null);
    const res = await proxy(new NextRequest("http://localhost:3000/dashboard"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login");
  });

  it("allows authenticated requests to proceed", async () => {
    mockGetSession.mockResolvedValue({
      session: { id: "s1" },
      user: { id: "u1", role: "admin" },
    });
    const res = await proxy(new NextRequest("http://localhost:3000/dashboard"));
    expect(res.status).toBe(200);
  });
});
