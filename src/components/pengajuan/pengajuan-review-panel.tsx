"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Pencil, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { PekerjaanDiff } from "@/lib/diff-pekerjaan";
import type { PengajuanPerubahan } from "@/types/domain";
import { toast } from "sonner";

const FALLBACK_FIELDS = [
  { field: "namaPekerjaan", label: "Nama Pekerjaan" },
  { field: "rabFileName", label: "File RAB" },
  { field: "nilaiKontrak", label: "Nilai Kontrak" },
  { field: "nomorSpk", label: "Nomor SPK" },
  { field: "dokumentasiFileName", label: "Foto Pekerjaan" },
  { field: "jaminanPelaksanaan", label: "Jaminan Pelaksanaan" },
  { field: "jaminanPemeliharaan", label: "Jaminan Pemeliharaan" },
  { field: "noSpm", label: "No. SPM" },
  { field: "noSp2d", label: "No. SP2D" },
  { field: "bpjsKetenagakerjaan", label: "BPJS Ketenagakerjaan" },
  { field: "kelengkapan_LAPORAN", label: "Kelengkapan: Laporan" },
  { field: "kelengkapan_SHOP_DRAWING", label: "Kelengkapan: Shop Drawing" },
  {
    field: "kelengkapan_AS_BUILT_DRAWING",
    label: "Kelengkapan: As Built Drawing",
  },
  { field: "kelengkapan_CCO", label: "Kelengkapan: CCO" },
  { field: "gambar", label: "Foto" },
  { field: "keterangan", label: "Keterangan" },
];

