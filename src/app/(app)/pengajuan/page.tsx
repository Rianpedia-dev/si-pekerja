"use client";

import * as React from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  PengajuanStatusBadge,
  PengajuanTipeBadge,
} from "@/components/shared/badges";
import { useAppStore } from "@/components/providers/app-store";
import { summarizeDaftarPerubahan } from "@/lib/diff-pekerjaan";
import { formatTanggalWaktuID } from "@/lib/format";
import type { PengajuanStatus, PengajuanTipe } from "@/types/domain";

type StatusTab =
  | "MENUNGGU"
  | "PERLU_REVISI"
  | "DISETUJUI"
  | "DITOLAK"
  | "SEMUA";
type TipeFilter = "SEMUA" | PengajuanTipe;

const STATUS_TABS: { value: StatusTab; label: string }[] = [
  { value: "MENUNGGU", label: "Menunggu" },
  { value: "PERLU_REVISI", label: "Perlu Revisi" },
  { value: "DISETUJUI", label: "Disetujui" },
  { value: "DITOLAK", label: "Ditolak" },
  { value: "SEMUA", label: "Semua" },
];

export default function PengajuanListPage() {
  const { db, currentUser, getUserName } = useAppStore();
  const [statusTab, setStatusTab] = React.useState<StatusTab>("MENUNGGU");
  const [tipe, setTipe] = React.useState<TipeFilter>("SEMUA");
  const isAdmin = currentUser.role === "admin";

  const rows = React.useMemo(() => {
    return (db.pengajuan ?? [])
      .filter((item) => (statusTab === "SEMUA" ? true : item.status === statusTab))
      .filter((item) => (tipe === "SEMUA" ? true : item.tipe === tipe))
      .filter((item) => (isAdmin ? true : item.diajukanOleh === currentUser.id))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [currentUser.id, db.pengajuan, isAdmin, statusTab, tipe]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={statusTab}
          onValueChange={(value) => setStatusTab(value as StatusTab)}
        >
          <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto p-1 sm:w-fit">
            {STATUS_TABS.map((tab) => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="h-8 shrink-0 px-2.5 text-xs md:h-7"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <Select
          value={tipe}
          onValueChange={(value) => setTipe((value ?? "SEMUA") as TipeFilter)}
        >
          <SelectTrigger className="h-9 w-full text-xs sm:w-44 md:h-8">
            <SelectValue placeholder="Tipe" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="SEMUA">Semua tipe</SelectItem>
            <SelectItem value="UBAH">Perubahan</SelectItem>
            <SelectItem value="HAPUS">Hapus</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {rows.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Tidak ada pengajuan pada filter ini.
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="border-r">No. Pekerjaan</TableHead>
                  <TableHead className="border-r">Nama Pekerjaan</TableHead>
                  <TableHead className="border-r">Tipe</TableHead>
                  <TableHead className="border-r">Ringkasan Perubahan</TableHead>
                  <TableHead className="border-r">Pengaju</TableHead>
                  <TableHead className="border-r">Tanggal</TableHead>
                  <TableHead className="border-r">Status</TableHead>
                  <TableHead>Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="border-r align-top text-xs font-medium whitespace-normal">
                      {item.dataSebelum.nomer}
                    </TableCell>
                    <TableCell className="border-r align-top text-xs whitespace-normal">
                      {item.dataSebelum.namaPekerjaan}
                    </TableCell>
                    <TableCell className="border-r align-top">
                      <PengajuanTipeBadge tipe={item.tipe} />
                    </TableCell>
                    <TableCell className="border-r align-top text-xs whitespace-normal">
                      {item.tipe === "HAPUS"
                        ? "Penghapusan data"
                        : summarizeDaftarPerubahan(item.daftarPerubahan)}
                    </TableCell>
                    <TableCell className="border-r align-top text-xs whitespace-normal">
                      {getUserName(item.diajukanOleh)}
                    </TableCell>
                    <TableCell className="border-r align-top text-xs whitespace-normal">
                      {formatTanggalWaktuID(item.createdAt)}
                    </TableCell>
                    <TableCell className="border-r align-top">
                      <PengajuanStatusBadge status={item.status as PengajuanStatus} />
                    </TableCell>
                    <TableCell className="align-top">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        render={<Link href={`/pengajuan/${item.id}`} />}
                      >
                        {isAdmin &&
                        (item.status === "MENUNGGU" ||
                          item.status === "PERLU_REVISI")
                          ? "Tinjau"
                          : !isAdmin &&
                              item.tipe === "UBAH" &&
                              (item.status === "PERLU_REVISI" ||
                                item.status === "DITOLAK")
                            ? "Revisi"
                            : "Lihat"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <div className="space-y-3 md:hidden">
            {rows.map((item) => (
              <Card key={item.id}>
                <CardContent className="space-y-2 py-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-muted-foreground">{item.dataSebelum.nomer}</p>
                      <p className="text-sm font-semibold">{item.dataSebelum.namaPekerjaan}</p>
                    </div>
                    <PengajuanStatusBadge status={item.status} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <PengajuanTipeBadge tipe={item.tipe} />
                    <span className="text-xs text-muted-foreground">
                      {formatTanggalWaktuID(item.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {item.tipe === "HAPUS"
                      ? "Penghapusan data"
                      : summarizeDaftarPerubahan(item.daftarPerubahan)}
                  </p>
                  <p className="text-xs">Pengaju: {getUserName(item.diajukanOleh)}</p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 w-full text-xs"
                    render={<Link href={`/pengajuan/${item.id}`} />}
                  >
                    {isAdmin &&
                    (item.status === "MENUNGGU" ||
                      item.status === "PERLU_REVISI")
                      ? "Tinjau"
                      : !isAdmin &&
                          item.tipe === "UBAH" &&
                          (item.status === "PERLU_REVISI" ||
                            item.status === "DITOLAK")
                        ? "Revisi"
                        : "Lihat"}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
