"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, WifiOff } from "lucide-react";
import { SquareLoader } from "@/components/ui/animated-loader-1";
import { useNetworkStatus } from "@/hooks/use-network-status";
import { toast } from "sonner";

export function NetworkStatusBanner() {
  const router = useRouter();
  const { isOnline, wasOffline, checking, checkConnection } =
    useNetworkStatus();
  const prevOnline = React.useRef(true);

  React.useEffect(() => {
    if (!prevOnline.current && isOnline && wasOffline) {
      toast.success("Koneksi internet kembali normal.");
      router.refresh();
    }
    prevOnline.current = isOnline;
  }, [isOnline, wasOffline, router]);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print sticky top-0 z-50 border-b border-amber-300/80 bg-amber-50 px-3 py-2 text-amber-950 dark:border-amber-800 dark:bg-amber-950/90 dark:text-amber-100"
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <WifiOff className="size-4 shrink-0 text-amber-700 dark:text-amber-300" />
          <p className="leading-snug">
            <strong className="font-semibold">Tidak ada koneksi internet.</strong>{" "}
            <span className="hidden sm:inline">
              Jangan khawatir, halaman tetap aman — sistem akan pulih otomatis saat tersambung.
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => void checkConnection()}
          disabled={checking}
          className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-amber-400/70 bg-background/80 px-2.5 text-[11px] font-medium text-foreground transition-colors hover:bg-background disabled:opacity-60"
        >
          {checking ? (
            <SquareLoader size="xs" />
          ) : (
            <RefreshCw className="size-3" />
          )}
          {checking ? "Memeriksa…" : "Coba Lagi"}
        </button>
      </div>
    </div>
  );
}
