import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  computeDeadlineInfo,
  isNotifLevel,
  needsAttention,
  toISODate,
} from "@/lib/deadline";

describe("deadline & notification classification", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-19T08:00:00+07:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("formats local ISO date correctly", () => {
    expect(toISODate(new Date(2026, 11, 5))).toBe("2026-12-05");
  });

  it("classifies DIBATALKAN and SELESAI / 100% bobot regardless of end date", () => {
    const cancelled = computeDeadlineInfo(
      "2026-12-01",
      "2026-12-10",
      "DIBATALKAN",
      20
    );
    expect(cancelled.level).toBe("DIBATALKAN");
    expect(needsAttention(cancelled.level)).toBe(false);

    const finishedStatus = computeDeadlineInfo(
      "2026-12-01",
      "2026-12-10",
      "SELESAI",
      100
    );
    expect(finishedStatus.level).toBe("SELESAI");

    const fullBobot = computeDeadlineInfo(
      "2026-12-01",
      "2026-12-10",
      "BERJALAN",
      100
    );
    expect(fullBobot.level).toBe("SELESAI");
  });

  it("classifies OVERDUE, H0, H3, H7, and AMAN accurately", () => {
    const overdue = computeDeadlineInfo(
      "2026-12-01",
      "2026-12-14",
      "BERJALAN",
      75
    );
    expect(overdue.level).toBe("OVERDUE");
    expect(overdue.sisaHari).toBe(-5);
    expect(overdue.durasiHari).toBe(14);
    expect(isNotifLevel(overdue.level)).toBe(true);

    const h0 = computeDeadlineInfo("2026-12-01", "2026-12-19", "BERJALAN", 90);
    expect(h0.level).toBe("H0");
    expect(h0.sisaHari).toBe(0);

    const h3 = computeDeadlineInfo("2026-12-01", "2026-12-21", "BERJALAN", 80);
    expect(h3.level).toBe("H3");
    expect(h3.sisaHari).toBe(2);

    const h7 = computeDeadlineInfo("2026-12-01", "2026-12-25", "BERJALAN", 70);
    expect(h7.level).toBe("H7");
    expect(h7.sisaHari).toBe(6);

    const aman = computeDeadlineInfo("2026-12-01", "2026-12-30", "BERJALAN", 50);
    expect(aman.level).toBe("AMAN");
    expect(aman.sisaHari).toBe(11);
    expect(needsAttention(aman.level)).toBe(false);
  });

  it("respects custom threshold configuration", () => {
    const custom = computeDeadlineInfo(
      "2026-12-01",
      "2026-12-29",
      "BERJALAN",
      50,
      { thresholdPeringatan: 14, thresholdKritis: 5 }
    );
    expect(custom.sisaHari).toBe(10);
    expect(custom.level).toBe("H7");
  });
});
