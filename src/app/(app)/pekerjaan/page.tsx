"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileSpreadsheet,
  MoreHorizontal,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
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
import {
  DEADLINE_META,
  formatPersen,
  formatRupiah,
  formatRupiahCompact,
  formatTanggalID,
  STATUS_META,
  STATUS_OPTIONS,
} from "@/lib/format";
import type { Pekerjaan } from "@/types/domain";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type SortKey = "nomer" | "nilai" | "masaSelesai" | "bobot" | "updatedAt";

function PekerjaanListContent() {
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

  const [search, setSearch] = React.useState("");
  const [instansiFilter, setInstansiFilter] = React.useState("ALL");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [urgensiFilter, setUrgensiFilter] = React.useState(
    searchParams.get("urgensi") ?? "ALL"
  );
  const [sortKey, setSortKey] = React.useState<SortKey>("updatedAt");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");
  const [page, setPage] = React.useState(1);
  const [pageSize] = React.useState(10);

  const [openFilterSheet, setOpenFilterSheet] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<Pekerjaan | null>(null);
  const [openPdf, setOpenPdf] = React.useState(false);

  const instansiItems = React.useMemo(
    () => [
      { value: "ALL", label: "Instansi" },
      ...db.instansi.map((ins) => ({ value: ins.id, label: ins.nama })),
    ],
    [db.instansi]
  );
  const statusItems = React.useMemo(
    () => [
      { value: "ALL", label: "Status" },
      ...STATUS_OPTIONS.map((st) => ({
        value: st,
        label: STATUS_META[st].label,
      })),
    ],
    []
  );
  const urgensiItems = React.useMemo(
    () => [
      { value: "ALL", label: "Masa" },
      { value: "PERHATIAN", label: "Perlu Perhatian" },
      { value: "OVERDUE", label: "Terlambat" },
      { value: "KRITIS", label: "Kritis (H-3)" },
      { value: "H7", label: "Mendekati (H-7)" },
      { value: "AMAN", label: "Aman" },
    ],
    []
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.pekerjaan
      .filter((p) => {
        if (p.deletedAt) return false;
        if (!isAdmin && currentUser && p.createdBy !== currentUser.id) {
          return false;
        }
        if (instansiFilter !== "ALL" && p.instansiId !== instansiFilter) {
          return false;
        }
        if (statusFilter !== "ALL" && p.status !== statusFilter) {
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
        if (q) {
          const hay = [
            p.nomer,
            p.namaPekerjaan,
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
    db.pekerjaan,
    db.pengaturan,
    isAdmin,
    currentUser,
    search,
    instansiFilter,
    statusFilter,
    urgensiFilter,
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

  const summary = React.useMemo(() => {
    const rab = filtered.reduce((s, r) => s + r.rabNominal, 0);
    const nilai = filtered.reduce((s, r) => s + r.nilaiKontrak, 0);
    const avg =
      filtered.length > 0
        ? filtered.reduce((s, r) => s + r.bobotProgres, 0) / filtered.length
        : 0;
    return { rab, nilai, avg };
  }, [filtered]);

  const filterSummary =
    [
      search ? `"${search}"` : null,
      instansiFilter !== "ALL" ? getInstansiName(instansiFilter) : null,
      statusFilter !== "ALL"
        ? STATUS_META[statusFilter as keyof typeof STATUS_META].label
        : null,
      urgensiFilter !== "ALL" ? `Masa: ${urgensiFilter}` : null,
    ]
      .filter(Boolean)
      .join(" • ") || "Semua Data";

  const exportQuery = React.useMemo(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (instansiFilter !== "ALL") params.set("instansiId", instansiFilter);
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    if (urgensiFilter !== "ALL") params.set("urgensi", urgensiFilter);
    params.set("filterSummary", filterSummary);
    return params.toString();
  }, [search, instansiFilter, statusFilter, urgensiFilter, filterSummary]);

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
    setPage(1);
  };

  const activeDropdownFilters =
    (instansiFilter !== "ALL" ? 1 : 0) +
    (statusFilter !== "ALL" ? 1 : 0) +
    (urgensiFilter !== "ALL" ? 1 : 0);

  const hasFilter = Boolean(search) || activeDropdownFilters > 0;

  const renderRowMenu = (p: Pekerjaan, editable: boolean) => (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="icon-sm" className="size-8 md:size-7">
            <MoreHorizontal className="size-4" />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-36">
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

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* Toolbar responsif */}
      <div className="flex flex-wrap items-center justify-between gap-2 md:flex-col md:items-stretch md:gap-2.5 lg:flex-row lg:items-end lg:justify-between">
        <div className="contents md:flex md:flex-wrap md:items-end md:gap-2">
          {/* Search input */}
          <div className="order-1 flex w-full flex-col gap-1 md:order-none md:w-64">
            <span className="hidden md:block text-[11px] font-medium text-muted-foreground">
              Pencarian
            </span>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Cari nomer, pekerjaan, instansi…"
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
                      <SelectItem value="ALL">Instansi</SelectItem>
                      {db.instansi.map((ins) => (
                        <SelectItem key={ins.id} value={ins.id}>
                          {ins.nama}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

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
                      <SelectItem value="ALL">Status</SelectItem>
                      {STATUS_OPTIONS.map((st) => (
                        <SelectItem key={st} value={st}>
                          {STATUS_META[st].label}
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
                    <SelectTrigger className="h-10 w-full text-sm">
                      <SelectValue placeholder="Masa" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Masa</SelectItem>
                      <SelectItem value="PERHATIAN">Perlu Perhatian</SelectItem>
                      <SelectItem value="OVERDUE">Terlambat</SelectItem>
                      <SelectItem value="KRITIS">Kritis (H-3)</SelectItem>
                      <SelectItem value="H7">Mendekati (H-7)</SelectItem>
                      <SelectItem value="AMAN">Aman</SelectItem>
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
                <SelectTrigger className="h-8 w-[220px] text-xs bg-card">
                  <SelectValue placeholder="Pilih instansi" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Instansi</SelectItem>
                  {db.instansi.map((ins) => (
                    <SelectItem key={ins.id} value={ins.id}>
                      {ins.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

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
                  <SelectItem value="ALL">Status</SelectItem>
                  {STATUS_OPTIONS.map((st) => (
                    <SelectItem key={st} value={st}>
                      {STATUS_META[st].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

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
                  <SelectItem value="ALL">Masa</SelectItem>
                  <SelectItem value="PERHATIAN">Perlu Perhatian</SelectItem>
                  <SelectItem value="OVERDUE">Terlambat</SelectItem>
                  <SelectItem value="KRITIS">Kritis (H-3)</SelectItem>
                  <SelectItem value="H7">Mendekati (H-7)</SelectItem>
                  <SelectItem value="AMAN">Aman</SelectItem>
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

          <Button
            className="h-9 md:h-8 px-3 text-xs"
            render={<Link href="/pekerjaan/baru" />}
          >
            <Plus className="size-3.5 mr-1" />
            Tambah
          </Button>
        </div>
      </div>

      {/* Ringkasan Angka (2x2 di mobile, 1 baris di sm+) */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-lg border border-border bg-muted/40 px-3.5 py-2 text-[11px] text-muted-foreground sm:flex sm:flex-wrap sm:items-center sm:text-xs">
        <span>
          <strong className="text-foreground">{filtered.length}</strong>{" "}
          pekerjaan
        </span>
        <span>
          RAB:{" "}
          <strong
            className="text-foreground tabular-nums"
            title={formatRupiah(summary.rab)}
          >
            {formatRupiahCompact(summary.rab)}
          </strong>
        </span>
        <span>
          Nilai:{" "}
          <strong
            className="text-foreground tabular-nums"
            title={formatRupiah(summary.nilai)}
          >
            {formatRupiahCompact(summary.nilai)}
          </strong>
        </span>
        <span>
          Rata-rata bobot:{" "}
          <strong className="text-primary tabular-nums">
            {formatPersen(summary.avg)}
          </strong>
        </span>
      </div>

      {/* TAMPILAN MOBILE (< md): Card List Bersih */}
      <div className="space-y-2.5 md:hidden">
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
            const editable = canEditPekerjaan(p);

            return (
              <Card key={p.id} className={cn("p-3.5 space-y-2.5", cardBorder)}>
                {/* Baris 1: Nomer + Status + Menu */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Link
                      href={`/pekerjaan/${p.id}`}
                      className="font-mono text-xs font-semibold text-primary hover:underline truncate"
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

                {/* Baris 2 & 3: Thumbnail opsional + Nama + Instansi/Perusahaan */}
                <Link
                  href={`/pekerjaan/${p.id}`}
                  className="flex items-start gap-2.5"
                >
                  {p.gambar.length > 0 && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.gambar[0].fileUrl}
                      alt={p.namaPekerjaan}
                      className="mt-0.5 h-11 w-14 shrink-0 rounded border border-border object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                      {p.namaPekerjaan}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {getInstansiName(p.instansiId)} •{" "}
                      {getPerusahaanName(p.perusahaanId)}
                    </p>
                  </div>
                </Link>

                {/* Baris 4: Progress Bobot */}
                <div className="flex items-center gap-2.5">
                  <Progress value={p.bobotProgres} className="h-2 flex-1" />
                  <span className="text-xs font-semibold tabular-nums text-foreground">
                    {formatPersen(p.bobotProgres, 0)}
                  </span>
                </div>

                {/* Baris 5: Nilai & Masa */}
                <div className="flex items-center justify-between gap-2 border-t border-border pt-2 text-xs">
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatRupiahCompact(p.nilaiKontrak)}
                  </span>
                  <div className="flex items-center gap-1.5">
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

      {/* TAMPILAN iPAD & DESKTOP (md+): Tabel Adaptif */}
      <Card className="hidden md:block overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-[112px]">
                  <button
                    type="button"
                    onClick={() => toggleSort("nomer")}
                    className="inline-flex items-center gap-1 font-medium"
                  >
                    Nomer
                    <ArrowUpDown className="size-3" />
                  </button>
                </TableHead>
                <TableHead className="min-w-[200px]">Pekerjaan</TableHead>
                <TableHead className="hidden lg:table-cell min-w-[145px]">
                  Instansi
                </TableHead>
                <TableHead className="hidden xl:table-cell w-[56px] text-center">
                  Foto
                </TableHead>
                <TableHead className="hidden xl:table-cell text-right">
                  RAB
                </TableHead>
                <TableHead className="hidden xl:table-cell min-w-[145px]">
                  Perusahaan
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
                <TableHead className="min-w-[125px]">
                  <button
                    type="button"
                    onClick={() => toggleSort("masaSelesai")}
                    className="inline-flex items-center gap-1 font-medium"
                  >
                    Masa
                    <ArrowUpDown className="size-3" />
                  </button>
                </TableHead>
                <TableHead className="w-[84px]">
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
                <TableHead className="w-[44px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={11}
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
                  const editable = canEditPekerjaan(p);

                  return (
                    <TableRow
                      key={p.id}
                      className={cn("transition-colors", rowHighlight)}
                    >
                      <TableCell className="font-mono text-xs whitespace-nowrap">
                        <Link
                          href={`/pekerjaan/${p.id}`}
                          className="text-primary hover:underline"
                        >
                          {p.nomer}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/pekerjaan/${p.id}`}
                          className="line-clamp-1 text-xs font-medium text-foreground hover:text-primary"
                          title={p.namaPekerjaan}
                        >
                          {p.namaPekerjaan}
                        </Link>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-xs text-muted-foreground">
                        <span className="line-clamp-1">
                          {getInstansiName(p.instansiId)}
                        </span>
                      </TableCell>
                      <TableCell className="hidden xl:table-cell text-center">
                        {p.gambar.length > 0 ? (
                          <Link href={`/pekerjaan/${p.id}`}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={p.gambar[0].fileUrl}
                              alt={p.namaPekerjaan}
                              className="mx-auto h-7 w-10 rounded border border-border object-cover"
                            />
                          </Link>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">
                            —
                          </span>
                        )}
                      </TableCell>
                      <TableCell
                        className="hidden xl:table-cell text-right text-xs tabular-nums whitespace-nowrap"
                        title={formatRupiah(p.rabNominal)}
                      >
                        {formatRupiahCompact(p.rabNominal)}
                      </TableCell>
                      <TableCell className="hidden xl:table-cell text-xs text-muted-foreground">
                        <span className="line-clamp-1">
                          {getPerusahaanName(p.perusahaanId)}
                        </span>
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
