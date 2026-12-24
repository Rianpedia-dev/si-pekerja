"use client";

import * as React from "react";
import {
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Table2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { DokumenKelengkapanChips } from "@/components/pekerjaan/dokumen-kelengkapan-chips";
import { DeadlineBadge, StatusBadge } from "@/components/shared/badges";
import { computeDeadlineInfo, needsAttention } from "@/lib/deadline";
import {
  DEADLINE_META,
  formatPersen,
  formatRupiah,
  formatRupiahCompact,
  formatTanggalID,
  formatTanggalWaktuID,
  KATEGORI_META,
  KATEGORI_OPTIONS,
  STATUS_META,
  STATUS_OPTIONS,
} from "@/lib/format";
import type { PekerjaanKategori } from "@/types/domain";
import type { PublicMonitoringData } from "@/types/public";
import { cn } from "@/lib/utils";

type SortKey =
  | "nomer"
  | "nilai"
  | "masaSelesai"
  | "bobot"
  | "createdAt"
  | "updatedAt";
type KategoriTab = "ALL" | PekerjaanKategori;
type TampilanData = "table" | "card";

export function PublicPekerjaanView({
  data,
}: {
  data: PublicMonitoringData;
}) {
  const [draftTab, setDraftTab] = React.useState<"AKTIF" | "DRAFT">("AKTIF");
  const [search, setSearch] = React.useState("");
  const [kategoriTab, setKategoriTab] = React.useState<KategoriTab>("ALL");
  const [instansiFilter, setInstansiFilter] = React.useState("ALL");
  const [perusahaanFilter, setPerusahaanFilter] = React.useState("ALL");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [urgensiFilter, setUrgensiFilter] = React.useState("ALL");
  const [kelengkapanFilter, setKelengkapanFilter] = React.useState("ALL");
  const [sortKey, setSortKey] = React.useState<SortKey>("updatedAt");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");
  const [page, setPage] = React.useState(1);
  const [pageSize] = React.useState(10);
  const [openFilterSheet, setOpenFilterSheet] = React.useState(false);
  const [tampilan, setTampilan] = React.useState<TampilanData>("table");

  const instansiById = React.useMemo(
    () => new Map(data.instansi.map((item) => [item.id, item.nama])),
    [data.instansi]
  );
  const perusahaanById = React.useMemo(
    () => new Map(data.perusahaan.map((item) => [item.id, item.nama])),
    [data.perusahaan]
  );

  const getInstansiName = React.useCallback(
    (id: string) => instansiById.get(id) ?? "-",
    [instansiById]
  );
  const getPerusahaanName = React.useCallback(
    (id: string) => perusahaanById.get(id) ?? "-",
    [perusahaanById]
  );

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

  const perusahaanItems = React.useMemo(
    () => [
      { value: "ALL", label: "Semua" },
      ...data.perusahaan.map((item) => ({
        value: item.id,
        label: item.nama,
      })),
    ],
    [data.perusahaan]
  );

  const nonDraftStatusOptions = React.useMemo(
    () => STATUS_OPTIONS.filter((status) => status !== "DRAFT"),
    []
  );
  const statusItems = React.useMemo(
    () => [
      { value: "ALL", label: "Semua" },
      ...nonDraftStatusOptions.map((status) => ({
        value: status,
        label: STATUS_META[status].label,
      })),
    ],
    [nonDraftStatusOptions]
  );

  const nonDraftCount = React.useMemo(
    () => data.pekerjaan.filter((p) => p.status !== "DRAFT").length,
    [data.pekerjaan]
  );
  const draftCount = React.useMemo(
    () => data.pekerjaan.filter((p) => p.status === "DRAFT").length,
    [data.pekerjaan]
  );

  const urgensiItems = React.useMemo(
    () => [
      { value: "ALL", label: "Semua" },
      { value: "PERHATIAN", label: "Perlu Perhatian" },
      { value: "OVERDUE", label: "Terlambat" },
      { value: "KRITIS", label: "Kritis (H-3)" },
      { value: "H7", label: "Mendekati (H-7)" },
      { value: "AMAN", label: "Aman" },
    ],
    []
  );

  const kelengkapanItems = React.useMemo(
    () => [
      { value: "ALL", label: "Semua" },
      { value: "LENGKAP", label: "Lengkap Semua" },
      { value: "BELUM_GAMBAR", label: "Belum Gambar" },
      { value: "BELUM_RAB", label: "Belum RAB" },
      { value: "BELUM_SPK", label: "Belum SPK" },
      {
        value: "BELUM_JAMINAN_PELAKSANAAN",
        label: "Belum Jaminan Pelaksanaan",
      },
      {
        value: "BELUM_JAMINAN_PEMELIHARAAN",
        label: "Belum Jaminan Pemeliharaan",
      },
      { value: "BELUM_DOK", label: "Belum Foto Pekerjaan" },
      { value: "BELUM_SPM", label: "Belum No. SPM" },
      { value: "BELUM_SP2D", label: "Belum No. SP2D" },
      { value: "BELUM_BPJS_TK", label: "Belum BPJS Ketenagakerjaan" },
      { value: "BELUM_DOK_KELENGKAPAN", label: "Belum Dokumen Kelengkapan" },
    ],
    []
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.pekerjaan
      .filter((p) => {
        if (draftTab === "DRAFT" && p.status !== "DRAFT") {
          return false;
        }
        if (draftTab === "AKTIF" && p.status === "DRAFT") {
          return false;
        }
        if (kategoriTab !== "ALL" && p.kategori !== kategoriTab) {
          return false;
        }
        if (instansiFilter !== "ALL" && p.instansiId !== instansiFilter) {
          return false;
        }
        if (perusahaanFilter !== "ALL" && p.perusahaanId !== perusahaanFilter) {
          return false;
        }
        if (
          draftTab === "AKTIF" &&
          statusFilter !== "ALL" &&
          p.status !== statusFilter
        ) {
          return false;
        }
        if (draftTab === "AKTIF" && urgensiFilter !== "ALL") {
          const info = computeDeadlineInfo(
            p.masaMulai,
            p.masaSelesai,
            p.status,
            p.bobotProgres,
            data.pengaturan
          );
          if (urgensiFilter === "PERHATIAN" && !needsAttention(info.level)) {
            return false;
          }
          if (urgensiFilter === "OVERDUE" && info.level !== "OVERDUE") {
            return false;
          }
          if (
            urgensiFilter === "KRITIS" &&
            info.level !== "H3" &&
            info.level !== "H0"
          ) {
            return false;
          }
          if (urgensiFilter === "H7" && info.level !== "H7") {
            return false;
          }
          if (urgensiFilter === "AMAN" && info.level !== "AMAN") {
            return false;
          }
        }
        if (kelengkapanFilter !== "ALL") {
          const hasGambar = Boolean(p.thumbnailUrl);
          const hasRab = p.hasRab;
          const hasSpk = Boolean(p.nomorSpk?.trim());
          const hasJamPel = p.hasJaminanPelaksanaan;
          const hasJamPem = p.hasJaminanPemeliharaan;
          const hasDok = p.hasDokumentasi;
          const hasSpm = Boolean(p.noSpm?.trim());
          const hasSp2d = Boolean(p.noSp2d?.trim());
          const hasBpjsTk = p.hasBpjsKetenagakerjaan;
          const hasAllKel =
            p.hasLaporan &&
            p.hasShopDrawing &&
            p.hasAsBuiltDrawing &&
            p.hasCco;
          if (
            kelengkapanFilter === "LENGKAP" &&
            !(
              hasGambar &&
              hasRab &&
              hasSpk &&
              hasJamPel &&
              hasJamPem &&
              hasDok &&
              hasSpm &&
              hasSp2d &&
              hasBpjsTk &&
              hasAllKel
            )
          ) {
            return false;
          }
          if (kelengkapanFilter === "BELUM_GAMBAR" && hasGambar) return false;
          if (kelengkapanFilter === "BELUM_RAB" && hasRab) return false;
          if (kelengkapanFilter === "BELUM_SPK" && hasSpk) return false;
          if (kelengkapanFilter === "BELUM_JAMINAN_PELAKSANAAN" && hasJamPel)
            return false;
          if (kelengkapanFilter === "BELUM_JAMINAN_PEMELIHARAAN" && hasJamPem)
            return false;
          if (kelengkapanFilter === "BELUM_DOK" && hasDok) return false;
          if (kelengkapanFilter === "BELUM_SPM" && hasSpm) return false;
          if (kelengkapanFilter === "BELUM_SP2D" && hasSp2d) return false;
          if (kelengkapanFilter === "BELUM_BPJS_TK" && hasBpjsTk) return false;
          if (kelengkapanFilter === "BELUM_DOK_KELENGKAPAN" && hasAllKel)
            return false;
        }
        if (q) {
          const hay = [
            p.nomer,
            p.namaPekerjaan,
            p.nomorSpk ?? "",
            p.noSpm ?? "",
            p.noSp2d ?? "",
            getInstansiName(p.instansiId),
            getPerusahaanName(p.perusahaanId),
          ]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === "nomer") cmp = a.nomer.localeCompare(b.nomer);
        else if (sortKey === "nilai") cmp = a.nilaiKontrak - b.nilaiKontrak;
        else if (sortKey === "masaSelesai")
          cmp = a.masaSelesai.localeCompare(b.masaSelesai);
        else if (sortKey === "bobot") cmp = a.bobotProgres - b.bobotProgres;
        else if (sortKey === "createdAt")
          cmp = a.createdAt.localeCompare(b.createdAt);
        else cmp = a.updatedAt.localeCompare(b.updatedAt);
        return sortDir === "asc" ? cmp : -cmp;
      });
  }, [
    data.pekerjaan,
    data.pengaturan,
    kategoriTab,
    draftTab,
    search,
    instansiFilter,
    perusahaanFilter,
    statusFilter,
    urgensiFilter,
    kelengkapanFilter,
    sortKey,
    sortDir,
    getInstansiName,
    getPerusahaanName,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const ariaSortFor = (key: SortKey): "ascending" | "descending" | "none" => {
    if (sortKey !== key) return "none";
    return sortDir === "asc" ? "ascending" : "descending";
  };

  const resetFilters = () => {
    setSearch("");
    setKategoriTab("ALL");
    setInstansiFilter("ALL");
    setPerusahaanFilter("ALL");
    setStatusFilter("ALL");
    setUrgensiFilter("ALL");
    setKelengkapanFilter("ALL");
    setPage(1);
  };

  const activeDropdownFilters =
    (kategoriTab !== "ALL" ? 1 : 0) +
    (instansiFilter !== "ALL" ? 1 : 0) +
    (perusahaanFilter !== "ALL" ? 1 : 0) +
    (draftTab === "AKTIF" && statusFilter !== "ALL" ? 1 : 0) +
    (draftTab === "AKTIF" && urgensiFilter !== "ALL" ? 1 : 0) +
    (kelengkapanFilter !== "ALL" ? 1 : 0);
  const hasFilter = Boolean(search) || activeDropdownFilters > 0;

  const sortButtonClass =
    "inline-flex items-center gap-1 rounded-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

  return (
    <div className="min-w-0 space-y-3.5 sm:space-y-4 xl:space-y-5">
      <Tabs
        value={draftTab}
        onValueChange={(value) => {
          const next = (value ?? "AKTIF") as "AKTIF" | "DRAFT";
          setDraftTab(next);
          if (next === "DRAFT") {
            setStatusFilter("ALL");
            setUrgensiFilter("ALL");
          }
          setPage(1);
        }}
      >
        <TabsList className="h-9 xl:h-10">
          <TabsTrigger
            value="AKTIF"
            className="h-7 gap-1.5 px-3 text-xs xl:h-8 xl:text-sm"
          >
            <span>Pekerjaan</span>
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
              {nonDraftCount}
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="DRAFT"
            className="h-7 gap-1.5 px-3 text-xs xl:h-8 xl:text-sm"
          >
            <span>Draft</span>
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
              {draftCount}
            </span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="min-w-0 space-y-2.5">
        <div className="space-y-2 md:hidden">
          <div className="relative min-w-0">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Cari no, SPK, pekerjaan, instansi…"
              aria-label="Cari data pekerjaan"
              className="h-11 w-full min-w-0 bg-card pl-9 text-sm"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <Sheet open={openFilterSheet} onOpenChange={setOpenFilterSheet}>
            <SheetTrigger
              render={
                <Button
                  variant="outline"
                  className="relative h-11 w-full px-4 text-sm sm:w-auto"
                  aria-label={
                    activeDropdownFilters > 0
                      ? `Filter pekerjaan, ${activeDropdownFilters} filter aktif`
                      : "Filter pekerjaan"
                  }
                >
                  <SlidersHorizontal className="mr-2 size-4" />
                  Filter Pekerjaan
                  {activeDropdownFilters > 0 && (
                    <span className="ml-2 flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                      {activeDropdownFilters}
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
                <SheetTitle className="text-base">Filter Pekerjaan</SheetTitle>
                <SheetDescription className="text-xs">
                  Saring daftar berdasarkan kategori, instansi, status, dan masa.
                </SheetDescription>
              </SheetHeader>
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">Bagian</Label>
                  <Select
                    items={kategoriItems}
                    value={kategoriTab}
                    onValueChange={(v) => {
                      setKategoriTab((v ?? "ALL") as KategoriTab);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger
                      className="h-11 w-full min-w-0 text-sm"
                      aria-label="Filter bagian pekerjaan"
                    >
                      <SelectValue placeholder="Pilih bagian" />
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
                  <Label className="text-xs">Instansi</Label>
                  <Select
                    items={instansiItems}
                    value={instansiFilter}
                    onValueChange={(v) => {
                      setInstansiFilter(v ?? "ALL");
                      setPage(1);
                    }}
                  >
                    <SelectTrigger
                      className="h-11 w-full min-w-0 text-sm"
                      aria-label="Filter instansi pekerjaan"
                    >
                      <SelectValue placeholder="Instansi" />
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

                <div className="space-y-1.5">
                  <Label className="text-xs">Perusahaan</Label>
                  <Select
                    items={perusahaanItems}
                    value={perusahaanFilter}
                    onValueChange={(v) => {
                      setPerusahaanFilter(v ?? "ALL");
                      setPage(1);
                    }}
                  >
                    <SelectTrigger
                      className="h-11 w-full min-w-0 text-sm"
                      aria-label="Filter perusahaan pekerjaan"
                    >
                      <SelectValue placeholder="Perusahaan" />
                    </SelectTrigger>
                    <SelectContent>
                      {perusahaanItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {draftTab === "AKTIF" && (
                  <>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Status</Label>
                      <Select
                        items={statusItems}
                        value={statusFilter}
                        onValueChange={(v) => {
                          setStatusFilter(v ?? "ALL");
                          setPage(1);
                        }}
                      >
                        <SelectTrigger
                          className="h-11 w-full min-w-0 text-sm"
                          aria-label="Filter status pekerjaan"
                        >
                          <SelectValue placeholder="Status" />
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
                      <Label className="text-xs">Urgensi Masa</Label>
                      <Select
                        items={urgensiItems}
                        value={urgensiFilter}
                        onValueChange={(v) => {
                          setUrgensiFilter(v ?? "ALL");
                          setPage(1);
                        }}
                      >
                        <SelectTrigger
                          className="h-11 w-full min-w-0 text-sm"
                          aria-label="Filter urgensi masa pekerjaan"
                        >
                          <SelectValue placeholder="Masa" />
                        </SelectTrigger>
                        <SelectContent>
                          {urgensiItems.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs">Kelengkapan</Label>
                  <Select
                    items={kelengkapanItems}
                    value={kelengkapanFilter}
                    onValueChange={(v) => {
                      setKelengkapanFilter(v ?? "ALL");
                      setPage(1);
                    }}
                  >
                    <SelectTrigger
                      className="h-11 w-full min-w-0 text-sm"
                      aria-label="Filter kelengkapan pekerjaan"
                    >
                      <SelectValue placeholder="Kelengkapan" />
                    </SelectTrigger>
                    <SelectContent>
                      {kelengkapanItems.map((item) => (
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
                  aria-label="Reset filter data pekerjaan"
                  onClick={() => {
                    resetFilters();
                    setOpenFilterSheet(false);
                  }}
                >
                  Reset
                </Button>
                <Button
                  className="h-11"
                  aria-label="Terapkan filter data pekerjaan"
                  onClick={() => setOpenFilterSheet(false)}
                >
                  Terapkan
                </Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </div>

        <div className="hidden min-w-0 md:flex md:items-end md:gap-3 xl:gap-4">
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-2.5 md:gap-3 lg:grid-cols-3 xl:grid-cols-6 xl:gap-3">
            <div className="flex min-w-0 flex-col gap-1.5 md:col-span-2 lg:col-span-3 xl:col-span-1">
              <span className="text-[11px] font-medium text-muted-foreground xl:text-xs">
                Pencarian
              </span>
              <div className="relative min-w-0">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground xl:left-3.5" />
                <Input
                  placeholder="Cari no, SPK, pekerjaan, instansi…"
                  aria-label="Cari data pekerjaan"
                  className="h-10 w-full min-w-0 bg-card pl-9 text-sm xl:h-11 xl:pl-10 xl:text-sm"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
            </div>

            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-[11px] font-medium text-muted-foreground xl:text-xs">
                Bagian
              </span>
              <Select
                items={kategoriItems}
                value={kategoriTab}
                onValueChange={(v) => {
                  setKategoriTab((v ?? "ALL") as KategoriTab);
                  setPage(1);
                }}
              >
                <SelectTrigger
                  className="h-10 w-full min-w-0 bg-card text-sm xl:h-11 xl:text-sm"
                  aria-label="Filter bagian pekerjaan"
                >
                  <SelectValue placeholder="Pilih bagian" />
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
                Instansi
              </span>
              <Select
                items={instansiItems}
                value={instansiFilter}
                onValueChange={(v) => {
                  setInstansiFilter(v ?? "ALL");
                  setPage(1);
                }}
              >
                <SelectTrigger
                  className="h-10 w-full min-w-0 bg-card text-sm xl:h-11 xl:text-sm"
                  aria-label="Filter instansi pekerjaan"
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

            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-[11px] font-medium text-muted-foreground xl:text-xs">
                Perusahaan
              </span>
              <Select
                items={perusahaanItems}
                value={perusahaanFilter}
                onValueChange={(v) => {
                  setPerusahaanFilter(v ?? "ALL");
                  setPage(1);
                }}
              >
                <SelectTrigger
                  className="h-10 w-full min-w-0 bg-card text-sm xl:h-11 xl:text-sm"
                  aria-label="Filter perusahaan pekerjaan"
                >
                  <SelectValue placeholder="Pilih perusahaan" />
                </SelectTrigger>
                <SelectContent>
                  {perusahaanItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {draftTab === "AKTIF" && (
              <>
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="text-[11px] font-medium text-muted-foreground xl:text-xs">
                    Status
                  </span>
                  <Select
                    items={statusItems}
                    value={statusFilter}
                    onValueChange={(v) => {
                      setStatusFilter(v ?? "ALL");
                      setPage(1);
                    }}
                  >
                    <SelectTrigger
                      className="h-10 w-full min-w-0 bg-card text-sm xl:h-11 xl:text-sm"
                      aria-label="Filter status pekerjaan"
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
                    Urgensi Masa
                  </span>
                  <Select
                    items={urgensiItems}
                    value={urgensiFilter}
                    onValueChange={(v) => {
                      setUrgensiFilter(v ?? "ALL");
                      setPage(1);
                    }}
                  >
                    <SelectTrigger
                      className="h-10 w-full min-w-0 bg-card text-sm xl:h-11 xl:text-sm"
                      aria-label="Filter urgensi masa pekerjaan"
                    >
                      <SelectValue placeholder="Pilih masa" />
                    </SelectTrigger>
                    <SelectContent>
                      {urgensiItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-[11px] font-medium text-muted-foreground xl:text-xs">
                Kelengkapan
              </span>
              <Select
                items={kelengkapanItems}
                value={kelengkapanFilter}
                onValueChange={(v) => {
                  setKelengkapanFilter(v ?? "ALL");
                  setPage(1);
                }}
              >
                <SelectTrigger
                  className="h-10 w-full min-w-0 bg-card text-sm xl:h-11 xl:text-sm"
                  aria-label="Filter kelengkapan pekerjaan"
                >
                  <SelectValue placeholder="Kelengkapan" />
                </SelectTrigger>
                <SelectContent>
                  {kelengkapanItems.map((item) => (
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
              aria-label="Reset filter data pekerjaan"
              onClick={resetFilters}
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Pilihan tampilan khusus mobile: Tabel (default) atau Card */}
      <div className="flex min-w-0 items-center justify-between gap-2 md:hidden">
        <span className="text-[11px] font-medium text-muted-foreground">
          Tampilan
        </span>
        <div
          role="group"
          aria-label="Pilih tampilan data pekerjaan"
          className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5"
        >
          <button
            type="button"
            aria-pressed={tampilan === "table"}
            onClick={() => setTampilan("table")}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
              tampilan === "table"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <Table2 className="size-3.5" />
            <span>Tabel</span>
          </button>
          <button
            type="button"
            aria-pressed={tampilan === "card"}
            onClick={() => setTampilan("card")}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
              tampilan === "card"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <LayoutGrid className="size-3.5" />
            <span>Card</span>
          </button>
        </div>
      </div>

      <div
        className={cn(
          "min-w-0 space-y-2.5 md:hidden",
          tampilan !== "card" && "hidden"
        )}
      >
        {paginated.length === 0 ? (
          <Card className="p-8 text-center text-xs text-muted-foreground">
            Tidak ada data pekerjaan.
          </Card>
        ) : (
          paginated.map((p) => {
            const deadline = computeDeadlineInfo(
              p.masaMulai,
              p.masaSelesai,
              p.status,
              p.bobotProgres,
              data.pengaturan
            );
            const cardBorder =
              data.pengaturan.highlightBarisKritis &&
              DEADLINE_META[deadline.level].rowClass
                ? DEADLINE_META[deadline.level].borderClass
                : "";

            if (draftTab === "DRAFT") {
              return (
                <Card key={p.id} className="min-w-0 space-y-2.5 p-3 sm:p-4">
                  <span className="block font-mono text-xs font-semibold break-all text-primary">
                    {p.nomer}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm leading-snug font-semibold break-words text-foreground">
                      {p.namaPekerjaan}
                    </p>
                    <p className="text-[11px] leading-snug break-words text-muted-foreground">
                      {getInstansiName(p.instansiId)}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 rounded-lg border border-border/60 bg-muted/30 p-2.5 text-[11px]">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                        RAB
                      </p>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 font-medium",
                          p.hasRab
                            ? "text-emerald-700 dark:text-emerald-300"
                            : "text-rose-600 dark:text-rose-400"
                        )}
                      >
                        {p.hasRab ? (
                          <CheckCircle2 className="size-3.5 shrink-0" />
                        ) : (
                          <XCircle className="size-3.5 shrink-0" />
                        )}
                        <span className="tabular-nums">
                          {formatRupiahCompact(p.rabNominal)}
                        </span>
                      </span>
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                        Masa
                      </p>
                      <p className="text-muted-foreground leading-snug">
                        {formatTanggalID(p.masaMulai)} –{" "}
                        {formatTanggalID(p.masaSelesai)}
                      </p>
                    </div>
                    <div className="col-span-2 min-w-0 border-t border-border/50 pt-1.5">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                        Tgl Masuk Draft
                      </p>
                      <p className="text-muted-foreground leading-snug">
                        {formatTanggalWaktuID(p.createdAt)}
                      </p>
                    </div>
                  </div>
                </Card>
              );
            }

            const kelItems = [
              { code: "LAP", label: "Laporan", ok: p.hasLaporan },
              { code: "SD", label: "Shop Drawing", ok: p.hasShopDrawing },
              { code: "AB", label: "As Built Drawing", ok: p.hasAsBuiltDrawing },
              { code: "CCO", label: "CCO", ok: p.hasCco },
            ];

            return (
              <Card
                key={p.id}
                className={cn(
                  "min-w-0 space-y-3 p-3 sm:p-4",
                  cardBorder
                )}
              >
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <span className="min-w-0 font-mono text-xs font-semibold break-all text-primary">
                    {p.nomer}
                  </span>
                  <StatusBadge
                    status={p.status}
                    className="h-5 shrink-0 px-1.5 text-[10px]"
                  />
                </div>

                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm leading-snug font-semibold break-words text-foreground">
                    {p.namaPekerjaan}
                  </p>
                  <p className="text-[11px] leading-snug break-words text-muted-foreground">
                    {getInstansiName(p.instansiId)} •{" "}
                    {getPerusahaanName(p.perusahaanId)}
                  </p>
                </div>

                <div className="flex min-w-0 items-center gap-2.5">
                  <Progress
                    value={p.bobotProgres}
                    className="h-2 min-w-0 flex-1"
                  />
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-foreground">
                    {formatPersen(p.bobotProgres, 0)}
                  </span>
                </div>

                <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[10.5px]">
                  {p.thumbnailUrl ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <CheckCircle2 className="size-3 shrink-0" />
                      Gambar
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                      <XCircle className="size-3 shrink-0" />
                      Gambar
                    </span>
                  )}
                  {p.hasRab ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <CheckCircle2 className="size-3 shrink-0" />
                      RAB
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                      <XCircle className="size-3 shrink-0" />
                      RAB
                    </span>
                  )}
                  {p.nomorSpk?.trim() ? (
                    <span className="inline-flex max-w-full min-w-0 items-center rounded-lg bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <span className="leading-snug break-words">
                        SPK: {p.nomorSpk}
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
                      Belum SPK
                    </span>
                  )}
                  {p.hasDokumentasi ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <CheckCircle2 className="size-3 shrink-0" />
                      Foto Pekerjaan
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
                      Foto: Belum
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-border/60 pt-2 text-[11px]">
                  {[
                    {
                      label: "BPJS Ketenagakerjaan",
                      has: p.hasBpjsKetenagakerjaan,
                    },
                    {
                      label: "Jaminan Pelaksanaan",
                      has: p.hasJaminanPelaksanaan,
                    },
                    {
                      label: "Jaminan Pemeliharaan",
                      has: p.hasJaminanPemeliharaan,
                    },
                  ].map((doc) => (
                    <div key={doc.label} className="min-w-0 space-y-0.5">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                        {doc.label}
                      </p>
                      {doc.has ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <CheckCircle2 className="size-3 shrink-0" />
                          <span>Lengkap</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
                          Belum
                        </span>
                      )}
                    </div>
                  ))}
                  <div className="min-w-0 space-y-1">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      Dokumen Kelengkapan
                    </p>
                    <DokumenKelengkapanChips
                      items={kelItems}
                      layout="inline"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      No. SPM
                    </p>
                    <p className="truncate font-mono font-medium">
                      {p.noSpm?.trim() || "-"}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      No. SP2D
                    </p>
                    <p className="truncate font-mono font-medium">
                      {p.noSp2d?.trim() || "-"}
                    </p>
                  </div>
                </div>

                <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
                  <span className="shrink-0 font-semibold tabular-nums text-foreground">
                    {formatRupiahCompact(p.nilaiKontrak)}
                  </span>
                  <div className="ml-auto flex shrink-0 items-center gap-1.5">
                    <span className="text-[11px] text-muted-foreground">
                      {formatTanggalID(p.masaSelesai)}
                    </span>
                    <DeadlineBadge
                      info={deadline}
                      className="h-5 px-1.5 text-[10px]"
                    />
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      <Card
        className={cn(
          "min-w-0 max-w-full overflow-hidden",
          tampilan === "table" ? "block" : "hidden md:block"
        )}
      >
        <TooltipProvider>
          {draftTab === "DRAFT" ? (
            <Table
              aria-label="Data draft pekerjaan"
              className="min-w-[640px] [&_thead]:bg-muted/60 [&_tr]:border-slate-300 dark:[&_tr]:border-neutral-600 [&_td:not(:last-child)]:border-r [&_th:not(:last-child)]:border-r [&_td]:border-slate-300 [&_th]:border-slate-300 dark:[&_td]:border-neutral-600 dark:[&_th]:border-neutral-600 [&_td]:px-3 [&_td]:py-2.5 [&_th]:h-11 [&_th]:px-3 xl:[&_td]:px-4 xl:[&_td]:py-3 xl:[&_th]:h-12 xl:[&_th]:px-4 2xl:[&_td]:px-5 2xl:[&_th]:px-5"
            >
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead
                    className="w-[120px]"
                    aria-sort={ariaSortFor("nomer")}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort("nomer")}
                      aria-label="Urutkan berdasarkan nomor pekerjaan"
                      className={sortButtonClass}
                    >
                      No
                      <ArrowUpDown className="size-3" />
                    </button>
                  </TableHead>
                  <TableHead className="min-w-[220px]">Pekerjaan</TableHead>
                  <TableHead className="min-w-[170px]">Instansi</TableHead>
                  <TableHead className="min-w-[130px] text-center">
                    RAB
                  </TableHead>
                  <TableHead
                    className="min-w-[160px]"
                    aria-sort={ariaSortFor("masaSelesai")}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort("masaSelesai")}
                      aria-label="Urutkan berdasarkan masa selesai"
                      className={sortButtonClass}
                    >
                      Masa
                      <ArrowUpDown className="size-3" />
                    </button>
                  </TableHead>
                  <TableHead
                    className="min-w-[145px]"
                    aria-sort={ariaSortFor("createdAt")}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort("createdAt")}
                      aria-label="Urutkan berdasarkan tanggal masuk draft"
                      className={sortButtonClass}
                    >
                      Tgl Masuk Draft
                      <ArrowUpDown className="size-3" />
                    </button>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="h-28 text-center text-xs text-muted-foreground"
                    >
                      Tidak ada data draft pekerjaan.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginated.map((p) => (
                    <TableRow key={p.id} className="transition-colors">
                      <TableCell className="max-w-[140px] font-mono text-xs leading-snug break-words whitespace-normal xl:text-sm">
                        {p.nomer}
                      </TableCell>
                      <TableCell className="min-w-[220px] max-w-[340px] whitespace-normal">
                        <span className="block text-xs leading-snug font-medium break-words text-foreground xl:text-sm">
                          {p.namaPekerjaan}
                        </span>
                      </TableCell>
                      <TableCell className="min-w-[170px] max-w-[240px] text-xs leading-snug break-words whitespace-normal text-muted-foreground xl:text-sm">
                        {getInstansiName(p.instansiId)}
                      </TableCell>
                      <TableCell
                        className="text-center text-xs whitespace-nowrap xl:text-sm"
                        title={
                          p.hasRab
                            ? `${formatRupiah(p.rabNominal)} — File RAB sudah diunggah`
                            : `${formatRupiah(p.rabNominal)} — File RAB belum diunggah`
                        }
                      >
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 font-medium",
                            p.hasRab
                              ? "text-emerald-700 dark:text-emerald-300"
                              : "text-muted-foreground"
                          )}
                        >
                          {p.hasRab ? (
                            <CheckCircle2 className="size-3.5 shrink-0" />
                          ) : (
                            <XCircle className="size-3.5 shrink-0 text-rose-500" />
                          )}
                          <span className="tabular-nums">
                            {formatRupiahCompact(p.rabNominal)}
                          </span>
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground xl:text-sm">
                        {formatTanggalID(p.masaMulai)} –{" "}
                        {formatTanggalID(p.masaSelesai)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground tabular-nums xl:text-sm">
                        {formatTanggalWaktuID(p.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          ) : (
            <Table
              aria-label="Data pekerjaan"
              className="min-w-[760px] [&_thead]:bg-muted/60 [&_tr]:border-slate-300 dark:[&_tr]:border-neutral-600 [&_td:not(:last-child)]:border-r [&_th:not(:last-child)]:border-r [&_td]:border-slate-300 [&_th]:border-slate-300 dark:[&_td]:border-neutral-600 dark:[&_th]:border-neutral-600 [&_td]:px-3 [&_td]:py-2.5 [&_th]:h-11 [&_th]:px-3 lg:min-w-[1360px] xl:[&_td]:px-4 xl:[&_td]:py-3 xl:[&_th]:h-12 xl:[&_th]:px-4 2xl:[&_td]:px-5 2xl:[&_th]:px-5"
            >
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead
                    rowSpan={2}
                    className="w-[100px]"
                    aria-sort={ariaSortFor("nomer")}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort("nomer")}
                      aria-label="Urutkan berdasarkan nomor pekerjaan"
                      className={sortButtonClass}
                    >
                      No
                      <ArrowUpDown className="size-3" />
                    </button>
                  </TableHead>
                  <TableHead rowSpan={2} className="min-w-[175px]">
                    Pekerjaan
                  </TableHead>
                  <TableHead
                    rowSpan={2}
                    className="hidden min-w-[125px] lg:table-cell"
                  >
                    Instansi
                  </TableHead>
                  <TableHead
                    rowSpan={2}
                    className="hidden w-[56px] text-center lg:table-cell"
                  >
                    Gambar
                  </TableHead>
                  <TableHead
                    rowSpan={2}
                    className="hidden w-[52px] text-center lg:table-cell"
                  >
                    RAB
                  </TableHead>
                  <TableHead
                    rowSpan={2}
                    className="hidden min-w-[125px] lg:table-cell"
                  >
                    Perusahaan
                  </TableHead>
                  <TableHead
                    rowSpan={2}
                    className="hidden min-w-[115px] lg:table-cell"
                  >
                    No. SPK
                  </TableHead>
                  <TableHead
                    rowSpan={2}
                    className="text-right"
                    aria-sort={ariaSortFor("nilai")}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort("nilai")}
                      aria-label="Urutkan berdasarkan nilai kontrak"
                      className={cn(sortButtonClass, "ml-auto")}
                    >
                      Nilai
                      <ArrowUpDown className="size-3" />
                    </button>
                  </TableHead>
                  <TableHead
                    rowSpan={2}
                    className="min-w-[105px]"
                    aria-sort={ariaSortFor("masaSelesai")}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort("masaSelesai")}
                      aria-label="Urutkan berdasarkan masa selesai"
                      className={sortButtonClass}
                    >
                      Masa
                      <ArrowUpDown className="size-3" />
                    </button>
                  </TableHead>
                  <TableHead
                    rowSpan={2}
                    className="w-[68px]"
                    aria-sort={ariaSortFor("bobot")}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort("bobot")}
                      aria-label="Urutkan berdasarkan bobot progres"
                      className={sortButtonClass}
                    >
                      Bobot
                      <ArrowUpDown className="size-3" />
                    </button>
                  </TableHead>
                  <TableHead rowSpan={2}>Status</TableHead>
                  <TableHead
                    rowSpan={2}
                    className="hidden min-w-[95px] text-center lg:table-cell"
                  >
                    BPJS Ketenagakerjaan
                  </TableHead>
                  <TableHead
                    rowSpan={2}
                    className="hidden min-w-[95px] text-center lg:table-cell"
                  >
                    Jaminan Pelaksanaan
                  </TableHead>
                  <TableHead
                    rowSpan={2}
                    className="hidden w-[92px] text-center lg:table-cell"
                  >
                    Foto Pekerjaan
                  </TableHead>
                  <TableHead
                    rowSpan={2}
                    className="hidden w-[72px] text-center lg:table-cell"
                  >
                    No. SPM
                  </TableHead>
                  <TableHead
                    rowSpan={2}
                    className="hidden min-w-[95px] text-center lg:table-cell"
                  >
                    Jaminan Pemeliharaan
                  </TableHead>
                  <TableHead
                    rowSpan={2}
                    className="hidden w-[72px] text-center lg:table-cell"
                  >
                    No. SP2D
                  </TableHead>
                  <TableHead
                    colSpan={4}
                    className="hidden border-b border-slate-300 text-center dark:border-neutral-600 lg:table-cell"
                  >
                    Dokumen Kelengkapan
                  </TableHead>
                </TableRow>
                <TableRow className="hidden hover:bg-transparent lg:table-row">
                  <TableHead className="w-[68px] text-center text-[11px]">
                    Laporan
                  </TableHead>
                  <TableHead className="w-[72px] text-center text-[11px]">
                    Shop Drawing
                  </TableHead>
                  <TableHead className="w-[72px] text-center text-[11px]">
                    As Built Drawing
                  </TableHead>
                  <TableHead className="w-[60px] text-center text-[11px]">
                    CCO
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={21}
                      className="h-28 text-center text-xs text-muted-foreground"
                    >
                      Tidak ada data pekerjaan.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginated.map((p) => {
                    const deadline = computeDeadlineInfo(
                      p.masaMulai,
                      p.masaSelesai,
                      p.status,
                      p.bobotProgres,
                      data.pengaturan
                    );
                    const rowHighlight = data.pengaturan.highlightBarisKritis
                      ? DEADLINE_META[deadline.level].rowClass
                      : "";
                    const kelItems = [
                      { code: "LAP", label: "Laporan", ok: p.hasLaporan },
                      { code: "SD", label: "Shop Drawing", ok: p.hasShopDrawing },
                      { code: "AB", label: "As Built Drawing", ok: p.hasAsBuiltDrawing },
                      { code: "CCO", label: "CCO", ok: p.hasCco },
                    ];

                    return (
                      <TableRow
                        key={p.id}
                        className={cn("transition-colors", rowHighlight)}
                      >
                        <TableCell className="max-w-[110px] font-mono text-xs leading-snug break-words whitespace-normal xl:max-w-[130px] xl:text-sm">
                          {p.nomer}
                        </TableCell>
                        <TableCell className="min-w-[175px] max-w-[240px] whitespace-normal xl:max-w-[320px]">
                          <span className="block text-xs leading-snug font-medium break-words text-foreground xl:text-sm">
                            {p.namaPekerjaan}
                          </span>
                        </TableCell>
                        <TableCell className="hidden max-w-[190px] min-w-[125px] text-xs leading-snug break-words whitespace-normal text-muted-foreground lg:table-cell xl:max-w-[240px] xl:text-sm">
                          {getInstansiName(p.instansiId)}
                        </TableCell>
                        <TableCell className="hidden text-center lg:table-cell">
                          {p.thumbnailUrl ? (
                            <span
                              aria-label="Gambar sudah tersedia"
                              title="Gambar sudah tersedia"
                              className="inline-flex items-center justify-center text-emerald-600"
                            >
                              <CheckCircle2 className="size-4 xl:size-[18px]" />
                            </span>
                          ) : (
                            <span
                              aria-label="Gambar belum tersedia"
                              title="Gambar belum tersedia"
                              className="inline-flex items-center justify-center text-rose-500"
                            >
                              <XCircle className="size-4 xl:size-[18px]" />
                            </span>
                          )}
                        </TableCell>
                        <TableCell
                          className="hidden text-center lg:table-cell"
                          title={
                            p.hasRab
                              ? `${formatRupiah(p.rabNominal)} — File RAB sudah diunggah`
                              : `${formatRupiah(p.rabNominal)} — File RAB belum diunggah`
                          }
                        >
                          {p.hasRab ? (
                            <span
                              aria-label="File RAB sudah diunggah"
                              className="inline-flex items-center justify-center text-emerald-600"
                            >
                              <CheckCircle2 className="size-4 xl:size-[18px]" />
                            </span>
                          ) : (
                            <span
                              aria-label="File RAB belum diunggah"
                              className="inline-flex items-center justify-center text-rose-500"
                            >
                              <XCircle className="size-4 xl:size-[18px]" />
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="hidden max-w-[180px] min-w-[125px] text-xs leading-snug break-words whitespace-normal text-muted-foreground lg:table-cell xl:max-w-[230px] xl:text-sm">
                          {getPerusahaanName(p.perusahaanId)}
                        </TableCell>
                        <TableCell className="hidden max-w-[180px] min-w-[115px] whitespace-normal text-xs lg:table-cell xl:max-w-[220px] xl:text-sm">
                          {p.nomorSpk?.trim() ? (
                            <span className="inline-flex max-w-full items-center rounded-lg bg-emerald-50 px-2 py-1 text-[10.5px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 xl:text-[11px]">
                              <span className="leading-snug break-words">
                                {p.nomorSpk}
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[10.5px] whitespace-nowrap text-muted-foreground xl:text-[11px]">
                              Belum SPK
                            </span>
                          )}
                        </TableCell>
                        <TableCell
                          className="text-right text-xs font-medium whitespace-nowrap tabular-nums xl:text-sm"
                          title={formatRupiah(p.nilaiKontrak)}
                        >
                          {formatRupiahCompact(p.nilaiKontrak)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="space-y-0.5 xl:space-y-1">
                            <p className="text-[11px] text-muted-foreground xl:text-xs">
                              {formatTanggalID(p.masaSelesai)}
                            </p>
                            <DeadlineBadge
                              info={deadline}
                              className="h-4 px-1.5 text-[10px]"
                            />
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <span className="text-xs font-medium tabular-nums xl:text-sm">
                            {formatPersen(p.bobotProgres, 0)}
                          </span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <StatusBadge
                            status={p.status}
                            className="h-5 px-2 text-[11px] xl:h-6 xl:text-xs"
                          />
                        </TableCell>
                        <TableCell className="hidden text-center lg:table-cell">
                          {p.hasBpjsKetenagakerjaan ? (
                            <span
                              aria-label="BPJS Ketenagakerjaan sudah tersedia"
                              title="BPJS Ketenagakerjaan sudah tersedia"
                              className="inline-flex items-center justify-center text-emerald-600 dark:text-emerald-400"
                            >
                              <CheckCircle2 className="size-4 xl:size-[18px]" />
                            </span>
                          ) : (
                            <span
                              aria-label="BPJS Ketenagakerjaan belum tersedia"
                              title="BPJS Ketenagakerjaan belum tersedia"
                              className="inline-flex items-center justify-center text-rose-500"
                            >
                              <XCircle className="size-4 xl:size-[18px]" />
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="hidden text-center lg:table-cell">
                          {p.hasJaminanPelaksanaan ? (
                            <span
                              aria-label="Jaminan Pelaksanaan sudah tersedia"
                              title="Jaminan Pelaksanaan sudah tersedia"
                              className="inline-flex items-center justify-center text-emerald-600 dark:text-emerald-400"
                            >
                              <CheckCircle2 className="size-4 xl:size-[18px]" />
                            </span>
                          ) : (
                            <span
                              aria-label="Jaminan Pelaksanaan belum tersedia"
                              title="Jaminan Pelaksanaan belum tersedia"
                              className="inline-flex items-center justify-center text-rose-500"
                            >
                              <XCircle className="size-4 xl:size-[18px]" />
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="hidden text-center lg:table-cell">
                          {p.hasDokumentasi ? (
                            <span
                              aria-label="Foto Pekerjaan sudah tersedia"
                              title="Foto Pekerjaan sudah tersedia"
                              className="inline-flex items-center justify-center text-emerald-600 dark:text-emerald-400"
                            >
                              <CheckCircle2 className="size-4 xl:size-[18px]" />
                            </span>
                          ) : (
                            <span
                              aria-label="Foto Pekerjaan belum tersedia"
                              title="Foto Pekerjaan belum tersedia"
                              className="inline-flex items-center justify-center text-rose-500"
                            >
                              <XCircle className="size-4 xl:size-[18px]" />
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="hidden text-center lg:table-cell">
                          {p.noSpm?.trim() ? (
                            <span
                              aria-label={`No. SPM: ${p.noSpm}`}
                              title={p.noSpm}
                              className="inline-flex items-center justify-center text-emerald-600 dark:text-emerald-400"
                            >
                              <CheckCircle2 className="size-4 xl:size-[18px]" />
                            </span>
                          ) : (
                            <span
                              aria-label="No. SPM belum diisi"
                              title="No. SPM belum diisi"
                              className="inline-flex items-center justify-center text-rose-500"
                            >
                              <XCircle className="size-4 xl:size-[18px]" />
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="hidden text-center lg:table-cell">
                          {p.hasJaminanPemeliharaan ? (
                            <span
                              aria-label="Jaminan Pemeliharaan sudah tersedia"
                              title="Jaminan Pemeliharaan sudah tersedia"
                              className="inline-flex items-center justify-center text-emerald-600 dark:text-emerald-400"
                            >
                              <CheckCircle2 className="size-4 xl:size-[18px]" />
                            </span>
                          ) : (
                            <span
                              aria-label="Jaminan Pemeliharaan belum tersedia"
                              title="Jaminan Pemeliharaan belum tersedia"
                              className="inline-flex items-center justify-center text-rose-500"
                            >
                              <XCircle className="size-4 xl:size-[18px]" />
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="hidden text-center lg:table-cell">
                          {p.noSp2d?.trim() ? (
                            <span
                              aria-label={`No. SP2D: ${p.noSp2d}`}
                              title={p.noSp2d}
                              className="inline-flex items-center justify-center text-emerald-600 dark:text-emerald-400"
                            >
                              <CheckCircle2 className="size-4 xl:size-[18px]" />
                            </span>
                          ) : (
                            <span
                              aria-label="No. SP2D belum diisi"
                              title="No. SP2D belum diisi"
                              className="inline-flex items-center justify-center text-rose-500"
                            >
                              <XCircle className="size-4 xl:size-[18px]" />
                            </span>
                          )}
                        </TableCell>
                        {kelItems.map((item) => (
                          <TableCell
                            key={item.code}
                            className="hidden text-center lg:table-cell"
                          >
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <span
                                    tabIndex={0}
                                    aria-label={
                                      item.ok
                                        ? `${item.label} sudah diunggah`
                                        : `${item.label} belum diunggah`
                                    }
                                    className={cn(
                                      "inline-flex items-center justify-center rounded-md p-1",
                                      item.ok
                                        ? "text-emerald-600 dark:text-emerald-400"
                                        : "text-rose-500"
                                    )}
                                  >
                                    {item.ok ? (
                                      <CheckCircle2 className="size-4 xl:size-[18px]" />
                                    ) : (
                                      <XCircle className="size-4 xl:size-[18px]" />
                                    )}
                                  </span>
                                }
                              />
                              <TooltipContent
                                side="top"
                                className="text-[11px]"
                              >
                                {item.ok
                                  ? `${item.label} sudah tersedia`
                                  : `${item.label} belum diunggah`}
                              </TooltipContent>
                            </Tooltip>
                          </TableCell>
                        ))}
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </TooltipProvider>
      </Card>

      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground sm:px-3.5 xl:px-4 xl:py-2.5 xl:text-sm">
        <span className="min-w-0 leading-snug">
          Hal {safePage} dari {totalPages}
          {filtered.length > 0 ? ` • ${filtered.length} data` : ""}
        </span>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <Button
            variant="outline"
            size="icon"
            className="size-10 sm:size-8 md:size-7 xl:size-9"
            disabled={safePage <= 1}
            onClick={() => setPage(Math.max(1, safePage - 1))}
            aria-label="Halaman sebelumnya"
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-10 sm:size-8 md:size-7 xl:size-9"
            disabled={safePage >= totalPages}
            onClick={() => setPage(Math.min(totalPages, safePage + 1))}
            aria-label="Halaman berikutnya"
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
