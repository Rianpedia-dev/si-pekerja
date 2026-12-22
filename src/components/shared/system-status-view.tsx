"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  FileQuestion,
  Home,
  RefreshCw,
  WifiOff,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SquareLoader } from "@/components/ui/animated-loader-1";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export type SystemStatusMode = "maintenance" | "offline" | "not-found";

interface SystemStatusViewProps {
  mode: SystemStatusMode;
  digest?: string;
  onRetry?: () => void;
  fullScreen?: boolean;
  homeHref?: string;
}

const MODE_COPY: Record<
  SystemStatusMode,
  {
    badge: string;
    title: string;
    description: string;
    hint: string;
  }
> = {
  maintenance: {
    badge: "Pemeliharaan Sistem",
    title: "Sistem Sedang dalam Pemeliharaan Singkat",
    description:
      "Kami sedang menyesuaikan layanan agar aplikasi kembali berjalan optimal. Data Anda tetap tersimpan dengan aman.",
    hint: "Silakan muat ulang halaman atau coba kembali beberapa saat lagi.",
  },
  offline: {
    badge: "Koneksi Terputus",
    title: "Tidak Ada Koneksi Internet",
    description:
      "Perangkat Anda sedang tidak terhubung ke internet. Halaman ini akan pulih otomatis begitu koneksi kembali.",
    hint: "Periksa Wi-Fi atau data seluler Anda, lalu tekan Coba Hubungkan.",
  },
  "not-found": {
    badge: "Halaman Tidak Ditemukan",
    title: "Halaman yang Anda Cari Tidak Tersedia",
    description:
      "Tautan mungkin sudah dipindahkan atau alamat yang dimasukkan tidak sesuai.",
    hint: "Gunakan tombol di bawah untuk kembali ke halaman utama aplikasi.",
  },
};

export function SystemStatusView({
  mode,
  digest,
  onRetry,
  fullScreen = false,
  homeHref = "/dashboard",
}: SystemStatusViewProps) {
  const [copied, setCopied] = React.useState(false);
  const [retrying, setRetrying] = React.useState(false);

  const copy = MODE_COPY[mode];

  // Jika mode offline dan jaringan kembali online, picu retry otomatis
  React.useEffect(() => {
    if (mode !== "offline" || !onRetry) return;
    const handleOnline = () => {
      toast.success("Koneksi kembali terhubung. Memuat ulang halaman…");
      onRetry();
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [mode, onRetry]);

  const handleRetryClick = () => {
    if (!onRetry) {
      window.location.reload();
      return;
    }
    setRetrying(true);
    try {
      onRetry();
    } finally {
      setTimeout(() => setRetrying(false), 700);
    }
  };

  const handleCopyDigest = async () => {
    if (!digest) return;
    try {
      await navigator.clipboard.writeText(digest);
      setCopied(true);
      toast.success("Kode referensi disalin.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const Icon =
    mode === "offline"
      ? WifiOff
      : mode === "not-found"
        ? FileQuestion
        : Wrench;

  const iconTone =
    mode === "offline"
      ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
      : "bg-accent text-accent-foreground";

  return (
    <div
      className={cn(
        "relative flex w-full items-center justify-center overflow-hidden p-4",
        fullScreen
          ? "min-h-screen bg-background/25 backdrop-blur-[2px]"
          : "min-h-[65vh] rounded-lg border border-border bg-background/45 backdrop-blur-sm"
      )}
    >
      <div className="bg-loader-grid pointer-events-none absolute inset-0 opacity-45 dark:opacity-25" />

      <Card className="relative z-10 w-full max-w-md border-border">
        <CardContent className="flex flex-col items-center gap-4 px-5 py-7 text-center sm:px-7">
          <div
            className={cn(
              "flex size-14 items-center justify-center rounded-2xl",
              iconTone
            )}
          >
            <Icon className="size-7" />
          </div>

          <span className="rounded-full bg-secondary px-3 py-1 text-[11px] font-semibold text-secondary-foreground">
            {copy.badge}
          </span>

          <div className="space-y-1.5">
            <h2 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
              {copy.title}
            </h2>
            <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {copy.description}
            </p>
            <p className="text-[11px] text-muted-foreground">{copy.hint}</p>
          </div>

          {digest && mode === "maintenance" && (
            <button
              type="button"
              onClick={() => void handleCopyDigest()}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/60 px-2.5 py-1 text-[11px] font-mono text-muted-foreground transition-colors hover:text-foreground"
              title="Salin kode referensi untuk dilaporkan ke Admin"
            >
              <span>Ref: #{digest.slice(0, 8).toUpperCase()}</span>
              {copied ? (
                <Check className="size-3 text-emerald-600" />
              ) : (
                <Copy className="size-3" />
              )}
            </button>
          )}

          <div className="flex w-full flex-col gap-2 pt-2 sm:w-auto sm:flex-row">
            {mode !== "not-found" && (
              <Button
                className="h-10 sm:h-9 w-full sm:w-auto"
                onClick={handleRetryClick}
                disabled={retrying}
              >
                {retrying ? (
                  <SquareLoader
                    size="xs"
                    className="mr-2"
                    squareClassName="bg-primary-foreground"
                  />
                ) : (
                  <RefreshCw className="size-4 mr-1.5" />
                )}
                {mode === "offline" ? "Coba Hubungkan" : "Muat Ulang"}
              </Button>
            )}

            <Button
              variant={mode === "not-found" ? "default" : "outline"}
              className="h-10 sm:h-9 w-full sm:w-auto"
              render={<Link href={homeHref} />}
            >
              <Home className="size-4 mr-1.5" />
              Ke Beranda
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
