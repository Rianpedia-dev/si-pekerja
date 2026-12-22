"use client";

import * as React from "react";
import { Download, Printer } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/components/providers/app-store";
import { AppLogo } from "@/components/shared/app-logo";
import { APP_TITLE } from "@/lib/brand";
import {
  formatPersen,
  formatRupiah,
  formatTanggalID,
  formatTanggalPanjangID,
  KATEGORI_META,
  STATUS_META,
} from "@/lib/format";
import { computeDeadlineInfo } from "@/lib/deadline";
import type { Pekerjaan } from "@/types/domain";

export function PdfPreviewDialog({
  open,
  onOpenChange,
  rows,
  filterSummary,
  exportQuery = "",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rows: Pekerjaan[];
  filterSummary: string;
  exportQuery?: string;
}) {
  const { db, currentUser, getInstansiName, getPerusahaanName } = useAppStore();
  const { pengaturan } = db;

  const totalRab = rows.reduce((s, r) => s + r.rabNominal, 0);
  const totalNilai = rows.reduce((s, r) => s + r.nilaiKontrak, 0);
  const avgBobot =
    rows.length > 0
      ? rows.reduce((s, r) => s + r.bobotProgres, 0) / rows.length
      : 0;
  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const todayStr = mounted
    ? formatTanggalPanjangID(new Date().toISOString().slice(0, 10))
    : "-";

  const handlePrint = () => {
    window.print();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-1rem)] max-w-[96vw] sm:max-w-5xl max-h-[92vh] flex flex-col p-0 gap-0 overflow-hidden">
        <DialogHeader className="no-print flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border px-4 sm:px-5 py-3 space-y-0">
          <div className="pr-7 sm:pr-0">
            <DialogTitle className="text-sm sm:text-base">
              Pratinjau Laporan PDF (A4 Landscape)
            </DialogTitle>
            <DialogDescription className="text-[11px] sm:text-xs">
              <span className="sm:hidden">
                Geser pratinjau ke samping atau langsung tekan Cetak / Simpan PDF.
              </span>
              <span className="hidden sm:inline">
                Klik Cetak / Simpan PDF lalu pilih &quot;Save as PDF&quot; pada dialog printer browser.
              </span>
            </DialogDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:pr-6">
            <Button
              size="sm"
              variant="outline"
              className="h-9 sm:h-8 flex-1 sm:flex-initial"
              onClick={handlePrint}
            >
              <Printer className="size-4 mr-1.5" />
              Cetak
            </Button>
            <Button
              size="sm"
              className="h-9 sm:h-8 flex-1 sm:flex-initial"
              render={
                <a
                  href={`/api/export/pdf${exportQuery ? `?${exportQuery}` : ""}`}
                  download
                />
              }
            >
              <Download className="size-4 mr-1.5" />
              Unduh PDF
            </Button>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-auto touch-pan-x bg-muted/40 p-3 sm:p-6">
          <div className="print-container mx-auto min-w-[820px] rounded-lg border border-border bg-white p-8 text-slate-900 shadow-sm">
            {/* Kop Laporan */}
            <div className="flex items-center gap-3 border-b-2 border-slate-900 pb-3">
              <AppLogo size="lg" className="size-12 shrink-0 ring-slate-200" />
              <div className="flex-1 text-center">
                <p className="text-xs font-semibold tracking-widest text-slate-600 uppercase">
                  {pengaturan.kopNamaInstansi}
                </p>
                <h2 className="mt-1 text-lg font-bold text-slate-900">
                  {pengaturan.kopSubjudul}
                </h2>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  {pengaturan.kopAlamat}
                </p>
              </div>
              <div className="w-12 shrink-0" />
            </div>

            {/* Metadata & Filter */}
            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-600">
              <span>Filter aktif: {filterSummary}</span>
              <span>
                Dicetak: {todayStr} • Oleh: {currentUser?.name ?? "Admin"}
              </span>
            </div>

            {/* Ringkasan KPI */}
            <div className="mt-3 grid grid-cols-4 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-center">
              <div>
                <p className="text-[10px] uppercase tracking-wide text-slate-500">
                  Total Pekerjaan
                </p>
                <p className="text-sm font-bold text-slate-900">
                  {rows.length} paket
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wide text-slate-500">
                  Total RAB
                </p>
                <p className="text-sm font-bold text-slate-900">
                  {formatRupiah(totalRab)}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wide text-slate-500">
                  Total Nilai Kontrak
                </p>
                <p className="text-sm font-bold text-slate-900">
                  {formatRupiah(totalNilai)}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wide text-slate-500">
                  Rata-rata Bobot
                </p>
                <p className="text-sm font-bold text-blue-700">
                  {formatPersen(avgBobot)}
                </p>
              </div>
            </div>

            {/* Tabel 10 Kolom */}
            <table className="mt-4 w-full border-collapse text-[10.5px]">
              <thead>
                <tr className="bg-slate-900 text-white">
                  <th className="border border-slate-700 px-1.5 py-2 text-center w-7">Urut</th>
                  <th className="border border-slate-700 px-1.5 py-2 text-left">No</th>
                  <th className="border border-slate-700 px-2 py-2 text-left">Nama Pekerjaan</th>
                  <th className="border border-slate-700 px-1.5 py-2 text-left">Instansi</th>
                  <th className="border border-slate-700 px-1.5 py-2 text-center">Gambar</th>
                  <th className="border border-slate-700 px-1.5 py-2 text-right">RAB</th>
                  <th className="border border-slate-700 px-1.5 py-2 text-left">Perusahaan</th>
                  <th className="border border-slate-700 px-1.5 py-2 text-left">No. SPK</th>
                  <th className="border border-slate-700 px-1.5 py-2 text-right">Nilai</th>
                  <th className="border border-slate-700 px-1.5 py-2 text-center">Masa</th>
                  <th className="border border-slate-700 px-1.5 py-2 text-right">Bobot</th>
                  <th className="border border-slate-700 px-1.5 py-2 text-center">Status</th>
                  <th className="border border-slate-700 px-1.5 py-2 text-center">Dokumentasi</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={13}
                      className="border border-slate-300 py-6 text-center text-slate-500"
                    >
                      Tidak ada data untuk dicetak.
                    </td>
                  </tr>
                ) : (
                  rows.map((p, idx) => {
                    const info = computeDeadlineInfo(
                      p.masaMulai,
                      p.masaSelesai,
                      p.status,
                      p.bobotProgres,
                      pengaturan
                    );
                    const isLate = info.level === "OVERDUE";
                    return (
                      <tr
                        key={p.id}
                        className={
                          isLate
                            ? "bg-rose-50"
                            : idx % 2 === 1
                              ? "bg-slate-50"
                              : "bg-white"
                        }
                      >
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 font-mono text-[9.5px] whitespace-nowrap">
                          <div>{p.nomer}</div>
                          <div className="font-sans text-[8.5px] text-slate-500">
                            {KATEGORI_META[p.kategori].shortLabel}
                          </div>
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 font-medium">
                          {p.namaPekerjaan}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5">
                          {getInstansiName(p.instansiId)}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center whitespace-nowrap">
                          {p.gambar.length > 0 ? `${p.gambar.length} foto` : "-"}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-right whitespace-nowrap">
                          {formatRupiah(p.rabNominal)}{" "}
                          <span className={p.rabFileUrl ? "text-emerald-700 font-bold" : "text-slate-400"}>
                            ({p.rabFileUrl ? "✓" : "–"})
                          </span>
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5">
                          {getPerusahaanName(p.perusahaanId)}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 font-mono text-[9.5px] whitespace-nowrap">
                          {p.nomorSpk?.trim() || "—"}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-right whitespace-nowrap">
                          {formatRupiah(p.nilaiKontrak)}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center whitespace-nowrap text-[9.5px]">
                          <div>
                            {formatTanggalID(p.masaMulai)} – {formatTanggalID(p.masaSelesai)}
                          </div>
                          <div
                            className={
                              isLate
                                ? "font-semibold text-rose-700"
                                : "text-slate-500"
                            }
                          >
                            ({info.shortLabel})
                          </div>
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-right font-semibold whitespace-nowrap">
                          {formatPersen(p.bobotProgres)}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center whitespace-nowrap">
                          {STATUS_META[p.status].label}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center whitespace-nowrap">
                          {p.dokumentasiFileUrl ? "✓ Lengkap" : "Belum"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-bold">
                  <td
                    colSpan={5}
                    className="border border-slate-400 px-2 py-2 text-right"
                  >
                    TOTAL / RATA-RATA
                  </td>
                  <td className="border border-slate-400 px-1.5 py-2 text-right whitespace-nowrap">
                    {formatRupiah(totalRab)}
                  </td>
                  <td className="border border-slate-400 px-1.5 py-2" />
                  <td className="border border-slate-400 px-1.5 py-2" />
                  <td className="border border-slate-400 px-1.5 py-2 text-right whitespace-nowrap">
                    {formatRupiah(totalNilai)}
                  </td>
                  <td className="border border-slate-400 px-1.5 py-2 text-right text-[9.5px]">
                    Rata-rata:
                  </td>
                  <td className="border border-slate-400 px-1.5 py-2 text-right">
                    {formatPersen(avgBobot)}
                  </td>
                  <td className="border border-slate-400 px-1.5 py-2" />
                  <td className="border border-slate-400 px-1.5 py-2" />
                </tr>
              </tfoot>
            </table>

            {/* Blok Tanda Tangan */}
            <div className="mt-8 flex justify-end">
              <div className="w-64 text-center text-[11px]">
                <p>
                  {pengaturan.kopKota}, {todayStr}
                </p>
                <p className="mt-0.5 font-medium">
                  {pengaturan.kopJabatanPejabat}
                </p>
                <div className="h-16" />
                <p className="font-bold underline">{pengaturan.kopNamaPejabat}</p>
                <p className="text-[10px] text-slate-600">
                  NIP. {pengaturan.kopNipPejabat}
                </p>
              </div>
            </div>
            {/* Footer Branding */}
            <div className="mt-6 border-t border-slate-200 pt-2 text-[10px] text-slate-500">
              {APP_TITLE}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
