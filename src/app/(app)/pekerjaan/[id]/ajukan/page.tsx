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

export default function AjukanPerubahanPage() {
  const params = useParams<{ id: string }>();
  const { db, currentUser } = useAppStore();
  const pekerjaan = db.pekerjaan.find((item) => item.id === params.id && !item.deletedAt);
  const pending = (db.pengajuan ?? []).find(
    (item) => item.pekerjaanId === params.id && item.status === "MENUNGGU"
  );

  if (!pekerjaan) {
    return (
      <Card className="mx-auto my-12 max-w-md">
        <CardContent className="space-y-4 py-10 text-center">
          <p className="text-base font-semibold">Data pekerjaan tidak ditemukan</p>
          <Button render={<Link href="/pekerjaan" />}>
            <ArrowLeft className="mr-1.5 size-4" />
            Kembali ke Daftar
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (currentUser.role !== "operator" || pekerjaan.createdBy !== currentUser.id) {
    return (
      <AccessDenied
        title="Pengajuan khusus pemilik data"
        description="Hanya Operator yang membuat data ini yang dapat mengajukan perubahan. Admin mengubah data langsung dari tombol Edit."
      />
    );
  }

  if (pending) {
    return (
      <Card className="mx-auto my-12 max-w-lg">
        <CardContent className="space-y-4 py-10 text-center">
          <p className="text-base font-semibold">Sudah ada pengajuan yang menunggu</p>
          <p className="text-xs text-muted-foreground">
            Batalkan atau tunggu keputusan Admin sebelum membuat pengajuan baru pada data yang sama.
          </p>
          <Button render={<Link href={`/pengajuan/${pending.id}`} />}>Lihat Pengajuan</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Alert className="border-sky-300 bg-sky-50 text-sky-950 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100">
        <AlertTitle className="text-xs font-semibold">Pengajuan perubahan</AlertTitle>
        <AlertDescription className="text-xs">
          Isi form seperti biasa, lalu kirim. Data di daftar, dashboard, dan laporan tetap utuh sampai Admin menyetujui.
        </AlertDescription>
      </Alert>
      <PekerjaanForm mode="request_change" initialData={pekerjaan} />
    </div>
  );
}
