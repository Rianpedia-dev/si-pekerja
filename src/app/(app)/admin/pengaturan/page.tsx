"use client";

import * as React from "react";
import {
  Building2,
  MoreHorizontal,
  Pencil,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { SquareLoader } from "@/components/ui/animated-loader-1";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AccessDenied } from "@/components/shared/access-denied";
import { useAppStore } from "@/components/providers/app-store";
import type { Instansi, Perusahaan } from "@/types/domain";
import { toast } from "sonner";

export default function AdminPengaturanPage() {
  const {
    db,
    currentUser,
    updatePengaturan,
    addInstansi,
    updateInstansi,
    deleteInstansi,
    addPerusahaan,
    updatePerusahaan,
    deletePerusahaan,
  } = useAppStore();

  const [formState, setFormState] = React.useState(db.pengaturan);
  const [prevPengaturan, setPrevPengaturan] = React.useState(db.pengaturan);
  if (db.pengaturan !== prevPengaturan) {
    setPrevPengaturan(db.pengaturan);
    setFormState(db.pengaturan);
  }
  const [savingSettings, setSavingSettings] = React.useState(false);
  const [newInsNama, setNewInsNama] = React.useState("");
  const [newInsKode, setNewInsKode] = React.useState("");
  const [openCreateIns, setOpenCreateIns] = React.useState(false);
  const [createInsError, setCreateInsError] = React.useState<string | null>(
    null
  );
  const [createInsBusy, setCreateInsBusy] = React.useState(false);

  const [newPerNama, setNewPerNama] = React.useState("");
  const [newPerKontak, setNewPerKontak] = React.useState("");
  const [newPerAlamat, setNewPerAlamat] = React.useState("");
  const [openCreatePer, setOpenCreatePer] = React.useState(false);
  const [createPerError, setCreatePerError] = React.useState<string | null>(
    null
  );
  const [createPerBusy, setCreatePerBusy] = React.useState(false);

  const [editIns, setEditIns] = React.useState<Instansi | null>(null);
  const [editInsNama, setEditInsNama] = React.useState("");
  const [editInsKode, setEditInsKode] = React.useState("");
  const [editInsError, setEditInsError] = React.useState<string | null>(null);
  const [editInsBusy, setEditInsBusy] = React.useState(false);
  const [deleteInsTarget, setDeleteInsTarget] = React.useState<Instansi | null>(
    null
  );
  const [deleteInsBusy, setDeleteInsBusy] = React.useState(false);

  const [editPer, setEditPer] = React.useState<Perusahaan | null>(null);
  const [editPerNama, setEditPerNama] = React.useState("");
  const [editPerKontak, setEditPerKontak] = React.useState("");
  const [editPerAlamat, setEditPerAlamat] = React.useState("");
  const [editPerError, setEditPerError] = React.useState<string | null>(null);
  const [editPerBusy, setEditPerBusy] = React.useState(false);
  const [deletePerTarget, setDeletePerTarget] =
    React.useState<Perusahaan | null>(null);
  const [deletePerBusy, setDeletePerBusy] = React.useState(false);

  if (currentUser?.role !== "admin") {
    return <AccessDenied />;
  }

  const isSettingsDirty =
    JSON.stringify(formState) !== JSON.stringify(db.pengaturan);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formState.thresholdKritis >= formState.thresholdPeringatan) {
      toast.error(
        "Threshold Kritis harus lebih kecil dari Threshold Peringatan (mis. 3 < 7)."
      );
      return;
    }
    setSavingSettings(true);
    try {
      const res = await updatePengaturan(formState);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menyimpan pengaturan.");
        return;
      }
      toast.success("Pengaturan sistem & notifikasi masa berhasil disimpan.");
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="min-w-0 space-y-5">
      <Tabs defaultValue="sistem" className="min-w-0 space-y-4">
        <TabsList className="grid w-full grid-cols-3 gap-1 rounded-xl border border-border bg-card p-1 shadow-xs group-data-horizontal/tabs:h-11 sm:inline-flex sm:w-fit sm:flex-nowrap sm:group-data-horizontal/tabs:h-10">
          <TabsTrigger
            value="sistem"
            className="h-full min-w-0 justify-center gap-1 rounded-lg px-2 text-[11px] font-medium sm:shrink-0 sm:px-3.5 sm:text-xs data-active:bg-primary data-active:text-primary-foreground dark:data-active:border-primary dark:data-active:bg-primary dark:data-active:text-primary-foreground"
          >
            <span className="truncate sm:hidden">Sistem</span>
            <span className="hidden sm:inline">Notifikasi &amp; Kop PDF</span>
          </TabsTrigger>
          <TabsTrigger
            value="instansi"
            className="h-full min-w-0 justify-center gap-1 rounded-lg px-2 text-[11px] font-medium sm:shrink-0 sm:px-3.5 sm:text-xs data-active:bg-primary data-active:text-primary-foreground dark:data-active:border-primary dark:data-active:bg-primary dark:data-active:text-primary-foreground"
          >
            <span className="truncate sm:hidden">Instansi</span>
            <span className="hidden sm:inline">Master Instansi</span>
          </TabsTrigger>
          <TabsTrigger
            value="perusahaan"
            className="h-full min-w-0 justify-center gap-1 rounded-lg px-2 text-[11px] font-medium sm:shrink-0 sm:px-3.5 sm:text-xs data-active:bg-primary data-active:text-primary-foreground dark:data-active:border-primary dark:data-active:bg-primary dark:data-active:text-primary-foreground"
          >
            <span className="truncate sm:hidden">Perusahaan</span>
            <span className="hidden sm:inline">Master Perusahaan</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Pengaturan Notifikasi & Kop Laporan */}
        <TabsContent value="sistem">
          <form onSubmit={handleSaveSettings} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-semibold">
                  Notifikasi Masa &amp; Penomoran
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="thresholdPeringatan">
                      Threshold Peringatan (H-)
                    </Label>
                    <Input
                      id="thresholdPeringatan"
                      type="number"
                      min={2}
                      max={60}
                      value={formState.thresholdPeringatan}
                      onChange={(e) =>
                        setFormState((s) => ({
                          ...s,
                          thresholdPeringatan: Number(e.target.value) || 7,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="thresholdKritis">
                      Threshold Kritis (H-)
                    </Label>
                    <Input
                      id="thresholdKritis"
                      type="number"
                      min={1}
                      max={30}
                      value={formState.thresholdKritis}
                      onChange={(e) =>
                        setFormState((s) => ({
                          ...s,
                          thresholdKritis: Number(e.target.value) || 3,
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="prefixNomorPbj">
                      Prefix No. Pengadaan (PBJ)
                    </Label>
                    <Input
                      id="prefixNomorPbj"
                      placeholder="PBJ-2026-"
                      value={formState.prefixNomorPbj ?? "PBJ-2026-"}
                      onChange={(e) =>
                        setFormState((s) => ({
                          ...s,
                          prefixNomorPbj: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="prefixNomorRehab">
                      Prefix No. Rehab &amp; Renovasi
                    </Label>
                    <Input
                      id="prefixNomorRehab"
                      placeholder="RHN-2026-"
                      value={formState.prefixNomorRehab ?? "RHN-2026-"}
                      onChange={(e) =>
                        setFormState((s) => ({
                          ...s,
                          prefixNomorRehab: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div>
                    <p className="text-xs font-semibold">
                      Highlight Baris Kritis / Terlambat
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Warnai baris tabel untuk pekerjaan H-3 dan Overdue.
                    </p>
                  </div>
                  <Switch
                    checked={formState.highlightBarisKritis}
                    onCheckedChange={(checked) =>
                      setFormState((s) => ({
                        ...s,
                        highlightBarisKritis: checked,
                      }))
                    }
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-semibold">
                  Kop Laporan PDF
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label>Nama Instansi / Organisasi</Label>
                  <Input
                    value={formState.kopNamaInstansi}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        kopNamaInstansi: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Subjudul Laporan</Label>
                  <Input
                    value={formState.kopSubjudul}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        kopSubjudul: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Alamat Kantor</Label>
                  <Textarea
                    rows={2}
                    value={formState.kopAlamat}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        kopAlamat: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Kota Penerbitan</Label>
                    <Input
                      value={formState.kopKota}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, kopKota: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Jabatan Penandatangan</Label>
                    <Input
                      value={formState.kopJabatanPejabat}
                      onChange={(e) =>
                        setFormState((s) => ({
                          ...s,
                          kopJabatanPejabat: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Nama Pejabat</Label>
                    <Input
                      value={formState.kopNamaPejabat}
                      onChange={(e) =>
                        setFormState((s) => ({
                          ...s,
                          kopNamaPejabat: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>NIP</Label>
                    <Input
                      value={formState.kopNipPejabat}
                      onChange={(e) =>
                        setFormState((s) => ({
                          ...s,
                          kopNipPejabat: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                {/* Live Mini Preview Kop */}
                <div className="mt-2 rounded-lg border border-slate-300 bg-white p-3 text-center text-slate-900">
                  <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-slate-600 break-words">
                    {formState.kopNamaInstansi}
                  </p>
                  <p className="text-[11px] sm:text-xs font-bold break-words">
                    {formState.kopSubjudul}
                  </p>
                  <p className="text-[9px] sm:text-[10px] text-slate-500 break-words">
                    {formState.kopAlamat}
                  </p>
                </div>
              </CardContent>
            </Card>

            <div className="flex flex-row items-center gap-2 lg:col-span-2 sm:justify-end">
              {isSettingsDirty && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingSettings}
                  className="h-10 flex-1 sm:h-9 sm:flex-none sm:px-4"
                  onClick={() => {
                    setFormState(db.pengaturan);
                    toast.info("Perubahan dibatalkan.");
                  }}
                >
                  Batal
                </Button>
              )}
              <Button
                type="submit"
                disabled={savingSettings || !isSettingsDirty}
                className="h-10 flex-1 sm:h-9 sm:flex-none sm:px-4"
              >
                {savingSettings ? (
                  <SquareLoader
                    size="xs"
                    className="mr-1.5"
                    squareClassName="bg-primary-foreground"
                  />
                ) : (
                  <Save className="mr-1.5 size-4" />
                )}
                Simpan Perubahan
              </Button>
            </div>
          </form>
        </TabsContent>

        {/* Tab 2: Master Instansi */}
        <TabsContent value="instansi" className="space-y-4">
          {/* Tabel Master Instansi (semua ukuran layar, scroll horizontal) */}
          <Card className="min-w-0 overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
              <div className="min-w-0">
                <CardTitle className="text-sm font-semibold">
                  Daftar Instansi
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  {db.instansi.length} instansi
                </p>
              </div>
              <Button
                className="h-9 shrink-0 px-3 text-xs sm:h-8"
                onClick={() => {
                  setCreateInsError(null);
                  setOpenCreateIns(true);
                }}
              >
                <Plus className="mr-1 size-3.5" />
                Tambah
              </Button>
            </CardHeader>
            <div className="overflow-x-auto border-t border-border">
              <Table
                aria-label="Master Instansi"
                className="min-w-[540px] [&_thead]:bg-muted/60 [&_tr]:border-slate-300 dark:[&_tr]:border-neutral-600 [&_th:not(:last-child)]:border-r [&_td:not(:last-child)]:border-r [&_th]:border-slate-300 [&_td]:border-slate-300 dark:[&_th]:border-neutral-600 dark:[&_td]:border-neutral-600"
              >
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-[48px] text-center">No</TableHead>
                    <TableHead className="w-[110px]">Kode</TableHead>
                    <TableHead>Nama Instansi</TableHead>
                    <TableHead className="w-[110px] text-center">
                      Pekerjaan
                    </TableHead>
                    <TableHead className="w-[68px] text-center">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {db.instansi.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="h-24 text-center text-xs text-muted-foreground"
                      >
                        Belum ada data instansi.
                      </TableCell>
                    </TableRow>
                  ) : (
                    db.instansi.map((ins, idx) => {
                      const used = db.pekerjaan.filter(
                        (p) => !p.deletedAt && p.instansiId === ins.id
                      ).length;
                      return (
                        <TableRow key={ins.id}>
                          <TableCell className="text-center text-xs tabular-nums text-muted-foreground">
                            {idx + 1}
                          </TableCell>
                          <TableCell className="font-mono text-xs font-semibold text-primary">
                            {ins.kode}
                          </TableCell>
                          <TableCell className="text-xs font-medium text-foreground">
                            {ins.nama}
                          </TableCell>
                          <TableCell className="text-center text-xs tabular-nums">
                            {used}
                          </TableCell>
                          <TableCell className="text-center">
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                render={
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`Aksi untuk ${ins.nama}`}
                                    className="size-8"
                                  >
                                    <MoreHorizontal className="size-4" />
                                  </Button>
                                }
                              />
                              <DropdownMenuContent align="end" className="w-36">
                                <DropdownMenuItem
                                  onClick={() => {
                                    setEditIns(ins);
                                    setEditInsNama(ins.nama);
                                    setEditInsKode(ins.kode);
                                    setEditInsError(null);
                                  }}
                                >
                                  <Pencil className="size-3.5" />
                                  <span>Edit</span>
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => setDeleteInsTarget(ins)}
                                >
                                  <Trash2 className="size-3.5" />
                                  <span>Hapus</span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </Card>
        </TabsContent>

        {/* Tab 3: Master Perusahaan */}
        <TabsContent value="perusahaan" className="space-y-4">
          {/* Tabel Master Perusahaan (semua ukuran layar, scroll horizontal) */}
          <Card className="min-w-0 overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
              <div className="min-w-0">
                <CardTitle className="text-sm font-semibold">
                  Daftar Perusahaan
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  {db.perusahaan.length} perusahaan
                </p>
              </div>
              <Button
                className="h-9 shrink-0 px-3 text-xs sm:h-8"
                onClick={() => {
                  setCreatePerError(null);
                  setOpenCreatePer(true);
                }}
              >
                <Plus className="mr-1 size-3.5" />
                Tambah
              </Button>
            </CardHeader>
            <div className="overflow-x-auto border-t border-border">
              <Table
                aria-label="Master Perusahaan"
                className="min-w-[680px] [&_thead]:bg-muted/60 [&_tr]:border-slate-300 dark:[&_tr]:border-neutral-600 [&_th:not(:last-child)]:border-r [&_td:not(:last-child)]:border-r [&_th]:border-slate-300 [&_td]:border-slate-300 dark:[&_th]:border-neutral-600 dark:[&_td]:border-neutral-600"
              >
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-[48px] text-center">No</TableHead>
                    <TableHead className="min-w-[180px]">
                      Nama Perusahaan
                    </TableHead>
                    <TableHead className="min-w-[130px]">Kontak</TableHead>
                    <TableHead className="min-w-[180px]">Alamat</TableHead>
                    <TableHead className="w-[100px] text-center">
                      Pekerjaan
                    </TableHead>
                    <TableHead className="w-[68px] text-center">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {db.perusahaan.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="h-24 text-center text-xs text-muted-foreground"
                      >
                        Belum ada data perusahaan.
                      </TableCell>
                    </TableRow>
                  ) : (
                    db.perusahaan.map((per, idx) => {
                      const used = db.pekerjaan.filter(
                        (p) => !p.deletedAt && p.perusahaanId === per.id
                      ).length;
                      return (
                        <TableRow key={per.id}>
                          <TableCell className="text-center text-xs tabular-nums text-muted-foreground">
                            {idx + 1}
                          </TableCell>
                          <TableCell className="text-xs font-semibold text-foreground">
                            <span className="inline-flex items-center gap-1.5">
                              <Building2 className="size-3.5 shrink-0 text-muted-foreground" />
                              <span>{per.nama}</span>
                            </span>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {per.kontak || "-"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {per.alamat || "-"}
                          </TableCell>
                          <TableCell className="text-center text-xs tabular-nums">
                            {used}
                          </TableCell>
                          <TableCell className="text-center">
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                render={
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`Aksi untuk ${per.nama}`}
                                    className="size-8"
                                  >
                                    <MoreHorizontal className="size-4" />
                                  </Button>
                                }
                              />
                              <DropdownMenuContent align="end" className="w-36">
                                <DropdownMenuItem
                                  onClick={() => {
                                    setEditPer(per);
                                    setEditPerNama(per.nama);
                                    setEditPerKontak(per.kontak);
                                    setEditPerAlamat(per.alamat);
                                    setEditPerError(null);
                                  }}
                                >
                                  <Pencil className="size-3.5" />
                                  <span>Edit</span>
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => setDeletePerTarget(per)}
                                >
                                  <Trash2 className="size-3.5" />
                                  <span>Hapus</span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog Tambah Instansi */}
      <Dialog
        open={openCreateIns}
        onOpenChange={(open) => {
          if (!createInsBusy) setOpenCreateIns(open);
        }}
      >
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Tambah Instansi</DialogTitle>
            <DialogDescription className="text-xs">
              Tambahkan instansi baru ke daftar master data.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (newInsNama.trim().length < 2) {
                setCreateInsError("Nama instansi minimal 2 karakter.");
                return;
              }
              setCreateInsError(null);
              setCreateInsBusy(true);
              try {
                const res = await addInstansi(
                  newInsNama,
                  newInsKode || newInsNama.slice(0, 6)
                );
                if (!res.ok) {
                  setCreateInsError(res.error ?? "Gagal menambah instansi.");
                  return;
                }
                setNewInsNama("");
                setNewInsKode("");
                setOpenCreateIns(false);
                toast.success("Instansi baru ditambahkan.");
              } finally {
                setCreateInsBusy(false);
              }
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="new-ins-nama" className="text-xs">
                Nama Instansi
              </Label>
              <Input
                id="new-ins-nama"
                placeholder="cth: Dinas Perhubungan"
                value={newInsNama}
                onChange={(e) => setNewInsNama(e.target.value)}
                disabled={createInsBusy}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-ins-kode" className="text-xs">
                Kode
              </Label>
              <Input
                id="new-ins-kode"
                placeholder="cth: DISHUB"
                value={newInsKode}
                onChange={(e) => setNewInsKode(e.target.value)}
                disabled={createInsBusy}
              />
            </div>
            {createInsError && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {createInsError}
              </p>
            )}
            <DialogFooter className="flex-row! pt-2 [&>button]:flex-1 sm:[&>button]:flex-none">
              <Button
                type="button"
                variant="outline"
                disabled={createInsBusy}
                onClick={() => setOpenCreateIns(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={createInsBusy}>
                {createInsBusy ? (
                  <SquareLoader
                    size="xs"
                    className="mr-1.5"
                    squareClassName="bg-primary-foreground"
                  />
                ) : (
                  <Plus className="mr-1 size-3.5" />
                )}
                Tambah
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Tambah Perusahaan */}
      <Dialog
        open={openCreatePer}
        onOpenChange={(open) => {
          if (!createPerBusy) setOpenCreatePer(open);
        }}
      >
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Tambah Perusahaan</DialogTitle>
            <DialogDescription className="text-xs">
              Tambahkan perusahaan baru ke daftar master data.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (newPerNama.trim().length < 2) {
                setCreatePerError("Nama perusahaan minimal 2 karakter.");
                return;
              }
              setCreatePerError(null);
              setCreatePerBusy(true);
              try {
                const res = await addPerusahaan(
                  newPerNama,
                  newPerKontak,
                  newPerAlamat
                );
                if (!res.ok) {
                  setCreatePerError(res.error ?? "Gagal menambah perusahaan.");
                  return;
                }
                setNewPerNama("");
                setNewPerKontak("");
                setNewPerAlamat("");
                setOpenCreatePer(false);
                toast.success("Perusahaan baru ditambahkan.");
              } finally {
                setCreatePerBusy(false);
              }
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="new-per-nama" className="text-xs">
                Nama Perusahaan
              </Label>
              <Input
                id="new-per-nama"
                placeholder="Nama perusahaan"
                value={newPerNama}
                onChange={(e) => setNewPerNama(e.target.value)}
                disabled={createPerBusy}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-per-kontak" className="text-xs">
                Telepon / Kontak
              </Label>
              <Input
                id="new-per-kontak"
                placeholder="Telepon / kontak (opsional)"
                value={newPerKontak}
                onChange={(e) => setNewPerKontak(e.target.value)}
                disabled={createPerBusy}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-per-alamat" className="text-xs">
                Alamat
              </Label>
              <Textarea
                id="new-per-alamat"
                rows={2}
                placeholder="Alamat perusahaan (opsional)"
                value={newPerAlamat}
                onChange={(e) => setNewPerAlamat(e.target.value)}
                disabled={createPerBusy}
              />
            </div>
            {createPerError && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {createPerError}
              </p>
            )}
            <DialogFooter className="flex-row! pt-2 [&>button]:flex-1 sm:[&>button]:flex-none">
              <Button
                type="button"
                variant="outline"
                disabled={createPerBusy}
                onClick={() => setOpenCreatePer(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={createPerBusy}>
                {createPerBusy ? (
                  <SquareLoader
                    size="xs"
                    className="mr-1.5"
                    squareClassName="bg-primary-foreground"
                  />
                ) : (
                  <Plus className="mr-1 size-3.5" />
                )}
                Tambah
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Edit Instansi */}
      <Dialog
        open={Boolean(editIns)}
        onOpenChange={(open) => {
          if (!open && !editInsBusy) setEditIns(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Edit Instansi</DialogTitle>
            <DialogDescription className="text-xs">
              Perbarui nama atau kode instansi.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editIns) return;
              if (editInsNama.trim().length < 2) {
                setEditInsError("Nama instansi minimal 2 karakter.");
                return;
              }
              setEditInsError(null);
              setEditInsBusy(true);
              try {
                const res = await updateInstansi(
                  editIns.id,
                  editInsNama,
                  editInsKode
                );
                if (!res.ok) {
                  setEditInsError(res.error ?? "Gagal memperbarui instansi.");
                  return;
                }
                toast.success("Data instansi diperbarui.");
                setEditIns(null);
              } finally {
                setEditInsBusy(false);
              }
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="edit-ins-nama" className="text-xs">
                Nama Instansi
              </Label>
              <Input
                id="edit-ins-nama"
                value={editInsNama}
                onChange={(e) => setEditInsNama(e.target.value)}
                disabled={editInsBusy}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-ins-kode" className="text-xs">
                Kode
              </Label>
              <Input
                id="edit-ins-kode"
                value={editInsKode}
                onChange={(e) => setEditInsKode(e.target.value)}
                disabled={editInsBusy}
              />
            </div>
            {editInsError && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {editInsError}
              </p>
            )}
            <DialogFooter className="flex-row! pt-2 [&>button]:flex-1 sm:[&>button]:flex-none">
              <Button
                type="button"
                variant="outline"
                disabled={editInsBusy}
                onClick={() => setEditIns(null)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={editInsBusy}>
                {editInsBusy && (
                  <SquareLoader
                    size="xs"
                    className="mr-1.5"
                    squareClassName="bg-primary-foreground"
                  />
                )}
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Konfirmasi Hapus Instansi */}
      <AlertDialog
        open={Boolean(deleteInsTarget)}
        onOpenChange={(open) => {
          if (!open && !deleteInsBusy) setDeleteInsTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Instansi?</AlertDialogTitle>
            <AlertDialogDescription>
              Instansi <strong>{deleteInsTarget?.nama}</strong> akan dihapus
              secara permanen. Instansi yang masih dipakai pekerjaan aktif tidak
              dapat dihapus.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row! [&>button]:flex-1 sm:[&>button]:flex-none">
            <AlertDialogCancel disabled={deleteInsBusy}>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleteInsBusy}
              onClick={async (e) => {
                e.preventDefault();
                if (!deleteInsTarget) return;
                setDeleteInsBusy(true);
                try {
                  const res = await deleteInstansi(deleteInsTarget.id);
                  if (!res.ok) {
                    toast.error(res.error ?? "Gagal menghapus instansi.");
                  } else {
                    toast.success("Instansi dihapus.");
                    setDeleteInsTarget(null);
                  }
                } finally {
                  setDeleteInsBusy(false);
                }
              }}
            >
              {deleteInsBusy ? "Menghapus…" : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog Edit Perusahaan */}
      <Dialog
        open={Boolean(editPer)}
        onOpenChange={(open) => {
          if (!open && !editPerBusy) setEditPer(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Edit Perusahaan</DialogTitle>
            <DialogDescription className="text-xs">
              Perbarui nama, kontak, atau alamat perusahaan.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editPer) return;
              if (editPerNama.trim().length < 2) {
                setEditPerError("Nama perusahaan minimal 2 karakter.");
                return;
              }
              setEditPerError(null);
              setEditPerBusy(true);
              try {
                const res = await updatePerusahaan(
                  editPer.id,
                  editPerNama,
                  editPerKontak,
                  editPerAlamat
                );
                if (!res.ok) {
                  setEditPerError(
                    res.error ?? "Gagal memperbarui perusahaan."
                  );
                  return;
                }
                toast.success("Data perusahaan diperbarui.");
                setEditPer(null);
              } finally {
                setEditPerBusy(false);
              }
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="edit-per-nama" className="text-xs">
                Nama Perusahaan
              </Label>
              <Input
                id="edit-per-nama"
                value={editPerNama}
                onChange={(e) => setEditPerNama(e.target.value)}
                disabled={editPerBusy}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-per-kontak" className="text-xs">
                Telepon / Kontak
              </Label>
              <Input
                id="edit-per-kontak"
                value={editPerKontak}
                onChange={(e) => setEditPerKontak(e.target.value)}
                disabled={editPerBusy}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-per-alamat" className="text-xs">
                Alamat
              </Label>
              <Textarea
                id="edit-per-alamat"
                rows={2}
                value={editPerAlamat}
                onChange={(e) => setEditPerAlamat(e.target.value)}
                disabled={editPerBusy}
              />
            </div>
            {editPerError && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {editPerError}
              </p>
            )}
            <DialogFooter className="flex-row! pt-2 [&>button]:flex-1 sm:[&>button]:flex-none">
              <Button
                type="button"
                variant="outline"
                disabled={editPerBusy}
                onClick={() => setEditPer(null)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={editPerBusy}>
                {editPerBusy && (
                  <SquareLoader
                    size="xs"
                    className="mr-1.5"
                    squareClassName="bg-primary-foreground"
                  />
                )}
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Konfirmasi Hapus Perusahaan */}
      <AlertDialog
        open={Boolean(deletePerTarget)}
        onOpenChange={(open) => {
          if (!open && !deletePerBusy) setDeletePerTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Perusahaan?</AlertDialogTitle>
            <AlertDialogDescription>
              Perusahaan <strong>{deletePerTarget?.nama}</strong> akan dihapus
              secara permanen. Perusahaan yang masih dipakai pekerjaan aktif
              tidak dapat dihapus.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row! [&>button]:flex-1 sm:[&>button]:flex-none">
            <AlertDialogCancel disabled={deletePerBusy}>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deletePerBusy}
              onClick={async (e) => {
                e.preventDefault();
                if (!deletePerTarget) return;
                setDeletePerBusy(true);
                try {
                  const res = await deletePerusahaan(deletePerTarget.id);
                  if (!res.ok) {
                    toast.error(res.error ?? "Gagal menghapus perusahaan.");
                  } else {
                    toast.success("Perusahaan dihapus.");
                    setDeletePerTarget(null);
                  }
                } finally {
                  setDeletePerBusy(false);
                }
              }}
            >
              {deletePerBusy ? "Menghapus…" : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
