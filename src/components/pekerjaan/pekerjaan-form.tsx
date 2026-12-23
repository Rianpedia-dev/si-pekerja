"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, Controller, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  ImagePlus,
  Plus,
  Save,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { SquareLoader } from "@/components/ui/animated-loader-1";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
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
import { isOfflineBrowser, toFriendlyActionError } from "@/lib/error-utils";
import { DeadlineBadge } from "@/components/shared/badges";
import { computeDeadlineInfo, toISODate } from "@/lib/deadline";
import {
  diffPekerjaan,
  getEffectiveDokumentasi,
  pekerjaanToInput,
} from "@/lib/diff-pekerjaan";
import {
  formatAngkaID,
  formatFileSize,
  formatRupiah,
  KATEGORI_META,
  parseAngkaID,
  STATUS_META,
  STATUS_OPTIONS,
} from "@/lib/format";
import type {
  Pekerjaan,
  PekerjaanDokumentasi,
  PekerjaanGambar,
  PekerjaanKategori,
  PekerjaanStatus,
} from "@/types/domain";
import { toast } from "sonner";

const pekerjaanSchema = z
  .object({
    kategori: z.enum(["PENGADAAN_BARANG_JASA", "REHAB_RENOVASI"]),
    nomer: z
      .string()
      .trim()
      .min(2, "No wajib diisi (min. 2 karakter)")
      .max(64, "Maksimal 64 karakter"),
    namaPekerjaan: z
      .string()
      .trim()
      .min(3, "Nama pekerjaan minimal 3 karakter")
      .max(255, "Maksimal 255 karakter"),
    instansiId: z.string().min(1, "Pilih instansi terkait"),
    perusahaanId: z.string().min(1, "Pilih perusahaan pelaksana"),
    nomorSpk: z.string().trim().max(100, "Maksimal 100 karakter").optional(),
    jaminanPelaksanaan: z.string().trim().max(150, "Maksimal 150 karakter").optional(),
    jaminanPemeliharaan: z.string().trim().max(150, "Maksimal 150 karakter").optional(),
    bpjs: z.string().trim().max(150, "Maksimal 150 karakter").optional(),
    noSpm: z.string().trim().max(150, "Maksimal 150 karakter").optional(),
    noSp2d: z.string().trim().max(150, "Maksimal 150 karakter").optional(),
    bpjsKetenagakerjaan: z.string().trim().max(150, "Maksimal 150 karakter").optional(),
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
  mode: "create" | "edit" | "request_change";
  initialData?: Pekerjaan;
  initialKategori?: PekerjaanKategori;
}

export function PekerjaanForm({
  mode,
  initialData,
  initialKategori = "PENGADAAN_BARANG_JASA",
}: PekerjaanFormProps) {
  const router = useRouter();
  const {
    db,
    currentUser,
    addPekerjaan,
    updatePekerjaan,
    ajukanPerubahan,
    generateNextNomor,
    addInstansi,
    addPerusahaan,
  } = useAppStore();

  const [gambarList, setGambarList] = React.useState<
    Omit<PekerjaanGambar, "pekerjaanId">[]
  >(() =>
    initialData
      ? initialData.gambar.map((g) => ({
          id: g.id,
          fileUrl: g.fileUrl,
          fileName: g.fileName,
          mimeType: g.mimeType,
          fileSize: g.fileSize,
          caption: g.caption,
          urutan: g.urutan,
          uploadedBy: g.uploadedBy,
          createdAt: g.createdAt,
        }))
      : []
  );

  const [rabFileName, setRabFileName] = React.useState<string | null>(
    initialData?.rabFileName ?? null
  );
  const [rabFileUrl, setRabFileUrl] = React.useState<string | null>(
    initialData?.rabFileUrl ?? null
  );
  const [dokumentasiList, setDokumentasiList] = React.useState<
    Omit<PekerjaanDokumentasi, "pekerjaanId">[]
  >(() =>
    initialData
      ? getEffectiveDokumentasi(initialData).map((d) => ({
          id: d.id,
          fileUrl: d.fileUrl,
          fileName: d.fileName,
          mimeType: d.mimeType,
          fileSize: d.fileSize,
          urutan: d.urutan,
          uploadedBy: d.uploadedBy,
          createdAt: d.createdAt,
        }))
      : []
  );

  const [alasanPengajuan, setAlasanPengajuan] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [uploadingImage, setUploadingImage] = React.useState(false);
  const [imageUploadProgress, setImageUploadProgress] = React.useState<{
    done: number;
    total: number;
  } | null>(null);
  const [uploadingRab, setUploadingRab] = React.useState(false);
  const [uploadingDokumentasi, setUploadingDokumentasi] = React.useState(false);
  const [dokUploadProgress, setDokUploadProgress] = React.useState<{
    done: number;
    total: number;
  } | null>(null);

  type LampiranKey =
    | "jaminanPelaksanaan"
    | "jaminanPemeliharaan"
    | "bpjs"
    | "bpjsKetenagakerjaan";

  const [lampiranFiles, setLampiranFiles] = React.useState<
    Record<LampiranKey, { name: string | null; url: string | null }>
  >(() => ({
    jaminanPelaksanaan: {
      name: initialData?.jaminanPelaksanaanFileName ?? null,
      url: initialData?.jaminanPelaksanaanFileUrl ?? null,
    },
    jaminanPemeliharaan: {
      name: initialData?.jaminanPemeliharaanFileName ?? null,
      url: initialData?.jaminanPemeliharaanFileUrl ?? null,
    },
    bpjs: {
      name: initialData?.bpjsFileName ?? null,
      url: initialData?.bpjsFileUrl ?? null,
    },
    bpjsKetenagakerjaan: {
      name: initialData?.bpjsKetenagakerjaanFileName ?? null,
      url: initialData?.bpjsKetenagakerjaanFileUrl ?? null,
    },
  }));
  const [uploadingLampiran, setUploadingLampiran] = React.useState<
    Partial<Record<LampiranKey, boolean>>
  >({});
  const isAnyLampiranUploading = Object.values(uploadingLampiran).some(Boolean);

  const instansiItems = React.useMemo(
    () => db.instansi.map((ins) => ({ value: ins.id, label: ins.nama })),
    [db.instansi]
  );
  const perusahaanItems = React.useMemo(
    () => db.perusahaan.map((per) => ({ value: per.id, label: per.nama })),
    [db.perusahaan]
  );
  const statusItems = React.useMemo(
    () => STATUS_OPTIONS.map((st) => ({ value: st, label: STATUS_META[st].label })),
    []
  );

  // Quick-add dialogs
  const [openAddInstansi, setOpenAddInstansi] = React.useState(false);
  const [newInstansiNama, setNewInstansiNama] = React.useState("");
  const [newInstansiKode, setNewInstansiKode] = React.useState("");

  const [openAddPerusahaan, setOpenAddPerusahaan] = React.useState(false);
  const [newPerusahaanNama, setNewPerusahaanNama] = React.useState("");
  const [newPerusahaanKontak, setNewPerusahaanKontak] = React.useState("");
  const [newPerusahaanAlamat, setNewPerusahaanAlamat] = React.useState("");

  const [defaultDates] = React.useState(() => {
    const now = Date.now();
    return {
      today: toISODate(new Date(now)),
      nextMonth: toISODate(new Date(now + 30 * 24 * 60 * 60 * 1000)),
    };
  });
  const { today, nextMonth } = defaultDates;

  const form = useForm<PekerjaanFormValues>({
    resolver: zodResolver(pekerjaanSchema),
    defaultValues: {
      kategori: initialData?.kategori ?? initialKategori,
      nomer: initialData?.nomer ?? "",
      namaPekerjaan: initialData?.namaPekerjaan ?? "",
      instansiId: initialData?.instansiId ?? db.instansi[0]?.id ?? "",
      perusahaanId: initialData?.perusahaanId ?? db.perusahaan[0]?.id ?? "",
      nomorSpk: initialData?.nomorSpk ?? "",
      jaminanPelaksanaan: initialData?.jaminanPelaksanaan ?? "",
      jaminanPemeliharaan: initialData?.jaminanPemeliharaan ?? "",
      bpjs: initialData?.bpjs ?? "",
      noSpm: initialData?.noSpm ?? "",
      noSp2d: initialData?.noSp2d ?? "",
      bpjsKetenagakerjaan: initialData?.bpjsKetenagakerjaan ?? "",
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

  const watched = useWatch({
    control: form.control,
  }) as PekerjaanFormValues;
  const activeKategori: PekerjaanKategori =
    watched.kategori ?? initialData?.kategori ?? initialKategori;
  const kategoriMeta = KATEGORI_META[activeKategori];
  const draftKey = `sipekerja_form_draft_${mode}_${initialData?.id ?? activeKategori}`;
  const hasSavedDraft = React.useSyncExternalStore(
    React.useCallback((onStoreChange: () => void) => {
      window.addEventListener("storage", onStoreChange);
      window.addEventListener("sipekerja-draft", onStoreChange);
      return () => {
        window.removeEventListener("storage", onStoreChange);
        window.removeEventListener("sipekerja-draft", onStoreChange);
      };
    }, []),
    () => {
      try {
        return Boolean(window.localStorage.getItem(draftKey));
      } catch {
        return false;
      }
    },
    () => false
  );

  const saveDraftLocally = React.useCallback(
    (values: PekerjaanFormValues) => {
      try {
        window.localStorage.setItem(
          draftKey,
          JSON.stringify({
            values,
            rabFileName,
            rabFileUrl,
            dokumentasiList,
            lampiranFiles,
            gambarList,
            savedAt: new Date().toISOString(),
          })
        );
        window.dispatchEvent(new Event("sipekerja-draft"));
      } catch {
        // ignore quota errors
      }
    },
    [draftKey, rabFileName, rabFileUrl, dokumentasiList, lampiranFiles, gambarList]
  );

  const clearDraftLocally = React.useCallback(() => {
    try {
      window.localStorage.removeItem(draftKey);
      window.dispatchEvent(new Event("sipekerja-draft"));
    } catch {
      // ignore
    }
  }, [draftKey]);

  const restoreDraft = () => {
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        values?: PekerjaanFormValues;
        rabFileName?: string | null;
        rabFileUrl?: string | null;
        dokumentasiFileName?: string | null;
        dokumentasiFileUrl?: string | null;
        dokumentasiList?: Omit<PekerjaanDokumentasi, "pekerjaanId">[];
        lampiranFiles?: Record<
          LampiranKey,
          { name: string | null; url: string | null }
        >;
        gambarList?: Omit<PekerjaanGambar, "pekerjaanId">[];
      };
      if (parsed.values) {
        form.reset(parsed.values);
      }
      if (parsed.rabFileName !== undefined) setRabFileName(parsed.rabFileName);
      if (parsed.rabFileUrl !== undefined) setRabFileUrl(parsed.rabFileUrl);
      if (Array.isArray(parsed.dokumentasiList)) {
        setDokumentasiList(parsed.dokumentasiList);
      } else if (parsed.dokumentasiFileUrl) {
        setDokumentasiList([
          {
            id: `draft-dok-${Date.now()}`,
            fileUrl: parsed.dokumentasiFileUrl,
            fileName: parsed.dokumentasiFileName ?? "dokumentasi",
            mimeType: "application/octet-stream",
            fileSize: 0,
            urutan: 1,
            uploadedBy: currentUser.id,
            createdAt: new Date().toISOString(),
          },
        ]);
      }
      if (Array.isArray(parsed.gambarList)) setGambarList(parsed.gambarList);
      if (parsed.lampiranFiles && typeof parsed.lampiranFiles === "object") {
        setLampiranFiles((prev) => ({ ...prev, ...parsed.lampiranFiles }));
      }
      clearDraftLocally();
      toast.success("Draft formulir berhasil dipulihkan.");
    } catch {
      clearDraftLocally();
    }
  };

  const rabExceedWarning =
    watched.rabNominal > 0 && watched.nilaiKontrak > watched.rabNominal;
  const deadlinePreview = computeDeadlineInfo(
    watched.masaMulai || today,
    watched.masaSelesai || today,
    watched.status,
    watched.bobotProgres,
    db.pengaturan
  );

  const normalizeImageForWeb = async (file: File): Promise<File> => {
    const webSafeTypes = new Set([
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
    ]);
    if (webSafeTypes.has(file.type.toLowerCase())) {
      return file;
    }
    if (typeof window === "undefined" || typeof createImageBitmap !== "function") {
      return file;
    }
    // Pada browser yang mendukung decode HEIC/HEIF/TIFF/BMP (mis. Safari di iPhone/Mac),
    // konversi otomatis ke JPEG agar foto bisa tampil di semua perangkat & browser lain.
    try {
      const bitmap = await createImageBitmap(file);
      const maxDim = 2560;
      const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
      const targetW = Math.max(1, Math.round(bitmap.width * scale));
      const targetH = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        bitmap.close();
        return file;
      }
      ctx.drawImage(bitmap, 0, 0, targetW, targetH);
      bitmap.close();

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.9)
      );
      if (!blob) return file;

      const baseName = file.name.replace(/\.[^.]+$/, "") || "foto-dokumentasi";
      return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
    } catch {
      // Browser tidak bisa decode format ini (mis. HEIC di Windows Chrome):
      // tetap kirim file asli ke server agar tetap tersimpan.
      return file;
    }
  };

  const parseUploadResponse = async (
    res: Response
  ): Promise<{
    fileUrl?: string;
    fileName?: string;
    mimeType?: string;
    fileSize?: number;
    error?: string;
  }> => {
    if (res.status === 413) {
      return {
        error:
          "Ukuran file melebihi batas upload server (maks. 4 MB di Vercel).",
      };
    }
    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      return {
        error: res.ok
          ? "Respons server tidak valid."
          : "Gagal mengunggah file. Pastikan ukuran file maksimal 4 MB.",
      };
    }
    try {
      return (await res.json()) as {
        fileUrl?: string;
        fileName?: string;
        mimeType?: string;
        fileSize?: number;
        error?: string;
      };
    } catch {
      return {
        error: "Gagal membaca respons unggahan dari server.",
      };
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    if (isOfflineBrowser()) {
      toast.info(
        "Koneksi internet terputus. Unggah gambar membutuhkan internet, data formulir tetap aman."
      );
      return;
    }

    setUploadingImage(true);
    setImageUploadProgress({ done: 0, total: files.length });
    let successCount = 0;
    let failCount = 0;
    try {
      for (const rawFile of files) {
        try {
          const file = await normalizeImageForWeb(rawFile);
          const fd = new FormData();
          fd.append("file", file);
          fd.append("kind", "image");

          const res = await fetch("/api/upload", { method: "POST", body: fd });
          const json = await parseUploadResponse(res);

          if (!res.ok || !json.fileUrl) {
            failCount += 1;
            if (failCount <= 3) {
              toast.error(json.error || `Gagal mengunggah ${file.name}.`);
            }
            continue;
          }

          successCount += 1;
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
        } catch {
          failCount += 1;
        } finally {
          setImageUploadProgress((prev) =>
            prev ? { done: prev.done + 1, total: prev.total } : null
          );
        }
      }

      if (successCount > 0 && failCount === 0) {
        toast.success(`${successCount} foto berhasil diunggah.`);
      } else if (successCount > 0 && failCount > 0) {
        toast.warning(
          `${successCount} foto berhasil diunggah, ${failCount} foto gagal.`
        );
      } else if (failCount > 3) {
        toast.error(`Gagal mengunggah ${failCount} foto.`);
      }
    } catch (err) {
      toast.error(toFriendlyActionError(err).error);
    } finally {
      setUploadingImage(false);
      setImageUploadProgress(null);
    }
  };

  const handleLampiranFileUpload = async (
    key: LampiranKey,
    label: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (isOfflineBrowser()) {
      toast.info(
        `Koneksi internet terputus. Unggah file ${label} membutuhkan internet.`
      );
      return;
    }

    setUploadingLampiran((prev) => ({ ...prev, [key]: true }));
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "dokumentasi");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await parseUploadResponse(res);
      if (!res.ok || !json.fileUrl) {
        toast.error(json.error || `Gagal mengunggah file ${label}.`);
        return;
      }
      setLampiranFiles((prev) => ({
        ...prev,
        [key]: { name: json.fileName ?? file.name, url: json.fileUrl! },
      }));
      toast.success(`${label} "${file.name}" berhasil diunggah.`);
    } catch (err) {
      toast.error(toFriendlyActionError(err).error);
    } finally {
      setUploadingLampiran((prev) => ({ ...prev, [key]: false }));
    }
  };

  const renderLampiranField = (key: LampiranKey, label: string) => {
    const item = lampiranFiles[key];
    const busy = Boolean(uploadingLampiran[key]);
    const inputId = `lampiranFile-${key}`;
    return (
      <div className="flex flex-col gap-3 rounded-lg border border-dashed border-border bg-muted/30 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <FileText className="size-5 shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="text-xs font-medium text-foreground flex items-center gap-1.5 break-words">
              <span>{label}</span>
              {item.url && (
                <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
              )}
            </p>
            {item.name ? (
              item.url && !item.url.startsWith("#") ? (
                <a
                  href={item.url}
                  download={item.name}
                  target="_blank"
                  rel="noreferrer"
                  className="block truncate text-[11px] text-primary hover:underline"
                >
                  Terlampir: {item.name}
                </a>
              ) : (
                <p className="truncate text-[11px] text-muted-foreground">
                  Terlampir: {item.name}
                </p>
              )
            ) : (
              <p className="text-[11px] text-muted-foreground">
                PDF, DOC/DOCX, XLS/XLSX, atau gambar
              </p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center justify-end gap-2">
          {item.name && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-rose-600 h-7 text-xs"
              onClick={() =>
                setLampiranFiles((prev) => ({
                  ...prev,
                  [key]: { name: null, url: null },
                }))
              }
            >
              Hapus
            </Button>
          )}
          <Label
            htmlFor={inputId}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-background px-3 text-xs font-medium hover:bg-muted"
          >
            {busy ? (
              <SquareLoader size="xs" className="mr-0.5" />
            ) : (
              <Upload className="size-3.5" />
            )}
            Pilih File
          </Label>
          <input
            id={inputId}
            type="file"
            accept=".pdf,.doc,.docx,.xls,.xlsx,image/*,.heic,.heif,.avif"
            className="sr-only"
            disabled={busy}
            onChange={(e) => void handleLampiranFileUpload(key, label, e)}
          />
        </div>
      </div>
    );
  };

  const handleRabFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (isOfflineBrowser()) {
      toast.info(
        "Koneksi internet terputus. Unggah file RAB membutuhkan internet."
      );
      return;
    }

    setUploadingRab(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "rab");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await parseUploadResponse(res);
      if (!res.ok || !json.fileUrl) {
        toast.error(json.error || "Gagal mengunggah lampiran RAB.");
        return;
      }
      setRabFileName(json.fileName ?? file.name);
      setRabFileUrl(json.fileUrl);
      toast.success(`Lampiran "${file.name}" berhasil diunggah.`);
    } catch (err) {
      toast.error(toFriendlyActionError(err).error);
    } finally {
      setUploadingRab(false);
    }
  };

  const handleDokumentasiFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    if (isOfflineBrowser()) {
      toast.info(
        "Koneksi internet terputus. Unggah file dokumentasi membutuhkan internet."
      );
      return;
    }

    setUploadingDokumentasi(true);
    setDokUploadProgress({ done: 0, total: files.length });
    let successCount = 0;
    let failCount = 0;
    try {
      for (const file of files) {
        try {
          const fd = new FormData();
          fd.append("file", file);
          fd.append("kind", "dokumentasi");
          const res = await fetch("/api/upload", { method: "POST", body: fd });
          const json = await parseUploadResponse(res);
          if (!res.ok || !json.fileUrl) {
            failCount += 1;
            if (failCount <= 3) {
              toast.error(
                json.error || `Gagal mengunggah dokumentasi ${file.name}.`
              );
            }
            continue;
          }
          successCount += 1;
          setDokumentasiList((prev) => [
            ...prev,
            {
              id: `dok-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              fileUrl: json.fileUrl!,
              fileName: json.fileName ?? file.name,
              mimeType:
                json.mimeType ?? file.type ?? "application/octet-stream",
              fileSize: json.fileSize ?? file.size,
              urutan: prev.length + 1,
              uploadedBy: currentUser.id,
              createdAt: new Date().toISOString(),
            },
          ]);
        } catch {
          failCount += 1;
        } finally {
          setDokUploadProgress((prev) =>
            prev ? { done: prev.done + 1, total: prev.total } : null
          );
        }
      }

      if (successCount > 0 && failCount === 0) {
        toast.success(
          successCount === 1
            ? `Dokumentasi "${files[0].name}" berhasil diunggah.`
            : `${successCount} file dokumentasi berhasil diunggah.`
        );
      } else if (successCount > 0 && failCount > 0) {
        toast.warning(
          `${successCount} file berhasil diunggah, ${failCount} file gagal.`
        );
      } else if (failCount > 3) {
        toast.error(`Gagal mengunggah ${failCount} file dokumentasi.`);
      }
    } catch (err) {
      toast.error(toFriendlyActionError(err).error);
    } finally {
      setUploadingDokumentasi(false);
      setDokUploadProgress(null);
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
        nomorSpk: values.nomorSpk?.trim() || null,
        jaminanPelaksanaan: values.jaminanPelaksanaan?.trim() || null,
        jaminanPelaksanaanFileName: lampiranFiles.jaminanPelaksanaan.name,
        jaminanPelaksanaanFileUrl: lampiranFiles.jaminanPelaksanaan.url,
        jaminanPemeliharaan: values.jaminanPemeliharaan?.trim() || null,
        jaminanPemeliharaanFileName: lampiranFiles.jaminanPemeliharaan.name,
        jaminanPemeliharaanFileUrl: lampiranFiles.jaminanPemeliharaan.url,
        bpjs: values.bpjs?.trim() || null,
        bpjsFileName: lampiranFiles.bpjs.name,
        bpjsFileUrl: lampiranFiles.bpjs.url,
        noSpm: values.noSpm?.trim() || null,
        noSp2d: values.noSp2d?.trim() || null,
        bpjsKetenagakerjaan: values.bpjsKetenagakerjaan?.trim() || null,
        bpjsKetenagakerjaanFileName: lampiranFiles.bpjsKetenagakerjaan.name,
        bpjsKetenagakerjaanFileUrl: lampiranFiles.bpjsKetenagakerjaan.url,
        keterangan: values.keterangan ?? "",
        rabFileName,
        rabFileUrl,
        dokumentasiFileName: dokumentasiList[0]?.fileName ?? null,
        dokumentasiFileUrl: dokumentasiList[0]?.fileUrl ?? null,
        gambar: gambarList,
        dokumentasi: dokumentasiList,
      };

      if (mode === "create") {
        const res = await addPekerjaan(payload);
        if (!res.ok || !res.data) {
          saveDraftLocally(values);
          if (res.offline) {
            toast.info(
              "Koneksi terputus — draft tersimpan sementara di perangkat Anda."
            );
          } else {
            toast.error(res.error ?? "Gagal menyimpan pekerjaan.");
          }
          return;
        }
        clearDraftLocally();
        toast.success(`Pekerjaan "${values.namaPekerjaan}" berhasil dicatat.`);
        router.push(`/pekerjaan/${res.data.id}`);
      } else if (mode === "edit" && initialData) {
        const res = await updatePekerjaan(initialData.id, payload);
        if (!res.ok) {
          saveDraftLocally(values);
          if (res.offline) {
            toast.info(
              "Koneksi terputus — perubahan tersimpan sementara di perangkat Anda."
            );
          } else {
            toast.error(res.error ?? "Gagal memperbarui pekerjaan.");
          }
          return;
        }
        clearDraftLocally();
        toast.success("Perubahan data pekerjaan berhasil disimpan.");
        router.push(`/pekerjaan/${initialData.id}`);
      } else if (mode === "request_change" && initialData) {
        const alasan = alasanPengajuan.trim();
        if (alasan.length < 5) {
          toast.error("Alasan perubahan wajib diisi (min. 5 karakter).");
          return;
        }
        const diff = diffPekerjaan(pekerjaanToInput(initialData), payload);
        if (!diff.hasChanges) {
          toast.info("Belum ada perubahan yang dilakukan pada data.");
          return;
        }
        const res = await ajukanPerubahan(initialData.id, payload, alasan);
        if (!res.ok || !res.data) {
          saveDraftLocally(values);
          if (res.offline) {
            toast.info(
              "Koneksi terputus — perubahan tersimpan sementara di perangkat Anda."
            );
          } else {
            toast.error(res.error ?? "Gagal mengirim pengajuan.");
          }
          return;
        }
        clearDraftLocally();
        toast.success("Pengajuan perubahan terkirim dan menunggu persetujuan Admin.");
        router.push(`/pengajuan/${res.data.id}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      className="space-y-4 sm:space-y-5"
    >
      {/* Bar aksi atas */}
      <div className="sticky top-14 z-20 -mx-3 flex items-center justify-between gap-2 border-b border-border bg-background/95 px-3 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:-mx-4 sm:px-4 md:static md:mx-0 md:border-none md:bg-transparent md:px-0 md:py-0">
        <Button
          type="button"
          variant="outline"
          className="h-9 md:h-8 px-2.5 text-xs"
          render={
            <Link
              href={
                (mode === "edit" || mode === "request_change") && initialData
                  ? `/pekerjaan/${initialData.id}`
                  : "/pekerjaan/baru"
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
            disabled={
              submitting ||
              uploadingImage ||
              uploadingRab ||
              uploadingDokumentasi ||
              isAnyLampiranUploading
            }
          >
            {submitting ? (
              <SquareLoader
                size="xs"
                className="mr-2"
                squareClassName="bg-primary-foreground"
              />
            ) : mode === "request_change" ? (
              <Send className="size-3.5 mr-1.5" />
            ) : (
              <Save className="size-3.5 mr-1.5" />
            )}
            {mode === "create"
              ? "Simpan"
              : mode === "request_change"
                ? "Kirim Pengajuan"
                : "Perbarui"}
          </Button>
        </div>
      </div>

      {hasSavedDraft && (
        <Alert className="border-primary/30 bg-accent/50 text-accent-foreground">
          <AlertTitle className="text-xs font-semibold">
            Draft formulir tersimpan ditemukan
          </AlertTitle>
          <AlertDescription className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>
              Ada isian sebelumnya yang tersimpan otomatis saat koneksi sempat terputus.
            </span>
            <span className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-xs bg-background"
                onClick={clearDraftLocally}
              >
                Abaikan
              </Button>
              <Button
                type="button"
                size="sm"
                className="h-7 text-xs"
                onClick={restoreDraft}
              >
                Pulihkan Draft
              </Button>
            </span>
          </AlertDescription>
        </Alert>
      )}

      {mode === "request_change" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">
              Alasan Perubahan <span className="text-rose-500">*</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Textarea
              id="alasanPengajuan"
              rows={3}
              value={alasanPengajuan}
              onChange={(event) => setAlasanPengajuan(event.target.value)}
              placeholder="cth: Revisi nilai kontrak sesuai adendum SPK & tambah foto progres terbaru"
              maxLength={1000}
            />
            <p className="text-xs text-muted-foreground">
              Data asli belum berubah sampai Admin menyetujui pengajuan ini. Minimal 5 karakter.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Form Terpadu (1 Halaman): Kiri 2/3, Kanan 1/3 */}
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3">
        {/* Kolom Kiri (2/3): Identitas, Anggaran, Gambar, Dokumentasi & Keterangan */}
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
                    No <span className="text-rose-500">*</span>
                  </Label>
                  <button
                    type="button"
                    onClick={async () => {
                      const next = await generateNextNomor(activeKategori);
                      if (next) {
                        form.setValue("nomer", next, { shouldValidate: true });
                      }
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
                  placeholder={`cth: ${kategoriMeta.defaultPrefix}001`}
                  {...form.register("nomer")}
                />
                {form.formState.errors.nomer && (
                  <p className="text-xs text-rose-600">
                    {form.formState.errors.nomer.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="nomorSpk">Nomor SPK</Label>
                  {watched.nomorSpk?.trim() ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="size-3" />
                      SPK terisi
                    </span>
                  ) : (
                    <span className="text-[11px] text-muted-foreground">
                      Opsional
                    </span>
                  )}
                </div>
                <Input
                  id="nomorSpk"
                  className="h-10 md:h-9 text-base md:text-sm"
                  placeholder={kategoriMeta.spkPlaceholder}
                  {...form.register("nomorSpk")}
                />
                {form.formState.errors.nomorSpk && (
                  <p className="text-xs text-rose-600">
                    {form.formState.errors.nomorSpk.message}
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
                  placeholder={kategoriMeta.namaPlaceholder}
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
                      items={instansiItems}
                      value={field.value || null}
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
                      items={perusahaanItems}
                      value={field.value || null}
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
                    RAB <span className="text-rose-500">*</span>
                  </Label>
                  <Controller
                    name="rabNominal"
                    control={form.control}
                    render={({ field }) => (
                      <div className="relative">
                        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-medium text-muted-foreground">
                          Rp
                        </span>
                        <Input
                          id="rabNominal"
                          type="text"
                          inputMode="numeric"
                          placeholder="0"
                          className="h-10 md:h-9 pl-9 text-base md:text-sm tabular-nums"
                          value={field.value ? formatAngkaID(field.value) : ""}
                          onChange={(e) =>
                            field.onChange(parseAngkaID(e.target.value))
                          }
                          onBlur={field.onBlur}
                        />
                      </div>
                    )}
                  />
                  {form.formState.errors.rabNominal && (
                    <p className="text-xs text-rose-600">
                      {form.formState.errors.rabNominal.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="nilaiKontrak">
                    Nilai <span className="text-rose-500">*</span>
                  </Label>
                  <Controller
                    name="nilaiKontrak"
                    control={form.control}
                    render={({ field }) => (
                      <div className="relative">
                        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-medium text-muted-foreground">
                          Rp
                        </span>
                        <Input
                          id="nilaiKontrak"
                          type="text"
                          inputMode="numeric"
                          placeholder="0"
                          className="h-10 md:h-9 pl-9 text-base md:text-sm tabular-nums"
                          value={field.value ? formatAngkaID(field.value) : ""}
                          onChange={(e) =>
                            field.onChange(parseAngkaID(e.target.value))
                          }
                          onBlur={field.onBlur}
                        />
                      </div>
                    )}
                  />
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

              <div className="flex flex-col gap-3 rounded-lg border border-dashed border-border bg-muted/30 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileSpreadsheet className="size-5 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground flex items-center gap-1.5 break-words">
                      <span>Lampiran Dokumen RAB</span>
                      {rabFileUrl && (
                        <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                      )}
                    </p>
                    {rabFileName && (
                      <p className="truncate text-[11px] text-muted-foreground">
                        Terlampir: {rabFileName}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center justify-end gap-2">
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
                      <SquareLoader size="xs" className="mr-0.5" />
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
                  Gambar
                </CardTitle>
                <span className="text-xs font-medium text-muted-foreground">
                  {imageUploadProgress
                    ? `Mengunggah ${imageUploadProgress.done}/${imageUploadProgress.total}…`
                    : `${gambarList.length} foto`}
                </span>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <label
                htmlFor="uploadGambar"
                aria-label="Pilih foto dokumentasi"
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-muted/20 px-4 py-6 text-center transition-colors hover:border-primary/50 hover:bg-primary/5"
              >
                <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  {uploadingImage ? (
                    <SquareLoader size="sm" />
                  ) : (
                    <ImagePlus className="size-5" />
                  )}
                </div>
                <input
                  id="uploadGambar"
                  type="file"
                  accept="image/*,.heic,.heif,.avif,.jxl,.dng,.tif,.tiff,.bmp,.gif,.webp,.jpg,.jpeg,.png"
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
                      <div className="p-2.5">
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
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                  <FileText className="size-4 text-primary" />
                  Dokumentasi (Lampiran)
                </CardTitle>
                <span className="text-xs font-medium text-muted-foreground">
                  {dokUploadProgress
                    ? `Mengunggah ${dokUploadProgress.done}/${dokUploadProgress.total}…`
                    : `${dokumentasiList.length} file`}
                </span>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-col gap-3 rounded-lg border border-dashed border-border bg-muted/30 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="size-5 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground break-words">
                      Tambah File Dokumentasi
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Bisa pilih banyak file sekaligus (PDF, DOC/DOCX, XLS/XLSX, atau gambar).
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center justify-end gap-2">
                  <Label
                    htmlFor="dokumentasiFile"
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-background px-3 text-xs font-medium hover:bg-muted"
                  >
                    {uploadingDokumentasi ? (
                      <SquareLoader size="xs" className="mr-0.5" />
                    ) : (
                      <Upload className="size-3.5" />
                    )}
                    Pilih File
                  </Label>
                  <input
                    id="dokumentasiFile"
                    type="file"
                    multiple
                    accept=".pdf,.doc,.docx,.xls,.xlsx,image/*,.heic,.heif,.avif"
                    className="sr-only"
                    disabled={uploadingDokumentasi}
                    onChange={handleDokumentasiFileUpload}
                  />
                </div>
              </div>

              {dokumentasiList.length > 0 && (
                <div className="divide-y divide-border rounded-lg border border-border bg-card">
                  {dokumentasiList.map((dok) => (
                    <div
                      key={dok.id}
                      className="flex items-center justify-between gap-2 px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <FileText className="size-4 shrink-0 text-primary" />
                        <div className="min-w-0">
                          <a
                            href={dok.fileUrl}
                            download={dok.fileName}
                            target={
                              dok.fileUrl.startsWith("#") ? undefined : "_blank"
                            }
                            rel="noreferrer"
                            className="block truncate text-xs font-medium text-foreground hover:text-primary hover:underline"
                          >
                            {dok.fileName}
                          </a>
                          {dok.fileSize > 0 && (
                            <p className="text-[10.5px] text-muted-foreground">
                              {formatFileSize(dok.fileSize)}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {!dok.fileUrl.startsWith("#") && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7 text-muted-foreground hover:text-foreground"
                            aria-label={`Unduh ${dok.fileName}`}
                            render={
                              <a
                                href={dok.fileUrl}
                                download={dok.fileName}
                                target="_blank"
                                rel="noreferrer"
                              />
                            }
                          >
                            <Download className="size-3.5" />
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/50"
                          aria-label={`Hapus ${dok.fileName}`}
                          onClick={() =>
                            setDokumentasiList((prev) =>
                              prev.filter((item) => item.id !== dok.id)
                            )
                          }
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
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
                Jaminan, BPJS &amp; Administrasi Pembayaran
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {renderLampiranField(
                  "jaminanPelaksanaan",
                  "Jaminan Pelaksanaan"
                )}
                {renderLampiranField(
                  "jaminanPemeliharaan",
                  "Jaminan Pemeliharaan"
                )}
                {renderLampiranField("bpjs", "BPJS")}
                {renderLampiranField(
                  "bpjsKetenagakerjaan",
                  "BPJS Ketenagakerjaan"
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="noSpm">No. SPM</Label>
                  <Input
                    id="noSpm"
                    placeholder="Nomor SPM"
                    className="h-10 md:h-9 text-base md:text-sm"
                    maxLength={150}
                    {...form.register("noSpm")}
                  />
                  {form.formState.errors.noSpm && (
                    <p className="text-xs text-rose-600">
                      {form.formState.errors.noSpm.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="noSp2d">No. SP2D</Label>
                  <Input
                    id="noSp2d"
                    placeholder="Nomor SP2D"
                    className="h-10 md:h-9 text-base md:text-sm"
                    maxLength={150}
                    {...form.register("noSp2d")}
                  />
                  {form.formState.errors.noSp2d && (
                    <p className="text-xs text-rose-600">
                      {form.formState.errors.noSp2d.message}
                    </p>
                  )}
                </div>
              </div>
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

        {/* Kolom Kanan (1/3): Masa Pelaksanaan & Bobot/Status */}
        <div className="space-y-5 lg:sticky lg:top-20 lg:self-start">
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
                  showTooltip
                  formatLabel={(v) => `${Number(v.toFixed(1))}%`}
                  onValueChange={(val) => {
                    const next = val[0] ?? 0;
                    form.setValue("bobotProgres", next, {
                      shouldValidate: true,
                    });
                    if (next === 100 && watched.status !== "SELESAI") {
                      form.setValue("status", "SELESAI");
                    }
                  }}
                />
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
                      items={statusItems}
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
