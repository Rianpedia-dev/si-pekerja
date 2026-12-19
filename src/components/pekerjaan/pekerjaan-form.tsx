"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertTriangle,
  ArrowLeft,
  FileSpreadsheet,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAppStore } from "@/components/providers/app-store";
import { DeadlineBadge } from "@/components/shared/badges";
import { computeDeadlineInfo, toISODate } from "@/lib/deadline";
import {
  formatFileSize,
  formatRupiah,
  STATUS_META,
  STATUS_OPTIONS,
} from "@/lib/format";
import type { Pekerjaan, PekerjaanGambar, PekerjaanStatus } from "@/types/domain";
import { toast } from "sonner";

const pekerjaanSchema = z
  .object({
    nomer: z
      .string()
      .trim()
      .min(2, "Nomer wajib diisi (min. 2 karakter)")
      .max(64, "Maksimal 64 karakter"),
    namaPekerjaan: z
      .string()
      .trim()
      .min(3, "Nama pekerjaan minimal 3 karakter")
      .max(255, "Maksimal 255 karakter"),
    instansiId: z.string().min(1, "Pilih instansi terkait"),
    perusahaanId: z.string().min(1, "Pilih perusahaan pelaksana"),
    rabNominal: z.number().min(0, "RAB tidak boleh negatif"),
    nilaiKontrak: z.number().min(0, "Nilai tidak boleh negatif"),
    masaMulai: z.string().min(1, "Tanggal mulai wajib diisi"),
    masaSelesai: z.string().min(1, "Tanggal selesai wajib diisi"),
    bobotProgres: z
      .number()
      .min(0, "Bobot minimal 0%")
      .max(100, "Bobot maksimal 100%"),
    status: z.enum([
      "DRAFT",
      "BERJALAN",
      "TERKENDALA",
      "SELESAI",
      "DIBATALKAN",
    ]),
    keterangan: z.string().max(1000).optional(),
    catatanPerubahan: z.string().max(500).optional(),
  })
  .refine((data) => data.masaSelesai >= data.masaMulai, {
    message: "Masa selesai harus sama atau setelah masa mulai",
    path: ["masaSelesai"],
  });

type PekerjaanFormValues = z.infer<typeof pekerjaanSchema>;

interface PekerjaanFormProps {
  mode: "create" | "edit";
  initialData?: Pekerjaan;
}

