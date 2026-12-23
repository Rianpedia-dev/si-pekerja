export function formatExportFilterSummary(
  rawSummary?: string | null,
  excludeDraft = false
): string {
  const base = rawSummary?.trim() || "Semua Data";
  if (!excludeDraft) return base;
  if (/draft/i.test(base)) return base;
  return `${base} (Tanpa Draft)`;
}

export function formatDokumenStatus(
  hasFile: boolean,
  count?: number
): string {
  if (typeof count === "number") {
    if (count > 1) return `Lengkap (${count})`;
    if (count === 1) return "Lengkap";
  }
  return hasFile ? "Lengkap" : "Belum";
}

export function countDibatalkan(
  rows: ReadonlyArray<{ status: string }>
): number {
  return rows.reduce(
    (sum, item) => sum + (item.status === "DIBATALKAN" ? 1 : 0),
    0
  );
}
