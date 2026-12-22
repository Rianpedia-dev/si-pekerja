"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Hammer, Package } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { AnimatedLoader } from "@/components/ui/animated-loader-1";
import { PekerjaanForm } from "@/components/pekerjaan/pekerjaan-form";
import { KATEGORI_META } from "@/lib/format";
import type { PekerjaanKategori } from "@/types/domain";

function parseKategoriParam(raw: string | null): PekerjaanKategori | null {
  if (raw === "PENGADAAN_BARANG_JASA" || raw === "REHAB_RENOVASI") {
    return raw;
  }
  return null;
}

function PekerjaanBaruContent() {
  const searchParams = useSearchParams();
  const kategori = parseKategoriParam(searchParams.get("kategori"));

  if (kategori) {
    return <PekerjaanForm mode="create" initialKategori={kategori} />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 py-2 sm:py-6">
      <div className="space-y-1">
        <h2 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
          Pilih Bagian Input Pekerjaan
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Tentukan jenis pekerjaan terlebih dahulu sebelum mengisi formulir.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link
          href="/pekerjaan/baru?kategori=PENGADAAN_BARANG_JASA"
          className="group block focus:outline-none"
        >
          <Card className="h-full border-border transition-all duration-200 hover:border-sky-400 hover:shadow-md group-focus-visible:ring-2 group-focus-visible:ring-ring">
            <CardContent className="flex h-full flex-col justify-between gap-5 p-5 sm:p-6">
              <div className="space-y-3">
                <div className="flex size-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/70 dark:text-sky-300">
                  <Package className="size-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-semibold text-foreground group-hover:text-sky-700 dark:group-hover:text-sky-300">
                    {KATEGORI_META.PENGADAAN_BARANG_JASA.label}
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {KATEGORI_META.PENGADAAN_BARANG_JASA.description}
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
                <span>Mulai Input</span>
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link
          href="/pekerjaan/baru?kategori=REHAB_RENOVASI"
          className="group block focus:outline-none"
        >
          <Card className="h-full border-border transition-all duration-200 hover:border-amber-400 hover:shadow-md group-focus-visible:ring-2 group-focus-visible:ring-ring">
            <CardContent className="flex h-full flex-col justify-between gap-5 p-5 sm:p-6">
              <div className="space-y-3">
                <div className="flex size-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/70 dark:text-amber-300">
                  <Hammer className="size-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-semibold text-foreground group-hover:text-amber-700 dark:group-hover:text-amber-300">
                    {KATEGORI_META.REHAB_RENOVASI.label}
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {KATEGORI_META.REHAB_RENOVASI.description}
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <span>Mulai Input</span>
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}

export default function PekerjaanBaruPage() {
  return (
    <React.Suspense fallback={<AnimatedLoader fullScreen={false} />}>
      <PekerjaanBaruContent />
    </React.Suspense>
  );
}
