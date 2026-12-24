"use client";

import * as React from "react";
import {
  CheckCircle2,
  FilePlus2,
  FileText,
  Upload,
  XCircle,
} from "lucide-react";
import { SquareLoader } from "@/components/ui/animated-loader-1";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { FileActionMenu } from "@/components/pekerjaan/file-action-menu";
import { isOfflineBrowser, toFriendlyActionError } from "@/lib/error-utils";
import { parseUploadApiResponse } from "@/lib/upload-client";
import {
  DOKUMEN_KELENGKAPAN_META,
  DOKUMEN_KELENGKAPAN_OPTIONS,
} from "@/lib/format";
import type {
  DokumenKelengkapanJenis,
  PekerjaanDokumenKelengkapan,
} from "@/types/domain";
import { toast } from "sonner";

type KelengkapanItem = Omit<PekerjaanDokumenKelengkapan, "pekerjaanId">;

export function DokumenKelengkapanCard({
  items,
  onChange,
  uploadedBy,
  onUploadingChange,
  revisiNotes,
}: {
  items: KelengkapanItem[];
  onChange: React.Dispatch<React.SetStateAction<KelengkapanItem[]>>;
  uploadedBy: string;
  onUploadingChange?: (busy: boolean) => void;
  revisiNotes?: Record<string, string>;
}) {
  const [uploadingJenis, setUploadingJenis] = React.useState<
    Partial<Record<DokumenKelengkapanJenis, boolean>>
  >({});
  const [replacingId, setReplacingId] = React.useState<string | null>(null);

  const anyBusy =
    Object.values(uploadingJenis).some(Boolean) || Boolean(replacingId);
  React.useEffect(() => {
    onUploadingChange?.(anyBusy);
  }, [anyBusy, onUploadingChange]);

  const handleUpload = async (
    jenis: DokumenKelengkapanJenis,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    if (isOfflineBrowser()) {
      toast.info(
        "Koneksi internet terputus. Unggah file membutuhkan internet."
      );
      return;
    }

    const label = DOKUMEN_KELENGKAPAN_META[jenis].label;
    setUploadingJenis((prev) => ({ ...prev, [jenis]: true }));
    let success = 0;
    let fail = 0;

    try {
      for (const file of files) {
        try {
          const fd = new FormData();
          fd.append("file", file);
          fd.append("kind", "kelengkapan");
          const res = await fetch("/api/upload", { method: "POST", body: fd });
          const json = await parseUploadApiResponse(res);
          if (!res.ok || !json.fileUrl) {
            fail += 1;
            if (fail <= 3) {
              toast.error(json.error || `Gagal mengunggah ${file.name}.`);
            }
            continue;
          }
          success += 1;
          onChange((prev) => [
            ...prev,
            {
              id: `kel-${jenis}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              jenis,
              fileUrl: json.fileUrl!,
              fileName: json.fileName ?? file.name,
              mimeType:
                json.mimeType ?? file.type ?? "application/octet-stream",
              fileSize: json.fileSize ?? file.size,
              urutan: prev.filter((x) => x.jenis === jenis).length + 1,
              uploadedBy,
              createdAt: new Date().toISOString(),
            },
          ]);
        } catch {
          fail += 1;
        }
      }

      if (success > 0 && fail === 0) {
        toast.success(`${success} file ${label} berhasil diunggah.`);
      } else if (success > 0 && fail > 0) {
        toast.warning(`${success} file ${label} berhasil, ${fail} gagal.`);
      }
    } catch (err) {
      toast.error(toFriendlyActionError(err).error);
    } finally {
      setUploadingJenis((prev) => ({ ...prev, [jenis]: false }));
    }
  };

  const handleReplace = async (target: KelengkapanItem, file: File) => {
    if (isOfflineBrowser()) {
      toast.info(
        "Koneksi internet terputus. Mengganti file membutuhkan internet."
      );
      return;
    }

    const label = DOKUMEN_KELENGKAPAN_META[target.jenis].label;
    setReplacingId(target.id);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "kelengkapan");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await parseUploadApiResponse(res);
      if (!res.ok || !json.fileUrl) {
        toast.error(json.error || `Gagal mengganti ${target.fileName}.`);
        return;
      }
      onChange((prev) =>
        prev.map((item) =>
          item.id === target.id
            ? {
                ...item,
                fileUrl: json.fileUrl!,
                fileName: json.fileName ?? file.name,
                mimeType:
                  json.mimeType ?? file.type ?? "application/octet-stream",
                fileSize: json.fileSize ?? file.size,
                uploadedBy,
                createdAt: new Date().toISOString(),
              }
            : item
        )
      );
      toast.success(`File ${label} diganti menjadi "${file.name}".`);
    } catch (err) {
      toast.error(toFriendlyActionError(err).error);
    } finally {
      setReplacingId(null);
    }
  };

  const completedCount = DOKUMEN_KELENGKAPAN_OPTIONS.filter((jenis) =>
    items.some((item) => item.jenis === jenis)
  ).length;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-1.5 text-sm font-semibold">
            <FilePlus2 className="size-4 shrink-0 text-primary" />
            Dokumen Kelengkapan
          </CardTitle>
          <Badge
            variant="outline"
            className={
              completedCount === 4
                ? "shrink-0 border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                : "shrink-0 text-muted-foreground"
            }
          >
            {completedCount}/4 lengkap
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {DOKUMEN_KELENGKAPAN_OPTIONS.map((jenis) => {
          const meta = DOKUMEN_KELENGKAPAN_META[jenis];
          const groupFiles = items.filter((item) => item.jenis === jenis);
          const busy = Boolean(uploadingJenis[jenis]);
          const inputId = `dok-kelengkapan-${jenis}`;
          const revisiMsg = revisiNotes?.[`kelengkapan_${jenis}`];

          return (
            <div
              key={jenis}
              className="flex flex-col gap-2 rounded-lg border border-border bg-muted/20 p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {meta.label}
                  </p>
                  {groupFiles.length > 0 ? (
                    <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="size-3.5 shrink-0 text-rose-500" />
                  )}
                </div>
                <div className="relative shrink-0">
                  <input
                    id={inputId}
                    type="file"
                    multiple
                    className="peer sr-only"
                    disabled={busy}
                    onChange={(e) => void handleUpload(jenis, e)}
                  />
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Label
                          htmlFor={inputId}
                          title={`Upload ${meta.label}`}
                          aria-label={`Upload ${meta.label}`}
                          className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-input bg-background text-foreground transition-colors hover:bg-muted peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-1 peer-disabled:pointer-events-none peer-disabled:opacity-50 sm:size-7"
                        >
                          {busy ? (
                            <SquareLoader size="xs" />
                          ) : (
                            <Upload className="size-3.5" />
                          )}
                        </Label>
                      }
                    />
                    <TooltipContent>Upload {meta.label}</TooltipContent>
                  </Tooltip>
                </div>
              </div>

              {revisiMsg && (
                <p className="rounded-md border border-orange-300 bg-orange-50 px-2 py-1 text-[11px] text-orange-900 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-200">
                  Revisi: {revisiMsg}
                </p>
              )}

              {groupFiles.length > 0 && (
                <div className="divide-y divide-border rounded-md border border-border bg-card">
                  {groupFiles.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <FileText className="size-3.5 shrink-0 text-primary" />
                        <p
                          className="truncate text-xs font-medium text-foreground"
                          title={file.fileName}
                        >
                          {file.fileName}
                        </p>
                      </div>
                      <FileActionMenu
                        fileUrl={file.fileUrl}
                        fileName={file.fileName}
                        busy={replacingId === file.id}
                        onReplace={(nextFile) => handleReplace(file, nextFile)}
                        onDelete={() =>
                          onChange((prev) =>
                            prev.filter((item) => item.id !== file.id)
                          )
                        }
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
