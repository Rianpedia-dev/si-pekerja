"use client";

import Link from "next/link";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export interface KelengkapanChipItem {
  code: string;
  label: string;
  ok: boolean;
  count?: number;
}

export function DokumenKelengkapanChips({
  items,
  href,
  layout = "grid",
}: {
  items: KelengkapanChipItem[];
  href?: string;
  layout?: "grid" | "inline";
}) {
  const okCount = items.filter((item) => item.ok).length;
  const total = items.length;
  const summaryLabel = `Dokumen Kelengkapan ${okCount}/${total}`;

  const chips = (
    <span
      className={cn(
        layout === "grid"
          ? "inline-grid grid-cols-2 gap-1"
          : "inline-flex flex-wrap items-center gap-1"
      )}
    >
      {items.map((item) => (
        <span
          key={item.code}
          className={cn(
            "inline-flex h-[18px] items-center justify-center rounded border px-1.5 font-mono text-[9.5px] leading-none tracking-tight transition-colors",
            item.ok
              ? "border-emerald-300 bg-emerald-50 font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
              : "border-dashed border-border bg-muted/40 font-medium text-muted-foreground/75 dark:bg-muted/20"
          )}
        >
          {item.code}
        </span>
      ))}
    </span>
  );

  const triggerElement = href ? (
    <Link
      href={href}
      aria-label={summaryLabel}
      className="inline-flex items-center justify-center rounded-md p-0.5 transition-opacity outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring"
    >
      {chips}
    </Link>
  ) : (
    <span
      tabIndex={0}
      aria-label={summaryLabel}
      className="inline-flex items-center justify-center rounded-md p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {chips}
    </span>
  );

  return (
    <Tooltip>
      <TooltipTrigger render={triggerElement} />
      <TooltipContent
        side="top"
        className="flex flex-col items-start gap-0.5 py-2 text-[11px]"
      >
        <span className="font-semibold">
          Dokumen Kelengkapan ({okCount}/{total})
        </span>
        {items.map((item) => (
          <span key={item.code} className="flex items-center gap-1.5">
            <span>{item.ok ? "✓" : "✗"}</span>
            <span>
              {item.label}
              {typeof item.count === "number" && item.count > 0
                ? ` (${item.count})`
                : ""}
            </span>
          </span>
        ))}
      </TooltipContent>
    </Tooltip>
  );
}
