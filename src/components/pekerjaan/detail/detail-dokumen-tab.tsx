"use client";

import * as React from "react";
import {
  CheckCircle2,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Lock,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatFileSize } from "@/lib/format";
import type { Pekerjaan, PekerjaanDokumentasi } from "@/types/domain";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function isDemoFileUrl(url?: string | null): boolean {
  return !url || url.startsWith("#");
}

export function DokumenDownloadIconButton({
  url,
  fileName,
  label,
  canDownload,
  className,
}: {
  url?: string | null;
  fileName?: string | null;
  label: string;
  canDownload: boolean;
  className?: string;
}) {
  if (!url) return null;

  if (!canDownload) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Badge
              variant="secondary"
              className={cn(
                "h-6 gap-1 px-2 text-[10px] font-medium text-muted-foreground",
                className
              )}
            >
              <Lock className="size-3" />
              Terbatas
            </Badge>
          }
        />
        <TooltipContent>
          Akses unduh hanya untuk Admin atau Operator pemilik data.
        </TooltipContent>
      </Tooltip>
    );
  }

  const demo = isDemoFileUrl(url);
  const tooltipText = demo
    ? "File contoh (data demo)"
    : `Unduh ${label}`;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={`Unduh ${label}`}
            className={cn(
              "size-9 shrink-0 sm:size-8",
              demo && "text-muted-foreground hover:text-foreground",
              className
            )}
            render={
              <a
                href={demo ? "#" : url}
                download={fileName ?? undefined}
                target={demo ? undefined : "_blank"}
                rel="noreferrer"
                onClick={(e) => {
                  if (demo) {
                    e.preventDefault();
                    toast.info(
                      "Ini file contoh (data demo). Unggah file asli untuk mengunduh."
                    );
                  }
                }}
              />
            }
          >
            <Download className="size-3.5" />
          </Button>
        }
      />
      <TooltipContent>{tooltipText}</TooltipContent>
    </Tooltip>
  );
}

type DocRow = {
  key: string;
  label: string;
  category: "rab" | "jaminan" | "bpjs" | "dok";
  fileName: string | null;
  fileUrl: string | null;
  fileSize?: number;
};

function CategoryIcon({ category }: { category: DocRow["category"] }) {
  if (category === "rab") {
    return <FileSpreadsheet className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />;
  }
  if (category === "jaminan") {
    return <ShieldCheck className="size-4 shrink-0 text-sky-600 dark:text-sky-400" />;
  }
  if (category === "bpjs") {
    return <FileCheck2 className="size-4 shrink-0 text-indigo-600 dark:text-indigo-400" />;
  }
  return <FileText className="size-4 shrink-0 text-muted-foreground" />;
}

