"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Building,
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  ImageIcon,
  Info,
  Pencil,
  Send,
  Trash2,
  TrendingUp,
  User,
  Wallet,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  DeadlineBadge,
  KategoriBadge,
  StatusBadge,
} from "@/components/shared/badges";
import { useAppStore } from "@/components/providers/app-store";
import { computeDeadlineInfo, needsAttention } from "@/lib/deadline";
import {
  formatPersen,
  formatRupiah,
  formatTanggalID,
  formatTanggalWaktuID,
  STATUS_META,
  STATUS_OPTIONS,
} from "@/lib/format";
import type { PekerjaanGambar, PekerjaanStatus } from "@/types/domain";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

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

  const [lightboxImg, setLightboxImg] = React.useState<PekerjaanGambar | null>(
    null
  );
  const [openQuickUpdate, setOpenQuickUpdate] = React.useState(false);
  const [openDelete, setOpenDelete] = React.useState(false);
  const [openAjukanHapus, setOpenAjukanHapus] = React.useState(false);
  const [alasanHapus, setAlasanHapus] = React.useState("");
  const [submittingHapus, setSubmittingHapus] = React.useState(false);

  const [nextBobot, setNextBobot] = React.useState(
    pekerjaan?.bobotProgres ?? 0
  );
  const [nextStatus, setNextStatus] = React.useState<PekerjaanStatus>(
    pekerjaan?.status ?? "BERJALAN"
  );
  const [catatan, setCatatan] = React.useState("");

  const statusItems = React.useMemo(
    () => STATUS_OPTIONS.map((st) => ({ value: st, label: STATUS_META[st].label })),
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

  const handleDownloadImage = React.useCallback(async (img: PekerjaanGambar) => {
    const downloadName = img.fileName?.trim() || `dokumentasi-${img.id}`;
    try {
      let blobUrl: string | null = null;
      let href = img.fileUrl;

      if (img.fileUrl.startsWith("data:") || img.fileUrl.startsWith("/")) {
        const res = await fetch(img.fileUrl);
        if (!res.ok) throw new Error("Gagal mengambil file gambar.");
        const blob = await res.blob();
        blobUrl = URL.createObjectURL(blob);
        href = blobUrl;
      }

      const link = document.createElement("a");
      link.href = href;
      link.download = downloadName;
      if (!blobUrl) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      if (blobUrl) {
        setTimeout(() => URL.revokeObjectURL(blobUrl!), 1000);
      }
      toast.success("Mengunduh gambar dokumentasi…");
    } catch {
      toast.error("Gagal mengunduh gambar.");
    }
  }, []);

  if (!pekerjaan) {
    return (
      <Card className="mx-auto max-w-md my-12">
        <CardContent className="py-10 text-center space-y-4">
          <p className="text-base font-semibold">
            Data pekerjaan tidak ditemukan
          </p>
          <p className="text-xs text-muted-foreground">
            Data mungkin sudah dihapus atau tautan tidak valid.
          </p>
          <Button render={<Link href="/pekerjaan" />}>
            <ArrowLeft className="size-4 mr-1.5" />
            Kembali ke Daftar
          </Button>
        </CardContent>
      </Card>
    );
  }

  const isAdmin = currentUser?.role === "admin";
  const isOwner = currentUser?.id === pekerjaan.createdBy;
  const editable = canEditPekerjaan();
  const pendingPengajuan = (db.pengajuan ?? []).find(
    (item) => item.pekerjaanId === pekerjaan.id && item.status === "MENUNGGU"
  );
  const lastRejected = [...(db.pengajuan ?? [])]
    .filter((item) => item.pekerjaanId === pekerjaan.id && item.status === "DITOLAK")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const deadline = computeDeadlineInfo(
    pekerjaan.masaMulai,
    pekerjaan.masaSelesai,
    pekerjaan.status,
    pekerjaan.bobotProgres,
    db.pengaturan
  );

  const selisihRab = pekerjaan.nilaiKontrak - pekerjaan.rabNominal;
  const rasioRab =
    pekerjaan.rabNominal > 0
      ? (pekerjaan.nilaiKontrak / pekerjaan.rabNominal) * 100
      : 0;

  const riwayat = db.riwayat
    .filter((r) => r.pekerjaanId === pekerjaan.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const handleQuickSave = async () => {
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
    setCatatan("");
    setOpenQuickUpdate(false);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header aksi */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="outline"
          className="h-9 md:h-8 px-2.5 text-xs shrink-0"
          render={<Link href="/pekerjaan" />}
        >
          <ArrowLeft className="size-4 mr-1" />
          Daftar
        </Button>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {editable && (
            <>
              <Button
                variant="outline"
                className="h-9 md:h-8 px-2.5 text-xs"
                onClick={() => {
                  setNextBobot(pekerjaan.bobotProgres);
                  setNextStatus(pekerjaan.status);
                  setCatatan("");
                  setOpenQuickUpdate(true);
                }}
              >
                <TrendingUp className="size-3.5 mr-1.5" />
                <span className="sm:hidden">Bobot</span>
                <span className="hidden sm:inline">Update Bobot</span>
              </Button>
              <Button
                className="h-9 md:h-8 px-2.5 text-xs"
                render={<Link href={`/pekerjaan/${pekerjaan.id}/edit`} />}
              >
                <Pencil className="size-3.5 mr-1" />
                <span>Edit</span>
              </Button>
            </>
          )}
          {isAdmin && (
            <Button
              variant="destructive"
              size="icon"
              className="size-9 md:size-8 md:w-auto md:px-2.5 text-xs"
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
                className="h-9 md:h-8 px-2.5 text-xs"
                render={<Link href={`/pekerjaan/${pekerjaan.id}/ajukan`} />}
              >
                <Send className="size-3.5 mr-1" />
                <span className="hidden sm:inline">Ajukan Perubahan</span>
                <span className="sm:hidden">Ajukan</span>
              </Button>
              <Button
                variant="outline"
                className="h-9 md:h-8 px-2.5 text-xs text-rose-700"
                onClick={() => {
                  setAlasanHapus("");
                  setOpenAjukanHapus(true);
                }}
              >
                <Trash2 className="size-3.5 mr-1" />
                <span className="hidden sm:inline">Ajukan Hapus</span>
                <span className="sm:hidden">Hapus</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {isAdmin && pendingPengajuan && (
        <Alert className="border-sky-300 bg-sky-50 text-sky-950 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100">
          <Info className="size-4" />
          <AlertTitle className="text-xs font-semibold">
            Ada pengajuan perubahan dari {getUserName(pendingPengajuan.diajukanOleh)}
          </AlertTitle>
          <AlertDescription className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>Data asli belum berubah. Tinjau perbandingan sebelum menyetujui.</span>
            <Button
              size="sm"
              className="h-7 text-xs"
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
            Anda memiliki pengajuan perubahan yang sedang menunggu persetujuan Admin.
          </AlertTitle>
          <AlertDescription className="mt-1 flex flex-wrap items-center gap-2 text-xs">
            <Button
              size="sm"
              variant="outline"
              className="h-7 bg-background text-xs"
              render={<Link href={`/pengajuan/${pendingPengajuan.id}`} />}
            >
              Lihat Pengajuan
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7 bg-background text-xs"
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
            {lastRejected.catatanAdmin?.trim() || "Admin menolak tanpa catatan tambahan."}
          </AlertDescription>
        </Alert>
      )}

      {/* Alert Peringatan Masa jika Mendesak/Terlambat */}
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

      {/* Judul & Ringkasan Utama */}
      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs">
                  {pekerjaan.nomer}
                </Badge>
                <KategoriBadge kategori={pekerjaan.kategori} />
                <StatusBadge status={pekerjaan.status} />
                <DeadlineBadge info={deadline} showFull />
              </div>
              <h2 className="text-lg font-bold tracking-tight text-foreground sm:text-2xl">
                {pekerjaan.namaPekerjaan}
              </h2>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Building className="size-3.5" />
                  {getInstansiName(pekerjaan.instansiId)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <User className="size-3.5" />
                  Diinput oleh {getUserName(pekerjaan.createdBy)} •{" "}
                  {formatTanggalWaktuID(pekerjaan.createdAt)}
                </span>
              </div>
            </div>

            <div className="w-full md:w-64 rounded-xl border border-border bg-muted/40 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Bobot Progres</span>
                <span className="text-lg font-bold text-primary tabular-nums">
                  {formatPersen(pekerjaan.bobotProgres)}
                </span>
              </div>
              <Progress value={pekerjaan.bobotProgres} className="h-2.5" />
              <p className="text-[11px] text-muted-foreground">
                Diperbarui {formatTanggalWaktuID(pekerjaan.updatedAt)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Kolom Kiri (2/3): Info Detail + Galeri Foto */}
        <div className="space-y-6 lg:col-span-2">
          {/* Rincian 10 Kolom */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">
                Rincian Pekerjaan
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1 rounded-lg border border-border p-3">
                <p className="text-[11px] text-muted-foreground">
                  Perusahaan
                </p>
                <p className="text-sm font-semibold">
                  {getPerusahaanName(pekerjaan.perusahaanId)}
                </p>
                <div className="pt-0.5">
                  {pekerjaan.nomorSpk?.trim() ? (
                    <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <CheckCircle2 className="size-3 shrink-0" />
                      <span className="truncate">SPK: {pekerjaan.nomorSpk}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                      Belum ada Nomor SPK
                    </span>
                  )}
                </div>
              </div>
              <div className="space-y-1 rounded-lg border border-border p-3">
                <p className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                  <Calendar className="size-3" /> Masa Pelaksanaan
                </p>
                <p className="text-sm font-semibold">
                  {formatTanggalID(pekerjaan.masaMulai)} –{" "}
                  {formatTanggalID(pekerjaan.masaSelesai)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Durasi kalender: {deadline.durasiHari} hari
                </p>
              </div>
              <div className="space-y-1 rounded-lg border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                    <Wallet className="size-3" /> RAB
                  </p>
                  {pekerjaan.rabFileUrl ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <CheckCircle2 className="size-3" />
                      Sudah Diunggah
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                      Belum Diunggah
                    </span>
                  )}
                </div>
                <p className="text-base font-bold tabular-nums">
                  {formatRupiah(pekerjaan.rabNominal)}
                </p>
                {pekerjaan.rabFileName && pekerjaan.rabFileUrl ? (
                  <a
                    href={pekerjaan.rabFileUrl}
                    download={pekerjaan.rabFileName}
                    target={pekerjaan.rabFileUrl.startsWith("#") ? undefined : "_blank"}
                    rel="noreferrer"
                    onClick={(e) => handleLampiranClick(e, pekerjaan.rabFileUrl)}
                    className="inline-flex max-w-full items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <FileSpreadsheet className="size-3.5 shrink-0" />
                    <span className="truncate">{pekerjaan.rabFileName}</span>
                  </a>
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    Tidak ada lampiran dokumen RAB
                  </p>
                )}
              </div>
              <div className="space-y-1 rounded-lg border border-border p-3">
                <p className="text-[11px] text-muted-foreground">
                  Nilai Kontrak
                </p>
                <p className="text-base font-bold tabular-nums">
                  {formatRupiah(pekerjaan.nilaiKontrak)}
                </p>
                <p
                  className={cn(
                    "text-[11px] font-medium",
                    selisihRab > 0
                      ? "text-amber-700 dark:text-amber-400"
                      : "text-emerald-700 dark:text-emerald-400"
                  )}
                >
                  {selisihRab > 0
                    ? `Di atas RAB +${formatRupiah(selisihRab)} (${formatPersen(rasioRab)})`
                    : `Efisiensi ${formatRupiah(Math.abs(selisihRab))} (${formatPersen(rasioRab)} dari RAB)`}
                </p>
              </div>
              <div className="space-y-1.5 rounded-lg border border-border p-3 sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                    <FileText className="size-3" /> Lampiran Dokumentasi
                  </p>
                  {pekerjaan.dokumentasiFileUrl ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <CheckCircle2 className="size-3" />
                      Lengkap
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                      Belum Ada
                    </span>
                  )}
                </div>
                {pekerjaan.dokumentasiFileName && pekerjaan.dokumentasiFileUrl ? (
                  <a
                    href={pekerjaan.dokumentasiFileUrl}
                    download={pekerjaan.dokumentasiFileName}
                    target={
                      pekerjaan.dokumentasiFileUrl.startsWith("#")
                        ? undefined
                        : "_blank"
                    }
                    rel="noreferrer"
                    onClick={(e) =>
                      handleLampiranClick(e, pekerjaan.dokumentasiFileUrl)
                    }
                    className="inline-flex max-w-full items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                  >
                    <Download className="size-3.5 shrink-0" />
                    <span className="truncate">{pekerjaan.dokumentasiFileName}</span>
                  </a>
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    Belum ada file dokumentasi tambahan (BAST / Berita Acara / Laporan).
                  </p>
                )}
              </div>
              <div className="space-y-1 rounded-lg border border-border p-3 sm:col-span-2">
                <p className="text-[11px] text-muted-foreground">
                  Keterangan Tambahan
                </p>
                <p className="text-sm leading-relaxed text-foreground">
                  {pekerjaan.keterangan || "Tidak ada keterangan tambahan."}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Galeri Gambar */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">
                Gambar ({pekerjaan.gambar.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {pekerjaan.gambar.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border py-10 text-muted-foreground">
                  <ImageIcon className="size-8 opacity-60" />
                  <p className="text-xs">Belum ada gambar dokumentasi.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {pekerjaan.gambar.map((img) => (
                    <div
                      key={img.id}
                      className="group overflow-hidden rounded-xl border border-border bg-card transition-all hover:border-primary/50 hover:shadow-sm"
                    >
                      <button
                        type="button"
                        onClick={() => setLightboxImg(img)}
                        aria-label="Perbesar gambar"
                        className="block w-full aspect-[16/10] overflow-hidden bg-muted cursor-pointer"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.fileUrl}
                          alt={img.caption || img.fileName}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </button>
                      <div className="flex items-center justify-between gap-2 p-3">
                        <div className="min-w-0 space-y-0.5">
                          {img.caption && (
                            <p className="text-xs font-semibold text-foreground line-clamp-1">
                              {img.caption}
                            </p>
                          )}
                          <p className="text-[11px] text-muted-foreground">
                            Diunggah {formatTanggalID(img.createdAt)}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-8 shrink-0"
                          aria-label="Unduh gambar"
                          title="Unduh gambar"
                          onClick={() => void handleDownloadImage(img)}
                        >
                          <Download className="size-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Kolom Kanan (1/3): Timeline Riwayat Progres */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <History className="size-4 text-primary" />
              Riwayat Progres
            </CardTitle>
          </CardHeader>
          <CardContent>
            {riwayat.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">
                Belum ada riwayat perubahan tercatat.
              </p>
            ) : (
              <ol className="relative space-y-4 border-l border-border pl-4">
                {riwayat.map((r) => (
                  <li key={r.id} className="relative space-y-1">
                    <span className="absolute -left-[21px] top-1 size-2.5 rounded-full border-2 border-background bg-primary" />
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted-foreground">
                      <span className="font-semibold text-foreground">
                        {getUserName(r.changedBy)}
                      </span>
                      <span>{formatTanggalWaktuID(r.createdAt)}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <Badge variant="secondary" className="text-[10px]">
                        {formatPersen(r.bobotLama, 1)} →{" "}
                        {formatPersen(r.bobotBaru, 1)}
                      </Badge>
                      {r.statusLama !== r.statusBaru && (
                        <Badge variant="outline" className="text-[10px]">
                          {STATUS_META[r.statusLama].label} →{" "}
                          {STATUS_META[r.statusBaru].label}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {r.catatan}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Lightbox Dialog */}
      <Dialog
        open={Boolean(lightboxImg)}
        onOpenChange={(open) => !open && setLightboxImg(null)}
      >
        <DialogContent className="w-[calc(100vw-1rem)] sm:max-w-3xl p-2 overflow-hidden">
          <DialogHeader className="flex-row items-start justify-between gap-2 px-3 pt-2 pb-1 pr-10 space-y-0">
            <div className="min-w-0 space-y-0.5">
              <DialogTitle className="text-sm truncate">
                {lightboxImg?.caption || "Dokumentasi Foto"}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Diunggah {formatTanggalWaktuID(lightboxImg?.createdAt)}
              </DialogDescription>
            </div>
            {lightboxImg && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8 shrink-0"
                aria-label="Unduh gambar"
                title="Unduh gambar"
                onClick={() => void handleDownloadImage(lightboxImg)}
              >
                <Download className="size-4" />
              </Button>
            )}
          </DialogHeader>
          {lightboxImg && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={lightboxImg.fileUrl}
              alt={lightboxImg.caption || lightboxImg.fileName}
              className="max-h-[70vh] w-full rounded-lg object-contain bg-muted"
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog Update Bobot Cepat */}
      <Dialog open={openQuickUpdate} onOpenChange={setOpenQuickUpdate}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update Bobot &amp; Status Cepat</DialogTitle>
            <DialogDescription>
              Perubahan akan otomatis tercatat pada timeline Riwayat Progres.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Bobot Progres (%)</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  className="h-8 w-20 text-right font-semibold"
                  value={nextBobot}
                  onChange={(e) => {
                    const n = Math.min(
                      100,
                      Math.max(0, Number(e.target.value) || 0)
                    );
                    setNextBobot(n);
                    if (n === 100) setNextStatus("SELESAI");
                  }}
                />
              </div>
              <Slider
                value={[nextBobot]}
                min={0}
                max={100}
                step={0.5}
                showTooltip
                formatLabel={(v) => `${Number(v.toFixed(1))}%`}
                onValueChange={(val) => {
                  const n = val[0] ?? 0;
                  setNextBobot(n);
                  if (n === 100) setNextStatus("SELESAI");
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                items={statusItems}
                value={nextStatus}
                onValueChange={(v) =>
                  setNextStatus((v ?? "BERJALAN") as PekerjaanStatus)
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((st) => (
                    <SelectItem key={st} value={st}>
                      {STATUS_META[st].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Catatan Progres</Label>
              <Textarea
                rows={3}
                placeholder="Jelaskan progres terbaru atau kendala di lapangan…"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setOpenQuickUpdate(false)}
            >
              Batal
            </Button>
            <Button onClick={() => void handleQuickSave()}>Simpan Progres</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={openAjukanHapus} onOpenChange={setOpenAjukanHapus}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajukan Hapus</DialogTitle>
            <DialogDescription>
              Data <strong>{pekerjaan.nomer}</strong> belum dihapus. Admin meninjau alasan Anda terlebih dahulu.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="alasanHapus">Alasan Hapus</Label>
            <Textarea
              id="alasanHapus"
              rows={4}
              value={alasanHapus}
              onChange={(event) => setAlasanHapus(event.target.value)}
              placeholder="Jelaskan mengapa data ini perlu dihapus"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpenAjukanHapus(false)}
              disabled={submittingHapus}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={submittingHapus}
              onClick={() => {
                const alasan = alasanHapus.trim();
                if (alasan.length < 5) {
                  toast.error("Alasan hapus wajib diisi (min. 5 karakter).");
                  return;
                }
                setSubmittingHapus(true);
                void ajukanHapus(pekerjaan.id, alasan)
                  .then((res) => {
                    if (!res.ok || !res.data) {
                      toast.error(res.error ?? "Gagal mengirim pengajuan hapus.");
                      return;
                    }
                    toast.success("Pengajuan hapus terkirim.");
                    setOpenAjukanHapus(false);
                    router.push(`/pengajuan/${res.data.id}`);
                  })
                  .finally(() => setSubmittingHapus(false));
              }}
            >
              Kirim Pengajuan Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AlertDialog Hapus */}
      <AlertDialog open={openDelete} onOpenChange={setOpenDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Data Pekerjaan?</AlertDialogTitle>
            <AlertDialogDescription>
              Data <strong>{pekerjaan.nomer}</strong> akan dihapus (soft delete)
              dan tidak tampil lagi di daftar aktif maupun dashboard.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={async () => {
                const res = await deletePekerjaan(pekerjaan.id);
                if (!res.ok) {
                  toast.error(res.error ?? "Gagal menghapus pekerjaan.");
                  return;
                }
                toast.success(`Data "${pekerjaan.nomer}" dihapus.`);
                router.push("/pekerjaan");
              }}
            >
              Ya, Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
