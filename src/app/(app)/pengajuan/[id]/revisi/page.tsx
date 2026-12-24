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

export default function RevisiPengajuanPage() {
  const params = useParams<{ id: string }>();
  const { db, currentUser } = useAppStore();
  const pengajuan = (db.pengajuan ?? []).find((item) => item.id === params.id);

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

  if (
    currentUser.role !== "operator" ||
    pengajuan.diajukanOleh !== currentUser.id
  ) {
    return (
      <AccessDenied
        title="Revisi khusus pengaju"
        description="Hanya Operator pemilik pengajuan ini yang dapat memperbaiki dan mengirim ulang revisi."
      />
    );
  }

  if (
    pengajuan.status !== "PERLU_REVISI" &&
    pengajuan.status !== "DITOLAK"
  ) {
    return (
      <Card className="mx-auto my-12 max-w-lg">
        <CardContent className="space-y-4 py-10 text-center">
          <p className="text-base font-semibold">
            Pengajuan ini tidak sedang memerlukan revisi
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
      <Alert className="border-orange-300 bg-orange-50 text-orange-950 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-100">
        <AlertTitle className="text-xs font-semibold">
          Perbaiki & Ajukan Ulang Revisi
        </AlertTitle>
        <AlertDescription className="text-xs">
          Periksa catatan revisi dari Admin di bawah, perbaiki bagian yang
          diminta, lalu kirim ulang untuk ditinjau kembali.
        </AlertDescription>
      </Alert>
      <PekerjaanForm
        mode="revise_request"
        initialData={initialData}
        pengajuanId={pengajuan.id}
        initialAlasan={pengajuan.alasanPengajuan}
        adminCatatan={pengajuan.catatanAdmin}
        revisiFieldNotes={pengajuan.catatanRevisiField}
      />
    </div>
  );
}
