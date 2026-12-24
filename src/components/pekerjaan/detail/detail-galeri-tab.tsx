"use client";

import * as React from "react";
import { Download, ImageIcon, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatTanggalID, formatTanggalWaktuID } from "@/lib/format";
import { isDemoFileUrl, withDownloadParam } from "@/lib/upload-client";
import type { PekerjaanGambar } from "@/types/domain";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function DetailGaleriTab({
  gambar,
  canDownloadImage,
}: {
  gambar: PekerjaanGambar[];
  canDownloadImage: boolean;
}) {
  const [lightboxImg, setLightboxImg] = React.useState<PekerjaanGambar | null>(
    null
  );

  const handleDownloadImage = React.useCallback(async (img: PekerjaanGambar) => {
    if (isDemoFileUrl(img.fileUrl)) {
      toast.info(
        "Ini gambar contoh (data demo). Unggah gambar asli untuk mengunduh."
      );
      return;
    }
    const downloadName = img.fileName?.trim() || `foto-pekerjaan-${img.id}`;
    try {
      let blobUrl: string | null = null;
      let href = withDownloadParam(img.fileUrl, downloadName);

      if (img.fileUrl.startsWith("data:") || img.fileUrl.startsWith("/")) {
        const res = await fetch(href);
        if (!res.ok) throw new Error("Gagal mengambil file gambar.");
        const blob = await res.blob();
        blobUrl = URL.createObjectURL(blob);
        href = blobUrl;
      }

      const link = document.createElement("a");
      link.href = href;
      link.download = downloadName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      if (blobUrl) {
        setTimeout(() => URL.revokeObjectURL(blobUrl!), 1000);
      }
      toast.success("Mengunduh gambar pekerjaan…");
    } catch {
      toast.error("Gagal mengunduh gambar.");
    }
  }, []);

  if (gambar.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border py-12 text-muted-foreground">
        <ImageIcon className="size-8 opacity-60" />
        <p className="text-xs">Belum ada gambar lapangan.</p>
      </div>
    );
  }

  return (
    <>
      <div
        className={cn(
          "grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4",
          gambar.length >= 3 && "xl:grid-cols-3"
        )}
      >
        {gambar.map((img) => {
          const isDemo = isDemoFileUrl(img.fileUrl);
          return (
          <div
            key={img.id}
            className="group overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-primary/50"
          >
            <button
              type="button"
              onClick={() => {
                if (isDemo) {
                  toast.info(
                    "Ini gambar contoh (data demo). Unggah gambar asli untuk memperbesar."
                  );
                  return;
                }
                setLightboxImg(img);
              }}
              aria-label="Perbesar gambar"
              className="relative block aspect-[16/10] w-full cursor-pointer overflow-hidden bg-muted"
            >
              {isDemo ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-muted-foreground">
                  <ImageIcon className="size-7 opacity-60" />
                  <span className="px-2 text-[11px] font-medium">
                    Contoh Gambar (Demo)
                  </span>
                </div>
              ) : (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.fileUrl}
                    alt={img.caption || img.fileName}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="pointer-events-none absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-background/85 px-2 py-1 text-[10px] font-medium text-foreground opacity-0 shadow-sm backdrop-blur-sm transition-opacity group-hover:opacity-100">
                    <ZoomIn className="size-3" />
                    Perbesar
                  </span>
                </>
              )}
            </button>
            <div className="flex items-center justify-between gap-2 p-3">
              <div className="min-w-0 space-y-0.5">
                <p className="truncate text-xs font-medium text-foreground">
                  {img.caption || img.fileName}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Diunggah {formatTanggalID(img.createdAt)}
                </p>
              </div>
              {canDownloadImage && (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        className="size-9 shrink-0 sm:size-8"
                        aria-label="Unduh gambar"
                        onClick={() => void handleDownloadImage(img)}
                      >
                        <Download className="size-3.5" />
                      </Button>
                    }
                  />
                  <TooltipContent>Unduh gambar</TooltipContent>
                </Tooltip>
              )}
            </div>
          </div>
          );
        })}
      </div>

      <Dialog
        open={Boolean(lightboxImg)}
        onOpenChange={(open) => !open && setLightboxImg(null)}
      >
        <DialogContent className="flex max-h-[92dvh] w-[calc(100vw-1rem)] flex-col overflow-hidden p-2 sm:max-w-3xl sm:p-3">
          <DialogHeader className="flex-row items-start justify-between gap-2 space-y-0 px-2 pt-1.5 pr-9 pb-1">
            <div className="min-w-0 space-y-0.5">
              <DialogTitle className="truncate text-sm">
                {lightboxImg?.caption || lightboxImg?.fileName || "Foto Pekerjaan"}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Diunggah {formatTanggalWaktuID(lightboxImg?.createdAt)}
              </DialogDescription>
            </div>
            {lightboxImg && canDownloadImage && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      className="size-9 shrink-0 sm:size-8"
                      aria-label="Unduh gambar"
                      onClick={() => void handleDownloadImage(lightboxImg)}
                    >
                      <Download className="size-3.5" />
                    </Button>
                  }
                />
                <TooltipContent>Unduh gambar</TooltipContent>
              </Tooltip>
            )}
          </DialogHeader>
          {lightboxImg && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={lightboxImg.fileUrl}
              alt={lightboxImg.caption || lightboxImg.fileName}
              className="max-h-[72dvh] min-h-0 w-full flex-1 rounded-lg bg-muted object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
