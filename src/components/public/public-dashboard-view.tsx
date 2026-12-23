"use client";

import * as React from "react";
import {
  CheckCircle2,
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
  BobotProgresBarCard,
  StatusDonutCard,
  TrafikChartCard,
} from "@/components/charts/dashboard-charts";
import {
  NilaiKontrakBarCard,
  NilaiKontrakRincianCard,
} from "@/components/charts/nilai-kontrak-cards";
import { DeadlineBadge } from "@/components/shared/badges";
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
import type { PublicMonitoringData } from "@/types/public";

export function PublicDashboardView({
  data,
}: {
  data: PublicMonitoringData;
}) {
  const [selectedYear, setSelectedYear] = React.useState<string>("ALL");
  const [selectedKategori, setSelectedKategori] = React.useState<string>("ALL");
  const [selectedInstansi, setSelectedInstansi] = React.useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = React.useState<string>("ALL");
  const [openFilterSheet, setOpenFilterSheet] = React.useState(false);

  const instansiById = React.useMemo(
    () => new Map(data.instansi.map((item) => [item.id, item.nama])),
    [data.instansi]
  );

  const nonDraftPekerjaan = React.useMemo(
    () => data.pekerjaan.filter((p) => p.status !== "DRAFT"),
    [data.pekerjaan]
  );

  const yearOptions = React.useMemo(() => {
    const years = new Set<string>();
    for (const p of nonDraftPekerjaan) {
      if (/^\d{4}/.test(p.masaMulai)) years.add(p.masaMulai.slice(0, 4));
      if (/^\d{4}/.test(p.masaSelesai)) years.add(p.masaSelesai.slice(0, 4));
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [nonDraftPekerjaan]);

  const filteredPekerjaan = React.useMemo(() => {
    return nonDraftPekerjaan.filter((p) => {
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
    nonDraftPekerjaan,
    selectedKategori,
    selectedYear,
    selectedInstansi,
    selectedStatus,
  ]);

  const kpi = React.useMemo(() => {
    const active = filteredPekerjaan.filter((p) => p.status !== "DIBATALKAN");
    const total = filteredPekerjaan.length;
    const avgBobot =
      active.length > 0
        ? active.reduce((sum, p) => sum + p.bobotProgres, 0) / active.length
        : 0;
    const totalNilai = active.reduce((sum, p) => sum + p.nilaiKontrak, 0);

    let overdueCount = 0;
    let soonCount = 0;
    filteredPekerjaan.forEach((p) => {
      const info = computeDeadlineInfo(
        p.masaMulai,
        p.masaSelesai,
        p.status,
        p.bobotProgres,
        data.pengaturan
      );
      if (info.level === "OVERDUE") overdueCount += 1;
      else if (info.level === "H0" || info.level === "H3" || info.level === "H7") {
        soonCount += 1;
      }
    });

    return {
      total,
      avgBobot,
      totalNilai,
      overdueCount,
      soonCount,
      attentionTotal: overdueCount + soonCount,
    };
  }, [filteredPekerjaan, data.pengaturan]);

  const urgentList = React.useMemo(() => {
    return filteredPekerjaan
      .map((p) => ({
        pekerjaan: p,
        deadline: computeDeadlineInfo(
          p.masaMulai,
          p.masaSelesai,
          p.status,
          p.bobotProgres,
          data.pengaturan
        ),
      }))
      .filter((item) => needsAttention(item.deadline.level))
      .sort((a, b) => a.deadline.sisaHari - b.deadline.sisaHari)
      .slice(0, 5);
  }, [filteredPekerjaan, data.pengaturan]);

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
      ...yearOptions.map((year) => ({ value: year, label: year })),
    ],
    [yearOptions]
  );

  const dashboardStatusOptions = React.useMemo(
    () => STATUS_OPTIONS.filter((status) => status !== "DRAFT"),
    []
  );

  const statusItems = React.useMemo(
    () => [
      { value: "ALL", label: "Semua" },
      ...dashboardStatusOptions.map((status) => ({
        value: status,
        label: STATUS_META[status].label,
      })),
    ],
    [dashboardStatusOptions]
  );

  const instansiItems = React.useMemo(
    () => [
      { value: "ALL", label: "Semua" },
      ...data.instansi.map((item) => ({
        value: item.id,
        label: item.nama,
      })),
    ],
    [data.instansi]
  );

  return (
    <div className="flex min-w-0 flex-col gap-4 sm:gap-5 xl:gap-6">
      <div className="order-2 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between md:order-1 md:items-end">
        <Sheet open={openFilterSheet} onOpenChange={setOpenFilterSheet}>
          <SheetTrigger
            render={
              <Button
                variant="outline"
                className="relative h-9 w-fit px-3 text-xs md:hidden"
                aria-label={
                  activeFilterCount > 0
                    ? `Filter dashboard, ${activeFilterCount} filter aktif`
                    : "Filter dashboard"
                }
              >
                <SlidersHorizontal className="mr-1.5 size-3.5" />
                Filter
                {activeFilterCount > 0 && (
                  <span className="ml-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                    {activeFilterCount}
                  </span>
                )}
              </Button>
            }
          />
          <SheetContent
            side="bottom"
            className="max-h-[85dvh] gap-0 overflow-hidden rounded-t-2xl p-0"
          >
            <SheetHeader className="shrink-0 border-b border-border p-4 pr-12">
              <SheetTitle className="text-base">Filter Dashboard</SheetTitle>
              <SheetDescription className="text-xs">
                Saring ringkasan berdasarkan kategori, tahun, status, dan instansi.
              </SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Kategori</Label>
                <Select
                  items={kategoriItems}
                  value={selectedKategori}
                  onValueChange={(v) => setSelectedKategori(v ?? "ALL")}
                >
                  <SelectTrigger
                    className="h-11 w-full min-w-0 text-sm"
                    aria-label="Filter kategori dashboard"
                  >
                    <SelectValue placeholder="Pilih kategori" />
                  </SelectTrigger>
                  <SelectContent>
                    {kategoriItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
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
                  <SelectTrigger
                    className="h-11 w-full min-w-0 text-sm"
                    aria-label="Filter tahun dashboard"
                  >
                    <SelectValue placeholder="Pilih tahun" />
                  </SelectTrigger>
                  <SelectContent>
                    {yearItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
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
                  <SelectTrigger
                    className="h-11 w-full min-w-0 text-sm"
                    aria-label="Filter status dashboard"
                  >
                    <SelectValue placeholder="Pilih status" />
                  </SelectTrigger>
                  <SelectContent>
                    {statusItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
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
                  <SelectTrigger
                    className="h-11 w-full min-w-0 text-sm"
                    aria-label="Filter instansi dashboard"
                  >
                    <SelectValue placeholder="Pilih instansi" />
                  </SelectTrigger>
                  <SelectContent>
                    {instansiItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <SheetFooter className="sticky bottom-0 z-10 mt-0 grid shrink-0 grid-cols-2 gap-2 border-t border-border bg-popover p-4">
              <Button
                variant="outline"
                className="h-11"
                aria-label="Reset filter dashboard"
                onClick={() => {
                  resetFilters();
                  setOpenFilterSheet(false);
                }}
              >
                Reset
              </Button>
              <Button
                className="h-11"
                aria-label="Terapkan filter dashboard"
                onClick={() => setOpenFilterSheet(false)}
              >
                Terapkan
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>

        <div className="hidden min-w-0 md:flex md:items-end md:gap-3 xl:gap-4">
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-2.5 md:gap-3 lg:grid-cols-4 xl:gap-4">
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-[11px] font-medium text-muted-foreground xl:text-xs">
                Kategori
              </span>
              <Select
                items={kategoriItems}
                value={selectedKategori}
                onValueChange={(v) => setSelectedKategori(v ?? "ALL")}
              >
                <SelectTrigger
                  className="h-10 w-full min-w-0 bg-card text-sm xl:h-11 xl:text-sm"
                  aria-label="Filter kategori dashboard"
                >
                  <SelectValue placeholder="Pilih kategori" />
                </SelectTrigger>
                <SelectContent>
                  {kategoriItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-[11px] font-medium text-muted-foreground xl:text-xs">
                Tahun
              </span>
              <Select
                items={yearItems}
                value={selectedYear}
                onValueChange={(v) => setSelectedYear(v ?? "ALL")}
              >
                <SelectTrigger
                  className="h-10 w-full min-w-0 bg-card text-sm xl:h-11 xl:text-sm"
                  aria-label="Filter tahun dashboard"
                >
                  <SelectValue placeholder="Pilih tahun" />
                </SelectTrigger>
                <SelectContent>
                  {yearItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-[11px] font-medium text-muted-foreground xl:text-xs">
                Status
              </span>
              <Select
                items={statusItems}
                value={selectedStatus}
                onValueChange={(v) => setSelectedStatus(v ?? "ALL")}
              >
                <SelectTrigger
                  className="h-10 w-full min-w-0 bg-card text-sm xl:h-11 xl:text-sm"
                  aria-label="Filter status dashboard"
                >
                  <SelectValue placeholder="Pilih status" />
                </SelectTrigger>
                <SelectContent>
                  {statusItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-[11px] font-medium text-muted-foreground xl:text-xs">
                Instansi
              </span>
              <Select
                items={instansiItems}
                value={selectedInstansi}
                onValueChange={(v) => setSelectedInstansi(v ?? "ALL")}
              >
                <SelectTrigger
                  className="h-10 w-full min-w-0 bg-card text-sm xl:h-11 xl:text-sm"
                  aria-label="Filter instansi dashboard"
                >
                  <SelectValue placeholder="Pilih instansi" />
                </SelectTrigger>
                <SelectContent>
                  {instansiItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {hasFilter && (
            <Button
              variant="ghost"
              size="sm"
              className="h-10 w-fit shrink-0 px-3 text-sm xl:h-11 xl:px-4 xl:text-sm"
              aria-label="Reset filter dashboard"
              onClick={resetFilters}
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Reset
            </Button>
          )}
        </div>
      </div>

      <div className="order-1 grid min-w-0 grid-cols-2 gap-2.5 min-[420px]:gap-3 sm:gap-3.5 md:order-2 md:grid-cols-4 lg:gap-4 xl:gap-5">
        <Folder
          fullWidth
          className="min-w-0 xl:h-44 2xl:h-48 [&_p]:xl:text-3xl"
          color="black"
          label="Total Pekerjaan"
          value={kpi.total}
          valueTitle={`${kpi.total} pekerjaan`}
        />

        <Folder
          fullWidth
          className="min-w-0 xl:h-44 2xl:h-48 [&_p]:xl:text-3xl"
          color="blue"
          label="Rata-rata Bobot"
          value={formatPersen(kpi.avgBobot)}
          valueTitle={formatPersen(kpi.avgBobot)}
          footer={
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/25 xl:h-2">
              <div
                className="h-full rounded-full bg-white transition-all duration-300"
                style={{
                  width: `${Math.max(0, Math.min(100, kpi.avgBobot))}%`,
                }}
              />
            </div>
          }
        />

        <Folder
          fullWidth
          className="min-w-0 xl:h-44 2xl:h-48 [&_p]:xl:text-3xl"
          color="orange"
          label="Total Nilai"
          value={formatRupiahCompact(kpi.totalNilai)}
          valueTitle={formatRupiah(kpi.totalNilai)}
        />

        <Folder
          fullWidth
          className="min-w-0 xl:h-44 2xl:h-48 [&_p]:xl:text-3xl"
          color="red"
          label="Perhatian Masa"
          value={kpi.attentionTotal}
          valueTitle={`${kpi.attentionTotal} pekerjaan perlu perhatian masa`}
        />
      </div>

      <div className="order-3 grid min-w-0 grid-cols-1 gap-4 md:grid-cols-3 xl:gap-5">
        <TrafikChartCard
          className="min-w-0 md:col-span-2 xl:[&_[data-slot=card-title]]:text-base xl:[&_[data-slot=chart]]:h-[320px] 2xl:[&_[data-slot=chart]]:h-[340px]"
          pekerjaan={filteredPekerjaan}
          selectedYear={selectedYear}
        />
        <StatusDonutCard
          className="min-w-0 md:col-span-1 xl:[&_[data-slot=card-title]]:text-base"
          pekerjaan={filteredPekerjaan}
        />
      </div>

      <div className="order-4 grid min-w-0 grid-cols-1 gap-4 md:grid-cols-3 xl:gap-5">
        <BobotProgresBarCard
          className="min-w-0 md:col-span-2 xl:[&_[data-slot=card-title]]:text-base xl:[&_[data-slot=chart]]:h-[320px] 2xl:[&_[data-slot=chart]]:h-[340px]"
          pekerjaan={filteredPekerjaan}
          instansiList={data.instansi}
          perusahaanList={data.perusahaan}
        />

        <Card className="flex min-w-0 flex-col md:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold xl:text-base">
              Tenggat Terdekat
            </CardTitle>
          </CardHeader>
          <CardContent className="min-w-0 flex-1 divide-y divide-border">
            {urgentList.length === 0 ? (
              <div className="flex h-48 flex-col items-center justify-center gap-1.5 text-center text-muted-foreground">
                <CheckCircle2 className="size-7 text-emerald-500" />
                <p className="text-xs">Semua masa pelaksanaan aman.</p>
              </div>
            ) : (
              urgentList.map(({ pekerjaan: p, deadline }) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1 py-2.5"
                >
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="line-clamp-2 text-xs leading-snug font-medium break-words xl:text-sm">
                      {p.namaPekerjaan}
                    </p>
                    <p className="text-[11px] leading-snug break-words text-muted-foreground tabular-nums xl:text-xs">
                      Bobot {formatPersen(p.bobotProgres)}
                      {p.instansiId
                        ? ` • ${instansiById.get(p.instansiId) ?? "-"}`
                        : ""}
                    </p>
                  </div>
                  <DeadlineBadge
                    info={deadline}
                    className="h-5 shrink-0 px-1.5 text-[10px]"
                  />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="order-5 grid min-w-0 grid-cols-1 items-start gap-4 md:grid-cols-3 xl:gap-5">
        <NilaiKontrakBarCard
          className="min-w-0 md:col-span-2 xl:[&_[data-slot=card-title]]:text-base"
          pekerjaan={filteredPekerjaan}
          instansiList={data.instansi}
          perusahaanList={data.perusahaan}
        />
        <NilaiKontrakRincianCard
          className="min-w-0 md:col-span-1 xl:[&_[data-slot=card-title]]:text-base"
          pekerjaan={filteredPekerjaan}
        />
      </div>
    </div>
  );
}
