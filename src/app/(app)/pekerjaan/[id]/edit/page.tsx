"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PekerjaanForm } from "@/components/pekerjaan/pekerjaan-form";
import { AccessDenied } from "@/components/shared/access-denied";
import { useAppStore } from "@/components/providers/app-store";

export default function PekerjaanEditPage() {
  const params = useParams<{ id: string }>();
  const { db, canEditPekerjaan } = useAppStore();

  const pekerjaan = db.pekerjaan.find(
    (p) => p.id === params.id && !p.deletedAt
  );

  if (!pekerjaan) {
    return (
      <Card className="mx-auto max-w-md my-12">
        <CardContent className="py-10 text-center space-y-4">
          <p className="text-base font-semibold">
            Data pekerjaan tidak ditemukan
          </p>
          <Button render={<Link href="/pekerjaan" />}>
            <ArrowLeft className="size-4 mr-1.5" />
            Kembali ke Daftar
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!canEditPekerjaan(pekerjaan)) {
    return (
      <AccessDenied
        title="Tidak Diizinkan Mengedit Data Ini"
        description="Sebagai Operator, Anda hanya dapat mengubah data pekerjaan yang Anda input sendiri. Beralih ke Admin untuk mengedit seluruh data."
      />
    );
  }

  return <PekerjaanForm mode="edit" initialData={pekerjaan} />;
}
