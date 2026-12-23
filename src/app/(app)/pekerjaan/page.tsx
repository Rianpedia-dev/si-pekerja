"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  LayoutGrid,
  MoreHorizontal,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  Table2,
  Trash2,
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AnimatedLoader } from "@/components/ui/animated-loader-1";
import { DeadlineBadge, StatusBadge } from "@/components/shared/badges";
import { PdfPreviewDialog } from "@/components/pekerjaan/pdf-preview-dialog";
import { useAppStore } from "@/components/providers/app-store";
import { computeDeadlineInfo, needsAttention } from "@/lib/deadline";
import { getEffectiveDokumentasi } from "@/lib/diff-pekerjaan";
import {
  DEADLINE_META,
  formatPersen,
  formatRupiah,
  formatRupiahCompact,
  formatTanggalID,
  KATEGORI_META,
  KATEGORI_OPTIONS,
  STATUS_META,
  STATUS_OPTIONS,
} from "@/lib/format";
import type { Pekerjaan, PekerjaanKategori } from "@/types/domain";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type SortKey = "nomer" | "nilai" | "masaSelesai" | "bobot" | "updatedAt";
type KategoriTab = "ALL" | PekerjaanKategori;
type TampilanData = "table" | "card";

function parseKategoriTab(raw: string | null): KategoriTab {
  if (raw === "PENGADAAN_BARANG_JASA" || raw === "REHAB_RENOVASI") {
    return raw;
  }
  return "ALL";
}

function PekerjaanListContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    db,
    currentUser,
    getInstansiName,
    getPerusahaanName,
    canEditPekerjaan,
    deletePekerjaan,
  } = useAppStore();

  const isAdmin = currentUser?.role === "admin";
  const kategoriTab = parseKategoriTab(searchParams.get("kategori"));

  const handleKategoriTabChange = (next: KategoriTab) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "ALL") params.delete("kategori");
    else params.set("kategori", next);
    const qs = params.toString();
    router.replace(qs ? `/pekerjaan?${qs}` : "/pekerjaan", { scroll: false });
    setPage(1);
  };

  const scopedRows = React.useMemo(
    () =>
      db.pekerjaan.filter((p) => {
        if (p.deletedAt) return false;
        if (!isAdmin && currentUser && p.createdBy !== currentUser.id) {
          return false;
        }
        return true;
      }),
    [db.pekerjaan, isAdmin, currentUser]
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

  const [draftTab, setDraftTab] = React.useState<"AKTIF" | "DRAFT">("AKTIF");
  const [search, setSearch] = React.useState("");
  const [instansiFilter, setInstansiFilter] = React.useState("ALL");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [urgensiFilter, setUrgensiFilter] = React.useState(
    searchParams.get("urgensi") ?? "ALL"
  );
  const [kelengkapanFilter, setKelengkapanFilter] = React.useState("ALL");
  const [sortKey, setSortKey] = React.useState<SortKey>("updatedAt");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");
  const [page, setPage] = React.useState(1);
  const [pageSize] = React.useState(10);

  const [openFilterSheet, setOpenFilterSheet] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<Pekerjaan | null>(null);
  const [openPdf, setOpenPdf] = React.useState(false);
  const [tampilan, setTampilan] = React.useState<TampilanData>("table");

  const instansiItems = React.useMemo(
    () => [
      { value: "ALL", label: "Semua" },
      ...db.instansi.map((ins) => ({ value: ins.id, label: ins.nama })),
    ],
    [db.instansi]
  );
  const nonDraftStatusOptions = React.useMemo(
    () => STATUS_OPTIONS.filter((st) => st !== "DRAFT"),
    []
  );
  const statusItems = React.useMemo(
    () => [
      { value: "ALL", label: "Semua" },
      ...nonDraftStatusOptions.map((st) => ({
        value: st,
        label: STATUS_META[st].label,
      })),
    ],
    [nonDraftStatusOptions]
  );

  const nonDraftCount = React.useMemo(
    () => scopedRows.filter((p) => p.status !== "DRAFT").length,
    [scopedRows]
  );
  const draftCount = React.useMemo(
    () => scopedRows.filter((p) => p.status === "DRAFT").length,
    [scopedRows]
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
      { value: "BELUM_RAB", label: "Belum RAB" },
      { value: "BELUM_SPK", label: "Belum SPK" },
      { value: "BELUM_DOK", label: "Belum Dokumentasi" },
    ],
    []
  );

  const handleLampiranClick = React.useCallback(
    (
      e: React.MouseEvent<HTMLAnchorElement>,
      url: string | null | undefined
    ) => {
      if (!url || url.startsWith("#")) {
        e.preventDefault();
        toast.info(
          "Ini file contoh (data demo). Unggah file asli untuk mengunduh."
        );
      }
    },
    []
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedRows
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
        if (
          draftTab === "AKTIF" &&
          statusFilter !== "ALL" &&
          p.status !== statusFilter
        ) {
          return false;
        }
        if (urgensiFilter !== "ALL") {
          const info = computeDeadlineInfo(
            p.masaMulai,
            p.masaSelesai,
            p.status,
            p.bobotProgres,
            db.pengaturan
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
          const hasRab = Boolean(p.rabFileUrl);
          const hasSpk = Boolean(p.nomorSpk?.trim());
          const hasDok = getEffectiveDokumentasi(p).length > 0;
          if (kelengkapanFilter === "LENGKAP" && !(hasRab && hasSpk && hasDok)) {
            return false;
          }
          if (kelengkapanFilter === "BELUM_RAB" && hasRab) return false;
          if (kelengkapanFilter === "BELUM_SPK" && hasSpk) return false;
          if (kelengkapanFilter === "BELUM_DOK" && hasDok) return false;
        }
        if (q) {
          const hay = [
            p.nomer,
            p.namaPekerjaan,
            p.nomorSpk ?? "",
            p.jaminanPelaksanaanFileName ?? "",
            p.jaminanPemeliharaanFileName ?? "",
            p.bpjsFileName ?? "",
            p.noSpm ?? "",
            p.noSp2d ?? "",
            p.bpjsKetenagakerjaanFileName ?? "",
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
        else cmp = a.updatedAt.localeCompare(b.updatedAt);
        return sortDir === "asc" ? cmp : -cmp;
      });
  }, [
    scopedRows,
    db.pengaturan,
    kategoriTab,
    draftTab,
    search,
    instansiFilter,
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

  const filterSummary =
    [
      draftTab === "DRAFT" ? "Draft" : null,
      kategoriTab !== "ALL" ? KATEGORI_META[kategoriTab].label : null,
      search ? `"${search}"` : null,
      instansiFilter !== "ALL" ? getInstansiName(instansiFilter) : null,
      draftTab === "AKTIF" && statusFilter !== "ALL"
        ? STATUS_META[statusFilter as keyof typeof STATUS_META].label
        : null,
      urgensiFilter !== "ALL" ? `Masa: ${urgensiFilter}` : null,
      kelengkapanFilter !== "ALL"
        ? `Kelengkapan: ${
            kelengkapanItems.find((k) => k.value === kelengkapanFilter)?.label ??
            kelengkapanFilter
          }`
        : null,
    ]
      .filter(Boolean)
      .join(" • ") || "Semua Data";

  const exportQuery = React.useMemo(() => {
    const params = new URLSearchParams();
    if (kategoriTab !== "ALL") params.set("kategori", kategoriTab);
    if (search.trim()) params.set("search", search.trim());
    if (instansiFilter !== "ALL") params.set("instansiId", instansiFilter);
    if (draftTab === "DRAFT") params.set("status", "DRAFT");
    else if (statusFilter !== "ALL") params.set("status", statusFilter);
    if (urgensiFilter !== "ALL") params.set("urgensi", urgensiFilter);
    params.set("filterSummary", filterSummary);
    return params.toString();
  }, [
    kategoriTab,
    draftTab,
    search,
    instansiFilter,
    statusFilter,
    urgensiFilter,
    filterSummary,
  ]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const resetFilters = () => {
    setSearch("");
    setInstansiFilter("ALL");
    setStatusFilter("ALL");
    setUrgensiFilter("ALL");
    setKelengkapanFilter("ALL");
    if (kategoriTab !== "ALL") handleKategoriTabChange("ALL");
    setPage(1);
  };

  const activeDropdownFilters =
    (kategoriTab !== "ALL" ? 1 : 0) +
    (instansiFilter !== "ALL" ? 1 : 0) +
    (draftTab === "AKTIF" && statusFilter !== "ALL" ? 1 : 0) +
    (urgensiFilter !== "ALL" ? 1 : 0) +
    (kelengkapanFilter !== "ALL" ? 1 : 0);

  const hasFilter = Boolean(search) || activeDropdownFilters > 0;

  const pendingPengajuanByPekerjaanId = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const item of db.pengajuan ?? []) {
      if (item.status === "MENUNGGU") {
        map.set(item.pekerjaanId, item.id);
      }
    }
    return map;
  }, [db.pengajuan]);

  const renderRowMenu = (p: Pekerjaan, editable: boolean) => {
    const isOperatorOwner =
      currentUser?.role === "operator" && currentUser.id === p.createdBy;
    const pendingPengajuanId = pendingPengajuanByPekerjaanId.get(p.id);

    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon-sm" className="size-8 md:size-7">
              <MoreHorizontal className="size-4" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem render={<Link href={`/pekerjaan/${p.id}`} />}>
            <Eye className="size-3.5" />
            <span>Detail</span>
          </DropdownMenuItem>
          {editable && (
            <DropdownMenuItem render={<Link href={`/pekerjaan/${p.id}/edit`} />}>
              <Pencil className="size-3.5" />
              <span>Edit</span>
            </DropdownMenuItem>
          )}
          {isOperatorOwner && !pendingPengajuanId && (
            <DropdownMenuItem
              render={<Link href={`/pekerjaan/${p.id}/ajukan`} />}
            >
              <Send className="size-3.5" />
              <span>Ajukan Perubahan</span>
            </DropdownMenuItem>
          )}
          {isOperatorOwner && pendingPengajuanId && (
            <DropdownMenuItem
              render={<Link href={`/pengajuan/${pendingPengajuanId}`} />}
            >
              <Clock className="size-3.5" />
              <span>Lihat Pengajuan</span>
            </DropdownMenuItem>
          )}
          {isAdmin && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setDeleteTarget(p)}
              >
                <Trash2 className="size-3.5" />
                <span>Hapus</span>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const tambahHref =
    kategoriTab === "ALL"
      ? "/pekerjaan/baru"
      : `/pekerjaan/baru?kategori=${kategoriTab}`;

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* Tab pemisah Pekerjaan vs Draft */}
      <Tabs
        value={draftTab}
        onValueChange={(value) => {
          setDraftTab((value ?? "AKTIF") as "AKTIF" | "DRAFT");
          setStatusFilter("ALL");
          setPage(1);
        }}
      >
        <TabsList className="h-9">
          <TabsTrigger value="AKTIF" className="h-7 gap-1.5 px-3 text-xs">
            <span>Pekerjaan</span>
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
              {nonDraftCount}
            </span>
          </TabsTrigger>
          <TabsTrigger value="DRAFT" className="h-7 gap-1.5 px-3 text-xs">
            <span>Draft</span>
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
              {draftCount}
            </span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Toolbar responsif */}
      <div className="flex flex-wrap items-center justify-between gap-2 md:flex-col md:items-stretch md:gap-2.5 xl:flex-row xl:items-end xl:justify-between">
        <div className="contents md:flex md:flex-wrap md:items-end md:gap-2">
          {/* Search input */}
          <div className="order-1 flex w-full flex-col gap-1 md:order-none md:w-56 xl:w-60">
            <span className="hidden md:block text-[11px] font-medium text-muted-foreground">
              Pencarian
            </span>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Cari no, SPK, pekerjaan, instansi…"
                className="pl-8 h-9 md:h-8 text-sm md:text-xs bg-card"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>

          {/* Mobile Filter Sheet Trigger (< md) */}
          <Sheet open={openFilterSheet} onOpenChange={setOpenFilterSheet}>
            <SheetTrigger
              render={
                <Button
                  variant="outline"
                  className="order-2 relative h-9 px-3 text-xs md:hidden"
                >
                  <SlidersHorizontal className="size-3.5 mr-1.5" />
                  Filter
                  {activeDropdownFilters > 0 && (
                    <span className="ml-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                      {activeDropdownFilters}
                    </span>
                  )}
                </Button>
              }
            />
            <SheetContent side="bottom" className="rounded-t-2xl">
              <SheetHeader>
                <SheetTitle className="text-base">Filter Pekerjaan</SheetTitle>
                <SheetDescription className="text-xs">
                  Saring daftar berdasarkan instansi, status, dan batas masa.
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-3 px-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">Bagian</Label>
                  <Select
                    items={kategoriItems}
                    value={kategoriTab}
                    onValueChange={(v) =>
                      handleKategoriTabChange((v ?? "ALL") as KategoriTab)
                    }
                  >
                    <SelectTrigger className="h-10 w-full text-sm">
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
                    <SelectTrigger className="h-10 w-full text-sm">
                      <SelectValue placeholder="Instansi" />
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

                {draftTab === "AKTIF" && (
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
                      <SelectTrigger className="h-10 w-full text-sm">
                        <SelectValue placeholder="Status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">Semua</SelectItem>
                        {nonDraftStatusOptions.map((st) => (
                          <SelectItem key={st} value={st}>
                            {STATUS_META[st].label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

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
                    <SelectTrigger className="h-10 w-full text-sm">
                      <SelectValue placeholder="Masa" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Semua</SelectItem>
                      <SelectItem value="PERHATIAN">Perlu Perhatian</SelectItem>
                      <SelectItem value="OVERDUE">Terlambat</SelectItem>
                      <SelectItem value="KRITIS">Kritis (H-3)</SelectItem>
                      <SelectItem value="H7">Mendekati (H-7)</SelectItem>
                      <SelectItem value="AMAN">Aman</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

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
                    <SelectTrigger className="h-10 w-full text-sm">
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
          <div className="hidden md:flex md:flex-wrap md:items-end md:gap-2">
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-muted-foreground">
                Bagian
              </span>
              <Select
                items={kategoriItems}
                value={kategoriTab}
                onValueChange={(v) =>
                  handleKategoriTabChange((v ?? "ALL") as KategoriTab)
                }
              >
                <SelectTrigger className="h-8 w-[145px] text-xs bg-card">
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

            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-muted-foreground">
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
                <SelectTrigger className="h-8 w-[190px] xl:w-[210px] text-xs bg-card">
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

            {draftTab === "AKTIF" && (
              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-muted-foreground">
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
                  <SelectTrigger className="h-8 w-[140px] text-xs bg-card">
                    <SelectValue placeholder="Pilih status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Semua</SelectItem>
                    {nonDraftStatusOptions.map((st) => (
                      <SelectItem key={st} value={st}>
                        {STATUS_META[st].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-muted-foreground">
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
                <SelectTrigger className="h-8 w-[150px] text-xs bg-card">
                  <SelectValue placeholder="Pilih masa" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua</SelectItem>
                  <SelectItem value="PERHATIAN">Perlu Perhatian</SelectItem>
                  <SelectItem value="OVERDUE">Terlambat</SelectItem>
                  <SelectItem value="KRITIS">Kritis (H-3)</SelectItem>
                  <SelectItem value="H7">Mendekati (H-7)</SelectItem>
                  <SelectItem value="AMAN">Aman</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-muted-foreground">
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
                <SelectTrigger className="h-8 w-[155px] text-xs bg-card">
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

            {hasFilter && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-xs"
                onClick={resetFilters}
              >
                <RotateCcw className="size-3 mr-1" />
                Reset
              </Button>
            )}
          </div>
        </div>

        {/* Tombol Export & Tambah */}
        <div className="order-3 flex items-center justify-end gap-2 md:order-none">
          {isAdmin && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="outline"
                    className="h-9 md:h-8 px-3 text-xs"
                    disabled={filtered.length === 0}
                  >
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

          <Button
            className="h-9 md:h-8 px-3 text-xs"
            render={<Link href={tambahHref} />}
          >
            <Plus className="size-3.5 mr-1" />
            Tambah
          </Button>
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

      {/* TAMPILAN MOBILE (< md): Card List Bersih */}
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
              db.pengaturan
            );
            const cardBorder =
              db.pengaturan.highlightBarisKritis &&
              DEADLINE_META[deadline.level].rowClass
                ? DEADLINE_META[deadline.level].borderClass
                : "";
            const editable = canEditPekerjaan();

            return (
              <Card key={p.id} className={cn("p-3.5 space-y-2.5", cardBorder)}>
                {/* Baris 1: Nomer + Status + Menu */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <Link
                      href={`/pekerjaan/${p.id}`}
                      className="font-mono text-xs font-semibold text-primary hover:underline break-all"
                    >
                      {p.nomer}
                    </Link>
                    <StatusBadge
                      status={p.status}
                      className="h-5 px-1.5 text-[10px]"
                    />
                  </div>
                  {renderRowMenu(p, editable)}
                </div>

                {/* Baris 2: Nama Pekerjaan + Instansi/Perusahaan (tanpa gambar) */}
                <Link
                  href={`/pekerjaan/${p.id}`}
                  className="block space-y-1.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <p className="text-sm font-semibold leading-snug text-foreground break-words">
                    {p.namaPekerjaan}
                  </p>
                  <div className="grid grid-cols-[62px_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-[11px] leading-snug">
                    <span className="text-muted-foreground">Instansi</span>
                    <span className="break-words text-foreground/80">
                      {getInstansiName(p.instansiId)}
                    </span>
                    <span className="text-muted-foreground">Perusahaan</span>
                    <span className="break-words text-foreground/80">
                      {getPerusahaanName(p.perusahaanId)}
                    </span>
                  </div>
                </Link>

                {/* Baris 4: Progress Bobot */}
                <div className="flex items-center gap-2.5">
                  <Progress value={p.bobotProgres} className="h-2 flex-1" />
                  <span className="text-xs font-semibold tabular-nums text-foreground">
                    {formatPersen(p.bobotProgres, 0)}
                  </span>
                </div>

                {/* Baris 4: Detail lengkap RAB, No. SPK, Dokumentasi, Masa */}
                <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 rounded-lg border border-border/60 bg-muted/30 p-2.5 text-[11px]">
                  <div className="min-w-0 space-y-1">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      RAB
                    </p>
                    {p.rabFileUrl ? (
                      <a
                        href={p.rabFileUrl}
                        download={p.rabFileName ?? undefined}
                        target={
                          p.rabFileUrl.startsWith("#") ? undefined : "_blank"
                        }
                        rel="noreferrer"
                        onClick={(e) => handleLampiranClick(e, p.rabFileUrl)}
                        aria-label={`File RAB sudah diunggah: ${formatRupiah(p.rabNominal)}`}
                        title={`File RAB sudah diunggah${p.rabFileName ? `: ${p.rabFileName}` : ""}`}
                        className="inline-flex max-w-full items-start gap-1 font-medium text-emerald-700 hover:underline dark:text-emerald-300"
                      >
                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
                        <span className="break-words leading-snug">
                          {formatRupiah(p.rabNominal)}
                        </span>
                      </a>
                    ) : (
                      <span
                        aria-label={`File RAB belum diunggah: ${formatRupiah(p.rabNominal)}`}
                        title="File RAB belum diunggah"
                        className="inline-flex max-w-full items-start gap-1 font-medium text-rose-600 dark:text-rose-400"
                      >
                        <XCircle className="mt-0.5 size-3.5 shrink-0" />
                        <span className="break-words leading-snug">
                          {formatRupiah(p.rabNominal)}
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      No. SPK
                    </p>
                    {p.nomorSpk?.trim() ? (
                      <span className="inline-flex max-w-full items-center rounded-md bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <span className="break-words leading-snug">
                          {p.nomorSpk}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
                        Belum SPK
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      Dokumentasi
                    </p>
                    {(() => {
                      const dokItems = getEffectiveDokumentasi(p);
                      if (dokItems.length === 0) {
                        return (
                          <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
                            Belum
                          </span>
                        );
                      }
                      if (dokItems.length === 1) {
                        const dok = dokItems[0];
                        return (
                          <a
                            href={dok.fileUrl}
                            download={dok.fileName}
                            target={
                              dok.fileUrl.startsWith("#") ? undefined : "_blank"
                            }
                            rel="noreferrer"
                            onClick={(e) => handleLampiranClick(e, dok.fileUrl)}
                            title={dok.fileName}
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                          >
                            <CheckCircle2 className="size-3.5 shrink-0" />
                            <span>Lengkap</span>
                          </a>
                        );
                      }
                      return (
                        <Link
                          href={`/pekerjaan/${p.id}`}
                          title={`${dokItems.length} file dokumentasi`}
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                        >
                          <CheckCircle2 className="size-3.5 shrink-0" />
                          <span>Lengkap ({dokItems.length})</span>
                        </Link>
                      );
                    })()}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      Masa Selesai
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-muted-foreground">
                        {formatTanggalID(p.masaSelesai)}
                      </span>
                      <DeadlineBadge
                        info={deadline}
                        className="h-5 px-1.5 text-[10px]"
                      />
                    </div>
                  </div>
                </div>

                {/* Baris 5: Jaminan, BPJS & Administrasi */}
                {(p.jaminanPelaksanaanFileUrl ||
                  p.jaminanPemeliharaanFileUrl ||
                  p.bpjsFileUrl ||
                  p.noSpm?.trim() ||
                  p.noSp2d?.trim() ||
                  p.bpjsKetenagakerjaanFileUrl) && (
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-border/60 pt-2 text-[11px]">
                    {[
                      {
                        label: "Jaminan Pelaksanaan",
                        name: p.jaminanPelaksanaanFileName,
                        url: p.jaminanPelaksanaanFileUrl,
                      },
                      {
                        label: "Jaminan Pemeliharaan",
                        name: p.jaminanPemeliharaanFileName,
                        url: p.jaminanPemeliharaanFileUrl,
                      },
                      {
                        label: "BPJS",
                        name: p.bpjsFileName,
                        url: p.bpjsFileUrl,
                      },
                      {
                        label: "BPJS Ketenagakerjaan",
                        name: p.bpjsKetenagakerjaanFileName,
                        url: p.bpjsKetenagakerjaanFileUrl,
                      },
                    ].map((doc) => (
                      <div key={doc.label} className="min-w-0 space-y-0.5">
                        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                          {doc.label}
                        </p>
                        {doc.url ? (
                          <a
                            href={doc.url}
                            download={doc.name ?? undefined}
                            target={doc.url.startsWith("#") ? undefined : "_blank"}
                            rel="noreferrer"
                            onClick={(e) => handleLampiranClick(e, doc.url)}
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          >
                            <CheckCircle2 className="size-3 shrink-0" />
                            <span>Lengkap</span>
                          </a>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
                            Belum
                          </span>
                        )}
                      </div>
                    ))}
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
                )}

                {/* Baris 6: Nilai Kontrak */}
                <div className="flex items-center justify-between gap-2 border-t border-border pt-2 text-xs">
                  <span className="text-[11px] text-muted-foreground">
                    Nilai Kontrak
                  </span>
                  <span
                    className="font-semibold tabular-nums text-foreground"
                    title={formatRupiah(p.nilaiKontrak)}
                  >
                    {formatRupiahCompact(p.nilaiKontrak)}
                  </span>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* TAMPILAN TABEL: Mobile (sesuai pilihan) & iPad/Desktop (md+) */}
      <Card
        className={cn(
          "min-w-0 max-w-full overflow-hidden",
          tampilan === "table" ? "block" : "hidden md:block"
        )}
      >
        <div className="overflow-x-auto">
          <Table
            aria-label="Data pekerjaan"
            className="min-w-[1200px] [&_th:not(:last-child)]:border-r [&_td:not(:last-child)]:border-r [&_th]:border-border/70 [&_td]:border-border/70"
          >
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-[112px]">
                  <button
                    type="button"
                    onClick={() => toggleSort("nomer")}
                    className="inline-flex items-center gap-1 font-medium"
                  >
                    No
                    <ArrowUpDown className="size-3" />
                  </button>
                </TableHead>
                <TableHead className="min-w-[175px]">Pekerjaan</TableHead>
                <TableHead className="min-w-[140px]">
                  Instansi
                </TableHead>
                <TableHead className="w-[64px] text-center">
                  Gambar
                </TableHead>
                <TableHead className="text-center w-[64px]">
                  RAB
                </TableHead>
                <TableHead className="min-w-[140px]">
                  Perusahaan
                </TableHead>
                <TableHead className="min-w-[125px]">
                  No. SPK
                </TableHead>
                <TableHead className="text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort("nilai")}
                    className="inline-flex items-center gap-1 font-medium ml-auto"
                  >
                    Nilai
                    <ArrowUpDown className="size-3" />
                  </button>
                </TableHead>
                <TableHead className="min-w-[120px]">
                  <button
                    type="button"
                    onClick={() => toggleSort("masaSelesai")}
                    className="inline-flex items-center gap-1 font-medium"
                  >
                    Masa
                    <ArrowUpDown className="size-3" />
                  </button>
                </TableHead>
                <TableHead className="w-[76px]">
                  <button
                    type="button"
                    onClick={() => toggleSort("bobot")}
                    className="inline-flex items-center gap-1 font-medium"
                  >
                    Bobot
                    <ArrowUpDown className="size-3" />
                  </button>
                </TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-center min-w-[95px]">
                  Jaminan Pelaksanaan
                </TableHead>
                <TableHead className="text-center min-w-[95px]">
                  Jaminan Pemeliharaan
                </TableHead>
                <TableHead className="text-center w-[64px]">BPJS</TableHead>
                <TableHead className="text-center w-[88px]">
                  Dokumentasi
                </TableHead>
                <TableHead className="text-center w-[76px]">No. SPM</TableHead>
                <TableHead className="text-center w-[76px]">No. SP2D</TableHead>
                <TableHead className="text-center min-w-[95px]">
                  BPJS Ketenagakerjaan
                </TableHead>
                <TableHead className="w-[44px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={19}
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
                    db.pengaturan
                  );
                  const rowHighlight = db.pengaturan.highlightBarisKritis
                    ? DEADLINE_META[deadline.level].rowClass
                    : "";
                  const editable = canEditPekerjaan();

                  return (
                    <TableRow
                      key={p.id}
                      className={cn("transition-colors", rowHighlight)}
                    >
                      <TableCell className="max-w-[135px] font-mono text-xs whitespace-normal break-words leading-snug">
                        <Link
                          href={`/pekerjaan/${p.id}`}
                          className="text-primary hover:underline"
                        >
                          {p.nomer}
                        </Link>
                      </TableCell>
                      <TableCell className="min-w-[175px] max-w-[240px] whitespace-normal">
                        <Link
                          href={`/pekerjaan/${p.id}`}
                          className="block text-xs font-medium leading-snug text-foreground hover:text-primary break-words"
                        >
                          {p.namaPekerjaan}
                        </Link>
                      </TableCell>
                      <TableCell className="min-w-[150px] max-w-[200px] whitespace-normal text-xs leading-snug text-muted-foreground break-words">
                        {getInstansiName(p.instansiId)}
                      </TableCell>
                      <TableCell className="text-center">
                        {p.gambar.length > 0 ? (
                          <span
                            aria-label="Gambar sudah tersedia"
                            title="Gambar sudah tersedia"
                            className="inline-flex items-center justify-center text-emerald-600"
                          >
                            <CheckCircle2 className="size-4" />
                          </span>
                        ) : (
                          <span
                            aria-label="Gambar belum tersedia"
                            title="Gambar belum tersedia"
                            className="inline-flex items-center justify-center text-rose-500"
                          >
                            <XCircle className="size-4" />
                          </span>
                        )}
                      </TableCell>
                      <TableCell
                        className="text-center"
                        title={
                          p.rabFileUrl
                            ? `${formatRupiah(p.rabNominal)} — File RAB terunggah${p.rabFileName ? ` (${p.rabFileName})` : ""}`
                            : `${formatRupiah(p.rabNominal)} — File RAB belum diunggah`
                        }
                      >
                        {p.rabFileUrl ? (
                          <a
                            href={p.rabFileUrl}
                            download={p.rabFileName ?? undefined}
                            target={p.rabFileUrl.startsWith("#") ? undefined : "_blank"}
                            rel="noreferrer"
                            onClick={(e) => handleLampiranClick(e, p.rabFileUrl)}
                            aria-label="File RAB sudah diunggah"
                            title={`File RAB sudah diunggah${p.rabFileName ? `: ${p.rabFileName}` : ""}`}
                            className="inline-flex items-center justify-center text-emerald-600 hover:text-emerald-700"
                          >
                            <CheckCircle2 className="size-4" />
                          </a>
                        ) : (
                          <span
                            aria-label="File RAB belum diunggah"
                            title="File RAB belum diunggah"
                            className="inline-flex items-center justify-center text-rose-500"
                          >
                            <XCircle className="size-4" />
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="min-w-[145px] max-w-[200px] whitespace-normal text-xs leading-snug text-muted-foreground break-words">
                        {getPerusahaanName(p.perusahaanId)}
                      </TableCell>
                      <TableCell className="min-w-[140px] max-w-[190px] whitespace-normal text-xs">
                        {p.nomorSpk?.trim() ? (
                          <span className="inline-flex max-w-full items-center rounded-lg bg-emerald-50 px-2 py-1 text-[10.5px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <span className="break-words leading-snug">
                              {p.nomorSpk}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[10.5px] text-muted-foreground whitespace-nowrap">
                            Belum SPK
                          </span>
                        )}
                      </TableCell>
                      <TableCell
                        className="text-right text-xs font-medium tabular-nums whitespace-nowrap"
                        title={formatRupiah(p.nilaiKontrak)}
                      >
                        {formatRupiahCompact(p.nilaiKontrak)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <div className="space-y-0.5">
                          <p className="text-[11px] text-muted-foreground">
                            {formatTanggalID(p.masaSelesai)}
                          </p>
                          <DeadlineBadge
                            info={deadline}
                            className="h-4 px-1.5 text-[10px]"
                          />
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs font-medium tabular-nums">
                          {formatPersen(p.bobotProgres, 0)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={p.status}
                          className="h-5 px-2 text-[11px]"
                        />
                      </TableCell>
                      <TableCell className="text-center">
                        {p.jaminanPelaksanaanFileUrl ? (
                          <a
                            href={p.jaminanPelaksanaanFileUrl}
                            download={p.jaminanPelaksanaanFileName ?? undefined}
                            target={
                              p.jaminanPelaksanaanFileUrl.startsWith("#")
                                ? undefined
                                : "_blank"
                            }
                            rel="noreferrer"
                            onClick={(e) =>
                              handleLampiranClick(
                                e,
                                p.jaminanPelaksanaanFileUrl
                              )
                            }
                            aria-label="Jaminan Pelaksanaan sudah diunggah"
                            title={
                              p.jaminanPelaksanaanFileName ??
                              "Unduh Jaminan Pelaksanaan"
                            }
                            className="inline-flex items-center justify-center rounded-md p-1 text-emerald-600 transition-colors hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/60"
                          >
                            <CheckCircle2 className="size-4" />
                          </a>
                        ) : (
                          <span
                            aria-label="Jaminan Pelaksanaan belum diunggah"
                            title="Jaminan Pelaksanaan belum diunggah"
                            className="inline-flex items-center justify-center text-rose-500"
                          >
                            <XCircle className="size-4" />
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {p.jaminanPemeliharaanFileUrl ? (
                          <a
                            href={p.jaminanPemeliharaanFileUrl}
                            download={
                              p.jaminanPemeliharaanFileName ?? undefined
                            }
                            target={
                              p.jaminanPemeliharaanFileUrl.startsWith("#")
                                ? undefined
                                : "_blank"
                            }
                            rel="noreferrer"
                            onClick={(e) =>
                              handleLampiranClick(
                                e,
                                p.jaminanPemeliharaanFileUrl
                              )
                            }
                            aria-label="Jaminan Pemeliharaan sudah diunggah"
                            title={
                              p.jaminanPemeliharaanFileName ??
                              "Unduh Jaminan Pemeliharaan"
                            }
                            className="inline-flex items-center justify-center rounded-md p-1 text-emerald-600 transition-colors hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/60"
                          >
                            <CheckCircle2 className="size-4" />
                          </a>
                        ) : (
                          <span
                            aria-label="Jaminan Pemeliharaan belum diunggah"
                            title="Jaminan Pemeliharaan belum diunggah"
                            className="inline-flex items-center justify-center text-rose-500"
                          >
                            <XCircle className="size-4" />
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {p.bpjsFileUrl ? (
                          <a
                            href={p.bpjsFileUrl}
                            download={p.bpjsFileName ?? undefined}
                            target={
                              p.bpjsFileUrl.startsWith("#")
                                ? undefined
                                : "_blank"
                            }
                            rel="noreferrer"
                            onClick={(e) => handleLampiranClick(e, p.bpjsFileUrl)}
                            aria-label="BPJS sudah diunggah"
                            title={p.bpjsFileName ?? "Unduh BPJS"}
                            className="inline-flex items-center justify-center rounded-md p-1 text-emerald-600 transition-colors hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/60"
                          >
                            <CheckCircle2 className="size-4" />
                          </a>
                        ) : (
                          <span
                            aria-label="BPJS belum diunggah"
                            title="BPJS belum diunggah"
                            className="inline-flex items-center justify-center text-rose-500"
                          >
                            <XCircle className="size-4" />
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {(() => {
                          const dokItems = getEffectiveDokumentasi(p);
                          if (dokItems.length === 0) {
                            return (
                              <span
                                aria-label="Dokumentasi belum diunggah"
                                title="Dokumentasi belum diunggah"
                                className="inline-flex items-center justify-center text-rose-500"
                              >
                                <XCircle className="size-4" />
                              </span>
                            );
                          }
                          if (dokItems.length === 1) {
                            const dok = dokItems[0];
                            return (
                              <a
                                href={dok.fileUrl}
                                download={dok.fileName}
                                target={
                                  dok.fileUrl.startsWith("#")
                                    ? undefined
                                    : "_blank"
                                }
                                rel="noreferrer"
                                onClick={(e) =>
                                  handleLampiranClick(e, dok.fileUrl)
                                }
                                aria-label={`Dokumentasi sudah diunggah: ${dok.fileName}`}
                                title={dok.fileName}
                                className="inline-flex items-center justify-center rounded-md p-1 text-emerald-600 transition-colors hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/60"
                              >
                                <CheckCircle2 className="size-4" />
                              </a>
                            );
                          }
                          return (
                            <Link
                              href={`/pekerjaan/${p.id}`}
                              aria-label={`${dokItems.length} file dokumentasi tersedia`}
                              title={`${dokItems.length} file dokumentasi`}
                              className="inline-flex items-center justify-center rounded-md p-1 text-emerald-600 transition-colors hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/60"
                            >
                              <CheckCircle2 className="size-4" />
                            </Link>
                          );
                        })()}
                      </TableCell>
                      <TableCell className="text-center">
                        {p.noSpm?.trim() ? (
                          <span
                            aria-label={`No. SPM: ${p.noSpm}`}
                            title={p.noSpm}
                            className="inline-flex items-center justify-center text-emerald-600 dark:text-emerald-400"
                          >
                            <CheckCircle2 className="size-4" />
                          </span>
                        ) : (
                          <span
                            aria-label="No. SPM belum diisi"
                            title="No. SPM belum diisi"
                            className="inline-flex items-center justify-center text-rose-500"
                          >
                            <XCircle className="size-4" />
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {p.noSp2d?.trim() ? (
                          <span
                            aria-label={`No. SP2D: ${p.noSp2d}`}
                            title={p.noSp2d}
                            className="inline-flex items-center justify-center text-emerald-600 dark:text-emerald-400"
                          >
                            <CheckCircle2 className="size-4" />
                          </span>
                        ) : (
                          <span
                            aria-label="No. SP2D belum diisi"
                            title="No. SP2D belum diisi"
                            className="inline-flex items-center justify-center text-rose-500"
                          >
                            <XCircle className="size-4" />
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {p.bpjsKetenagakerjaanFileUrl ? (
                          <a
                            href={p.bpjsKetenagakerjaanFileUrl}
                            download={
                              p.bpjsKetenagakerjaanFileName ?? undefined
                            }
                            target={
                              p.bpjsKetenagakerjaanFileUrl.startsWith("#")
                                ? undefined
                                : "_blank"
                            }
                            rel="noreferrer"
                            onClick={(e) =>
                              handleLampiranClick(
                                e,
                                p.bpjsKetenagakerjaanFileUrl
                              )
                            }
                            aria-label="BPJS Ketenagakerjaan sudah diunggah"
                            title={
                              p.bpjsKetenagakerjaanFileName ??
                              "Unduh BPJS Ketenagakerjaan"
                            }
                            className="inline-flex items-center justify-center rounded-md p-1 text-emerald-600 transition-colors hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/60"
                          >
                            <CheckCircle2 className="size-4" />
                          </a>
                        ) : (
                          <span
                            aria-label="BPJS Ketenagakerjaan belum diunggah"
                            title="BPJS Ketenagakerjaan belum diunggah"
                            className="inline-flex items-center justify-center text-rose-500"
                          >
                            <XCircle className="size-4" />
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {renderRowMenu(p, editable)}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Pagination (Mobile & Desktop) */}
      <div className="flex items-center justify-between rounded-lg border border-border bg-card px-3.5 py-2 text-xs text-muted-foreground">
        <span>
          Hal {safePage} dari {totalPages}
        </span>
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="icon"
            className="size-9 md:size-7"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-9 md:size-7"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus pekerjaan?</AlertDialogTitle>
            <AlertDialogDescription>
              Data <strong>{deleteTarget?.nomer}</strong> akan dihapus dari
              daftar aktif.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={async () => {
                if (!deleteTarget) return;
                const res = await deletePekerjaan(deleteTarget.id);
                if (!res.ok) {
                  toast.error(res.error ?? "Gagal menghapus data.");
                  return;
                }
                toast.success(`Data "${deleteTarget.nomer}" dihapus.`);
                setDeleteTarget(null);
              }}
            >
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <PdfPreviewDialog
        open={openPdf}
        onOpenChange={setOpenPdf}
        rows={filtered}
        filterSummary={filterSummary}
        exportQuery={exportQuery}
      />
    </div>
  );
}

export default function PekerjaanPage() {
  return (
    <React.Suspense fallback={<AnimatedLoader fullScreen={false} />}>
      <PekerjaanListContent />
    </React.Suspense>
  );
}
