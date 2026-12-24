"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PekerjaanForm } from "@/components/pekerjaan/pekerjaan-form";
import { AccessDenied } from "@/components/shared/access-denied";
import { useAppStore } from "@/components/providers/app-store";
import { pengajuanToEditablePekerjaan } from "@/lib/pengajuan-helpers";

export default function EditPengajuanPage() {
  const params = useParams<{ id: string }>();
  const { db, currentUser } = useAppStore();
  const pengajuan = (db.pengajuan ?? []).find((item) => item.id === params.id);

  if (currentUser.role !== "admin") {
    return (
      <AccessDenied
        title="Khusus Admin"
        description="Hanya Admin yang dapat mengedit isi usulan pengajuan perubahan dari Operator."
      />
    );
  }

  if (!pengajuan || pengajuan.tipe !== "UBAH") {
    return (
      <Card className="mx-auto my-12 max-w-md">
        <CardContent className="space-y-4 py-10 text-center">
          <p className="text-base font-semibold">Pengajuan tidak ditemukan</p>
          <Button render={<Link href="/pengajuan" />}>
            <ArrowLeft className="mr-1.5 size-4" />
            Kembali ke Daftar Pengajuan
          </Button>
        </CardContent>
      </Card>
    );
  }

  const editableStatus =
    pengajuan.status === "MENUNGGU" ||
    pengajuan.status === "PERLU_REVISI" ||
    pengajuan.status === "DITOLAK";

  if (!editableStatus) {
    return (
      <Card className="mx-auto my-12 max-w-lg">
        <CardContent className="space-y-4 py-10 text-center">
          <p className="text-base font-semibold">
            Pengajuan ini sudah tidak dapat diedit
          </p>
          <p className="text-xs text-muted-foreground">
            Hanya pengajuan berstatus Menunggu, Perlu Revisi, atau Ditolak yang
            dapat diedit oleh Admin.
          </p>
          <Button render={<Link href={`/pengajuan/${pengajuan.id}`} />}>
            <ArrowLeft className="mr-1.5 size-4" />
            Kembali ke Detail Pengajuan
          </Button>
        </CardContent>
      </Card>
    );
  }

  const initialData = pengajuanToEditablePekerjaan(pengajuan);

  return (
    <div className="space-y-4">
      <Alert className="border-indigo-300 bg-indigo-50 text-indigo-950 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-100">
        <AlertTitle className="text-xs font-semibold">
          Mode Edit Pengajuan oleh Admin
        </AlertTitle>
        <AlertDescription className="text-xs">
          Perubahan yang Anda simpan akan memperbarui usulan pengajuan ini dan
          mengirim notifikasi ke Operator pengaju. Data pekerjaan asli belum
          berubah hingga pengajuan disetujui & diterapkan.
        </AlertDescription>
      </Alert>
      <PekerjaanForm
        mode="admin_edit_request"
        initialData={initialData}
        pengajuanId={pengajuan.id}
        initialAlasan={pengajuan.alasanPengajuan}
        adminCatatan={pengajuan.catatanAdmin}
        revisiFieldNotes={pengajuan.catatanRevisiField}
      />
    </div>
  );
}
