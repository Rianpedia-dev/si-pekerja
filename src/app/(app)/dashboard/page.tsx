"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Printer,
  RotateCcw,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  BobotProgresBarCard,
  StatusDonutCard,
  TrafikChartCard,
} from "@/components/charts/dashboard-charts";
import { DeadlineBadge } from "@/components/shared/badges";
import { PdfPreviewDialog } from "@/components/pekerjaan/pdf-preview-dialog";
import { useAppStore } from "@/components/providers/app-store";
import { computeDeadlineInfo, needsAttention } from "@/lib/deadline";
import {
  formatPersen,
  formatRupiah,
  formatRupiahCompact,
  STATUS_META,
  STATUS_OPTIONS,
} from "@/lib/format";
import { toast } from "sonner";

export default function DashboardPage() {
  const { db, currentUser, getInstansiName } = useAppStore();
  const [selectedYear, setSelectedYear] = React.useState<string>("ALL");
  const [selectedInstansi, setSelectedInstansi] = React.useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = React.useState<string>("ALL");
  const [openPdf, setOpenPdf] = React.useState(false);

  const isAdmin = currentUser?.role === "admin";

  const scopedPekerjaan = React.useMemo(() => {
    return db.pekerjaan.filter((p) => {
      if (p.deletedAt) return false;
      if (!isAdmin && currentUser && p.createdBy !== currentUser.id) {
        return false;
      }
      return true;
    });
  }, [db.pekerjaan, isAdmin, currentUser]);

  const filteredPekerjaan = React.useMemo(() => {
    return scopedPekerjaan.filter((p) => {
      if (
        selectedYear !== "ALL" &&
        !p.masaMulai.startsWith(selectedYear) &&
        !p.masaSelesai.startsWith(selectedYear)
      ) {
        return false;
      }
      if (selectedInstansi !== "ALL" && p.instansiId !== selectedInstansi) {
        return false;
      }
      if (selectedStatus !== "ALL" && p.status !== selectedStatus) {
        return false;
      }
      return true;
    });
  }, [scopedPekerjaan, selectedYear, selectedInstansi, selectedStatus]);

  const kpi = React.useMemo(() => {
    const active = filteredPekerjaan.filter((p) => p.status !== "DIBATALKAN");
    const total = filteredPekerjaan.length;
    const selesai = filteredPekerjaan.filter(
      (p) => p.status === "SELESAI"
    ).length;
    const avgBobot =
      active.length > 0
        ? active.reduce((s, p) => s + p.bobotProgres, 0) / active.length
        : 0;
    const totalRab = active.reduce((s, p) => s + p.rabNominal, 0);
    const totalNilai = active.reduce((s, p) => s + p.nilaiKontrak, 0);

    let overdueCount = 0;
    let soonCount = 0;
    filteredPekerjaan.forEach((p) => {
      const info = computeDeadlineInfo(
        p.masaMulai,
        p.masaSelesai,
        p.status,
        p.bobotProgres,
        db.pengaturan
      );
      if (info.level === "OVERDUE") overdueCount += 1;
      else if (info.level === "H0" || info.level === "H3" || info.level === "H7")
        soonCount += 1;
    });

    return {
      total,
      selesai,
      avgBobot,
      totalRab,
      totalNilai,
      overdueCount,
      soonCount,
      attentionTotal: overdueCount + soonCount,
    };
  }, [filteredPekerjaan, db.pengaturan]);

  const urgentList = React.useMemo(() => {
    return filteredPekerjaan
      .map((p) => ({
        pekerjaan: p,
        deadline: computeDeadlineInfo(
          p.masaMulai,
          p.masaSelesai,
          p.status,
          p.bobotProgres,
          db.pengaturan
        ),
      }))
      .filter((x) => needsAttention(x.deadline.level))
      .sort((a, b) => a.deadline.sisaHari - b.deadline.sisaHari)
      .slice(0, 5);
  }, [filteredPekerjaan, db.pengaturan]);

  const filterSummary = [
    selectedYear === "ALL" ? "Semua Tahun" : selectedYear,
    selectedInstansi === "ALL"
      ? "Semua Instansi"
      : getInstansiName(selectedInstansi),
    selectedStatus === "ALL"
      ? "Semua Status"
      : STATUS_META[selectedStatus as keyof typeof STATUS_META].label,
  ].join(" • ");

  const exportQuery = React.useMemo(() => {
    const params = new URLSearchParams();
    if (selectedYear !== "ALL") params.set("year", selectedYear);
    if (selectedInstansi !== "ALL") params.set("instansiId", selectedInstansi);
    if (selectedStatus !== "ALL") params.set("status", selectedStatus);
    params.set("filterSummary", filterSummary);
    return params.toString();
  }, [selectedYear, selectedInstansi, selectedStatus, filterSummary]);

  const hasFilter =
    selectedYear !== "ALL" ||
    selectedInstansi !== "ALL" ||
    selectedStatus !== "ALL";

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Filter responsif: grid 2 kolom di mobile, inline di md+ */}
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap md:items-center">
          <Select
            value={selectedYear}
            onValueChange={(v) => setSelectedYear(v ?? "ALL")}
          >
            <SelectTrigger className="w-full md:w-[125px] h-9 md:h-8 text-xs bg-card">
              <SelectValue placeholder="Tahun" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Tahun</SelectItem>
              <SelectItem value="2026">2026</SelectItem>
              <SelectItem value="2025">2025</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={selectedStatus}
            onValueChange={(v) => setSelectedStatus(v ?? "ALL")}
          >
            <SelectTrigger className="w-full md:w-[135px] h-9 md:h-8 text-xs bg-card">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Status</SelectItem>
              {STATUS_OPTIONS.map((st) => (
                <SelectItem key={st} value={st}>
                  {STATUS_META[st].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={selectedInstansi}
            onValueChange={(v) => setSelectedInstansi(v ?? "ALL")}
          >
            <SelectTrigger className="col-span-2 w-full md:w-[190px] h-9 md:h-8 text-xs bg-card">
              <SelectValue placeholder="Instansi" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Instansi</SelectItem>
              {db.instansi.map((ins) => (
                <SelectItem key={ins.id} value={ins.id}>
                  {ins.nama}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-end gap-2">
          {hasFilter && (
            <Button
              variant="ghost"
              size="sm"
              className="h-9 md:h-8 text-xs px-2.5"
              onClick={() => {
                setSelectedYear("ALL");
                setSelectedInstansi("ALL");
                setSelectedStatus("ALL");
              }}
            >
              <RotateCcw className="size-3 mr-1" />
              Reset
            </Button>
          )}

          {isAdmin && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button variant="outline" size="sm" className="h-9 md:h-8 text-xs">
                    <Download className="size-3.5 mr-1.5" />
                    Export
                  </Button>
                }
              />
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem
                  onClick={() => {
                    window.location.href = `/api/export/excel?${exportQuery}`;
                    toast.success("Mengunduh laporan Excel (.xlsx)…");
                  }}
                >
                  <FileSpreadsheet className="size-4 text-emerald-600" />
                  <span>Excel (.xlsx)</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setOpenPdf(true)}>
                  <Printer className="size-4 text-destructive" />
                  <span>PDF / Cetak</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* 4 KPI Ringkas */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 md:grid-cols-4 lg:gap-4">
        <Card>
          <CardContent className="p-3.5 sm:p-4 space-y-1">
            <p className="text-[11px] sm:text-xs text-muted-foreground">Total Pekerjaan</p>
            <p className="text-xl sm:text-2xl font-bold tabular-nums">{kpi.total}</p>
            <p className="text-[11px] text-muted-foreground">
              {kpi.selesai} selesai
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-3.5 sm:p-4 space-y-1.5">
            <p className="text-[11px] sm:text-xs text-muted-foreground">Rata-rata Bobot</p>
            <p className="text-xl sm:text-2xl font-bold tabular-nums text-primary">
              {formatPersen(kpi.avgBobot)}
            </p>
            <Progress value={kpi.avgBobot} className="h-1.5" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-3.5 sm:p-4 space-y-1">
            <p className="text-[11px] sm:text-xs text-muted-foreground">Total Nilai</p>
            <p
              className="text-xl sm:text-2xl font-bold tabular-nums"
              title={formatRupiah(kpi.totalNilai)}
            >
              {formatRupiahCompact(kpi.totalNilai)}
            </p>
            <p
              className="text-[11px] text-muted-foreground truncate"
              title={formatRupiah(kpi.totalRab)}
            >
              RAB: {formatRupiahCompact(kpi.totalRab)}
            </p>
          </CardContent>
        </Card>

        <Link href="/pekerjaan?urgensi=PERHATIAN" className="block">
          <Card className="h-full transition-colors hover:border-destructive/60">
            <CardContent className="p-3.5 sm:p-4 space-y-1">
              <p className="text-[11px] sm:text-xs text-muted-foreground">Perhatian Masa</p>
              <p className="text-xl sm:text-2xl font-bold tabular-nums text-destructive">
                {kpi.attentionTotal}
              </p>
              <p className="text-[11px] text-muted-foreground truncate">
                {kpi.overdueCount} terlambat • {kpi.soonCount} dekat
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Baris Grafik 1 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <TrafikChartCard
          pekerjaan={filteredPekerjaan}
          selectedYear={selectedYear}
        />
        <StatusDonutCard pekerjaan={filteredPekerjaan} />
      </div>

      {/* Baris Grafik 2 + Peringatan Masa Ringkas */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <BobotProgresBarCard
          pekerjaan={filteredPekerjaan}
          instansiList={db.instansi}
        />

        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-semibold">
              Tenggat Terdekat
            </CardTitle>
            <Link
              href="/notifikasi"
              className="text-xs font-medium text-primary hover:underline"
            >
              Semua
            </Link>
          </CardHeader>
          <CardContent className="flex-1 divide-y divide-border">
            {urgentList.length === 0 ? (
              <div className="flex h-48 flex-col items-center justify-center gap-1.5 text-center text-muted-foreground">
                <CheckCircle2 className="size-7 text-emerald-500" />
                <p className="text-xs">Semua masa pelaksanaan aman.</p>
              </div>
            ) : (
              urgentList.map(({ pekerjaan: p, deadline }) => (
                <Link
                  key={p.id}
                  href={`/pekerjaan/${p.id}`}
                  className="flex items-center justify-between gap-2 py-2.5 transition-colors hover:text-primary"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">
                      {p.namaPekerjaan}
                    </p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      Bobot {formatPersen(p.bobotProgres)}
                    </p>
                  </div>
                  <DeadlineBadge
                    info={deadline}
                    className="h-5 px-1.5 text-[10px]"
                  />
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <PdfPreviewDialog
        open={openPdf}
        onOpenChange={setOpenPdf}
        rows={filteredPekerjaan}
        filterSummary={filterSummary}
        exportQuery={exportQuery}
      />
    </div>
  );
}
