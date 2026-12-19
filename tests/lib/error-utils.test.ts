import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isLikelyNetworkError,
  safeAction,
  toFriendlyActionError,
} from "@/lib/error-utils";

describe("error-utils & safeAction", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("identifies network errors and masks raw messages", () => {
    expect(isLikelyNetworkError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isLikelyNetworkError(new Error("connect ECONNREFUSED"))).toBe(true);
    expect(isLikelyNetworkError(new Error("Unexpected SQL syntax"))).toBe(
      false
    );

    const netFriendly = toFriendlyActionError(new Error("Failed to fetch"));
    expect(netFriendly.offline).toBe(true);
    expect(netFriendly.error).toContain("Koneksi internet");

    const sysFriendly = toFriendlyActionError(
      new Error("FATAL: password authentication failed for user postgres")
    );
    expect(sysFriendly.offline).toBe(false);
    expect(sysFriendly.error).toContain("pemeliharaan");
    expect(sysFriendly.error).not.toContain("postgres");
  });

  it("returns offline response cleanly when navigator.onLine is false without invoking action", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    const spy = vi.fn(async () => ({ ok: true }));

    const res = await safeAction(spy);
    expect(spy).not.toHaveBeenCalled();
    expect(res.ok).toBe(false);
    expect(res.offline).toBe(true);
    expect(res.error).toContain("Koneksi internet");
  });

  it("catches thrown server exceptions inside safeAction and returns friendly message", async () => {
    vi.stubGlobal("navigator", { onLine: true });
    const res = await safeAction<{ ok: boolean; error?: string }>(async () => {
      throw new Error("PostgreSQL connection terminated unexpectedly");
    });

    expect(res.ok).toBe(false);
    expect(res.offline).toBe(false);
    expect(res.error).toContain("pemeliharaan");
    expect(res.error).not.toContain("PostgreSQL");
  });
});
