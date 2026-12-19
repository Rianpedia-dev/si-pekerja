import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { auth } from "@/lib/auth";
import { getServerSession } from "@/lib/auth-server";
import { queryFilteredPekerjaanForExport } from "@/lib/db-queries";
import { formatTanggalID, STATUS_META } from "@/lib/format";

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
  const { rows, settings } = await queryFilteredPekerjaanForExport({
    userId: session.user.id,
    isAdmin: true,
    search: sp.get("search") ?? undefined,
    instansiId: sp.get("instansiId") ?? undefined,
    perusahaanId: sp.get("perusahaanId") ?? undefined,
    status: sp.get("status") ?? undefined,
    urgensi: sp.get("urgensi") ?? undefined,
    year: sp.get("year") ?? undefined,
  });

  const filterSummary = sp.get("filterSummary") || "Semua Data";

  const workbook = new ExcelJS.Workbook();
  workbook.creator = session.user.name;
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Rekap Pekerjaan", {
    views: [{ state: "frozen", ySplit: 4 }],
  });

  sheet.columns = [
    { key: "no", width: 6 },
    { key: "nomer", width: 18 },
    { key: "nama", width: 38 },
    { key: "instansi", width: 28 },
    { key: "gambar", width: 13 },
    { key: "rab", width: 20 },
    { key: "perusahaan", width: 28 },
    { key: "nilai", width: 20 },
    { key: "mulai", width: 14 },
    { key: "selesai", width: 14 },
    { key: "durasi", width: 12 },
    { key: "masaStatus", width: 18 },
    { key: "bobot", width: 12 },
    { key: "status", width: 14 },
  ];

  // Title & Metadata rows
  sheet.mergeCells("A1:N1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = `${settings.kopSubjudul} — ${settings.kopNamaInstansi}`;
  titleCell.font = { name: "Calibri", size: 13, bold: true, color: { argb: "FF0F172A" } };
  titleCell.alignment = { vertical: "middle" };
  sheet.getRow(1).height = 24;

  sheet.mergeCells("A2:N2");
  const subCell = sheet.getCell("A2");
  const printedAt = new Date().toLocaleString("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  });
  subCell.value = `Dicetak: ${printedAt} | Pencetak: ${session.user.name} | Filter: ${filterSummary}`;
  subCell.font = { name: "Calibri", size: 9, italic: true, color: { argb: "FF475569" } };
  sheet.getRow(2).height = 18;

  sheet.getRow(3).height = 8;

  // Header Row (Row 4)
  const headers = [
    "No",
    "Nomer",
    "Nama Pekerjaan",
    "Instansi",
    "Gambar",
    "RAB (Rp)",
    "Perusahaan",
    "Nilai (Rp)",
    "Masa Mulai",
    "Masa Selesai",
    "Durasi (Hr)",
    "Status Masa",
    "Bobot",
    "Status",
  ];
  const headerRow = sheet.getRow(4);
  headerRow.values = headers;
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E3A8A" },
    };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FF0F172A" } },
      bottom: { style: "thin", color: { argb: "FF0F172A" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });

  // Data rows
  rows.forEach((p, idx) => {
    const r = sheet.addRow({
      no: idx + 1,
      nomer: p.nomer,
      nama: p.namaPekerjaan,
      instansi: p.instansiNama,
      gambar: p.gambarCount > 0 ? `${p.gambarCount} foto` : "Belum ada",
      rab: p.rabNominal,
      perusahaan: p.perusahaanNama,
      nilai: p.nilaiKontrak,
      mulai: formatTanggalID(p.masaMulai),
      selesai: formatTanggalID(p.masaSelesai),
      durasi: p.deadline.durasiHari,
      masaStatus: p.deadline.shortLabel,
      bobot: p.bobotProgres / 100,
      status: STATUS_META[p.status].label,
    });
    r.height = 21;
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

      if ([1, 5, 9, 10, 11, 12, 14].includes(colNumber)) {
        cell.alignment = { horizontal: "center", vertical: "middle" };
      } else if ([6, 8, 13].includes(colNumber)) {
        cell.alignment = { horizontal: "right", vertical: "middle" };
      } else {
        cell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
      }

      if (colNumber === 6 || colNumber === 8) {
        cell.numFmt = '"Rp" #,##0';
      } else if (colNumber === 13) {
        cell.numFmt = "0.00%";
      }

      if (colNumber === 12) {
        if (p.deadline.level === "OVERDUE") {
          cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFBE123C" } };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFE4E6" } };
        } else if (["H7", "H3", "H0"].includes(p.deadline.level)) {
          cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF92400E" } };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };
        }
      }
    });
  });

  // Auto-filter
  sheet.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: Math.max(4, 4 + rows.length), column: 14 },
  };

  // Summary Total row
  const totalRab = rows.reduce((s, r) => s + r.rabNominal, 0);
  const totalNilai = rows.reduce((s, r) => s + r.nilaiKontrak, 0);
  const avgBobot =
    rows.length > 0
      ? rows.reduce((s, r) => s + r.bobotProgres, 0) / rows.length
      : 0;

  const totalRow = sheet.addRow([
    "",
    "",
    `TOTAL / RATA-RATA (${rows.length} Pekerjaan)`,
    "",
    "",
    totalRab,
    "",
    totalNilai,
    "",
    "",
    "",
    "Rata-rata Bobot:",
    avgBobot / 100,
    "",
  ]);
  totalRow.height = 24;
  totalRow.eachCell((cell, col) => {
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE2E8F0" },
    };
    cell.border = {
      top: { style: "medium", color: { argb: "FF1E3A8A" } },
      bottom: { style: "double", color: { argb: "FF1E3A8A" } },
    };
    if (col === 6 || col === 8) {
      cell.numFmt = '"Rp" #,##0';
      cell.alignment = { horizontal: "right", vertical: "middle" };
    } else if (col === 13) {
      cell.numFmt = "0.00%";
      cell.alignment = { horizontal: "right", vertical: "middle" };
    } else if (col === 12) {
      cell.alignment = { horizontal: "right", vertical: "middle" };
    }
  });

  // Sheet 2: Ringkasan per Instansi
  const sheet2 = workbook.addWorksheet("Ringkasan per Instansi");
  sheet2.columns = [
    { key: "instansi", width: 36 },
    { key: "jumlah", width: 18 },
    { key: "rab", width: 22 },
    { key: "nilai", width: 22 },
    { key: "bobot", width: 16 },
  ];
  const s2Title = sheet2.addRow(["Ringkasan Pekerjaan per Instansi"]);
  s2Title.getCell(1).font = { name: "Calibri", size: 13, bold: true };
  sheet2.addRow([]);
  const s2Header = sheet2.addRow([
    "Instansi",
    "Jumlah Pekerjaan",
    "Total RAB (Rp)",
    "Total Nilai (Rp)",
    "Rata-rata Bobot",
  ]);
  s2Header.height = 24;
  s2Header.eachCell((c) => {
    c.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
    c.alignment = { horizontal: "center", vertical: "middle" };
  });

  const byInstansi = new Map<
    string,
    { nama: string; count: number; rab: number; nilai: number; bobot: number }
  >();
  for (const r of rows) {
    const cur = byInstansi.get(r.instansiId) ?? {
      nama: r.instansiNama,
      count: 0,
      rab: 0,
      nilai: 0,
      bobot: 0,
    };
    cur.count += 1;
    cur.rab += r.rabNominal;
    cur.nilai += r.nilaiKontrak;
    cur.bobot += r.bobotProgres;
    byInstansi.set(r.instansiId, cur);
  }

  for (const item of byInstansi.values()) {
    const row = sheet2.addRow([
      item.nama,
      item.count,
      item.rab,
      item.nilai,
      item.bobot / item.count / 100,
    ]);
    row.getCell(2).alignment = { horizontal: "center" };
    row.getCell(3).numFmt = '"Rp" #,##0';
    row.getCell(4).numFmt = '"Rp" #,##0';
    row.getCell(5).numFmt = "0.00%";
  }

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
