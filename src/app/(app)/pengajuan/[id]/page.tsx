"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, AlertTriangle, Pencil, RotateCcw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  PengajuanStatusBadge,
  PengajuanTipeBadge,
  StatusBadge,
} from "@/components/shared/badges";
import { PengajuanDiffView } from "@/components/pengajuan/pengajuan-diff-view";
import { PengajuanReviewPanel } from "@/components/pengajuan/pengajuan-review-panel";
import { useAppStore } from "@/components/providers/app-store";
import { diffPekerjaan } from "@/lib/diff-pekerjaan";
import { formatRupiah, formatTanggalWaktuID } from "@/lib/format";
import { toast } from "sonner";

function sameInstant(a: string, b: string) {
  return new Date(a).getTime() === new Date(b).getTime();
}

export default function PengajuanDetailPage() {
  const params = useParams<{ id: string }>();
  const {
    db,
    currentUser,
    getUserName,
    getInstansiName,
    getPerusahaanName,
    setujuiPengajuan,
    tolakPengajuan,
    mintaRevisiPengajuan,
    batalkanPengajuan,
  } = useAppStore();
  const pengajuan = (db.pengajuan ?? []).find((item) => item.id === params.id);
  const [busy, setBusy] = React.useState(false);

  if (!pengajuan) {
    return (
      <Card className="mx-auto my-12 max-w-md">
        <CardContent className="space-y-4 py-10 text-center">
          <p className="text-base font-semibold">Pengajuan tidak ditemukan</p>
          <Button render={<Link href="/pengajuan" />}>
            <ArrowLeft className="mr-1.5 size-4" />
            Kembali
          </Button>
        </CardContent>
      </Card>
    );
  }

  const isAdmin = currentUser.role === "admin";
  const isOwner = pengajuan.diajukanOleh === currentUser.id;
  const live = db.pekerjaan.find((item) => item.id === pengajuan.pekerjaanId);
  const conflict = Boolean(
    live && !sameInstant(live.updatedAt, pengajuan.baseUpdatedAt)
  );
  const sebelum = pengajuan.dataSebelum;
  const diff =
    pengajuan.tipe === "UBAH" && pengajuan.dataUsulan
      ? diffPekerjaan(sebelum, pengajuan.dataUsulan, {
          instansiName: getInstansiName,
          perusahaanName: getPerusahaanName,
        })
      : null;

  const revisiEntries = Object.entries(pengajuan.catatanRevisiField ?? {});
  const isReviewableByAdmin =
    isAdmin &&
    (pengajuan.status === "MENUNGGU" ||
      pengajuan.status === "PERLU_REVISI" ||
      pengajuan.status === "DITOLAK");
  const canOperatorRevise =
    isOwner &&
    !isAdmin &&
    pengajuan.tipe === "UBAH" &&
    (pengajuan.status === "PERLU_REVISI" || pengajuan.status === "DITOLAK");
  const canOperatorCancel =
    isOwner &&
    !isAdmin &&
    (pengajuan.status === "MENUNGGU" || pengajuan.status === "PERLU_REVISI");

  const handleApprove = async (catatanAdmin: string) => {
    setBusy(true);
    const res = await setujuiPengajuan(pengajuan.id, catatanAdmin);
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error ?? "Gagal menyetujui pengajuan.");
      return;
    }
    toast.success("Pengajuan disetujui dan diterapkan.");
  };

  const handleReject = async (
    catatanAdmin: string,
    revisiFields: Record<string, string>
  ) => {
    setBusy(true);
    const res = await tolakPengajuan(pengajuan.id, catatanAdmin, revisiFields);
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error ?? "Gagal menolak pengajuan.");
      return;
    }
    toast.success("Pengajuan ditolak dan notifikasi dikirim.");
  };

  const handleRequestRevision = async (
    catatanAdmin: string,
    revisiFields: Record<string, string>
  ) => {
    setBusy(true);
    const res = await mintaRevisiPengajuan(
      pengajuan.id,
      catatanAdmin,
      revisiFields
    );
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error ?? "Gagal meminta revisi.");
      return;
    }
    toast.success("Permintaan revisi dikirim ke Operator.");
  };

  return (
    <div className="space-y-4 pb-28">
      <Button variant="outline" className="h-9 px-2.5 text-xs md:h-8" render={<Link href="/pengajuan" />}>
        <ArrowLeft className="mr-1 size-4" />
        Daftar Pengajuan
      </Button>

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <PengajuanTipeBadge tipe={pengajuan.tipe} />
              <PengajuanStatusBadge status={pengajuan.status} />
              {pengajuan.dieditOlehAdmin && (
                <Badge
                  variant="outline"
                  className="border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                >
                  <Pencil className="mr-1 size-3" />
                  Diedit Admin
                  {pengajuan.adminEditedAt
                    ? ` · ${formatTanggalWaktuID(pengajuan.adminEditedAt)}`
                    : ""}
                </Badge>
              )}
            </div>
            {canOperatorRevise && (
              <Button
                size="sm"
                className="h-8 text-xs"
                render={<Link href={`/pengajuan/${pengajuan.id}/revisi`} />}
              >
                <RotateCcw className="mr-1.5 size-3.5" />
                Perbaiki & Ajukan Ulang
              </Button>
            )}
          </div>
          <div>
            <CardTitle className="text-base">{sebelum.namaPekerjaan}</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              {sebelum.nomer} · {getUserName(pengajuan.diajukanOleh)} ·{" "}
              {formatTanggalWaktuID(pengajuan.createdAt)}
            </p>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-lg border bg-muted/40 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Alasan dari Operator
            </p>
            <p className="mt-1 text-sm whitespace-pre-wrap">
              {pengajuan.alasanPengajuan}
            </p>
          </div>
          {pengajuan.catatanAdmin?.trim() && (
            <div className="rounded-lg border border-orange-200 bg-orange-50/50 p-3 dark:border-orange-900 dark:bg-orange-950/20">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Catatan Admin
              </p>
              <p className="mt-1 text-sm whitespace-pre-wrap">
                {pengajuan.catatanAdmin}
              </p>
            </div>
          )}
          {revisiEntries.length > 0 && (
            <div className="rounded-lg border border-orange-300 bg-orange-50/70 p-3 dark:border-orange-800 dark:bg-orange-950/30">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-orange-800 dark:text-orange-300">
                Bagian yang Perlu Direvisi ({revisiEntries.length})
              </p>
              <ul className="mt-2 space-y-1.5 text-xs">
                {revisiEntries.map(([field, note]) => {
                  const matchedLabel =
                    diff?.allFields.find((f) => f.field === field)?.label ??
                    field;
                  return (
                    <li
                      key={field}
                      className="flex flex-wrap items-baseline gap-1.5"
                    >
                      <Badge
                        variant="outline"
                        className="border-orange-300 bg-background text-[10.5px] font-semibold text-orange-800 dark:border-orange-700 dark:text-orange-300"
                      >
                        {matchedLabel}
                      </Badge>
                      <span className="text-foreground/90">{note}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {conflict &&
        (pengajuan.status === "MENUNGGU" ||
          pengajuan.status === "PERLU_REVISI") && (
        <Alert className="border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
          <AlertTriangle className="size-4" />
          <AlertTitle className="text-xs font-semibold">
            Data asli telah berubah sejak pengajuan dibuat
          </AlertTitle>
          <AlertDescription className="text-xs">
            Admin sudah mengubah data ini setelah Operator mengirim pengajuan. Menyetujui akan menimpa data terbaru dengan usulan di bawah.
          </AlertDescription>
        </Alert>
      )}

      {pengajuan.tipe === "HAPUS" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Data yang diminta dihapus</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <Info label="No" value={sebelum.nomer} />
            <Info label="Nama" value={sebelum.namaPekerjaan} />
            <Info label="Instansi" value={getInstansiName(sebelum.instansiId)} />
            <Info label="Perusahaan" value={getPerusahaanName(sebelum.perusahaanId)} />
            <Info label="Nilai" value={formatRupiah(sebelum.nilaiKontrak)} />
            <div>
              <p className="text-[11px] text-muted-foreground">Status</p>
              <StatusBadge status={sebelum.status} />
            </div>
          </CardContent>
        </Card>
      )}

      {diff && <PengajuanDiffView diff={diff} />}

      {isReviewableByAdmin && (
        <PengajuanReviewPanel
          pengajuan={pengajuan}
          diff={diff}
          busy={busy}
          onApprove={handleApprove}
          onReject={handleReject}
          onRequestRevision={handleRequestRevision}
        />
      )}

      {(canOperatorRevise || canOperatorCancel) && (
        <div className="flex flex-wrap justify-end gap-2">
          {canOperatorCancel && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void batalkanPengajuan(pengajuan.id)
                  .then((res) => {
                    if (!res.ok) {
                      toast.error(res.error ?? "Gagal membatalkan pengajuan.");
                      return;
                    }
                    toast.success("Pengajuan dibatalkan.");
                  })
                  .finally(() => setBusy(false));
              }}
            >
              Batalkan Pengajuan
            </Button>
          )}
          {canOperatorRevise && (
            <Button
              type="button"
              disabled={busy}
              render={<Link href={`/pengajuan/${pengajuan.id}/revisi`} />}
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Perbaiki & Ajukan Ulang
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  );
}