export function PekerjaanForm({ mode, initialData }: PekerjaanFormProps) {
  const router = useRouter();
  const {
    db,
    currentUser,
    addPekerjaan,
    updatePekerjaan,
    generateNextNomor,
    addInstansi,
    addPerusahaan,
  } = useAppStore();

  const [gambarList, setGambarList] = React.useState<
    Omit<PekerjaanGambar, "pekerjaanId">[]
  >(() =>
    initialData
      ? initialData.gambar.map(({ pekerjaanId: _p, ...rest }) => rest)
      : []
  );

  const [rabFileName, setRabFileName] = React.useState<string | null>(
    initialData?.rabFileName ?? null
  );
  const [rabFileUrl, setRabFileUrl] = React.useState<string | null>(
    initialData?.rabFileUrl ?? null
  );

  const [submitting, setSubmitting] = React.useState(false);
  const [uploadingImage, setUploadingImage] = React.useState(false);
  const [uploadingRab, setUploadingRab] = React.useState(false);

  // Quick-add dialogs
  const [openAddInstansi, setOpenAddInstansi] = React.useState(false);
  const [newInstansiNama, setNewInstansiNama] = React.useState("");
  const [newInstansiKode, setNewInstansiKode] = React.useState("");

  const [openAddPerusahaan, setOpenAddPerusahaan] = React.useState(false);
  const [newPerusahaanNama, setNewPerusahaanNama] = React.useState("");
  const [newPerusahaanKontak, setNewPerusahaanKontak] = React.useState("");
  const [newPerusahaanAlamat, setNewPerusahaanAlamat] = React.useState("");

  const [defaultDates, setDefaultDates] = React.useState({
    today: "2026-12-19",
    nextMonth: "2027-01-18",
  });
  React.useEffect(() => {
    const now = Date.now();
    setDefaultDates({
      today: toISODate(new Date(now)),
      nextMonth: toISODate(new Date(now + 30 * 24 * 60 * 60 * 1000)),
    });
  }, []);
  const { today, nextMonth } = defaultDates;

  const form = useForm<PekerjaanFormValues>({
    resolver: zodResolver(pekerjaanSchema),
    defaultValues: {
      nomer: initialData?.nomer ?? "",
      namaPekerjaan: initialData?.namaPekerjaan ?? "",
      instansiId: initialData?.instansiId ?? db.instansi[0]?.id ?? "",
      perusahaanId: initialData?.perusahaanId ?? db.perusahaan[0]?.id ?? "",
      rabNominal: initialData?.rabNominal ?? 0,
      nilaiKontrak: initialData?.nilaiKontrak ?? 0,
      masaMulai: initialData?.masaMulai ?? today,
      masaSelesai: initialData?.masaSelesai ?? nextMonth,
      bobotProgres: initialData?.bobotProgres ?? 0,
      status: initialData?.status ?? "BERJALAN",
      keterangan: initialData?.keterangan ?? "",
      catatanPerubahan: "",
    },
  });

  const watched = form.watch();
  const rabExceedWarning =
    watched.rabNominal > 0 && watched.nilaiKontrak > watched.rabNominal;
  const deadlinePreview = computeDeadlineInfo(
    watched.masaMulai || today,
    watched.masaSelesai || today,
    watched.status,
    watched.bobotProgres,
    db.pengaturan
  );

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    const remaining = 10 - gambarList.length;
    if (remaining <= 0) {
      toast.error("Maksimal 10 foto dokumentasi per pekerjaan.");
      return;
    }

    setUploadingImage(true);
    try {
      for (const file of files.slice(0, remaining)) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("kind", "image");

        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const json = (await res.json()) as {
          fileUrl?: string;
          fileName?: string;
          mimeType?: string;
          fileSize?: number;
          error?: string;
        };

        if (!res.ok || !json.fileUrl) {
          toast.error(json.error || `Gagal mengunggah ${file.name}.`);
          continue;
        }

        setGambarList((prev) => [
          ...prev,
          {
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            fileUrl: json.fileUrl!,
            fileName: json.fileName ?? file.name,
            mimeType: json.mimeType ?? file.type,
            fileSize: json.fileSize ?? file.size,
            caption: "",
            urutan: prev.length + 1,
            uploadedBy: currentUser.id,
            createdAt: new Date().toISOString(),
          },
        ]);
      }
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRabFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingRab(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "rab");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = (await res.json()) as {
        fileUrl?: string;
        fileName?: string;
        error?: string;
      };
      if (!res.ok || !json.fileUrl) {
        toast.error(json.error || "Gagal mengunggah lampiran RAB.");
        return;
      }
      setRabFileName(json.fileName ?? file.name);
      setRabFileUrl(json.fileUrl);
      toast.success(`Lampiran "${file.name}" berhasil diunggah.`);
    } finally {
      setUploadingRab(false);
    }
  };

  const handleCreateInstansi = async () => {
    if (newInstansiNama.trim().length < 2) {
      toast.error("Nama instansi wajib diisi.");
      return;
    }
    const res = await addInstansi(
      newInstansiNama,
      newInstansiKode || newInstansiNama.slice(0, 6)
    );
    if (!res.ok || !res.data) {
      toast.error(res.error ?? "Gagal menambah instansi.");
      return;
    }
    form.setValue("instansiId", res.data.id, { shouldValidate: true });
    setNewInstansiNama("");
    setNewInstansiKode("");
    setOpenAddInstansi(false);
    toast.success(`Instansi "${res.data.nama}" ditambahkan.`);
  };

  const handleCreatePerusahaan = async () => {
    if (newPerusahaanNama.trim().length < 2) {
      toast.error("Nama perusahaan wajib diisi.");
      return;
    }
    const res = await addPerusahaan(
      newPerusahaanNama,
      newPerusahaanKontak,
      newPerusahaanAlamat
    );
    if (!res.ok || !res.data) {
      toast.error(res.error ?? "Gagal menambah perusahaan.");
      return;
    }
    form.setValue("perusahaanId", res.data.id, { shouldValidate: true });
    setNewPerusahaanNama("");
    setNewPerusahaanKontak("");
    setNewPerusahaanAlamat("");
    setOpenAddPerusahaan(false);
    toast.success(`Perusahaan "${res.data.nama}" ditambahkan.`);
  };

  const onSubmit = async (values: PekerjaanFormValues) => {
    setSubmitting(true);
    try {
      const payload = {
        ...values,
        keterangan: values.keterangan ?? "",
        rabFileName,
        rabFileUrl,
        gambar: gambarList,
      };

      if (mode === "create") {
        const res = await addPekerjaan(payload);
        if (!res.ok || !res.data) {
          toast.error(res.error ?? "Gagal menyimpan pekerjaan.");
          return;
        }
        toast.success(`Pekerjaan "${values.namaPekerjaan}" berhasil dicatat.`);
        router.push(`/pekerjaan/${res.data.id}`);
      } else if (initialData) {
        const res = await updatePekerjaan(initialData.id, payload);
        if (!res.ok) {
          toast.error(res.error ?? "Gagal memperbarui pekerjaan.");
          return;
        }
        toast.success("Perubahan data pekerjaan berhasil disimpan.");
        router.push(`/pekerjaan/${initialData.id}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 sm:space-y-5">
      {/* Bar aksi atas */}
      <div className="sticky top-14 z-20 -mx-3 flex items-center justify-between gap-2 border-b border-border bg-background/95 px-3 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:static md:mx-0 md:border-none md:bg-transparent md:px-0 md:py-0">
        <Button
          type="button"
          variant="outline"
          className="h-9 md:h-8 px-2.5 text-xs"
          render={
            <Link
              href={
                mode === "edit" && initialData
                  ? `/pekerjaan/${initialData.id}`
                  : "/pekerjaan"
              }
            />
          }
        >
          <ArrowLeft className="size-4 mr-1" />
          Kembali
        </Button>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-9 md:h-8 px-3 text-xs"
            onClick={() => router.back()}
            disabled={submitting}
          >
            Batal
          </Button>
          <Button
            type="submit"
            className="h-9 md:h-8 px-3 text-xs"
            disabled={submitting || uploadingImage || uploadingRab}
          >
            {submitting ? (
              <Loader2 className="size-3.5 mr-1.5 animate-spin" />
            ) : (
              <Save className="size-3.5 mr-1.5" />
            )}
            {mode === "create" ? "Simpan" : "Perbarui"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3">
        {/* Kolom Kiri (2/3) */}
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">
                Identitas &amp; Pelaksana
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="nomer">
                    Nomer <span className="text-rose-500">*</span>
                  </Label>
                  <button
                    type="button"
                    onClick={async () => {
                      const next = await generateNextNomor();
                      form.setValue("nomer", next, { shouldValidate: true });
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                  >
                    <Sparkles className="size-3" />
                    Auto-generate
                  </button>
                </div>
                <Input
                  id="nomer"
                  className="h-10 md:h-9 text-base md:text-sm"
                  placeholder="cth: PKJ-2026-015"
                  {...form.register("nomer")}
                />
                {form.formState.errors.nomer && (
                  <p className="text-xs text-rose-600">
                    {form.formState.errors.nomer.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="namaPekerjaan">
                  Nama Pekerjaan <span className="text-rose-500">*</span>
                </Label>
                <Input
                  id="namaPekerjaan"
                  className="h-10 md:h-9 text-base md:text-sm"
                  placeholder="cth: Rehabilitasi Gedung Aula Dinas Pendidikan"
                  {...form.register("namaPekerjaan")}
                />
                {form.formState.errors.namaPekerjaan && (
                  <p className="text-xs text-rose-600">
                    {form.formState.errors.namaPekerjaan.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label>
                    Instansi <span className="text-rose-500">*</span>
                  </Label>
                  <button
                    type="button"
                    onClick={() => setOpenAddInstansi(true)}
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline"
                  >
                    <Plus className="size-3" />
                    Tambah baru
                  </button>
                </div>
                <Controller
                  name="instansiId"
                  control={form.control}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(val) => field.onChange(val ?? "")}
                    >
                      <SelectTrigger className="w-full h-10 md:h-9 text-sm">
                        <SelectValue placeholder="Pilih instansi" />
                      </SelectTrigger>
                      <SelectContent>
                        {db.instansi.map((ins) => (
                          <SelectItem key={ins.id} value={ins.id}>
                            {ins.nama}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {form.formState.errors.instansiId && (
                  <p className="text-xs text-rose-600">
                    {form.formState.errors.instansiId.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label>
                    Perusahaan <span className="text-rose-500">*</span>
                  </Label>
                  <button
                    type="button"
                    onClick={() => setOpenAddPerusahaan(true)}
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline"
                  >
                    <Plus className="size-3" />
                    Tambah baru
                  </button>
                </div>
                <Controller
                  name="perusahaanId"
                  control={form.control}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(val) => field.onChange(val ?? "")}
                    >
                      <SelectTrigger className="w-full h-10 md:h-9 text-sm">
                        <SelectValue placeholder="Pilih perusahaan" />
                      </SelectTrigger>
                      <SelectContent>
                        {db.perusahaan.map((per) => (
                          <SelectItem key={per.id} value={per.id}>
                            {per.nama}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {form.formState.errors.perusahaanId && (
                  <p className="text-xs text-rose-600">
                    {form.formState.errors.perusahaanId.message}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">Anggaran</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="rabNominal">
                    RAB (Rp) <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="rabNominal"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1000}
                    className="h-10 md:h-9 text-base md:text-sm"
                    {...form.register("rabNominal", { valueAsNumber: true })}
                  />
                  <p className="text-xs font-medium text-muted-foreground">
                    Terbaca: {formatRupiah(watched.rabNominal || 0)}
                  </p>
                  {form.formState.errors.rabNominal && (
                    <p className="text-xs text-rose-600">
                      {form.formState.errors.rabNominal.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="nilaiKontrak">
                    Nilai (Rp) <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="nilaiKontrak"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1000}
                    className="h-10 md:h-9 text-base md:text-sm"
                    {...form.register("nilaiKontrak", { valueAsNumber: true })}
                  />
                  <p className="text-xs font-medium text-muted-foreground">
                    Terbaca: {formatRupiah(watched.nilaiKontrak || 0)}
                  </p>
                  {form.formState.errors.nilaiKontrak && (
                    <p className="text-xs text-rose-600">
                      {form.formState.errors.nilaiKontrak.message}
                    </p>
                  )}
                </div>
              </div>

              {rabExceedWarning && (
                <Alert className="border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  <AlertTriangle className="size-4 text-amber-600" />
                  <AlertTitle>Peringatan Non-Blocking</AlertTitle>
                  <AlertDescription className="text-xs">
                    Nilai kontrak melebihi pagu RAB sebesar{" "}
                    <strong>
                      {formatRupiah(watched.nilaiKontrak - watched.rabNominal)}
                    </strong>
                    .
                  </AlertDescription>
                </Alert>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border bg-muted/30 p-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileSpreadsheet className="size-5 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground">
                      Lampiran Dokumen RAB (Opsional)
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {rabFileName
                        ? `Terlampir: ${rabFileName}`
                        : "Format PDF / XLSX (maks. 10 MB)"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {rabFileName && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-rose-600 h-7 text-xs"
                      onClick={() => {
                        setRabFileName(null);
                        setRabFileUrl(null);
                      }}
                    >
                      Hapus
                    </Button>
                  )}
                  <Label
                    htmlFor="rabFile"
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-background px-3 text-xs font-medium hover:bg-muted"
                  >
                    {uploadingRab ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Upload className="size-3.5" />
                    )}
                    Pilih File
                  </Label>
                  <input
                    id="rabFile"
                    type="file"
                    accept=".pdf,.xlsx,.xls"
                    className="sr-only"
                    onChange={handleRabFileUpload}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">
                  Dokumentasi Gambar
                </CardTitle>
                <span className="text-xs font-medium text-muted-foreground">
                  {gambarList.length}/10 foto
                </span>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <label
                htmlFor="uploadGambar"
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/20 px-4 py-6 text-center transition-colors hover:border-primary/50 hover:bg-primary/5"
              >
                <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  {uploadingImage ? (
                    <Loader2 className="size-5 animate-spin" />
                  ) : (
                    <ImagePlus className="size-5" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {uploadingImage
                      ? "Mengunggah foto ke server…"
                      : "Klik untuk memilih foto dokumentasi"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    JPG, PNG, atau WEBP (maks. 5 MB/foto)
                  </p>
                </div>
                <input
                  id="uploadGambar"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="sr-only"
                  disabled={uploadingImage}
                  onChange={handleImageUpload}
                />
              </label>

              {gambarList.length > 0 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {gambarList.map((img, idx) => (
                    <div
                      key={img.id}
                      className="overflow-hidden rounded-lg border border-border bg-card"
                    >
                      <div className="relative aspect-[16/10] bg-muted">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.fileUrl}
                          alt={img.caption || img.fileName}
                          className="h-full w-full object-cover"
                        />
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          className="absolute top-2 right-2 size-7 bg-rose-600 text-white hover:bg-rose-700"
                          onClick={() =>
                            setGambarList((prev) =>
                              prev.filter((x) => x.id !== img.id)
                            )
                          }
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                      <div className="space-y-1.5 p-2.5">
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                          <span className="truncate font-medium">
                            {img.fileName}
                          </span>
                          <span className="shrink-0">
                            {formatFileSize(img.fileSize)}
                          </span>
                        </div>
                        <Input
                          placeholder="Tambahkan keterangan foto..."
                          className="h-7 text-xs"
                          value={img.caption}
                          onChange={(e) => {
                            const val = e.target.value;
                            setGambarList((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, caption: val } : x
                              )
                            );
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">
                Keterangan &amp; Catatan
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="keterangan">Keterangan Pekerjaan</Label>
                <Textarea
                  id="keterangan"
                  rows={3}
                  placeholder="Rincian tambahan, kendala lapangan, atau catatan teknis..."
                  {...form.register("keterangan")}
                />
              </div>
              {mode === "edit" && (
                <div className="space-y-1.5">
                  <Label htmlFor="catatanPerubahan">
                    Catatan Riwayat Progres (opsional)
                  </Label>
                  <Input
                    id="catatanPerubahan"
                    placeholder="cth: Update bobot minggu ke-6 setelah pengecoran selesai"
                    {...form.register("catatanPerubahan")}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Kolom Kanan (1/3) */}
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">
                Masa Pelaksanaan
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="masaMulai">
                  Tanggal Mulai <span className="text-rose-500">*</span>
                </Label>
                <Input
                  id="masaMulai"
                  type="date"
                  className="h-10 md:h-9 text-base md:text-sm"
                  {...form.register("masaMulai")}
                />
                {form.formState.errors.masaMulai && (
                  <p className="text-xs text-rose-600">
                    {form.formState.errors.masaMulai.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="masaSelesai">
                  Tanggal Selesai (Tenggat){" "}
                  <span className="text-rose-500">*</span>
                </Label>
                <Input
                  id="masaSelesai"
                  type="date"
                  className="h-10 md:h-9 text-base md:text-sm"
                  {...form.register("masaSelesai")}
                />
                {form.formState.errors.masaSelesai && (
                  <p className="text-xs text-rose-600">
                    {form.formState.errors.masaSelesai.message}
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Durasi Kalender</span>
                  <span className="font-semibold">
                    {deadlinePreview.durasiHari} hari
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Status Tenggat</span>
                  <DeadlineBadge info={deadlinePreview} showFull />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">
                Bobot &amp; Status
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label htmlFor="bobotProgres">Bobot Progres (%)</Label>
                  <div className="flex items-center gap-1">
                    <Input
                      id="bobotProgres"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={100}
                      step={0.5}
                      className="h-9 md:h-8 w-20 text-right font-semibold text-base md:text-sm"
                      value={watched.bobotProgres}
                      onChange={(e) => {
                        const num = Math.min(
                          100,
                          Math.max(0, Number(e.target.value) || 0)
                        );
                        form.setValue("bobotProgres", num, {
                          shouldValidate: true,
                        });
                        if (num === 100 && watched.status !== "SELESAI") {
                          form.setValue("status", "SELESAI");
                          toast.info(
                            "Status otomatis disesuaikan ke Selesai (bobot 100%)."
                          );
                        }
                      }}
                    />
                    <span className="text-sm font-medium text-muted-foreground">
                      %
                    </span>
                  </div>
                </div>
                <Slider
                  value={[watched.bobotProgres || 0]}
                  min={0}
                  max={100}
                  step={0.5}
                  onValueChange={(val) => {
                    const next = Array.isArray(val) ? val[0] : val;
                    form.setValue("bobotProgres", next, {
                      shouldValidate: true,
                    });
                    if (next === 100 && watched.status !== "SELESAI") {
                      form.setValue("status", "SELESAI");
                    }
                  }}
                />
                <Progress value={watched.bobotProgres || 0} className="h-2.5" />
                {form.formState.errors.bobotProgres && (
                  <p className="text-xs text-rose-600">
                    {form.formState.errors.bobotProgres.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>
                  Status <span className="text-rose-500">*</span>
                </Label>
                <Controller
                  name="status"
                  control={form.control}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(val) =>
                        field.onChange((val ?? "BERJALAN") as PekerjaanStatus)
                      }
                    >
                      <SelectTrigger className="w-full h-10 md:h-9 text-sm">
                        <SelectValue placeholder="Pilih status" />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_OPTIONS.map((st) => (
                          <SelectItem key={st} value={st}>
                            {STATUS_META[st].label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Dialog Tambah Instansi Cepat */}
      <Dialog open={openAddInstansi} onOpenChange={setOpenAddInstansi}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Instansi Baru</DialogTitle>
            <DialogDescription>
              Instansi akan langsung dipilih pada formulir ini.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Nama Instansi</Label>
              <Input
                placeholder="cth: Dinas Lingkungan Hidup"
                value={newInstansiNama}
                onChange={(e) => setNewInstansiNama(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Kode Singkat</Label>
              <Input
                placeholder="cth: DLH"
                value={newInstansiKode}
                onChange={(e) => setNewInstansiKode(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpenAddInstansi(false)}
            >
              Batal
            </Button>
            <Button type="button" onClick={() => void handleCreateInstansi()}>
              Tambah
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Tambah Perusahaan Cepat */}
      <Dialog open={openAddPerusahaan} onOpenChange={setOpenAddPerusahaan}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Perusahaan Pelaksana</DialogTitle>
            <DialogDescription>
              Perusahaan akan langsung dipilih pada formulir ini.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Nama Perusahaan</Label>
              <Input
                placeholder="cth: PT Bangun Jaya Abadi"
                value={newPerusahaanNama}
                onChange={(e) => setNewPerusahaanNama(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Kontak / Telepon</Label>
              <Input
                placeholder="cth: 021-5551234"
                value={newPerusahaanKontak}
                onChange={(e) => setNewPerusahaanKontak(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Alamat</Label>
              <Textarea
                rows={2}
                placeholder="Alamat perusahaan..."
                value={newPerusahaanAlamat}
                onChange={(e) => setNewPerusahaanAlamat(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpenAddPerusahaan(false)}
            >
              Batal
            </Button>
            <Button type="button" onClick={() => void handleCreatePerusahaan()}>
              Tambah
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}
