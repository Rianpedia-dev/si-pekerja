import { describe, expect, it, vi } from "vitest";
import { generateUuidV7 } from "@/lib/uuid";

describe("generateUuidV7", () => {
  it("generates valid RFC 9562 UUID v7 format", () => {
    const id = generateUuidV7();
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    );
  });

  it("produces unique time-ordered UUIDs when time advances", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-19T10:00:00.000Z"));
    const first = generateUuidV7();
    vi.setSystemTime(new Date("2026-12-19T10:00:01.000Z"));
    const second = generateUuidV7();
    vi.useRealTimers();

    expect(first).not.toBe(second);
    expect(first < second).toBe(true);
  });
});