export function PengajuanReviewPanel({
  pengajuan,
  diff,
  busy,
  onApprove,
  onReject,
  onRequestRevision,
}: {
  pengajuan: PengajuanPerubahan;
  diff: PekerjaanDiff | null;
  busy: boolean;
  onApprove: (catatan: string) => Promise<void>;
  onReject: (
    catatan: string,
    revisiFields: Record<string, string>
  ) => Promise<void>;
  onRequestRevision: (
    catatan: string,
    revisiFields: Record<string, string>
  ) => Promise<void>;
}) {
  const [catatan, setCatatan] = React.useState(pengajuan.catatanAdmin ?? "");
  const [showRevisiPicker, setShowRevisiPicker] = React.useState(
    Boolean(
      pengajuan.catatanRevisiField &&
        Object.keys(pengajuan.catatanRevisiField).length > 0
    )
  );
  const [selectedFields, setSelectedFields] = React.useState<
    Record<string, boolean>
  >(() => {
    const init: Record<string, boolean> = {};
    for (const key of Object.keys(pengajuan.catatanRevisiField ?? {})) {
      init[key] = true;
    }
    return init;
  });
  const [fieldNotes, setFieldNotes] = React.useState<Record<string, string>>(
    () => ({ ...(pengajuan.catatanRevisiField ?? {}) })
  );
  const [openApprove, setOpenApprove] = React.useState(false);

  const availableFields = React.useMemo(() => {
    if (diff && diff.fields.length > 0) {
      return diff.fields.map((f) => ({ field: f.field, label: f.label }));
    }
    if (diff && diff.allFields.length > 0) {
      return diff.allFields.map((f) => ({ field: f.field, label: f.label }));
    }
    return FALLBACK_FIELDS;
  }, [diff]);

  const buildRevisiPayload = (): Record<string, string> => {
    const payload: Record<string, string> = {};
    for (const [key, checked] of Object.entries(selectedFields)) {
      if (!checked) continue;
      const note = (fieldNotes[key] ?? "").trim();
      payload[key] = note || "Mohon periksa dan perbaiki bagian ini.";
    }
    return payload;
  };

  const handleReject = async () => {
    const trimmed = catatan.trim();
    if (trimmed.length < 3) {
      toast.error("Catatan penolakan wajib diisi (min. 3 karakter).");
      return;
    }
    await onReject(trimmed, buildRevisiPayload());
  };

  const handleRequestRevision = async () => {
    const trimmed = catatan.trim();
    const payload = buildRevisiPayload();
    if (trimmed.length < 3 && Object.keys(payload).length === 0) {
      toast.error(
        "Isi catatan revisi atau tandai minimal satu bagian yang perlu diperbaiki."
      );
      return;
    }
    const finalCatatan =
      trimmed.length >= 3
        ? trimmed
        : `Mohon revisi bagian: ${Object.keys(payload).join(", ")}`;
    await onRequestRevision(finalCatatan, payload);
  };

  const canEditUsulan = pengajuan.tipe === "UBAH";
  const isRejected = pengajuan.status === "DITOLAK";
  const checkedCount = Object.values(selectedFields).filter(Boolean).length;

  return (
    <div className="sticky bottom-3 z-20 rounded-xl border bg-background/95 p-3.5 shadow-lg backdrop-blur">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="catatanAdmin" className="text-xs font-semibold">
            {isRejected
              ? "Tindak Lanjut Pengajuan Ditolak (Admin)"
              : "Keputusan & Catatan Admin"}
          </Label>
          {canEditUsulan && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => setShowRevisiPicker((v) => !v)}
              >
                <RotateCcw className="mr-1.5 size-3.5" />
                Tandai Bagian Salah
                {checkedCount > 0 ? ` (${checkedCount})` : ""}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-8 text-xs"
                render={<Link href={`/pengajuan/${pengajuan.id}/edit`} />}
              >
                <Pencil className="mr-1.5 size-3.5" />
                Edit Pengajuan
              </Button>
            </div>
          )}
        </div>

        <Textarea
          id="catatanAdmin"
          rows={2}
          value={catatan}
          onChange={(event) => setCatatan(event.target.value)}
          placeholder="Opsional saat menyetujui. Wajib diisi jika menolak atau meminta revisi."
        />

        {canEditUsulan && showRevisiPicker && (
          <div className="max-h-60 space-y-2 overflow-y-auto rounded-lg border bg-muted/40 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">
              Centang bagian yang salah dan tulis catatan perbaikan untuk Operator:
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {availableFields.map((item) => {
                const checked = Boolean(selectedFields[item.field]);
                return (
                  <div
                    key={item.field}
                    className="space-y-1.5 rounded-md border bg-background p-2"
                  >
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setSelectedFields((prev) => ({
                            ...prev,
                            [item.field]: e.target.checked,
                          }))
                        }
                        className="size-4 rounded border-border accent-primary"
                      />
                      <span>{item.label}</span>
                    </label>
                    {checked && (
                      <Input
                        value={fieldNotes[item.field] ?? ""}
                        onChange={(e) =>
                          setFieldNotes((prev) => ({
                            ...prev,
                            [item.field]: e.target.value,
                          }))
                        }
                        placeholder={`Catatan untuk ${item.label}…`}
                        className="h-8 text-xs"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          {!isRejected && (
            <Button
              type="button"
              variant="outline"
              className="border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/50"
              disabled={busy}
              onClick={() => void handleReject()}
            >
              <X className="mr-1.5 size-3.5" />
              Tolak
            </Button>
          )}
          {canEditUsulan && (
            <Button
              type="button"
              variant="outline"
              className="border-orange-300 text-orange-800 hover:bg-orange-50 dark:border-orange-800 dark:text-orange-300 dark:hover:bg-orange-950/50"
              disabled={busy}
              onClick={() => void handleRequestRevision()}
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Minta Revisi
            </Button>
          )}
          <Button
            type="button"
            disabled={busy}
            onClick={() => setOpenApprove(true)}
          >
            <Check className="mr-1.5 size-3.5" />
            Setujui & Terapkan
          </Button>
        </div>
      </div>

      <AlertDialog open={openApprove} onOpenChange={setOpenApprove}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Setujui dan terapkan pengajuan?</AlertDialogTitle>
            <AlertDialogDescription>
              {pengajuan.tipe === "HAPUS"
                ? "Data pekerjaan akan dihapus dari daftar aktif."
                : "Usulan saat ini (termasuk perubahan Admin jika ada) akan menggantikan data asli, beserta foto dan lampiran, lalu dicatat di riwayat progres."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={() => {
                setOpenApprove(false);
                void onApprove(catatan.trim());
              }}
            >
              Setujui & Terapkan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
