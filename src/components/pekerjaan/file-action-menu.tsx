"use client";

import * as React from "react";
import {
  Download,
  Eye,
  MoreHorizontal,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { SquareLoader } from "@/components/ui/animated-loader-1";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { isDemoFileUrl, withDownloadParam } from "@/lib/upload-client";
import { cn } from "@/lib/utils";

export function FileActionMenu({
  fileUrl,
  fileName,
  accept,
  busy = false,
  triggerClassName,
  triggerVariant = "ghost",
  onReplace,
  onDelete,
}: {
  fileUrl: string;
  fileName: string;
  accept?: string;
  busy?: boolean;
  triggerClassName?: string;
  triggerVariant?: "ghost" | "secondary" | "outline";
  onReplace: (file: File) => void | Promise<void>;
  onDelete: () => void;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const isMock = isDemoFileUrl(fileUrl);
  const downloadUrl = isMock ? "#" : withDownloadParam(fileUrl, fileName);

  const handleMockBlock = (
    e: React.MouseEvent<HTMLAnchorElement>,
    action: "melihat" | "mengunduh"
  ) => {
    if (isMock) {
      e.preventDefault();
      toast.info(
        `Ini file contoh (data demo). Unggah file asli untuk ${action}.`
      );
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="sr-only"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) {
            void onReplace(file);
          }
        }}
      />
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant={triggerVariant}
              size="icon"
              disabled={busy}
              className={cn("size-8 shrink-0 sm:size-7", triggerClassName)}
              aria-label={`Aksi untuk ${fileName}`}
              title={`Aksi untuk ${fileName}`}
            >
              {busy ? (
                <SquareLoader size="xs" />
              ) : (
                <MoreHorizontal className="size-4" />
              )}
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuItem
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            <RefreshCw className="size-3.5" />
            <span>Ganti</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            render={
              <a
                href={isMock ? "#" : fileUrl}
                target={isMock ? undefined : "_blank"}
                rel="noreferrer"
                onClick={(e) => handleMockBlock(e, "melihat")}
              />
            }
          >
            <Eye className="size-3.5" />
            <span>Lihat</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            render={
              <a
                href={downloadUrl}
                download={isMock ? undefined : fileName}
                onClick={(e) => handleMockBlock(e, "mengunduh")}
              />
            }
          >
            <Download className="size-3.5" />
            <span>Download</span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={onDelete}>
            <Trash2 className="size-3.5" />
            <span>Hapus</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
