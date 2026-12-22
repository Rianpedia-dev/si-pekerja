"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  PengajuanStatusBadge,
  PengajuanTipeBadge,
  StatusBadge,
} from "@/components/shared/badges";
import { PengajuanDiffView } from "@/components/pengajuan/pengajuan-diff-view";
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
    batalkanPengajuan,
  } = useAppStore();
  const pengajuan = (db.pengajuan ?? []).find((item) => item.id === params.id);
  const [catatan, setCatatan] = React.useState("");
  const [openApprove, setOpenApprove] = React.useState(false);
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

  const decide = async (kind: "approve" | "reject") => {
    if (kind === "reject" && catatan.trim().length < 3) {
      toast.error("Catatan penolakan wajib diisi (min. 3 karakter).");
      return;
    }
    setBusy(true);
    const res =
      kind === "approve"
        ? await setujuiPengajuan(pengajuan.id, catatan.trim())
        : await tolakPengajuan(pengajuan.id, catatan.trim());
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error ?? "Gagal menyimpan keputusan.");
      return;
    }
    setOpenApprove(false);
    toast.success(kind === "approve" ? "Pengajuan disetujui dan diterapkan." : "Pengajuan ditolak.");
  };

  return (
    <div className="space-y-4 pb-28">
      <Button variant="outline" className="h-9 px-2.5 text-xs md:h-8" render={<Link href="/pengajuan" />}>
        <ArrowLeft className="mr-1 size-4" />
        Daftar Pengajuan
      </Button>

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <PengajuanTipeBadge tipe={pengajuan.tipe} />
            <PengajuanStatusBadge status={pengajuan.status} />
          </div>
          <div>
            <CardTitle className="text-base">{sebelum.namaPekerjaan}</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              {sebelum.nomer} · {getUserName(pengajuan.diajukanOleh)} · {formatTanggalWaktuID(pengajuan.createdAt)}
            </p>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border bg-muted/40 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Alasan dari Operator
            </p>
            <p className="mt-1 text-sm whitespace-pre-wrap">{pengajuan.alasanPengajuan}</p>
          </div>
          {pengajuan.catatanAdmin?.trim() && pengajuan.status !== "MENUNGGU" && (
            <div className="mt-3 rounded-lg border p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Catatan Admin
              </p>
              <p className="mt-1 text-sm whitespace-pre-wrap">{pengajuan.catatanAdmin}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {conflict && pengajuan.status === "MENUNGGU" && (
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

      {pengajuan.status === "MENUNGGU" && isAdmin && (
        <div className="sticky bottom-3 z-20 rounded-xl border bg-background/95 p-3 shadow-lg backdrop-blur">
          <div className="space-y-2">
            <Label htmlFor="catatanAdmin">Catatan Admin</Label>
            <Textarea
              id="catatanAdmin"
              rows={2}
              value={catatan}
              onChange={(event) => setCatatan(event.target.value)}
              placeholder="Opsional saat menyetujui. Wajib diisi jika menolak."
            />
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="border-rose-300 text-rose-700 hover:bg-rose-50"
                disabled={busy}
                onClick={() => void decide("reject")}
              >
                Tolak Pengajuan
              </Button>
              <Button type="button" disabled={busy} onClick={() => setOpenApprove(true)}>
                Setujui & Terapkan
              </Button>
            </div>
          </div>
        </div>
      )}

      {pengajuan.status === "MENUNGGU" && isOwner && !isAdmin && (
        <div className="flex justify-end">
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
        </div>
      )}

      <AlertDialog open={openApprove} onOpenChange={setOpenApprove}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Setujui dan terapkan pengajuan?</AlertDialogTitle>
            <AlertDialogDescription>
              {pengajuan.tipe === "HAPUS"
                ? "Data pekerjaan akan dihapus dari daftar aktif."
                : "Usulan Operator akan menggantikan data asli, termasuk foto dan lampiran, lalu dicatat di riwayat progres."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Batal</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={() => void decide("approve")}>
              Setujui & Terapkan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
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
