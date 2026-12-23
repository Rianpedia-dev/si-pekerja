"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Folder } from "@/components/ui/folder-components";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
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
import {
  NilaiKontrakBarCard,
  NilaiKontrakRincianCard,
} from "@/components/charts/nilai-kontrak-cards";
import { DeadlineBadge } from "@/components/shared/badges";
import { PdfPreviewDialog } from "@/components/pekerjaan/pdf-preview-dialog";
import { useAppStore } from "@/components/providers/app-store";
import { computeDeadlineInfo, needsAttention } from "@/lib/deadline";
import {
  formatPersen,
  formatRupiah,
  formatRupiahCompact,
  KATEGORI_META,
  KATEGORI_OPTIONS,
  STATUS_META,
  STATUS_OPTIONS,
} from "@/lib/format";
import { toast } from "sonner";

export default function DashboardPage() {
  const { db, currentUser, getInstansiName } = useAppStore();
  const [selectedYear, setSelectedYear] = React.useState<string>("ALL");
  const [selectedKategori, setSelectedKategori] = React.useState<string>("ALL");
  const [selectedInstansi, setSelectedInstansi] = React.useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = React.useState<string>("ALL");
  const [openFilterSheet, setOpenFilterSheet] = React.useState(false);
  const [openPdf, setOpenPdf] = React.useState(false);

  const isAdmin = currentUser?.role === "admin";

  const scopedPekerjaan = React.useMemo(() => {
    return db.pekerjaan.filter((p) => {
      if (p.deletedAt) return false;
      if (p.status === "DRAFT") return false;
      if (!isAdmin && currentUser && p.createdBy !== currentUser.id) {
        return false;
      }
      return true;
    });
  }, [db.pekerjaan, isAdmin, currentUser]);

  const filteredPekerjaan = React.useMemo(() => {
    return scopedPekerjaan.filter((p) => {
      if (selectedKategori !== "ALL" && p.kategori !== selectedKategori) {
        return false;
      }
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
  }, [
    scopedPekerjaan,
    selectedKategori,
    selectedYear,
    selectedInstansi,
    selectedStatus,
  ]);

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
    selectedKategori === "ALL"
      ? "Semua Kategori"
      : KATEGORI_META[selectedKategori as keyof typeof KATEGORI_META].label,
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
    if (selectedKategori !== "ALL") params.set("kategori", selectedKategori);
    if (selectedYear !== "ALL") params.set("year", selectedYear);
    if (selectedInstansi !== "ALL") params.set("instansiId", selectedInstansi);
    if (selectedStatus !== "ALL") params.set("status", selectedStatus);
    else params.set("excludeDraft", "1");
    params.set("filterSummary", filterSummary);
    return params.toString();
  }, [
    selectedKategori,
    selectedYear,
    selectedInstansi,
    selectedStatus,
    filterSummary,
  ]);

  const activeFilterCount =
    (selectedKategori !== "ALL" ? 1 : 0) +
    (selectedYear !== "ALL" ? 1 : 0) +
    (selectedStatus !== "ALL" ? 1 : 0) +
    (selectedInstansi !== "ALL" ? 1 : 0);
  const hasFilter = activeFilterCount > 0;

  const resetFilters = () => {
    setSelectedKategori("ALL");
    setSelectedYear("ALL");
    setSelectedInstansi("ALL");
    setSelectedStatus("ALL");
  };

  const kategoriItems = React.useMemo(
    () => [
      { value: "ALL", label: "Semua" },
      ...KATEGORI_OPTIONS.map((k) => ({
        value: k,
        label: KATEGORI_META[k].shortLabel,
      })),
    ],
    []
  );

  const yearItems = React.useMemo(
    () => [
      { value: "ALL", label: "Semua" },
      { value: "2026", label: "2026" },
      { value: "2025", label: "2025" },
    ],
    []
  );
  const dashboardStatusOptions = React.useMemo(
    () => STATUS_OPTIONS.filter((st) => st !== "DRAFT"),
    []
  );
  const statusItems = React.useMemo(
    () => [
      { value: "ALL", label: "Semua" },
      ...dashboardStatusOptions.map((st) => ({
        value: st,
        label: STATUS_META[st].label,
      })),
    ],
    [dashboardStatusOptions]
  );
  const instansiItems = React.useMemo(
    () => [
      { value: "ALL", label: "Semua" },
      ...db.instansi.map((ins) => ({ value: ins.id, label: ins.nama })),
    ],
    [db.instansi]
  );

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      {/* Filter responsif: Sheet di mobile, inline dropdown di md+ */}
      <div className="order-2 flex flex-wrap items-center justify-between gap-2 md:items-end">
        {/* Mobile Filter Sheet Trigger (< md) */}
        <Sheet open={openFilterSheet} onOpenChange={setOpenFilterSheet}>
          <SheetTrigger
            render={
              <Button
                variant="outline"
                className="relative h-9 px-3 text-xs md:hidden"
              >
                <SlidersHorizontal className="size-3.5 mr-1.5" />
                Filter
                {activeFilterCount > 0 && (
                  <span className="ml-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                    {activeFilterCount}
                  </span>
                )}
              </Button>
            }
          />
          <SheetContent side="bottom" className="rounded-t-2xl">
            <SheetHeader>
              <SheetTitle className="text-base">Filter Dashboard</SheetTitle>
              <SheetDescription className="text-xs">
                Saring ringkasan berdasarkan tahun, status, dan instansi.
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-3 px-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Kategori</Label>
                <Select
                  items={kategoriItems}
                  value={selectedKategori}
                  onValueChange={(v) => setSelectedKategori(v ?? "ALL")}
                >
                  <SelectTrigger className="h-10 w-full text-sm">
                    <SelectValue placeholder="Pilih kategori" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Semua</SelectItem>
                    {KATEGORI_OPTIONS.map((k) => (
                      <SelectItem key={k} value={k}>
                        {KATEGORI_META[k].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Tahun</Label>
                <Select
                  items={yearItems}
                  value={selectedYear}
                  onValueChange={(v) => setSelectedYear(v ?? "ALL")}
                >
                  <SelectTrigger className="h-10 w-full text-sm">
                    <SelectValue placeholder="Pilih tahun" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Semua</SelectItem>
                    <SelectItem value="2026">2026</SelectItem>
                    <SelectItem value="2025">2025</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Status</Label>
                <Select
                  items={statusItems}
                  value={selectedStatus}
                  onValueChange={(v) => setSelectedStatus(v ?? "ALL")}
                >
                  <SelectTrigger className="h-10 w-full text-sm">
                    <SelectValue placeholder="Pilih status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Semua</SelectItem>
                    {dashboardStatusOptions.map((st) => (
                      <SelectItem key={st} value={st}>
                        {STATUS_META[st].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Instansi</Label>
                <Select
                  items={instansiItems}
                  value={selectedInstansi}
                  onValueChange={(v) => setSelectedInstansi(v ?? "ALL")}
                >
                  <SelectTrigger className="h-10 w-full text-sm">
                    <SelectValue placeholder="Pilih instansi" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Semua</SelectItem>
                    {db.instansi.map((ins) => (
                      <SelectItem key={ins.id} value={ins.id}>
                        {ins.nama}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <SheetFooter className="grid grid-cols-2 gap-2 pt-4">
              <Button
                variant="outline"
                className="h-10"
                onClick={() => {
                  resetFilters();
                  setOpenFilterSheet(false);
                }}
              >
                Reset
              </Button>
              <Button
                className="h-10"
                onClick={() => setOpenFilterSheet(false)}
              >
                Terapkan
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>

        {/* Desktop & iPad inline filter dropdowns (md+) */}
        <div className="hidden md:flex md:flex-wrap md:items-end md:gap-2.5">
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              Kategori
            </span>
            <Select
              items={kategoriItems}
              value={selectedKategori}
              onValueChange={(v) => setSelectedKategori(v ?? "ALL")}
            >
              <SelectTrigger className="w-[140px] h-8 text-xs bg-card">
                <SelectValue placeholder="Pilih kategori" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua</SelectItem>
                {KATEGORI_OPTIONS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {KATEGORI_META[k].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              Tahun
            </span>
            <Select
              items={yearItems}
              value={selectedYear}
              onValueChange={(v) => setSelectedYear(v ?? "ALL")}
            >
              <SelectTrigger className="w-[130px] h-8 text-xs bg-card">
                <SelectValue placeholder="Pilih tahun" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua</SelectItem>
                <SelectItem value="2026">2026</SelectItem>
                <SelectItem value="2025">2025</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              Status
            </span>
            <Select
              items={statusItems}
              value={selectedStatus}
              onValueChange={(v) => setSelectedStatus(v ?? "ALL")}
            >
              <SelectTrigger className="w-[145px] h-8 text-xs bg-card">
                <SelectValue placeholder="Pilih status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua</SelectItem>
                {dashboardStatusOptions.map((st) => (
                  <SelectItem key={st} value={st}>
                    {STATUS_META[st].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              Instansi
            </span>
            <Select
              items={instansiItems}
              value={selectedInstansi}
              onValueChange={(v) => setSelectedInstansi(v ?? "ALL")}
            >
              <SelectTrigger className="w-[200px] lg:w-[240px] h-8 text-xs bg-card">
                <SelectValue placeholder="Pilih instansi" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua</SelectItem>
                {db.instansi.map((ins) => (
                  <SelectItem key={ins.id} value={ins.id}>
                    {ins.nama}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2">
          {hasFilter && (
            <Button
              variant="ghost"
              size="sm"
              className="hidden md:inline-flex h-8 text-xs px-2.5"
              onClick={resetFilters}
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
                    const link = document.createElement("a");
                    link.href = `/api/export/excel?${exportQuery}`;
                    link.rel = "noopener";
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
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

      {/* 4 KPI Folder Cards */}
      <div className="order-1 grid grid-cols-2 gap-3 sm:gap-3.5 md:grid-cols-4 lg:gap-4">
        <Folder
          fullWidth
          color="black"
          label="Total Pekerjaan"
          value={kpi.total}
        />

        <Folder
          fullWidth
          color="blue"
          label="Rata-rata Bobot"
          value={formatPersen(kpi.avgBobot)}
          footer={
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-white transition-all duration-300"
                style={{ width: `${Math.max(0, Math.min(100, kpi.avgBobot))}%` }}
              />
            </div>
          }
        />

        <Folder
          fullWidth
          color="orange"
          label="Total Nilai"
          value={formatRupiahCompact(kpi.totalNilai)}
          valueTitle={formatRupiah(kpi.totalNilai)}
        />

        <Link href="/pekerjaan?urgensi=PERHATIAN" className="block">
          <Folder
            fullWidth
            color="red"
            label="Perhatian Masa"
            value={kpi.attentionTotal}
          />
        </Link>
      </div>

      {/* Baris Grafik 1 */}
      <div className="order-3 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <TrafikChartCard
          pekerjaan={filteredPekerjaan}
          selectedYear={selectedYear}
        />
        <StatusDonutCard pekerjaan={filteredPekerjaan} />
      </div>

      {/* Baris Grafik 2 + Peringatan Masa Ringkas */}
      <div className="order-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <BobotProgresBarCard
          pekerjaan={filteredPekerjaan}
          instansiList={db.instansi}
          perusahaanList={db.perusahaan}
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

      {/* Baris Nilai Kontrak (Terpisah dari Bobot Progres) */}
      <div className="order-5 grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <NilaiKontrakBarCard
          pekerjaan={filteredPekerjaan}
          instansiList={db.instansi}
          perusahaanList={db.perusahaan}
        />
        <NilaiKontrakRincianCard pekerjaan={filteredPekerjaan} />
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
