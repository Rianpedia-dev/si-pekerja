import * as React from "react";
import { Clock } from "lucide-react";
import { formatTanggalWaktuID } from "@/lib/format";

export function PublicPageContent({
  title,
  lastUpdatedAt,
  children,
}: {
  title: string;
  lastUpdatedAt: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="w-full min-w-0 px-3 py-4 sm:px-4 sm:py-5 md:px-6 md:py-6 lg:px-8 xl:px-10 xl:py-7 2xl:px-12">
      <h1 className="sr-only">{title}</h1>
      <p className="mb-3 flex items-center justify-end gap-1.5 text-[11px] text-muted-foreground sm:mb-4 xl:mb-5 xl:text-xs">
        <Clock className="size-3 shrink-0" />
        <span>
          {lastUpdatedAt
            ? `Diperbarui ${formatTanggalWaktuID(lastUpdatedAt)}`
            : "Belum ada data diperbarui"}
        </span>
      </p>

      <div className="min-w-0">{children}</div>
    </div>
  );
}
