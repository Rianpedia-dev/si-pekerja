"use client";

import * as React from "react";
import { ImageIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import type { PekerjaanDiff } from "@/lib/diff-pekerjaan";
import { isDemoFileUrl } from "@/lib/upload-client";
import type { PengajuanFieldDiff } from "@/types/domain";
import { cn } from "@/lib/utils";

function FileLink({
  label,
  url,
}: {
  label: string;
  url?: string | null;
}) {
  if (!url || url.startsWith("#") || label === "-") {
    return <span>{label}</span>;
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium underline underline-offset-2"
    >
      {label}
    </a>
  );
}

function DiffValue({
  item,
  side,
}: {
  item: PengajuanFieldDiff;
  side: "sebelum" | "sesudah";
}) {
  const text = side === "sebelum" ? item.sebelum : item.sesudah;
  const url = side === "sebelum" ? item.sebelumUrl : item.sesudahUrl;
  if (item.kind === "file") return <FileLink label={text} url={url} />;
  return <span className="whitespace-pre-wrap break-words">{text || "-"}</span>;
}

export function PengajuanDiffView({ diff }: { diff: PekerjaanDiff }) {
  const [onlyChanged, setOnlyChanged] = React.useState(true);
  const rows = onlyChanged ? diff.fields : diff.allFields;
  const changedCount = diff.fields.length;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-sm font-semibold">
            {changedCount} kolom berubah
          </CardTitle>
          <div className="flex items-center gap-2">
            <Label htmlFor="only-changed" className="text-xs text-muted-foreground">
              {onlyChanged ? "Hanya yang berubah" : "Tampilkan semua"}
            </Label>
            <Switch
              id="only-changed"
              checked={onlyChanged}
              onCheckedChange={(checked) => setOnlyChanged(Boolean(checked))}
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="hidden md:block overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[22%] border-r">Kolom</TableHead>
                  <TableHead className="w-[39%] border-r">Sebelum (Saat Pengajuan)</TableHead>
                  <TableHead className="w-[39%]">Sesudah (Usulan Operator)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((item) => (
                  <TableRow key={item.field}>
                    <TableCell className="border-r align-top text-xs font-medium">
                      {item.label}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "border-r align-top text-xs",
                        item.changed && "bg-rose-50 text-rose-950 dark:bg-rose-950/30 dark:text-rose-100"
                      )}
                    >
                      <DiffValue item={item} side="sebelum" />
                    </TableCell>
                    <TableCell
                      className={cn(
                        "align-top text-xs",
                        item.changed && "bg-emerald-50 text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-100"
                      )}
                    >
                      <DiffValue item={item} side="sesudah" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="space-y-2 md:hidden">
            {rows.map((item) => (
              <div key={item.field} className="rounded-lg border p-3">
                <p className="text-xs font-semibold">{item.label}</p>
                <div
                  className={cn(
                    "mt-2 rounded-md px-2 py-1.5 text-xs",
                    item.changed && "bg-rose-50 text-rose-950 dark:bg-rose-950/30 dark:text-rose-100"
                  )}
                >
                  <p className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                    Sebelum (Saat Pengajuan)
                  </p>
                  <DiffValue item={item} side="sebelum" />
                </div>
                <div
                  className={cn(
                    "mt-2 rounded-md px-2 py-1.5 text-xs",
                    item.changed && "bg-emerald-50 text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-100"
                  )}
                >
                  <p className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">Sesudah</p>
                  <DiffValue item={item} side="sesudah" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {diff.gambar.added.length > 0 && (
        <GambarStrip title="+ Foto Ditambahkan" tone="add" items={diff.gambar.added} />
      )}
      {diff.gambar.removed.length > 0 && (
        <GambarStrip title="- Foto Dihapus" tone="remove" items={diff.gambar.removed} />
      )}
      {diff.dokumentasi.added.length > 0 && (
        <DokumentasiStrip
          title="+ Foto Pekerjaan Ditambahkan"
          tone="add"
          items={diff.dokumentasi.added}
        />
      )}
      {diff.dokumentasi.removed.length > 0 && (
        <DokumentasiStrip
          title="- Foto Pekerjaan Dihapus"
          tone="remove"
          items={diff.dokumentasi.removed}
        />
      )}
      {diff.gambar.captionChanged.length > 0 && (
        <Card className="border-amber-300">
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Caption Diubah</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {diff.gambar.captionChanged.map((item) => (
              <div key={item.fileUrl} className="text-xs">
                <p className="font-medium">{item.fileName}</p>
                <p className="mt-1 text-rose-700 line-through dark:text-rose-300">{item.sebelum}</p>
                <p className="text-emerald-700 dark:text-emerald-300">{item.sesudah}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function GambarStrip({
  title,
  tone,
  items,
}: {
  title: string;
  tone: "add" | "remove";
  items: { fileUrl: string; fileName: string; caption: string }[];
}) {
  return (
    <Card className={tone === "add" ? "border-emerald-300" : "border-rose-300"}>
      <CardHeader>
        <CardTitle className="text-sm font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3">
        {items.map((item) => {
          const isDemo = isDemoFileUrl(item.fileUrl);
          return (
            <a
              key={item.fileUrl}
              href={isDemo ? "#" : item.fileUrl}
              target={isDemo ? undefined : "_blank"}
              rel={isDemo ? undefined : "noopener noreferrer"}
              onClick={(e) => {
                if (isDemo) {
                  e.preventDefault();
                  toast.info(
                    "Ini gambar contoh (data demo). Unggah gambar asli untuk melihat."
                  );
                }
              }}
              className="overflow-hidden rounded-lg border"
            >
              {isDemo ? (
                <div className="flex aspect-video w-full flex-col items-center justify-center gap-1 bg-muted text-muted-foreground">
                  <ImageIcon className="size-5 opacity-60" />
                  <span className="text-[10px]">Contoh (Demo)</span>
                </div>
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={item.fileUrl}
                  alt={item.fileName}
                  className="aspect-video w-full object-cover"
                />
              )}
              <div className="space-y-0.5 p-2">
                <p className="truncate text-xs font-medium">{item.fileName}</p>
                {item.caption && (
                  <p className="line-clamp-2 text-[11px] text-muted-foreground">
                    {item.caption}
                  </p>
                )}
              </div>
            </a>
          );
        })}
      </CardContent>
    </Card>
  );
}

function DokumentasiStrip({
  title,
  tone,
  items,
}: {
  title: string;
  tone: "add" | "remove";
  items: { fileUrl: string; fileName: string }[];
}) {
  return (
    <Card className={tone === "add" ? "border-emerald-300" : "border-rose-300"}>
      <CardHeader>
        <CardTitle className="text-sm font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {items.map((item) => {
          const isDemo = isDemoFileUrl(item.fileUrl);
          return (
            <a
              key={item.fileUrl}
              href={isDemo ? "#" : item.fileUrl}
              target={isDemo ? undefined : "_blank"}
              rel={isDemo ? undefined : "noopener noreferrer"}
              onClick={(e) => {
                if (isDemo) {
                  e.preventDefault();
                  toast.info(
                    "Ini file contoh (data demo). Unggah file asli untuk melihat."
                  );
                }
              }}
              className="block truncate rounded-md border px-3 py-2 text-xs font-medium hover:underline"
            >
              {item.fileName}
            </a>
          );
        })}
      </CardContent>
    </Card>
  );
}
