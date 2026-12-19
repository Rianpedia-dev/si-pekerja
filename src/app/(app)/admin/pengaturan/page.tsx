"use client";

import * as React from "react";
import {
  Building2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { AccessDenied } from "@/components/shared/access-denied";
import { useAppStore } from "@/components/providers/app-store";
import { toast } from "sonner";

export default function AdminPengaturanPage() {
  const {
    db,
    currentUser,
    updatePengaturan,
    addInstansi,
    deleteInstansi,
    addPerusahaan,
    deletePerusahaan,
    resetDemoData,
  } = useAppStore();

  const [formState, setFormState] = React.useState(db.pengaturan);
  const [newInsNama, setNewInsNama] = React.useState("");
  const [newInsKode, setNewInsKode] = React.useState("");
  const [newPerNama, setNewPerNama] = React.useState("");
  const [newPerKontak, setNewPerKontak] = React.useState("");
  const [newPerAlamat, setNewPerAlamat] = React.useState("");
  const [openReset, setOpenReset] = React.useState(false);

  React.useEffect(() => {
    setFormState(db.pengaturan);
  }, [db.pengaturan]);

  if (currentUser?.role !== "admin") {
    return <AccessDenied />;
  }

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (formState.thresholdKritis >= formState.thresholdPeringatan) {
      toast.error(
        "Threshold Kritis harus lebih kecil dari Threshold Peringatan (mis. 3 < 7)."
      );
      return;
    }
    updatePengaturan(formState);
    toast.success("Pengaturan sistem & notifikasi masa berhasil disimpan.");
  };

  return (
    <div className="space-y-5">
      <Tabs defaultValue="sistem" className="space-y-4">
        <TabsList className="h-auto w-full sm:w-fit overflow-x-auto flex-nowrap justify-start gap-1 p-1">
          <TabsTrigger value="sistem" className="shrink-0 text-xs px-2.5 h-8 md:h-7">
            Notifikasi &amp; Kop PDF
          </TabsTrigger>
          <TabsTrigger value="instansi" className="shrink-0 text-xs px-2.5 h-8 md:h-7">
            Master Instansi ({db.instansi.length})
          </TabsTrigger>
          <TabsTrigger value="perusahaan" className="shrink-0 text-xs px-2.5 h-8 md:h-7">
            Master Perusahaan ({db.perusahaan.length})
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

                <div className="space-y-1.5">
                  <Label htmlFor="prefixNomor">
                    Prefix Auto-Generate Nomer
                  </Label>
                  <Input
                    id="prefixNomor"
                    value={formState.prefixNomorOtomatis}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        prefixNomorOtomatis: e.target.value,
                      }))
                    }
                  />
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

                <div className="pt-2">
                  <Button type="submit" className="w-full sm:w-auto">
                    <Save className="size-4 mr-1.5" />
                    Simpan Pengaturan
                  </Button>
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
          </form>

          {/* Reset Demo Utility */}
          <Card className="mt-5 border-border">
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Reset Data Demo
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Kembalikan seluruh data contoh ke kondisi awal.
                </p>
              </div>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setOpenReset(true)}
              >
                <RotateCcw className="size-4 mr-1.5" />
                Reset Data Demo
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Master Instansi */}
        <TabsContent value="instansi" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">Tambah Instansi</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-2 sm:flex sm:flex-row">
              <Input
                placeholder="Nama Instansi (cth: Dinas Perhubungan)"
                value={newInsNama}
                onChange={(e) => setNewInsNama(e.target.value)}
                className="h-10 md:h-9 flex-1"
              />
              <Input
                placeholder="Kode (cth: DISHUB)"
                value={newInsKode}
                onChange={(e) => setNewInsKode(e.target.value)}
                className="h-10 md:h-9 sm:w-36"
              />
              <Button
                className="h-10 md:h-9"
                onClick={() => {
                  if (newInsNama.trim().length < 2) {
                    toast.error("Nama instansi wajib diisi.");
                    return;
                  }
                  addInstansi(newInsNama, newInsKode || newInsNama.slice(0, 6));
                  setNewInsNama("");
                  setNewInsKode("");
                  toast.success("Instansi baru ditambahkan.");
                }}
              >
                <Plus className="size-4 mr-1" />
                Tambah
              </Button>
            </CardContent>
          </Card>

          {/* Mobile Card List (< md) */}
          <div className="space-y-2 md:hidden">
            {db.instansi.map((ins) => {
              const used = db.pekerjaan.filter(
                (p) => !p.deletedAt && p.instansiId === ins.id
              ).length;
              return (
                <Card key={ins.id} className="flex items-center justify-between gap-3 p-3.5">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-primary">
                        {ins.kode}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        • {used} pekerjaan
                      </span>
                    </div>
                    <p className="text-sm font-medium text-foreground truncate">
                      {ins.nama}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9 shrink-0 text-rose-600"
                    onClick={() => {
                      const res = deleteInstansi(ins.id);
                      if (!res.ok) toast.error(res.error);
                      else toast.success("Instansi dihapus.");
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </Card>
              );
            })}
          </div>

          {/* iPad & Desktop Table (md+) */}
          <Card className="hidden md:block overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Kode</TableHead>
                  <TableHead>Nama Instansi</TableHead>
                  <TableHead className="text-center">Jumlah Pekerjaan</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {db.instansi.map((ins) => {
                  const used = db.pekerjaan.filter(
                    (p) => !p.deletedAt && p.instansiId === ins.id
                  ).length;
                  return (
                    <TableRow key={ins.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        {ins.kode}
                      </TableCell>
                      <TableCell className="text-xs font-medium">
                        {ins.nama}
                      </TableCell>
                      <TableCell className="text-center text-xs">
                        {used}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-rose-600"
                          onClick={() => {
                            const res = deleteInstansi(ins.id);
                            if (!res.ok) toast.error(res.error);
                            else toast.success("Instansi dihapus.");
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* Tab 3: Master Perusahaan */}
        <TabsContent value="perusahaan" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">Tambah Perusahaan</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-4">
              <Input
                placeholder="Nama Perusahaan"
                value={newPerNama}
                onChange={(e) => setNewPerNama(e.target.value)}
                className="h-10 md:h-9 sm:col-span-2"
              />
              <Input
                placeholder="Telepon / Kontak"
                value={newPerKontak}
                onChange={(e) => setNewPerKontak(e.target.value)}
                className="h-10 md:h-9"
              />
              <Input
                placeholder="Alamat perusahaan (opsional)"
                value={newPerAlamat}
                onChange={(e) => setNewPerAlamat(e.target.value)}
                className="h-10 md:h-9 sm:col-span-3"
              />
              <Button
                className="h-10 md:h-9"
                onClick={() => {
                  if (newPerNama.trim().length < 2) {
                    toast.error("Nama perusahaan wajib diisi.");
                    return;
                  }
                  addPerusahaan(newPerNama, newPerKontak, newPerAlamat);
                  setNewPerNama("");
                  setNewPerKontak("");
                  setNewPerAlamat("");
                  toast.success("Perusahaan baru ditambahkan.");
                }}
              >
                <Plus className="size-4 mr-1" />
                Tambah
              </Button>
            </CardContent>
          </Card>

          {/* Mobile Card List (< md) */}
          <div className="space-y-2 md:hidden">
            {db.perusahaan.map((per) => {
              const used = db.pekerjaan.filter(
                (p) => !p.deletedAt && p.perusahaanId === per.id
              ).length;
              return (
                <Card key={per.id} className="flex items-start justify-between gap-3 p-3.5">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                      <Building2 className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate">{per.nama}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {per.kontak || "Tanpa kontak"} • {used} pekerjaan
                    </p>
                    {per.alamat && (
                      <p className="text-[11px] text-muted-foreground line-clamp-1">
                        {per.alamat}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9 shrink-0 text-rose-600"
                    onClick={() => {
                      const res = deletePerusahaan(per.id);
                      if (!res.ok) toast.error(res.error);
                      else toast.success("Perusahaan dihapus.");
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </Card>
              );
            })}
          </div>

          {/* iPad & Desktop Table (md+) */}
          <Card className="hidden md:block overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Nama Perusahaan</TableHead>
                  <TableHead>Kontak</TableHead>
                  <TableHead className="hidden lg:table-cell">Alamat</TableHead>
                  <TableHead className="text-center">Pekerjaan</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {db.perusahaan.map((per) => {
                  const used = db.pekerjaan.filter(
                    (p) => !p.deletedAt && p.perusahaanId === per.id
                  ).length;
                  return (
                    <TableRow key={per.id}>
                      <TableCell className="text-xs font-semibold">
                        <span className="inline-flex items-center gap-1.5">
                          <Building2 className="size-3.5 text-muted-foreground" />
                          {per.nama}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {per.kontak || "-"}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-xs text-muted-foreground">
                        {per.alamat || "-"}
                      </TableCell>
                      <TableCell className="text-center text-xs">
                        {used}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-rose-600"
                          onClick={() => {
                            const res = deletePerusahaan(per.id);
                            if (!res.ok) toast.error(res.error);
                            else toast.success("Perusahaan dihapus.");
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>

      <AlertDialog open={openReset} onOpenChange={setOpenReset}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset Semua Data Demo?</AlertDialogTitle>
            <AlertDialogDescription>
              Perubahan yang Anda buat selama demo akan dihapus dan diganti
              dengan data contoh bawaan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => {
                resetDemoData();
                setOpenReset(false);
                toast.success("Data demo berhasil dikembalikan ke awal.");
              }}
            >
              Ya, Reset
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