export function DetailDokumenTab({
  pekerjaan,
  dokItems,
  canDownloadDocs,
}: {
  pekerjaan: Pekerjaan;
  dokItems: Omit<PekerjaanDokumentasi, "pekerjaanId">[];
  canDownloadDocs: boolean;
}) {
  const rows: DocRow[] = React.useMemo(() => {
    const base: DocRow[] = [
      {
        key: "rab",
        label: "File RAB",
        category: "rab",
        fileName: pekerjaan.rabFileName ?? null,
        fileUrl: pekerjaan.rabFileUrl ?? null,
      },
      {
        key: "jp",
        label: "Jaminan Pelaksanaan",
        category: "jaminan",
        fileName: pekerjaan.jaminanPelaksanaanFileName ?? null,
        fileUrl: pekerjaan.jaminanPelaksanaanFileUrl ?? null,
      },
      {
        key: "jpem",
        label: "Jaminan Pemeliharaan",
        category: "jaminan",
        fileName: pekerjaan.jaminanPemeliharaanFileName ?? null,
        fileUrl: pekerjaan.jaminanPemeliharaanFileUrl ?? null,
      },
      {
        key: "bpjs",
        label: "BPJS",
        category: "bpjs",
        fileName: pekerjaan.bpjsFileName ?? null,
        fileUrl: pekerjaan.bpjsFileUrl ?? null,
      },
      {
        key: "bpjstk",
        label: "BPJS Ketenagakerjaan",
        category: "bpjs",
        fileName: pekerjaan.bpjsKetenagakerjaanFileName ?? null,
        fileUrl: pekerjaan.bpjsKetenagakerjaanFileUrl ?? null,
      },
    ];

    if (dokItems.length === 0) {
      base.push({
        key: "dok-empty",
        label: "Lampiran Dokumentasi",
        category: "dok",
        fileName: null,
        fileUrl: null,
      });
    } else {
      dokItems.forEach((dok, idx) => {
        base.push({
          key: `dok-${dok.id}`,
          label:
            dokItems.length > 1
              ? `Lampiran Dokumentasi #${idx + 1}`
              : "Lampiran Dokumentasi",
          category: "dok",
          fileName: dok.fileName,
          fileUrl: dok.fileUrl,
          fileSize: dok.fileSize,
        });
      });
    }

    return base;
  }, [pekerjaan, dokItems]);

  return (
    <div className="space-y-5">
      {/* Tampilan Mobile (< sm): List kartu vertikal tanpa scroll horizontal */}
      <div className="divide-y divide-border rounded-lg border border-border sm:hidden">
        {rows.map((row) => {
          const hasFile = Boolean(row.fileUrl);
          return (
            <div
              key={`mob-${row.key}`}
              className="flex items-start justify-between gap-3 p-3"
            >
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <span className="mt-0.5 shrink-0">
                  <CategoryIcon category={row.category} />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-xs font-medium text-foreground">
                      {row.label}
                    </p>
                    {hasFile ? (
                      <Badge
                        variant="outline"
                        className="h-4 gap-1 border-emerald-200 bg-emerald-50 px-1.5 text-[9.5px] font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                      >
                        <CheckCircle2 className="size-2.5" />
                        Lengkap
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="h-4 gap-1 bg-muted/60 px-1.5 text-[9.5px] font-normal text-muted-foreground"
                      >
                        <XCircle className="size-2.5" />
                        Belum
                      </Badge>
                    )}
                  </div>
                  {hasFile ? (
                    <p className="break-all text-[11px] text-muted-foreground">
                      {row.fileName || "Berkas terlampir"}
                      {typeof row.fileSize === "number" && row.fileSize > 0
                        ? ` • ${formatFileSize(row.fileSize)}`
                        : ""}
                    </p>
                  ) : (
                    <p className="text-[11px] text-muted-foreground">
                      Belum ada file diunggah
                    </p>
                  )}
                </div>
              </div>
              {hasFile && (
                <DokumenDownloadIconButton
                  url={row.fileUrl}
                  fileName={row.fileName}
                  label={row.label}
                  canDownload={canDownloadDocs}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Tampilan Tablet & Desktop (>= sm): Tabel rapi */}
      <div className="hidden overflow-x-auto rounded-lg border border-border sm:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="min-w-[170px] pl-3 text-xs">
                Dokumen
              </TableHead>
              <TableHead className="min-w-[160px] text-xs">
                Nama File
              </TableHead>
              <TableHead className="w-[104px] text-center text-xs">
                Status
              </TableHead>
              <TableHead className="w-[80px] pr-3 text-right text-xs">
                Unduh
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const hasFile = Boolean(row.fileUrl);
              return (
                <TableRow key={row.key}>
                  <TableCell className="py-2.5 pl-3">
                    <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                      <CategoryIcon category={row.category} />
                      <span>{row.label}</span>
                    </div>
                  </TableCell>
                  <TableCell className="max-w-[260px] py-2.5">
                    {hasFile ? (
                      <div className="min-w-0">
                        <p
                          className="truncate text-xs text-foreground"
                          title={row.fileName ?? undefined}
                        >
                          {row.fileName || "Berkas terlampir"}
                        </p>
                        {typeof row.fileSize === "number" &&
                          row.fileSize > 0 && (
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                              {formatFileSize(row.fileSize)}
                            </p>
                          )}
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell className="py-2.5 text-center">
                    {hasFile ? (
                      <Badge
                        variant="outline"
                        className="gap-1 border-emerald-200 bg-emerald-50 text-[10.5px] font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                      >
                        <CheckCircle2 className="size-3" />
                        Lengkap
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="gap-1 bg-muted/60 text-[10.5px] font-normal text-muted-foreground"
                      >
                        <XCircle className="size-3" />
                        Belum
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="py-2.5 pr-3 text-right">
                    {hasFile ? (
                      <div className="flex justify-end">
                        <DokumenDownloadIconButton
                          url={row.fileUrl}
                          fileName={row.fileName}
                          label={row.label}
                          canDownload={canDownloadDocs}
                        />
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">-</span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <Separator />

      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3 sm:gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-[11px] text-muted-foreground">No. SPK</p>
          <p className="break-all font-mono text-xs font-medium text-foreground sm:break-words">
            {pekerjaan.nomorSpk?.trim() || "-"}
          </p>
        </div>
        <div className="min-w-0 space-y-1">
          <p className="text-[11px] text-muted-foreground">No. SPM</p>
          <p className="break-all font-mono text-xs font-medium text-foreground sm:break-words">
            {pekerjaan.noSpm?.trim() || "-"}
          </p>
        </div>
        <div className="min-w-0 space-y-1">
          <p className="text-[11px] text-muted-foreground">No. SP2D</p>
          <p className="break-all font-mono text-xs font-medium text-foreground sm:break-words">
            {pekerjaan.noSp2d?.trim() || "-"}
          </p>
        </div>
      </div>
    </div>
  );
}
