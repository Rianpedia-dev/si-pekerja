import { differenceInCalendarDays, parseISO, startOfDay, isValid } from "date-fns";
import type {
  DeadlineInfo,
  DeadlineLevel,
  NotifLevel,
  Pekerjaan,
  PengaturanSistem,
} from "@/types/domain";

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function computeDeadlineInfo(
  masaMulai: string,
  masaSelesai: string,
  status: Pekerjaan["status"],
  bobotProgres: number,
  thresholds: Pick<PengaturanSistem, "thresholdPeringatan" | "thresholdKritis"> = {
    thresholdPeringatan: 7,
    thresholdKritis: 3,
  }
): DeadlineInfo {
  const today = startOfDay(new Date());
  const start = parseISO(masaMulai);
  const end = parseISO(masaSelesai);

  const durasiHari =
    isValid(start) && isValid(end)
      ? Math.max(1, differenceInCalendarDays(end, start) + 1)
      : 0;
  const sisaHari = isValid(end) ? differenceInCalendarDays(end, today) : 0;

  if (status === "DIBATALKAN") {
    return {
      sisaHari,
      durasiHari,
      level: "DIBATALKAN",
      label: "Pekerjaan dibatalkan",
      shortLabel: "Dibatalkan",
    };
  }

  if (status === "SELESAI" || bobotProgres >= 100) {
    return {
      sisaHari,
      durasiHari,
      level: "SELESAI",
      label: "Selesai tepat / tuntas",
      shortLabel: "Tuntas",
    };
  }

  let level: DeadlineLevel = "AMAN";
  let label = `Sisa ${sisaHari} hari`;
  let shortLabel = `${sisaHari} hr lagi`;

  if (sisaHari < 0) {
    level = "OVERDUE";
    label = `Terlambat ${Math.abs(sisaHari)} hari`;
    shortLabel = `Lewat ${Math.abs(sisaHari)} hr`;
  } else if (sisaHari === 0) {
    level = "H0";
    label = "Jatuh tempo hari ini";
    shortLabel = "Hari ini";
  } else if (sisaHari <= thresholds.thresholdKritis) {
    level = "H3";
    label = `Kritis — sisa ${sisaHari} hari`;
    shortLabel = `H-${sisaHari}`;
  } else if (sisaHari <= thresholds.thresholdPeringatan) {
    level = "H7";
    label = `Mendekati — sisa ${sisaHari} hari`;
    shortLabel = `H-${sisaHari}`;
  }

  return {
    sisaHari,
    durasiHari,
    level,
    label,
    shortLabel,
  };
}

export function isNotifLevel(level: DeadlineLevel): level is NotifLevel {
  return (
    level === "H7" || level === "H3" || level === "H0" || level === "OVERDUE"
  );
}

export function needsAttention(level: DeadlineLevel): boolean {
  return isNotifLevel(level);
}
