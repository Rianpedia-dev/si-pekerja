"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building,
  Calendar,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  History,
  ImageIcon,
  Info,
  Pencil,
  Send,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  AjukanHapusDialog,
  DeletePekerjaanDialog,
  QuickUpdateDialog,
} from "@/components/pekerjaan/detail/detail-dialogs";
import {
  DetailDokumenTab,
  DokumenDownloadIconButton,
} from "@/components/pekerjaan/detail/detail-dokumen-tab";
import { DetailGaleriTab } from "@/components/pekerjaan/detail/detail-galeri-tab";
import {
  DeadlineBadge,
  KategoriBadge,
  StatusBadge,
} from "@/components/shared/badges";
import { useAppStore } from "@/components/providers/app-store";
import { computeDeadlineInfo, needsAttention } from "@/lib/deadline";
import { getEffectiveDokumentasi } from "@/lib/diff-pekerjaan";
import {
  formatPersen,
  formatRupiah,
  formatTanggalID,
  formatTanggalWaktuID,
  getInitials,
  STATUS_META,
} from "@/lib/format";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type DetailTab = "ringkasan" | "dokumen" | "galeri";

export default function PekerjaanDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const {
    db,
    currentUser,
    getInstansiName,
    getPerusahaanName,
    getUserName,
    canEditPekerjaan,
    quickUpdateProgres,
    deletePekerjaan,
    ajukanHapus,
    batalkanPengajuan,
  } = useAppStore();

  const pekerjaan = db.pekerjaan.find(
    (p) => p.id === params.id && !p.deletedAt
  );

  const [activeTab, setActiveTab] = React.useState<DetailTab>("ringkasan");
  const [openQuickUpdate, setOpenQuickUpdate] = React.useState(false);
  const [openDelete, setOpenDelete] = React.useState(false);
  const [openAjukanHapus, setOpenAjukanHapus] = React.useState(false);

  if (!pekerjaan) {
    return (
      <Card className="mx-auto my-12 max-w-md">
        <CardContent className="space-y-4 py-10 text-center">
          <p className="text-base font-semibold">
            Data pekerjaan tidak ditemukan
          </p>
          <p className="text-xs text-muted-foreground">
            Data mungkin sudah dihapus atau tautan tidak valid.
          </p>
          <Button render={<Link href="/pekerjaan" />}>
            <ArrowLeft className="mr-1.5 size-4" />
            Kembali ke Daftar
          </Button>
        </CardContent>
      </Card>
    );
  }

  const isAdmin = currentUser?.role === "admin";
  const isOwner = currentUser?.id === pekerjaan.createdBy;
  const editable = canEditPekerjaan();
  const canDownloadDocs = isAdmin || isOwner;
  const canDownloadImage = isAdmin || isOwner || currentUser?.role === "observer";

  const pendingPengajuan = (db.pengajuan ?? []).find(
    (item) => item.pekerjaanId === pekerjaan.id && item.status === "MENUNGGU"
  );
  const lastRejected = [...(db.pengajuan ?? [])]
    .filter(
      (item) => item.pekerjaanId === pekerjaan.id && item.status === "DITOLAK"
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];

  const deadline = computeDeadlineInfo(
    pekerjaan.masaMulai,
    pekerjaan.masaSelesai,
    pekerjaan.status,
    pekerjaan.bobotProgres,
    db.pengaturan
  );

  const dokItems = getEffectiveDokumentasi(pekerjaan);
  const selisihRab = pekerjaan.nilaiKontrak - pekerjaan.rabNominal;
  const rasioRab =
    pekerjaan.rabNominal > 0
      ? (pekerjaan.nilaiKontrak / pekerjaan.rabNominal) * 100
      : 0;

  // Hitung kelengkapan 6 slot dokumen + gambar lapangan
  const docChecklistCount =
    (pekerjaan.rabFileUrl ? 1 : 0) +
    (pekerjaan.jaminanPelaksanaanFileUrl ? 1 : 0) +
    (pekerjaan.jaminanPemeliharaanFileUrl ? 1 : 0) +
    (pekerjaan.bpjsFileUrl ? 1 : 0) +
    (pekerjaan.bpjsKetenagakerjaanFileUrl ? 1 : 0) +
    (dokItems.length > 0 ? 1 : 0);
  const totalBerkasCount = docChecklistCount + (pekerjaan.gambar.length > 0 ? 1 : 0);
  const kelengkapanPersen = Math.round((totalBerkasCount / 7) * 100);

  const riwayat = db.riwayat
    .filter((r) => r.pekerjaanId === pekerjaan.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const creatorName = getUserName(pekerjaan.createdBy);
  const updaterName = getUserName(pekerjaan.updatedBy);

  const quickDokItems = [
    pekerjaan.rabFileUrl
      ? {
          key: "rab",
          label: "File RAB",
          name: pekerjaan.rabFileName || "RAB",
          url: pekerjaan.rabFileUrl,
          icon: FileSpreadsheet,
          iconClass: "text-emerald-600 dark:text-emerald-400",
        }
      : null,
    ...dokItems.slice(0, 2).map((dok, idx) => ({
      key: `dok-${dok.id}`,
      label:
        dokItems.length > 1
          ? `Lampiran Dokumentasi #${idx + 1}`
          : "Lampiran Dokumentasi",
      name: dok.fileName,
      url: dok.fileUrl,
      icon: FileText,
      iconClass: "text-muted-foreground",
    })),
  ].filter((x): x is NonNullable<typeof x> => x !== null);

  return (
    <TooltipProvider>
      <div className="min-w-0 space-y-4 sm:space-y-5 xl:space-y-6">
        {/* 1. Header Aksi Ramping (sesuai role user) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            variant="outline"
            className="h-9 shrink-0 px-2.5 text-xs md:h-8"
            render={<Link href="/pekerjaan" />}
          >
            <ArrowLeft className="mr-1 size-4" />
            Daftar
          </Button>

          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            {editable && (
              <>
                <Button
                  variant="outline"
                  className="h-9 px-2.5 text-xs md:h-8"
                  onClick={() => setOpenQuickUpdate(true)}
                >
                  <TrendingUp className="mr-1.5 size-3.5" />
                  <span className="sm:hidden">Bobot</span>
                  <span className="hidden sm:inline">Update Bobot</span>
                </Button>
                <Button
                  className="h-9 px-2.5 text-xs md:h-8"
                  render={<Link href={`/pekerjaan/${pekerjaan.id}/edit`} />}
                >
                  <Pencil className="mr-1 size-3.5" />
                  <span>Edit</span>
                </Button>
              </>
            )}
            {isAdmin && (
              <Button
                variant="destructive"
                size="icon"
                className="size-9 text-xs md:size-8 md:w-auto md:px-2.5"
                title="Hapus"
                onClick={() => setOpenDelete(true)}
              >
                <Trash2 className="size-3.5 md:mr-1" />
                <span className="hidden md:inline">Hapus</span>
              </Button>
            )}
            {isOwner && !isAdmin && !pendingPengajuan && (
              <>
                <Button
                  className="h-9 px-2.5 text-xs md:h-8"
                  render={<Link href={`/pekerjaan/${pekerjaan.id}/ajukan`} />}
                >
                  <Send className="mr-1 size-3.5" />
                  <span className="hidden sm:inline">Ajukan Perubahan</span>
                  <span className="sm:hidden">Ajukan</span>
                </Button>
                <Button
                  variant="destructive"
                  className="h-9 px-2.5 text-xs md:h-8"
                  onClick={() => setOpenAjukanHapus(true)}
                >
                  <Trash2 className="mr-1 size-3.5" />
                  <span className="hidden sm:inline">Ajukan Hapus</span>
                  <span className="sm:hidden">Hapus</span>
                </Button>
              </>
            )}
          </div>
        </div>

        {/* 2. Banner Alert Kondisional */}
        {isAdmin && pendingPengajuan && (
          <Alert className="border-sky-300 bg-sky-50 text-sky-950 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100">
            <Info className="size-4" />
            <AlertTitle className="text-xs font-semibold">
              Ada pengajuan perubahan dari{" "}
              {getUserName(pendingPengajuan.diajukanOleh)}
            </AlertTitle>
            <AlertDescription className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>
                Data asli belum berubah. Tinjau perbandingan sebelum menyetujui.
              </span>
              <Button
                size="sm"
                className="h-8 text-xs sm:h-7"
                render={<Link href={`/pengajuan/${pendingPengajuan.id}`} />}
              >
                Tinjau Sekarang
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {isOwner && !isAdmin && pendingPengajuan && (
          <Alert className="border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
            <Info className="size-4" />
            <AlertTitle className="text-xs font-semibold">
              Pengajuan perubahan sedang menunggu persetujuan Admin.
            </AlertTitle>
            <AlertDescription className="mt-1 flex flex-wrap items-center gap-2 text-xs">
              <Button
                size="sm"
                variant="outline"
                className="h-8 bg-background text-xs sm:h-7"
                render={<Link href={`/pengajuan/${pendingPengajuan.id}`} />}
              >
                Lihat Pengajuan
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-8 bg-background text-xs sm:h-7"
                onClick={() => {
                  void batalkanPengajuan(pendingPengajuan.id).then((res) => {
                    if (!res.ok) {
                      toast.error(res.error ?? "Gagal membatalkan pengajuan.");
                      return;
                    }
                    toast.success("Pengajuan dibatalkan.");
                  });
                }}
              >
                Batalkan
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {isOwner && !isAdmin && !pendingPengajuan && lastRejected && (
          <Alert className="border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-100">
            <Info className="size-4" />
            <AlertTitle className="text-xs font-semibold">
              Pengajuan terakhir ditolak
            </AlertTitle>
            <AlertDescription className="text-xs">
              {lastRejected.catatanAdmin?.trim() ||
                "Admin menolak tanpa catatan tambahan."}
            </AlertDescription>
          </Alert>
        )}

        {needsAttention(deadline.level) && (
          <Alert
            className={cn(
              deadline.level === "OVERDUE"
                ? "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                : "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
            )}
          >
            <AlertTriangle className="size-4" />
            <AlertTitle className="font-semibold">
              Peringatan Masa Pelaksanaan
            </AlertTitle>
            <AlertDescription className="text-xs">
              {deadline.label}. Batas akhir:{" "}
              <strong>{formatTanggalID(pekerjaan.masaSelesai)}</strong> dengan
              bobot progres saat ini{" "}
              <strong>{formatPersen(pekerjaan.bobotProgres)}</strong>.
            </AlertDescription>
          </Alert>
        )}

        {/* 3. Hero Ringkasan */}
        <Card className="min-w-0">
          <CardContent className="p-4 sm:p-5 lg:p-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-6">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <Badge variant="outline" className="font-mono text-[11px] sm:text-xs">
                    {pekerjaan.nomer}
                  </Badge>
                  <KategoriBadge kategori={pekerjaan.kategori} />
                  <StatusBadge status={pekerjaan.status} />
                  <DeadlineBadge info={deadline} showFull />
                </div>
                <h2 className="break-words text-lg font-bold tracking-tight text-foreground sm:text-xl lg:text-2xl">
                  {pekerjaan.namaPekerjaan}
                </h2>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <Building className="size-3.5 shrink-0" />
                    <span className="break-words">
                      {getInstansiName(pekerjaan.instansiId)}
                    </span>
                  </span>
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <Avatar size="sm" className="size-5 shrink-0">
                      <AvatarFallback className="text-[9px] font-semibold">
                        {getInitials(creatorName)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="break-words">
                      Diinput oleh {creatorName} •{" "}
                      {formatTanggalID(pekerjaan.createdAt)}
                    </span>
                  </span>
                </div>
              </div>

              <div className="w-full shrink-0 space-y-2 rounded-lg border border-border bg-muted/30 p-3.5 md:w-56 lg:w-64">
                <Progress
                  value={pekerjaan.bobotProgres}
                  className="gap-2 [&_[data-slot=progress-track]]:h-2"
                >
                  <div className="flex w-full items-center justify-between gap-2 text-xs">
                    <span className="text-muted-foreground">Bobot Progres</span>
                    <span className="text-lg font-bold text-primary tabular-nums sm:text-xl">
                      {formatPersen(pekerjaan.bobotProgres)}
                    </span>
                  </div>
                </Progress>
                <p className="text-[11px] text-muted-foreground">
                  Diperbarui {formatTanggalWaktuID(pekerjaan.updatedAt)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 4. Strip 4 Metrik Kunci */}
        <div className="grid grid-cols-1 gap-3 min-[440px]:grid-cols-2 lg:grid-cols-4 xl:gap-4">
          <Card size="sm" className="min-w-0">
            <CardContent className="min-w-0 space-y-1">
              <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Wallet className="size-3 shrink-0" />
                Nilai Kontrak
              </p>
              <p
                className="truncate text-sm font-bold tabular-nums sm:text-base xl:text-lg"
                title={formatRupiah(pekerjaan.nilaiKontrak)}
              >
                {formatRupiah(pekerjaan.nilaiKontrak)}
              </p>
              {pekerjaan.rabNominal > 0 ? (
                <p
                  className={cn(
                    "truncate text-[11px] font-medium tabular-nums",
                    selisihRab > 0
                      ? "text-amber-700 dark:text-amber-400"
                      : "text-emerald-700 dark:text-emerald-400"
                  )}
                >
                  {selisihRab > 0
                    ? `+${formatRupiah(selisihRab)} di atas RAB`
                    : `${formatPersen(rasioRab)} dari RAB`}
                </p>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  RAB belum diisi
                </p>
              )}
            </CardContent>
          </Card>

          <Card size="sm" className="min-w-0">
            <CardContent className="min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-1.5">
                <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  <FileSpreadsheet className="size-3 shrink-0" />
                  RAB
                </p>
                {pekerjaan.rabFileUrl ? (
                  <Badge
                    variant="outline"
                    className="h-4 shrink-0 border-emerald-200 bg-emerald-50 px-1.5 text-[9.5px] font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                  >
                    Ada
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="h-4 shrink-0 bg-muted/60 px-1.5 text-[9.5px] font-normal text-muted-foreground"
                  >
                    Belum
                  </Badge>
                )}
              </div>
              <p
                className="truncate text-sm font-bold tabular-nums sm:text-base xl:text-lg"
                title={formatRupiah(pekerjaan.rabNominal)}
              >
                {formatRupiah(pekerjaan.rabNominal)}
              </p>
              <p
                className="truncate text-[11px] text-muted-foreground"
                title={pekerjaan.rabFileName || undefined}
              >
                {pekerjaan.rabFileName || "Belum ada file RAB"}
              </p>
            </CardContent>
          </Card>

          <Card size="sm" className="min-w-0">
            <CardContent className="min-w-0 space-y-1">
              <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Calendar className="size-3 shrink-0" />
                Masa Pelaksanaan
              </p>
              <p className="break-words text-xs font-bold leading-snug sm:text-sm">
                {formatTanggalID(pekerjaan.masaMulai)} –{" "}
                {formatTanggalID(pekerjaan.masaSelesai)}
              </p>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                Durasi {deadline.durasiHari} hari
              </p>
            </CardContent>
          </Card>

          <Card size="sm" className="min-w-0">
            <CardContent className="min-w-0 space-y-1.5">
              <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <CheckCircle2 className="size-3 shrink-0" />
                Kelengkapan Berkas
              </p>
              <Progress
                value={kelengkapanPersen}
                className="gap-1.5 [&_[data-slot=progress-track]]:h-1.5"
              >
                <div className="flex w-full items-baseline justify-between gap-2">
                  <span className="text-sm font-bold tabular-nums sm:text-base xl:text-lg">
                    {totalBerkasCount} / 7
                  </span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {kelengkapanPersen}%
                  </span>
                </div>
              </Progress>
              <p className="truncate text-[11px] text-muted-foreground">
                {docChecklistCount}/6 dokumen • {pekerjaan.gambar.length} foto
              </p>
            </CardContent>
          </Card>
        </div>

        {/* 5. Grid Utama: Tabs (2/3) + Riwayat Progres (1/3) */}
        <div className="grid grid-cols-1 items-start gap-4 sm:gap-5 lg:grid-cols-3 xl:gap-6">
          <Card className="min-w-0 lg:col-span-2">
            <Tabs
              value={activeTab}
              onValueChange={(v) => setActiveTab(v as DetailTab)}
              className="gap-0"
            >
              <CardHeader className="border-b border-border px-3 pb-3 sm:px-4">
                <TabsList className="grid h-9 w-full grid-cols-3 sm:inline-flex sm:w-fit">
                  <TabsTrigger
                    value="ringkasan"
                    className="px-1.5 text-[11px] sm:px-3 sm:text-xs"
                  >
                    Ringkasan
                  </TabsTrigger>
                  <TabsTrigger
                    value="dokumen"
                    className="gap-1 px-1.5 text-[11px] sm:gap-1.5 sm:px-3 sm:text-xs"
                  >
                    <span>Dokumen</span>
                    <Badge
                      variant="secondary"
                      className="h-4 px-1 text-[9.5px] tabular-nums sm:px-1.5 sm:text-[10px]"
                    >
                      {docChecklistCount}/6
                    </Badge>
                  </TabsTrigger>
                  <TabsTrigger
                    value="galeri"
                    className="gap-1 px-1.5 text-[11px] sm:gap-1.5 sm:px-3 sm:text-xs"
                  >
                    <ImageIcon className="hidden size-3.5 min-[400px]:inline" />
                    <span>Galeri</span>
                    <Badge
                      variant="secondary"
                      className="h-4 px-1 text-[9.5px] tabular-nums sm:px-1.5 sm:text-[10px]"
                    >
                      {pekerjaan.gambar.length}
                    </Badge>
                  </TabsTrigger>
                </TabsList>
              </CardHeader>

              <CardContent className="px-3 pt-4 sm:px-4">
                <TabsContent value="ringkasan" className="space-y-5">
                  <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                    <div className="min-w-0 space-y-1">
                      <dt className="text-[11px] text-muted-foreground">
                        Perusahaan / Penyedia
                      </dt>
                      <dd className="break-words text-sm font-semibold text-foreground">
                        {getPerusahaanName(pekerjaan.perusahaanId)}
                      </dd>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <dt className="text-[11px] text-muted-foreground">
                        Instansi
                      </dt>
                      <dd className="break-words text-sm font-semibold text-foreground">
                        {getInstansiName(pekerjaan.instansiId)}
                      </dd>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <dt className="text-[11px] text-muted-foreground">
                        No. SPK
                      </dt>
                      <dd>
                        {pekerjaan.nomorSpk?.trim() ? (
                          <Badge
                            variant="outline"
                            className="h-auto max-w-full gap-1 border-emerald-200 bg-emerald-50 py-0.5 font-mono text-[11px] font-medium whitespace-normal break-all text-emerald-700 sm:break-words dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                          >
                            <CheckCircle2 className="size-3 shrink-0" />
                            <span>{pekerjaan.nomorSpk}</span>
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Belum diisi
                          </span>
                        )}
                      </dd>
                    </div>

                    <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 sm:gap-4">
                      <div className="min-w-0 space-y-1">
                        <dt className="text-[11px] text-muted-foreground">
                          No. SPM
                        </dt>
                        <dd className="break-all font-mono text-xs font-medium text-foreground sm:break-words">
                          {pekerjaan.noSpm?.trim() || "-"}
                        </dd>
                      </div>
                      <div className="min-w-0 space-y-1">
                        <dt className="text-[11px] text-muted-foreground">
                          No. SP2D
                        </dt>
                        <dd className="break-all font-mono text-xs font-medium text-foreground sm:break-words">
                          {pekerjaan.noSp2d?.trim() || "-"}
                        </dd>
                      </div>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <dt className="text-[11px] text-muted-foreground">
                        Diinput oleh
                      </dt>
                      <dd className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-foreground">
                        <Avatar size="sm" className="size-6 shrink-0">
                          <AvatarFallback className="text-[10px] font-semibold">
                            {getInitials(creatorName)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="font-medium">{creatorName}</span>
                        <span className="text-muted-foreground">
                          • {formatTanggalWaktuID(pekerjaan.createdAt)}
                        </span>
                      </dd>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <dt className="text-[11px] text-muted-foreground">
                        Terakhir Diperbarui
                      </dt>
                      <dd className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-foreground">
                        <Avatar size="sm" className="size-6 shrink-0">
                          <AvatarFallback className="text-[10px] font-semibold">
                            {getInitials(updaterName)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="font-medium">{updaterName}</span>
                        <span className="text-muted-foreground">
                          • {formatTanggalWaktuID(pekerjaan.updatedAt)}
                        </span>
                      </dd>
                    </div>
                  </dl>

                  <Separator />

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      Keterangan Tambahan
                    </p>
                    <p className="break-words text-sm leading-relaxed text-foreground">
                      {pekerjaan.keterangan || "Tidak ada keterangan tambahan."}
                    </p>
                  </div>

                  <Separator />

                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] font-medium text-muted-foreground">
                        Akses Cepat Unduh Berkas
                      </p>
                      <Button
                        variant="link"
                        size="sm"
                        className="h-auto p-0 text-xs"
                        onClick={() => setActiveTab("dokumen")}
                      >
                        Lihat semua dokumen
                        <ArrowRight className="ml-1 size-3" />
                      </Button>
                    </div>

                    {quickDokItems.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        Belum ada berkas yang diunggah.
                      </p>
                    ) : (
                      <div className="divide-y divide-border rounded-lg border border-border">
                        {quickDokItems.map((item) => {
                          const Icon = item.icon;
                          return (
                            <div
                              key={item.key}
                              className="flex items-center justify-between gap-3 px-3 py-2"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <Icon
                                  className={cn(
                                    "size-4 shrink-0",
                                    item.iconClass
                                  )}
                                />
                                <div className="min-w-0">
                                  <p className="text-[11px] text-muted-foreground">
                                    {item.label}
                                  </p>
                                  <p className="truncate text-xs font-medium text-foreground">
                                    {item.name}
                                  </p>
                                </div>
                              </div>
                              <DokumenDownloadIconButton
                                url={item.url}
                                fileName={item.name}
                                label={item.label}
                                canDownload={canDownloadDocs}
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="dokumen">
                  <DetailDokumenTab
                    pekerjaan={pekerjaan}
                    dokItems={dokItems}
                    canDownloadDocs={canDownloadDocs}
                  />
                </TabsContent>

                <TabsContent value="galeri">
                  <DetailGaleriTab
                    gambar={pekerjaan.gambar}
                    canDownloadImage={canDownloadImage}
                  />
                </TabsContent>
              </CardContent>
            </Tabs>
          </Card>

          {/* Kolom Kanan (1/3): Timeline Riwayat Progres */}
          <Card className="min-w-0">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <History className="size-4 text-primary" />
                Riwayat Progres
              </CardTitle>
              <CardDescription className="text-xs">
                {riwayat.length > 0
                  ? `${riwayat.length} catatan perubahan`
                  : "Belum ada perubahan tercatat"}
              </CardDescription>
            </CardHeader>
              <CardContent className="px-3 sm:px-4">
              {riwayat.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  Belum ada riwayat perubahan tercatat.
                </p>
              ) : (
                <ScrollArea
                  className={cn(
                    riwayat.length > 5 && "h-[340px] pr-3 lg:h-[460px]"
                  )}
                >
                  <ol className="space-y-4">
                    {riwayat.map((r, idx) => {
                      const actor = getUserName(r.changedBy);
                      return (
                        <li key={r.id} className="flex gap-3">
                          <div className="flex flex-col items-center">
                            <Avatar size="sm" className="size-7 shrink-0">
                              <AvatarFallback className="text-[10px] font-semibold">
                                {getInitials(actor)}
                              </AvatarFallback>
                            </Avatar>
                            {idx < riwayat.length - 1 && (
                              <span className="mt-1.5 w-px flex-1 bg-border" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1 space-y-1.5 pb-1">
                            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                              <span className="font-semibold text-foreground">
                                {actor}
                              </span>
                              <span className="text-muted-foreground">
                                {formatTanggalWaktuID(r.createdAt)}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge
                                variant="secondary"
                                className="h-5 px-1.5 text-[10px] tabular-nums"
                              >
                                {formatPersen(r.bobotLama, 1)} →{" "}
                                {formatPersen(r.bobotBaru, 1)}
                              </Badge>
                              {r.statusLama !== r.statusBaru && (
                                <Badge
                                  variant="outline"
                                  className="h-5 px-1.5 text-[10px]"
                                >
                                  {STATUS_META[r.statusLama].label} →{" "}
                                  {STATUS_META[r.statusBaru].label}
                                </Badge>
                              )}
                            </div>
                            {r.catatan && (
                              <p className="text-xs leading-relaxed text-muted-foreground">
                                {r.catatan}
                              </p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Dialogs */}
        <QuickUpdateDialog
          open={openQuickUpdate}
          onOpenChange={setOpenQuickUpdate}
          initialBobot={pekerjaan.bobotProgres}
          initialStatus={pekerjaan.status}
          onSave={async (nextBobot, nextStatus, catatan) => {
            const res = await quickUpdateProgres(
              pekerjaan.id,
              nextBobot,
              nextStatus,
              catatan
            );
            if (!res.ok) {
              toast.error(res.error ?? "Gagal memperbarui progres.");
              return;
            }
            toast.success("Progres pekerjaan diperbarui & dicatat di riwayat.");
            setOpenQuickUpdate(false);
          }}
        />

        <AjukanHapusDialog
          open={openAjukanHapus}
          onOpenChange={setOpenAjukanHapus}
          nomer={pekerjaan.nomer}
          onSubmit={async (alasan) => {
            const res = await ajukanHapus(pekerjaan.id, alasan);
            if (!res.ok || !res.data) {
              toast.error(res.error ?? "Gagal mengirim pengajuan hapus.");
              return;
            }
            toast.success("Pengajuan hapus terkirim.");
            setOpenAjukanHapus(false);
            router.push(`/pengajuan/${res.data.id}`);
          }}
        />

        <DeletePekerjaanDialog
          open={openDelete}
          onOpenChange={setOpenDelete}
          nomer={pekerjaan.nomer}
          onConfirm={async () => {
            const res = await deletePekerjaan(pekerjaan.id);
            if (!res.ok) {
              toast.error(res.error ?? "Gagal menghapus pekerjaan.");
              return;
            }
            toast.success(`Data "${pekerjaan.nomer}" dihapus.`);
            router.push("/pekerjaan");
          }}
        />
      </div>
    </TooltipProvider>
  );
}
