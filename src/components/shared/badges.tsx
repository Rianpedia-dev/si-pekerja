"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { DEADLINE_META, STATUS_META } from "@/lib/format";
import type { DeadlineInfo, PekerjaanStatus, UserRole } from "@/types/domain";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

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
      className={cn("font-medium gap-1.5 border whitespace-nowrap", meta.badgeClass, className)}
    >
      <span className={cn("size-1.5 rounded-full shrink-0", meta.dotColor)} />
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
  const Icon =
    info.level === "OVERDUE"
      ? AlertTriangle
      : info.level === "H0" || info.level === "H3" || info.level === "H7"
        ? Clock
        : info.level === "SELESAI"
          ? CheckCircle2
          : info.level === "DIBATALKAN"
            ? XCircle
            : CheckCircle2;

  return (
    <Badge
      variant="outline"
      className={cn("font-medium gap-1 border whitespace-nowrap", meta.badgeClass, className)}
    >
      <Icon className="size-3 shrink-0" />
      {showFull ? info.label : info.shortLabel}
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
