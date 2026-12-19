import { describe, expect, it } from "vitest";
import {
  DEADLINE_META,
  STATUS_META,
  STATUS_OPTIONS,
  formatAngkaID,
  formatFileSize,
  formatPersen,
  formatRupiah,
  formatRupiahCompact,
  formatTanggalID,
  formatTanggalPanjangID,
  formatTanggalWaktuID,
  generateSvgPlaceholder,
  getInitials,
  parseAngkaID,
} from "@/lib/format";

describe("format helpers", () => {
  it("formats IDR currency correctly", () => {
    expect(formatRupiah(1500000)).toContain("1.500.000");
    expect(formatRupiah(0)).toContain("0");
    expect(formatRupiah(Number.NaN)).toContain("0");
  });

  it("formats and parses Indonesian thousand-separated currency inputs", () => {
    expect(formatAngkaID(1500000)).toBe("1.500.000");
    expect(formatAngkaID(0)).toBe("0");
    expect(parseAngkaID("1.500.000")).toBe(1500000);
    expect(parseAngkaID("Rp 250.000.000")).toBe(250000000);
    expect(parseAngkaID("")).toBe(0);
    expect(parseAngkaID("abc")).toBe(0);
  });

  it("formats compact Rupiah across scales (Rb, Jt, M, T)", () => {
    expect(formatRupiahCompact(750_000)).toBe("Rp 750 Rb");
    expect(formatRupiahCompact(2_500_000)).toBe("Rp 2,5 Jt");
    expect(formatRupiahCompact(1_250_000_000)).toBe("Rp 1,25 M");
    expect(formatRupiahCompact(1_500_000_000_000)).toBe("Rp 1,5 T");
    expect(formatRupiahCompact(-5_000_000)).toBe("-Rp 5 Jt");
  });

  it("formats percentages with Indonesian decimal separator", () => {
    expect(formatPersen(75, 0)).toBe("75%");
    expect(formatPersen(91.5, 1)).toBe("91,5%");
  });

  it("formats dates safely and handles empty or invalid inputs", () => {
    expect(formatTanggalID(null)).toBe("-");
    expect(formatTanggalID("")).toBe("-");
    expect(formatTanggalID("invalid-date")).toBe("invalid-date");
    expect(formatTanggalID("2026-12-19")).toMatch(/19 Des 2026/i);
    expect(formatTanggalPanjangID("2026-12-19")).toMatch(/19 Desember 2026/i);
    expect(formatTanggalWaktuID("2026-12-19T14:30:00Z")).toMatch(/19 Des 2026/);
  });

  it("formats file sizes in B, KB, and MB", () => {
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(2048)).toBe("2.0 KB");
    expect(formatFileSize(2 * 1024 * 1024)).toBe("2.00 MB");
  });

  it("extracts up to 2 uppercase initials", () => {
    expect(getInitials("Budi Santoso")).toBe("BS");
    expect(getInitials("Rina Lestari Putri")).toBe("RL");
    expect(getInitials("Admin")).toBe("A");
  });

  it("defines complete metadata for all statuses and deadline levels", () => {
    for (const status of STATUS_OPTIONS) {
      expect(STATUS_META[status].label).toBeTruthy();
      expect(STATUS_META[status].chartColor).toMatch(/^#/);
    }
    expect(Object.keys(DEADLINE_META)).toEqual([
      "AMAN",
      "H7",
      "H3",
      "H0",
      "OVERDUE",
      "SELESAI",
      "DIBATALKAN",
    ]);
  });

  it("generates sanitized data URI SVG placeholder", () => {
    const uri = generateSvgPlaceholder("Judul <Test>", "Sub", "#3b82f6");
    expect(uri.startsWith("data:image/svg+xml;charset=utf-8,")).toBe(true);
    expect(decodeURIComponent(uri)).not.toContain("<Test>");
  });
});
