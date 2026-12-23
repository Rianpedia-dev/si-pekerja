"use client";

import * as React from "react";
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
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { STATUS_META, STATUS_OPTIONS } from "@/lib/format";
import type { PekerjaanStatus } from "@/types/domain";
import { toast } from "sonner";

export function QuickUpdateDialog({
  open,
  onOpenChange,
  initialBobot,
  initialStatus,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialBobot: number;
  initialStatus: PekerjaanStatus;
  onSave: (
    nextBobot: number,
    nextStatus: PekerjaanStatus,
    catatan: string
  ) => Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] w-[calc(100vw-1rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Update Bobot &amp; Status Cepat</DialogTitle>
          <DialogDescription>
            Perubahan akan otomatis tercatat pada timeline Riwayat Progres.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <QuickUpdateForm
            key={`${initialBobot}-${initialStatus}`}
            initialBobot={initialBobot}
            initialStatus={initialStatus}
            onCancel={() => onOpenChange(false)}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function QuickUpdateForm({
  initialBobot,
  initialStatus,
  onCancel,
  onSave,
}: {
  initialBobot: number;
  initialStatus: PekerjaanStatus;
  onCancel: () => void;
  onSave: (
    nextBobot: number,
    nextStatus: PekerjaanStatus,
    catatan: string
  ) => Promise<void>;
}) {
  const [nextBobot, setNextBobot] = React.useState(initialBobot);
  const [nextStatus, setNextStatus] =
    React.useState<PekerjaanStatus>(initialStatus);
  const [catatan, setCatatan] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const statusItems = React.useMemo(
    () =>
      STATUS_OPTIONS.map((st) => ({
        value: st,
        label: STATUS_META[st].label,
      })),
    []
  );

  return (
    <>
      <div className="space-y-4 py-2">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Bobot Progres (%)</Label>
            <Input
              type="number"
              min={0}
              max={100}
              step={0.5}
              className="h-8 w-20 text-right font-semibold tabular-nums"
              value={nextBobot}
              onChange={(e) => {
                const n = Math.min(
                  100,
                  Math.max(0, Number(e.target.value) || 0)
                );
                setNextBobot(n);
                if (n === 100) setNextStatus("SELESAI");
              }}
            />
          </div>
          <Slider
            value={[nextBobot]}
            min={0}
            max={100}
            step={0.5}
            showTooltip
            formatLabel={(v) => `${Number(v.toFixed(1))}%`}
            onValueChange={(val) => {
              const n = val[0] ?? 0;
              setNextBobot(n);
              if (n === 100) setNextStatus("SELESAI");
            }}
          />
        </div>

        <div className="space-y-1.5">
          <Label>Status</Label>
          <Select
            items={statusItems}
            value={nextStatus}
            onValueChange={(v) =>
              setNextStatus((v ?? "BERJALAN") as PekerjaanStatus)
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((st) => (
                <SelectItem key={st} value={st}>
                  {STATUS_META[st].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Catatan Progres</Label>
          <Textarea
            rows={3}
            placeholder="Jelaskan progres terbaru atau kendala di lapangan…"
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
          />
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onCancel} disabled={saving}>
          Batal
        </Button>
        <Button
          disabled={saving}
          onClick={() => {
            setSaving(true);
            void onSave(nextBobot, nextStatus, catatan).finally(() =>
              setSaving(false)
            );
          }}
        >
          Simpan Progres
        </Button>
      </DialogFooter>
    </>
  );
}

export function AjukanHapusDialog({
  open,
  onOpenChange,
  nomer,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nomer: string;
  onSubmit: (alasan: string) => Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] w-[calc(100vw-1rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Ajukan Hapus</DialogTitle>
          <DialogDescription>
            Data <strong>{nomer}</strong> belum dihapus. Admin akan meninjau
            alasan Anda terlebih dahulu.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <AjukanHapusForm
            key={nomer}
            onCancel={() => onOpenChange(false)}
            onSubmit={onSubmit}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function AjukanHapusForm({
  onCancel,
  onSubmit,
}: {
  onCancel: () => void;
  onSubmit: (alasan: string) => Promise<void>;
}) {
  const [alasanHapus, setAlasanHapus] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="alasanHapus">Alasan Hapus</Label>
        <Textarea
          id="alasanHapus"
          rows={4}
          value={alasanHapus}
          onChange={(event) => setAlasanHapus(event.target.value)}
          placeholder="Jelaskan mengapa data ini perlu dihapus"
        />
      </div>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={submitting}
        >
          Batal
        </Button>
        <Button
          type="button"
          variant="destructive"
          disabled={submitting}
          onClick={() => {
            const alasan = alasanHapus.trim();
            if (alasan.length < 5) {
              toast.error("Alasan hapus wajib diisi (min. 5 karakter).");
              return;
            }
            setSubmitting(true);
            void onSubmit(alasan).finally(() => setSubmitting(false));
          }}
        >
          Kirim Pengajuan Hapus
        </Button>
      </DialogFooter>
    </>
  );
}

export function DeletePekerjaanDialog({
  open,
  onOpenChange,
  nomer,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nomer: string;
  onConfirm: () => Promise<void>;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-h-[92dvh] w-[calc(100vw-1rem)] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>Hapus Data Pekerjaan?</AlertDialogTitle>
          <AlertDialogDescription>
            Data <strong>{nomer}</strong> akan dihapus (soft delete) dan tidak
            tampil lagi di daftar aktif maupun dashboard.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Batal</AlertDialogCancel>
          <AlertDialogAction
            className="bg-rose-600 text-white hover:bg-rose-700"
            onClick={() => void onConfirm()}
          >
            Ya, Hapus
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
