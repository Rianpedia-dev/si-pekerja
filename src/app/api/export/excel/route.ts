import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { auth } from "@/lib/auth";
import { getServerSession } from "@/lib/auth-server";
import { queryFilteredPekerjaanForExport } from "@/lib/db-queries";
import { APP_LOGO_PDF_RELATIVE, APP_NAME } from "@/lib/brand";
import {
  countDibatalkan,
  formatDokumenStatus,
  formatExportFilterSummary,
} from "@/lib/export-utils";
import {
  formatTanggalID,
  KATEGORI_META,
  KATEGORI_OPTIONS,
  STATUS_META,
  STATUS_OPTIONS,
} from "@/lib/format";

const DEFAULT_PAGE_SETUP: Partial<ExcelJS.PageSetup> = {
  orientation: "landscape",
  paperSize: 8 as ExcelJS.PaperSize, // A3
  fitToPage: true,
  fitToWidth: 1,
  fitToHeight: 0,
  margins: {
    left: 0.3,
    right: 0.3,
    top: 0.4,
    bottom: 0.4,
    header: 0.2,
    footer: 0.2,
  },
};

const SUMMARY_HEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF1E3A8A" },
};

function styleSummaryHeaderRow(row: ExcelJS.Row) {
  row.height = 24;
  row.eachCell((c) => {
    c.font = {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    c.fill = SUMMARY_HEADER_FILL;
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    c.border = {
      top: { style: "thin", color: { argb: "FF0F172A" } },
      bottom: { style: "thin", color: { argb: "FF0F172A" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });
}

function styleSummaryTotalRow(row: ExcelJS.Row) {
  row.height = 23;
  row.eachCell((c, col) => {
    c.font = {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: "FF0F172A" },
    };
    c.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE2E8F0" },
    };
    c.border = {
      top: { style: "medium", color: { argb: "FF1E3A8A" } },
      bottom: { style: "double", color: { argb: "FF1E3A8A" } },
    };
    if (col === 2) {
      c.alignment = { horizontal: "center", vertical: "middle" };
    } else if (col >= 3 && col <= 5) {
      c.numFmt = '"Rp" #,##0';
      c.alignment = { horizontal: "right", vertical: "middle" };
    } else if (col === 6 || col === 7) {
      c.numFmt = "0.0%";
      c.alignment = { horizontal: "right", vertical: "middle" };
    }
  });
}

function getExcelCellDisplayText(cell: ExcelJS.Cell): string {
  const raw = cell.value;
  if (raw === null || raw === undefined) return "";

  const value =
    typeof raw === "object" && "result" in raw && raw.result !== undefined
      ? raw.result
      : raw;

  if (typeof value === "number") {
    const fmt = cell.numFmt ?? "";
    if (fmt.includes("Rp")) {
      const sign = value < 0 ? "-" : "";
      return `${sign}Rp ${Math.abs(Math.round(value)).toLocaleString("id-ID")}`;
    }
    if (fmt.includes("%")) {
      return `${(value * 100).toFixed(2)}%`;
    }
    return String(value);
  }
  if (typeof value === "string") return value;
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (value instanceof Date) return value.toLocaleDateString("id-ID");
  if (
    typeof value === "object" &&
    "richText" in value &&
    Array.isArray(value.richText)
  ) {
    return value.richText.map((part) => part.text).join("");
  }
  return String(value);
}

function autoFitSheet(sheet: ExcelJS.Worksheet, startRow = 4) {
  const colWidths = new Map<number, number>();
  const lastRow = sheet.rowCount;
  const maxCol = sheet.columnCount;

  // 1. Sesuaikan lebar tiap kolom berdasarkan isi terpanjang (lewati kop baris 1-3)
  for (let colIdx = 1; colIdx <= maxCol; colIdx += 1) {
    const col = sheet.getColumn(colIdx);
    const minWidth = Math.max(8, Math.min(col.width ?? 10, 40));
    const maxWidth = 64;
    let bestLen = 0;

    for (let rowIdx = startRow; rowIdx <= lastRow; rowIdx += 1) {
      const row = sheet.getRow(rowIdx);
      const cell = row.getCell(colIdx);
      const text = getExcelCellDisplayText(cell);
      if (!text) continue;
      const longestLine = text
        .split(/\r?\n/)
        .reduce((m, line) => Math.max(m, line.length), 0);
      // Tambahkan ruang untuk panah AutoFilter pada baris header
      const extra = rowIdx === 4 && sheet.autoFilter ? 3 : 0;
      bestLen = Math.max(bestLen, longestLine + extra);
    }

    const computed = Math.min(
      maxWidth,
      Math.max(minWidth, Math.ceil(bestLen * 1.08) + 3)
    );
    col.width = computed;
    colWidths.set(colIdx, computed);
  }

  // 2. Sesuaikan tinggi baris bila teks melebihi maxWidth sehingga wrap tidak terpotong
  for (let rowIdx = startRow + 1; rowIdx <= lastRow; rowIdx += 1) {
    const row = sheet.getRow(rowIdx);
    let maxLines = 1;
    for (let colIdx = 1; colIdx <= maxCol; colIdx += 1) {
      const cell = row.getCell(colIdx);
      const text = getExcelCellDisplayText(cell);
      if (!text) continue;
      if (!cell.alignment?.wrapText && !text.includes("\n")) continue;
      const colWidth = colWidths.get(colIdx) ?? 12;
      const charsPerLine = Math.max(8, Math.floor((colWidth - 2) * 0.95));
      const lines = text.split(/\r?\n/).reduce((sum, part) => {
        return sum + Math.max(1, Math.ceil(part.length / charsPerLine));
      }, 0);
      maxLines = Math.max(maxLines, lines);
    }
    const baseHeight = row.height ?? 22;
    row.height = Math.max(baseHeight, maxLines * 15 + 7);
  }
}

export async function GET(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const perm = await auth.api.userHasPermission({
    body: {
      userId: session.user.id,
      permissions: { laporan: ["export_excel"] },
    },
  });

  if (!perm.success || session.user.role !== "admin") {
    return NextResponse.json(
      { error: "Forbidden: Export Excel khusus Admin." },
      { status: 403 }
    );
  }

  const sp = request.nextUrl.searchParams;
  const kategoriParam = sp.get("kategori") ?? undefined;
  const excludeDraft = sp.get("excludeDraft") === "1";
  const { rows, settings } = await queryFilteredPekerjaanForExport({
    userId: session.user.id,
    isAdmin: true,
    kategori: kategoriParam,
    search: sp.get("search") ?? undefined,
    instansiId: sp.get("instansiId") ?? undefined,
    perusahaanId: sp.get("perusahaanId") ?? undefined,
    status: sp.get("status") ?? undefined,
    urgensi: sp.get("urgensi") ?? undefined,
    year: sp.get("year") ?? undefined,
    excludeDraft,
  });

  const filterSummary = formatExportFilterSummary(
    sp.get("filterSummary"),
    excludeDraft
  );
  const dibatalkanCount = countDibatalkan(rows);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = session.user.name;
  workbook.company = APP_NAME;
  workbook.created = new Date();

  let logoImageId: number | null = null;
  try {
    const logoBuf = await readFile(
      path.join(/*turbopackIgnore: true*/ process.cwd(), APP_LOGO_PDF_RELATIVE)
    );
    logoImageId = workbook.addImage({
      base64: `data:image/png;base64,${logoBuf.toString("base64")}`,
      extension: "png",
    });
  } catch {
    logoImageId = null;
  }

  const printedAt = new Date().toLocaleString("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  });
  const dibatalkanNote =
    dibatalkanCount > 0
      ? ` | Catatan: Termasuk ${dibatalkanCount} paket Dibatalkan`
      : "";

  const applyKopAndLogo = (
    sheet: ExcelJS.Worksheet,
    lastCol: string,
    titleText: string,
    subText: string
  ) => {
    if (logoImageId !== null) {
      sheet.mergeCells(`C1:${lastCol}1`);
      sheet.mergeCells(`C2:${lastCol}2`);
      sheet.addImage(logoImageId, {
        tl: { col: 0, row: 0 },
        ext: { width: 112, height: 42 },
      });
      const titleCell = sheet.getCell("C1");
      titleCell.value = titleText;
      titleCell.font = {
        name: "Calibri",
        size: 13,
        bold: true,
        color: { argb: "FF0F172A" },
      };
      titleCell.alignment = { vertical: "middle" };

      const subCell = sheet.getCell("C2");
      subCell.value = subText;
      subCell.font = {
        name: "Calibri",
        size: 9,
        italic: true,
        color: { argb: "FF475569" },
      };
      subCell.alignment = { vertical: "middle" };
    } else {
      sheet.mergeCells(`A1:${lastCol}1`);
      sheet.mergeCells(`A2:${lastCol}2`);
      const titleCell = sheet.getCell("A1");
      titleCell.value = titleText;
      titleCell.font = {
        name: "Calibri",
        size: 13,
        bold: true,
        color: { argb: "FF0F172A" },
      };
      titleCell.alignment = { vertical: "middle" };

      const subCell = sheet.getCell("A2");
      subCell.value = subText;
      subCell.font = {
        name: "Calibri",
        size: 9,
        italic: true,
        color: { argb: "FF475569" },
      };
      subCell.alignment = { vertical: "middle" };
    }
    sheet.getRow(1).height = 24;
    sheet.getRow(2).height = 20;
    sheet.getRow(3).height = 8;
  };

  const buildPekerjaanSheet = (
    sheetName: string,
    sheetRows: typeof rows,
    scopeLabel: string
  ) => {
    const sheet = workbook.addWorksheet(sheetName, {
      views: [{ state: "frozen", ySplit: 4 }],
      pageSetup: { ...DEFAULT_PAGE_SETUP },
    });

    sheet.columns = [
      { key: "no", width: 6 },
      { key: "kategori", width: 22 },
      { key: "nomer", width: 18 },
      { key: "nama", width: 36 },
      { key: "instansi", width: 26 },
      { key: "gambar", width: 13 },
      { key: "rab", width: 20 },
      { key: "rabFile", width: 12 },
      { key: "perusahaan", width: 26 },
      { key: "nomorSpk", width: 22 },
      { key: "nilai", width: 20 },
      { key: "selisihRab", width: 20 },
      { key: "mulai", width: 14 },
      { key: "selesai", width: 14 },
      { key: "durasi", width: 12 },
      { key: "masaStatus", width: 18 },
      { key: "bobot", width: 12 },
      { key: "status", width: 14 },
      { key: "bpjsKetenagakerjaan", width: 20 },
      { key: "jaminanPelaksanaan", width: 20 },
      { key: "dokumentasi", width: 16 },
      { key: "noSpm", width: 20 },
      { key: "jaminanPemeliharaan", width: 20 },
      { key: "noSp2d", width: 20 },
      { key: "kelLaporan", width: 13 },
      { key: "kelShopDrawing", width: 14 },
      { key: "kelAsBuiltDrawing", width: 16 },
      { key: "kelCco", width: 12 },
      { key: "keterangan", width: 32 },
    ];

    const scopeDibatalkan = countDibatalkan(sheetRows);
    const scopeNote =
      scopeDibatalkan > 0
        ? ` | Catatan: Termasuk ${scopeDibatalkan} paket Dibatalkan`
        : "";
    applyKopAndLogo(
      sheet,
      "AC",
      `${settings.kopSubjudul} — ${settings.kopNamaInstansi} (${scopeLabel})`,
      `Dicetak: ${printedAt} | Pencetak: ${session.user.name} | Filter: ${filterSummary}${scopeNote}`
    );

    const headers = [
      "Urut",
      "Kategori",
      "No",
      "Nama Pekerjaan",
      "Instansi",
      "Gambar",
      "RAB (Rp)",
      "File RAB",
      "Perusahaan",
      "No. SPK",
      "Nilai (Rp)",
      "Selisih RAB (Rp)",
      "Masa Mulai",
      "Masa Selesai",
      "Durasi (Hr)",
      "Status Masa",
      "Bobot",
      "Status",
      "BPJS Ketenagakerjaan",
      "Jaminan Pelaksanaan",
      "Foto Pekerjaan",
      "No. SPM",
      "Jaminan Pemeliharaan",
      "No. SP2D",
      "Laporan",
      "Shop Drawing",
      "As Built Drawing",
      "CCO",
      "Keterangan",
    ];
    const headerRow = sheet.getRow(4);
    headerRow.values = headers;
    headerRow.height = 28;
    headerRow.eachCell((cell) => {
      cell.font = {
        name: "Calibri",
        size: 10,
        bold: true,
        color: { argb: "FFFFFFFF" },
      };
      cell.fill = SUMMARY_HEADER_FILL;
      cell.alignment = {
        horizontal: "center",
        vertical: "middle",
        wrapText: true,
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FF0F172A" } },
        bottom: { style: "thin", color: { argb: "FF0F172A" } },
        left: { style: "thin", color: { argb: "FFCBD5E1" } },
        right: { style: "thin", color: { argb: "FFCBD5E1" } },
      };
    });

    sheetRows.forEach((p, idx) => {
      const excelRowNum = 5 + idx;
      const selisih = p.rabNominal - p.nilaiKontrak;
      const r = sheet.addRow({
        no: idx + 1,
        kategori: KATEGORI_META[p.kategori].label,
        nomer: p.nomer,
        nama: p.namaPekerjaan,
        instansi: p.instansiNama,
        gambar: p.gambarCount > 0 ? `${p.gambarCount} foto` : "Belum ada",
        rab: p.rabNominal,
        rabFile: formatDokumenStatus(Boolean(p.rabFileUrl)),
        perusahaan: p.perusahaanNama,
        nomorSpk: p.nomorSpk?.trim() || "-",
        nilai: p.nilaiKontrak,
        selisihRab: {
          formula: `G${excelRowNum}-K${excelRowNum}`,
          result: selisih,
        },
        mulai: formatTanggalID(p.masaMulai),
        selesai: formatTanggalID(p.masaSelesai),
        durasi: p.deadline.durasiHari,
        masaStatus: p.deadline.shortLabel,
        bobot: p.bobotProgres / 100,
        status: STATUS_META[p.status].label,
        bpjsKetenagakerjaan: formatDokumenStatus(
          Boolean(p.bpjsKetenagakerjaanFileUrl)
        ),
        jaminanPelaksanaan: formatDokumenStatus(
          Boolean(p.jaminanPelaksanaanFileUrl)
        ),
        dokumentasi: formatDokumenStatus(
          Boolean(p.dokumentasiFileUrl),
          p.dokumentasiCount
        ),
        noSpm: p.noSpm?.trim() || "-",
        jaminanPemeliharaan: formatDokumenStatus(
          Boolean(p.jaminanPemeliharaanFileUrl)
        ),
        noSp2d: p.noSp2d?.trim() || "-",
        kelLaporan: formatDokumenStatus(p.hasLaporan),
        kelShopDrawing: formatDokumenStatus(p.hasShopDrawing),
        kelAsBuiltDrawing: formatDokumenStatus(p.hasAsBuiltDrawing),
        kelCco: formatDokumenStatus(p.hasCco),
        keterangan: p.keterangan?.trim() || "-",
      });
      r.height = 22;
      const isAlt = idx % 2 === 1;

      r.eachCell((cell, colNumber) => {
        cell.font = { name: "Calibri", size: 10, color: { argb: "FF1F2937" } };
        if (isAlt) {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFF8FAFC" },
          };
        }
        cell.border = {
          bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
          left: { style: "thin", color: { argb: "FFE2E8F0" } },
          right: { style: "thin", color: { argb: "FFE2E8F0" } },
        };

        if (
          [1, 6, 8, 13, 14, 15, 16, 18, 19, 20, 21, 23, 25, 26, 27, 28].includes(
            colNumber
          )
        ) {
          cell.alignment = { horizontal: "center", vertical: "middle" };
        } else if ([7, 11, 12, 17].includes(colNumber)) {
          cell.alignment = { horizontal: "right", vertical: "middle" };
        } else {
          cell.alignment = {
            horizontal: "left",
            vertical: "middle",
            wrapText: true,
          };
        }

        if (colNumber === 7 || colNumber === 11 || colNumber === 12) {
          cell.numFmt = '"Rp" #,##0';
        } else if (colNumber === 17) {
          cell.numFmt = "0.00%";
        }

        if (colNumber === 16) {
          if (p.deadline.level === "OVERDUE") {
            cell.font = {
              name: "Calibri",
              size: 10,
              bold: true,
              color: { argb: "FFBE123C" },
            };
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFFFE4E6" },
            };
          } else if (["H7", "H3", "H0"].includes(p.deadline.level)) {
            cell.font = {
              name: "Calibri",
              size: 10,
              bold: true,
              color: { argb: "FF92400E" },
            };
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFFEF3C7" },
            };
          }
        }
      });
    });

    sheet.autoFilter = {
      from: { row: 4, column: 1 },
      to: { row: Math.max(4, 4 + sheetRows.length), column: 29 },
    };

    const totalRab = sheetRows.reduce((s, r) => s + r.rabNominal, 0);
    const totalNilai = sheetRows.reduce((s, r) => s + r.nilaiKontrak, 0);
    const totalSelisih = totalRab - totalNilai;
    const avgBobot =
      sheetRows.length > 0
        ? sheetRows.reduce((s, r) => s + r.bobotProgres, 0) / sheetRows.length
        : 0;
    const lastDataRow = 4 + sheetRows.length;

    const totalRow = sheet.addRow([
      "",
      "",
      "",
      `TOTAL / RATA-RATA (${sheetRows.length} Pekerjaan)`,
      "",
      "",
      sheetRows.length > 0
        ? { formula: `SUM(G5:G${lastDataRow})`, result: totalRab }
        : 0,
      "",
      "",
      "",
      sheetRows.length > 0
        ? { formula: `SUM(K5:K${lastDataRow})`, result: totalNilai }
        : 0,
      sheetRows.length > 0
        ? { formula: `SUM(L5:L${lastDataRow})`, result: totalSelisih }
        : 0,
      "",
      "",
      "",
      "Rata-rata Bobot:",
      sheetRows.length > 0
        ? { formula: `AVERAGE(Q5:Q${lastDataRow})`, result: avgBobot / 100 }
        : 0,
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
    ]);
    totalRow.height = 24;
    totalRow.eachCell((cell, col) => {
      cell.font = {
        name: "Calibri",
        size: 10,
        bold: true,
        color: { argb: "FF0F172A" },
      };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE2E8F0" },
      };
      cell.border = {
        top: { style: "medium", color: { argb: "FF1E3A8A" } },
        bottom: { style: "double", color: { argb: "FF1E3A8A" } },
      };
      if (col === 7 || col === 11 || col === 12) {
        cell.numFmt = '"Rp" #,##0';
        cell.alignment = { horizontal: "right", vertical: "middle" };
      } else if (col === 17) {
        cell.numFmt = "0.00%";
        cell.alignment = { horizontal: "right", vertical: "middle" };
      } else if (col === 16) {
        cell.alignment = { horizontal: "right", vertical: "middle" };
      }
    });
  };

  if (kategoriParam === "PENGADAAN_BARANG_JASA") {
    buildPekerjaanSheet(
      "Pengadaan Barang & Jasa",
      rows,
      KATEGORI_META.PENGADAAN_BARANG_JASA.label
    );
  } else if (kategoriParam === "REHAB_RENOVASI") {
    buildPekerjaanSheet(
      "Rehab & Renovasi",
      rows,
      KATEGORI_META.REHAB_RENOVASI.label
    );
  } else {
    buildPekerjaanSheet("Rekap Gabungan", rows, "Semua Kategori");
    buildPekerjaanSheet(
      "Pengadaan Barang & Jasa",
      rows.filter((r) => r.kategori === "PENGADAAN_BARANG_JASA"),
      KATEGORI_META.PENGADAAN_BARANG_JASA.label
    );
    buildPekerjaanSheet(
      "Rehab & Renovasi",
      rows.filter((r) => r.kategori === "REHAB_RENOVASI"),
      KATEGORI_META.REHAB_RENOVASI.label
    );
  }

  const buildGroupingSummarySheet = (
    sheetName: string,
    title: string,
    entityLabel: string,
    items: Array<{
      nama: string;
      count: number;
      rab: number;
      nilai: number;
      bobotSum: number;
    }>
  ) => {
    const sheet = workbook.addWorksheet(sheetName, {
      pageSetup: { ...DEFAULT_PAGE_SETUP },
    });
    sheet.columns = [
      { key: "nama", width: 38 },
      { key: "jumlah", width: 16 },
      { key: "rab", width: 22 },
      { key: "nilai", width: 22 },
      { key: "selisih", width: 22 },
      { key: "porsi", width: 14 },
      { key: "bobot", width: 16 },
    ];

    applyKopAndLogo(
      sheet,
      "G",
      title,
      `Dicetak: ${printedAt} | Filter: ${filterSummary}${dibatalkanNote}`
    );

    const header = sheet.getRow(4);
    header.values = [
      entityLabel,
      "Jumlah Paket",
      "Total RAB (Rp)",
      "Total Nilai (Rp)",
      "Selisih RAB (Rp)",
      "Porsi Nilai",
      "Rata-rata Bobot",
    ];
    styleSummaryHeaderRow(header);

    const grandRab = items.reduce((s, i) => s + i.rab, 0);
    const grandNilai = items.reduce((s, i) => s + i.nilai, 0);
    const grandCount = items.reduce((s, i) => s + i.count, 0);
    const totalBobotWeighted =
      grandCount > 0
        ? items.reduce((s, i) => s + i.bobotSum, 0) / grandCount / 100
        : 0;
    const totalRowNum = 5 + items.length;

    items.forEach((item, idx) => {
      const rNum = 5 + idx;
      const selisih = item.rab - item.nilai;
      const porsi = grandNilai > 0 ? item.nilai / grandNilai : 0;
      const avgBobot = item.count > 0 ? item.bobotSum / item.count / 100 : 0;

      const row = sheet.addRow([
        item.nama,
        item.count,
        item.rab,
        item.nilai,
        { formula: `C${rNum}-D${rNum}`, result: selisih },
        {
          formula: `IF($D$${totalRowNum}>0,D${rNum}/$D$${totalRowNum},0)`,
          result: porsi,
        },
        avgBobot,
      ]);
      row.height = 21;
      row.getCell(2).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(3).numFmt = '"Rp" #,##0';
      row.getCell(4).numFmt = '"Rp" #,##0';
      row.getCell(5).numFmt = '"Rp" #,##0';
      row.getCell(6).numFmt = "0.0%";
      row.getCell(7).numFmt = "0.0%";
    });

    const totalRow = sheet.addRow([
      "TOTAL / RATA-RATA",
      items.length > 0
        ? { formula: `SUM(B5:B${totalRowNum - 1})`, result: grandCount }
        : 0,
      items.length > 0
        ? { formula: `SUM(C5:C${totalRowNum - 1})`, result: grandRab }
        : 0,
      items.length > 0
        ? { formula: `SUM(D5:D${totalRowNum - 1})`, result: grandNilai }
        : 0,
      items.length > 0
        ? {
            formula: `SUM(E5:E${totalRowNum - 1})`,
            result: grandRab - grandNilai,
          }
        : 0,
      grandNilai > 0 ? 1 : 0,
      totalBobotWeighted,
    ]);
    styleSummaryTotalRow(totalRow);
  };

  // Ringkasan per Instansi
  const byInstansi = new Map<
    string,
    { nama: string; count: number; rab: number; nilai: number; bobotSum: number }
  >();
  for (const r of rows) {
    const cur = byInstansi.get(r.instansiId) ?? {
      nama: r.instansiNama,
      count: 0,
      rab: 0,
      nilai: 0,
      bobotSum: 0,
    };
    cur.count += 1;
    cur.rab += r.rabNominal;
    cur.nilai += r.nilaiKontrak;
    cur.bobotSum += r.bobotProgres;
    byInstansi.set(r.instansiId, cur);
  }
  buildGroupingSummarySheet(
    "Ringkasan per Instansi",
    "Ringkasan Pekerjaan & Nilai Kontrak per Instansi",
    "Instansi",
    Array.from(byInstansi.values()).sort((a, b) => b.nilai - a.nilai)
  );

  // Ringkasan per Perusahaan
  const byPerusahaan = new Map<
    string,
    { nama: string; count: number; rab: number; nilai: number; bobotSum: number }
  >();
  for (const r of rows) {
    const key = r.perusahaanId || "__lainnya__";
    const cur = byPerusahaan.get(key) ?? {
      nama: r.perusahaanNama || "Lainnya",
      count: 0,
      rab: 0,
      nilai: 0,
      bobotSum: 0,
    };
    cur.count += 1;
    cur.rab += r.rabNominal;
    cur.nilai += r.nilaiKontrak;
    cur.bobotSum += r.bobotProgres;
    byPerusahaan.set(key, cur);
  }
  buildGroupingSummarySheet(
    "Ringkasan per Perusahaan",
    "Ringkasan Pekerjaan & Nilai Kontrak per Perusahaan",
    "Perusahaan",
    Array.from(byPerusahaan.values()).sort((a, b) => b.nilai - a.nilai)
  );

  // Ringkasan Kategori & Status
  const ksSheet = workbook.addWorksheet("Ringkasan Kategori & Status", {
    pageSetup: { ...DEFAULT_PAGE_SETUP },
  });
  ksSheet.columns = [
    { key: "label", width: 32 },
    { key: "jumlah", width: 16 },
    { key: "rab", width: 22 },
    { key: "nilai", width: 22 },
    { key: "selisih", width: 22 },
    { key: "porsi", width: 14 },
    { key: "bobot", width: 16 },
  ];
  applyKopAndLogo(
    ksSheet,
    "G",
    "Ringkasan Nilai Kontrak per Kategori & Status",
    `Dicetak: ${printedAt} | Filter: ${filterSummary}${dibatalkanNote}`
  );

  const grandNilaiAll = rows.reduce((s, r) => s + r.nilaiKontrak, 0);
  const grandRabAll = rows.reduce((s, r) => s + r.rabNominal, 0);

  const appendSummaryBlock = (
    sectionTitle: string,
    headerLabel: string,
    blockItems: Array<{
      label: string;
      count: number;
      rab: number;
      nilai: number;
      bobotSum: number;
    }>
  ) => {
    const titleRow = ksSheet.addRow([sectionTitle]);
    titleRow.getCell(1).font = {
      name: "Calibri",
      size: 11,
      bold: true,
      color: { argb: "FF0F172A" },
    };
    const hRow = ksSheet.addRow([
      headerLabel,
      "Jumlah Paket",
      "Total RAB (Rp)",
      "Total Nilai (Rp)",
      "Selisih RAB (Rp)",
      "Porsi Nilai",
      "Rata-rata Bobot",
    ]);
    styleSummaryHeaderRow(hRow);

    const startDataRow = ksSheet.lastRow!.number + 1;
    const totalRowNum = startDataRow + blockItems.length;

    blockItems.forEach((item, idx) => {
      const rNum = startDataRow + idx;
      const row = ksSheet.addRow([
        item.label,
        item.count,
        item.rab,
        item.nilai,
        { formula: `C${rNum}-D${rNum}`, result: item.rab - item.nilai },
        {
          formula: `IF($D$${totalRowNum}>0,D${rNum}/$D$${totalRowNum},0)`,
          result: grandNilaiAll > 0 ? item.nilai / grandNilaiAll : 0,
        },
        item.count > 0 ? item.bobotSum / item.count / 100 : 0,
      ]);
      row.height = 21;
      row.getCell(2).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(3).numFmt = '"Rp" #,##0';
      row.getCell(4).numFmt = '"Rp" #,##0';
      row.getCell(5).numFmt = '"Rp" #,##0';
      row.getCell(6).numFmt = "0.0%";
      row.getCell(7).numFmt = "0.0%";
    });

    const totalBobotWeighted =
      rows.length > 0
        ? rows.reduce((s, r) => s + r.bobotProgres, 0) / rows.length / 100
        : 0;
    const tRow = ksSheet.addRow([
      "TOTAL",
      { formula: `SUM(B${startDataRow}:B${totalRowNum - 1})`, result: rows.length },
      {
        formula: `SUM(C${startDataRow}:C${totalRowNum - 1})`,
        result: grandRabAll,
      },
      {
        formula: `SUM(D${startDataRow}:D${totalRowNum - 1})`,
        result: grandNilaiAll,
      },
      {
        formula: `SUM(E${startDataRow}:E${totalRowNum - 1})`,
        result: grandRabAll - grandNilaiAll,
      },
      grandNilaiAll > 0 ? 1 : 0,
      totalBobotWeighted,
    ]);
    styleSummaryTotalRow(tRow);
  };

  appendSummaryBlock(
    "Ringkasan per Kategori",
    "Kategori",
    KATEGORI_OPTIONS.map((kategori) => {
      const subset = rows.filter((r) => r.kategori === kategori);
      return {
        label: KATEGORI_META[kategori].label,
        count: subset.length,
        rab: subset.reduce((s, r) => s + r.rabNominal, 0),
        nilai: subset.reduce((s, r) => s + r.nilaiKontrak, 0),
        bobotSum: subset.reduce((s, r) => s + r.bobotProgres, 0),
      };
    })
  );

  ksSheet.addRow([]);

  const visibleStatuses = excludeDraft
    ? STATUS_OPTIONS.filter((st) => st !== "DRAFT")
    : STATUS_OPTIONS;
  appendSummaryBlock(
    "Ringkasan per Status",
    "Status",
    visibleStatuses.map((status) => {
      const subset = rows.filter((r) => r.status === status);
      return {
        label: STATUS_META[status].label,
        count: subset.length,
        rab: subset.reduce((s, r) => s + r.rabNominal, 0),
        nilai: subset.reduce((s, r) => s + r.nilaiKontrak, 0),
        bobotSum: subset.reduce((s, r) => s + r.bobotProgres, 0),
      };
    })
  );

  workbook.worksheets.forEach((ws) => autoFitSheet(ws, 4));

  const buffer = await workbook.xlsx.writeBuffer();
  const stamp = new Date().toISOString().slice(0, 10);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Laporan-Pekerjaan-${stamp}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
