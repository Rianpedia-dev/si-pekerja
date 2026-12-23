"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import {
  DEADLINE_META,
  KATEGORI_META,
  PENGAJUAN_STATUS_META,
  PENGAJUAN_TIPE_META,
  STATUS_META,
} from "@/lib/format";
import type {
  DeadlineInfo,
  PekerjaanKategori,
  PekerjaanStatus,
  PengajuanStatus,
  PengajuanTipe,
  UserRole,
} from "@/types/domain";
import {
  Eye,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function KategoriBadge({
  kategori,
  short = false,
  className,
}: {
  kategori: PekerjaanKategori;
  short?: boolean;
  className?: string;
}) {
  const meta = KATEGORI_META[kategori];
  return (
    <Badge
      variant="outline"
      className={cn(
        "font-medium border whitespace-nowrap",
        meta.badgeClass,
        className
      )}
    >
      {short ? meta.shortLabel : meta.label}
    </Badge>
  );
}

export function StatusBadge({
  status,
  className,
}: {
  status: PekerjaanStatus;
  className?: string;
}) {
  const meta = STATUS_META[status];
  return (
    <Badge
      variant="outline"
      className={cn("font-medium border whitespace-nowrap", meta.badgeClass, className)}
    >
      {meta.label}
    </Badge>
  );
}

export function DeadlineBadge({
  info,
  className,
  showFull = false,
}: {
  info: DeadlineInfo;
  className?: string;
  showFull?: boolean;
}) {
  const meta = DEADLINE_META[info.level];

  return (
    <Badge
      variant="outline"
      className={cn("font-medium border whitespace-nowrap", meta.badgeClass, className)}
    >
      {showFull ? info.label : info.shortLabel}
    </Badge>
  );
}

export function PengajuanStatusBadge({
  status,
  className,
}: {
  status: PengajuanStatus;
  className?: string;
}) {
  const meta = PENGAJUAN_STATUS_META[status];
  return (
    <Badge
      variant="outline"
      className={cn("font-medium border whitespace-nowrap", meta.badgeClass, className)}
    >
      {meta.label}
    </Badge>
  );
}

export function PengajuanTipeBadge({
  tipe,
  className,
}: {
  tipe: PengajuanTipe;
  className?: string;
}) {
  const meta = PENGAJUAN_TIPE_META[tipe];
  return (
    <Badge
      variant="outline"
      className={cn("font-medium border whitespace-nowrap", meta.badgeClass, className)}
    >
      {meta.label}
    </Badge>
  );
}

export function RoleBadge({ role }: { role: UserRole }) {
  if (role === "admin") {
    return (
      <Badge
        variant="outline"
        className="gap-1 border-primary/30 bg-primary/10 text-primary font-medium"
      >
        <ShieldCheck className="size-3" />
        Admin
      </Badge>
    );
  }
  if (role === "observer") {
    return (
      <Badge
        variant="outline"
        className="gap-1 border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300 font-medium"
      >
        <Eye className="size-3" />
        Observer
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="gap-1 border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 font-medium"
    >
      <UserCheck className="size-3" />
      Operator
    </Badge>
  );
}
