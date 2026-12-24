"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  Clock,
  FileText,
  RefreshCw,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAppStore } from "@/components/providers/app-store";
import {
  formatPersen,
  formatTanggalID,
  formatTanggalWaktuID,
  NOTIF_PENGAJUAN_META,
} from "@/lib/format";
import type { NotifikasiMasa, NotifikasiPengajuan, Pekerjaan } from "@/types/domain";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type NotifTab = "ALL" | "UNREAD" | "PENGAJUAN" | "OVERDUE" | "KRITIS" | "H7";

type UnifiedNotifItem =
  | {
      kind: "masa";
      id: string;
      createdAt: string;
      isRead: boolean;
      notif: NotifikasiMasa;
      pekerjaan: Pekerjaan;
    }
  | {
      kind: "pengajuan";
      id: string;
      createdAt: string;
      isRead: boolean;
      notif: NotifikasiPengajuan;
    };

export default function NotifikasiPage() {
  const {
    db,
    currentUser,
    unreadNotifCount,
    markNotificationRead,
    markPengajuanNotificationRead,
    markAllNotificationsRead,
    runDeadlineCheck,
    getInstansiName,
  } = useAppStore();

  const [tab, setTab] = React.useState<NotifTab>("ALL");

  const unifiedNotifs = React.useMemo<UnifiedNotifItem[]>(() => {
    const masaItems: UnifiedNotifItem[] = db.notifikasi
      .map((n): UnifiedNotifItem | null => {
        const p = db.pekerjaan.find(
          (x) => x.id === n.pekerjaanId && !x.deletedAt
        );
        if (!p) return null;
        if (currentUser?.role === "operator" && p.createdBy !== currentUser.id) {
          return null;
        }
        return {
          kind: "masa",
          id: `masa-${n.id}`,
          createdAt: n.createdAt,
          isRead: n.isRead,
          notif: n,
          pekerjaan: p,
        };
      })
      .filter((x): x is UnifiedNotifItem => x !== null);

    const pengajuanItems: UnifiedNotifItem[] = (
      db.notifikasiPengajuan ?? []
    ).map((n) => ({
      kind: "pengajuan",
      id: `pengajuan-${n.id}`,
      createdAt: n.createdAt,
      isRead: n.isRead,
      notif: n,
    }));

    return [...masaItems, ...pengajuanItems].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }, [db.notifikasi, db.notifikasiPengajuan, db.pekerjaan, currentUser]);

  const filtered = React.useMemo(() => {
    return unifiedNotifs.filter((item) => {
      if (tab === "UNREAD") return !item.isRead;
      if (tab === "PENGAJUAN") return item.kind === "pengajuan";
      if (tab === "OVERDUE") {
        return item.kind === "masa" && item.notif.level === "OVERDUE";
      }
      if (tab === "KRITIS") {
        return (
          item.kind === "masa" &&
          (item.notif.level === "H3" || item.notif.level === "H0")
        );
      }
      if (tab === "H7") {
        return item.kind === "masa" && item.notif.level === "H7";
      }
      return true;
    });
  }, [unifiedNotifs, tab]);

  const counts = React.useMemo(() => {
    return {
      all: unifiedNotifs.length,
      unread: unifiedNotifs.filter((x) => !x.isRead).length,
      pengajuan: unifiedNotifs.filter((x) => x.kind === "pengajuan").length,
      overdue: unifiedNotifs.filter(
        (x) => x.kind === "masa" && x.notif.level === "OVERDUE"
      ).length,
      kritis: unifiedNotifs.filter(
        (x) =>
          x.kind === "masa" &&
          (x.notif.level === "H3" || x.notif.level === "H0")
      ).length,
      h7: unifiedNotifs.filter(
        (x) => x.kind === "masa" && x.notif.level === "H7"
      ).length,
    };
  }, [unifiedNotifs]);

  return (
    <div className="space-y-4">
      {/* Header aksi */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          Batas: H-{db.pengaturan.thresholdPeringatan} peringatan • H-
          {db.pengaturan.thresholdKritis} kritis •{" "}
          <strong className="text-destructive">
            {unreadNotifCount} belum dibaca
          </strong>
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            className="h-9 md:h-8 px-3 text-xs"
            onClick={async () => {
              const added = await runDeadlineCheck();
              if (added === null) return;
              toast.success(
                added > 0
                  ? `Pengecekan selesai: ${added} notifikasi baru dibuat.`
                  : "Pengecekan selesai: tidak ada notifikasi baru (terdeduplikasi)."
              );
            }}
          >
            <RefreshCw className="size-3.5 mr-1.5" />
            Jalankan Cek Masa
          </Button>
          {unreadNotifCount > 0 && (
            <Button
              className="h-9 md:h-8 px-3 text-xs"
              onClick={async () => {
                const res = await markAllNotificationsRead();
                if (res.ok) {
                  toast.success("Semua notifikasi ditandai sudah dibaca.");
                }
              }}
            >
              <CheckCheck className="size-3.5 mr-1.5" />
              Tandai Dibaca
            </Button>
          )}
        </div>
      </div>

      {/* Tabs Filter scrollable horizontal di mobile */}
      <Tabs value={tab} onValueChange={(v) => setTab(v as NotifTab)}>
        <TabsList className="h-auto w-full sm:w-fit overflow-x-auto overflow-y-hidden flex-nowrap justify-start gap-1 p-1">
          <TabsTrigger value="ALL" className="shrink-0 text-xs px-2.5 h-8 md:h-7">
            Semua ({counts.all})
          </TabsTrigger>
          <TabsTrigger value="UNREAD" className="shrink-0 text-xs px-2.5 h-8 md:h-7">
            Belum Dibaca ({counts.unread})
          </TabsTrigger>
          <TabsTrigger value="PENGAJUAN" className="shrink-0 text-xs px-2.5 h-8 md:h-7">
            Pengajuan & Revisi ({counts.pengajuan})
          </TabsTrigger>
          <TabsTrigger value="OVERDUE" className="shrink-0 text-xs px-2.5 h-8 md:h-7">
            Terlambat ({counts.overdue})
          </TabsTrigger>
          <TabsTrigger value="KRITIS" className="shrink-0 text-xs px-2.5 h-8 md:h-7">
            Kritis H-3/H-0 ({counts.kritis})
          </TabsTrigger>
          <TabsTrigger value="H7" className="shrink-0 text-xs px-2.5 h-8 md:h-7">
            Mendekati H-7 ({counts.h7})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Daftar Notifikasi */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-14 text-center text-muted-foreground">
            <Bell className="size-9 opacity-50" />
            <p className="text-sm font-medium text-foreground">
              Tidak ada notifikasi pada kategori ini
            </p>
            <p className="text-xs">
              Semua pekerjaan dalam filter ini sedang aman atau sudah dibaca.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            if (item.kind === "pengajuan") {
              const { notif } = item;
              const meta = NOTIF_PENGAJUAN_META[notif.event];
              return (
                <Card
                  key={item.id}
                  className={cn(
                    "bg-card transition-colors",
                    !notif.isRead && "border-primary/50 border-l-4 border-l-primary"
                  )}
                >
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={cn(
                          "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl",
                          meta.iconWrapClass
                        )}
                      >
                        <FileText className="size-4.5" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant="outline"
                            className={cn(
                              "h-5 px-1.5 text-[10px] font-semibold",
                              meta.badgeClass
                            )}
                          >
                            {meta.label}
                          </Badge>
                          {!notif.isRead && (
                            <Badge className="h-5 px-1.5 text-[10px]">
                              Baru
                            </Badge>
                          )}
                          <span className="text-[11px] text-muted-foreground">
                            • {formatTanggalWaktuID(notif.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm font-semibold leading-snug text-foreground">
                          {notif.judul}
                        </p>
                        <p className="text-xs text-muted-foreground whitespace-pre-wrap">
                          {notif.pesan}
                        </p>
                      </div>
                    </div>
                    <div
                      className={cn(
                        "grid gap-2 sm:flex sm:shrink-0 sm:items-center sm:pl-3",
                        !notif.isRead ? "grid-cols-2" : "grid-cols-1"
                      )}
                    >
                      {!notif.isRead && (
                        <Button
                          variant="outline"
                          className="h-9 md:h-8 px-3 text-xs"
                          onClick={async () => {
                            const res = await markPengajuanNotificationRead(
                              notif.id
                            );
                            if (res.ok) {
                              toast.success("Notifikasi ditandai sudah dibaca.");
                            }
                          }}
                        >
                          <Check className="size-3.5 mr-1" />
                          Tandai Dibaca
                        </Button>
                      )}
                      <Button
                        className="h-9 md:h-8 px-3 text-xs"
                        onClick={() => {
                          if (!notif.isRead) {
                            void markPengajuanNotificationRead(notif.id);
                          }
                        }}
                        render={<Link href={`/pengajuan/${notif.pengajuanId}`} />}
                      >
                        Lihat Pengajuan
                        <ArrowRight className="size-3.5 ml-1" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            }

            const { notif, pekerjaan } = item;
            const isOverdue = notif.level === "OVERDUE";
            const isCritical = notif.level === "H3" || notif.level === "H0";

            return (
              <Card
                key={item.id}
                className={cn(
                  "bg-card transition-colors",
                  !notif.isRead && "border-primary/50 border-l-4 border-l-primary",
                  isOverdue && !notif.isRead && "border-rose-400/70 border-l-rose-500 dark:border-rose-800 dark:border-l-rose-500",
                  isCritical && !notif.isRead && "border-orange-400/70 border-l-orange-500 dark:border-orange-800 dark:border-l-orange-500"
                )}
              >
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={cn(
                        "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl",
                        isOverdue
                          ? "bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400"
                          : isCritical
                            ? "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-400"
                            : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400"
                      )}
                    >
                      {isOverdue ? (
                        <AlertTriangle className="size-4.5" />
                      ) : (
                        <Clock className="size-4.5" />
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className={cn(
                            "h-5 px-1.5 text-[10px] font-semibold",
                            isOverdue
                              ? "border-rose-300 text-rose-700 dark:text-rose-300"
                              : isCritical
                                ? "border-orange-300 text-orange-700 dark:text-orange-300"
                                : "border-amber-300 text-amber-700 dark:text-amber-300"
                          )}
                        >
                          {notif.level === "OVERDUE"
                            ? "TERLAMBAT"
                            : notif.level === "H0"
                              ? "HARI INI"
                              : notif.level}
                        </Badge>
                        {!notif.isRead && (
                          <Badge className="h-5 px-1.5 text-[10px]">Baru</Badge>
                        )}
                        <span className="text-[11px] font-mono text-muted-foreground">
                          {pekerjaan.nomer}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          • {formatTanggalWaktuID(notif.createdAt)}
                        </span>
                      </div>

                      <p className="text-sm font-medium leading-snug text-foreground">
                        {notif.pesan}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {getInstansiName(pekerjaan.instansiId)} • Tenggat:{" "}
                        <strong>{formatTanggalID(notif.targetDate)}</strong> •
                        Bobot: <strong>{formatPersen(pekerjaan.bobotProgres)}</strong>
                      </p>
                    </div>
                  </div>

                  <div
                    className={cn(
                      "grid gap-2 sm:flex sm:shrink-0 sm:items-center sm:pl-3",
                      !notif.isRead ? "grid-cols-2" : "grid-cols-1"
                    )}
                  >
                    {!notif.isRead && (
                      <Button
                        variant="outline"
                        className="h-9 md:h-8 px-3 text-xs"
                        onClick={async () => {
                          const res = await markNotificationRead(notif.id);
                          if (res.ok) {
                            toast.success("Notifikasi ditandai sudah dibaca.");
                          }
                        }}
                      >
                        <Check className="size-3.5 mr-1" />
                        Tandai Dibaca
                      </Button>
                    )}
                    <Button
                      className="h-9 md:h-8 px-3 text-xs"
                      render={<Link href={`/pekerjaan/${pekerjaan.id}`} />}
                    >
                      Lihat
                      <ArrowRight className="size-3.5 ml-1" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
