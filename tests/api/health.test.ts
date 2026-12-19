import { describe, expect, it } from "vitest";
import { GET as healthGET } from "@/app/api/health/route";

describe("GET /api/health", () => {
  it("returns 200 ok with no-store cache control", async () => {
    const res = await healthGET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const json = (await res.json()) as { ok: boolean; timestamp: number };
    expect(json.ok).toBe(true);
    expect(typeof json.timestamp).toBe("number");
  });
});
