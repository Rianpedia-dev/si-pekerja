import type {
  Instansi,
  Pekerjaan,
  PengaturanSistem,
  Perusahaan,
} from "@/types/domain";
import { computeDeadlineInfo } from "@/lib/deadline";
import { formatTanggalID, STATUS_META } from "@/lib/format";

function escapeXml(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

interface ExportOptions {
  rows: Pekerjaan[];
  instansiList: Instansi[];
  perusahaanList: Perusahaan[];
  pengaturan: PengaturanSistem;
  filterSummary: string;
  printedBy: string;
}

/**
 * Menghasilkan file Excel (.xls SpreadsheetML) lengkap dengan 2 sheet:
 * - Sheet 1: Rekap Data Pekerjaan (10 kolom + durasi & sisa hari + baris total)
 * - Sheet 2: Ringkasan per Instansi & Status
 * Kompatibel dengan Microsoft Excel dan LibreOffice Calc tanpa dependency berat.
 */
export function exportPekerjaanToExcel({
  rows,
  instansiList,
  perusahaanList,
  pengaturan,
  filterSummary,
  printedBy,
}: ExportOptions): string {
  const instansiMap = new Map(instansiList.map((i) => [i.id, i.nama]));
  const perusahaanMap = new Map(perusahaanList.map((p) => [p.id, p.nama]));

  const totalRab = rows.reduce((s, r) => s + r.rabNominal, 0);
  const totalNilai = rows.reduce((s, r) => s + r.nilaiKontrak, 0);
  const avgBobot =
    rows.length > 0
      ? rows.reduce((s, r) => s + r.bobotProgres, 0) / rows.length
      : 0;
  const printedAt = new Date().toLocaleString("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  });

  const dataRowsXml = rows
    .map((p, idx) => {
      const info = computeDeadlineInfo(
        p.masaMulai,
        p.masaSelesai,
        p.status,
        p.bobotProgres,
        pengaturan
      );
      const isAlt = idx % 2 === 1;
      const cellStyle = isAlt ? "CellAlt" : "Cell";
      const currStyle = isAlt ? "CurrencyAlt" : "Currency";
      const pctStyle = isAlt ? "PercentAlt" : "Percent";
      const centerStyle = isAlt ? "CenterAlt" : "Center";
      const statusStyle =
        info.level === "OVERDUE"
          ? "AlertRed"
          : info.level === "H3" || info.level === "H0" || info.level === "H7"
            ? "AlertAmber"
            : cellStyle;

      return `
      <Row ss:Height="22">
        <Cell ss:StyleID="${centerStyle}"><Data ss:Type="Number">${idx + 1}</Data></Cell>
        <Cell ss:StyleID="${cellStyle}"><Data ss:Type="String">${escapeXml(p.nomer)}</Data></Cell>
        <Cell ss:StyleID="${cellStyle}"><Data ss:Type="String">${escapeXml(p.namaPekerjaan)}</Data></Cell>
        <Cell ss:StyleID="${cellStyle}"><Data ss:Type="String">${escapeXml(instansiMap.get(p.instansiId) ?? "-")}</Data></Cell>
        <Cell ss:StyleID="${centerStyle}"><Data ss:Type="String">${escapeXml(p.gambar.length > 0 ? `${p.gambar.length} foto` : "Belum ada")}</Data></Cell>
        <Cell ss:StyleID="${currStyle}"><Data ss:Type="Number">${p.rabNominal}</Data></Cell>
        <Cell ss:StyleID="${cellStyle}"><Data ss:Type="String">${escapeXml(perusahaanMap.get(p.perusahaanId) ?? "-")}</Data></Cell>
        <Cell ss:StyleID="${currStyle}"><Data ss:Type="Number">${p.nilaiKontrak}</Data></Cell>
        <Cell ss:StyleID="${centerStyle}"><Data ss:Type="String">${escapeXml(formatTanggalID(p.masaMulai))}</Data></Cell>
        <Cell ss:StyleID="${centerStyle}"><Data ss:Type="String">${escapeXml(formatTanggalID(p.masaSelesai))}</Data></Cell>
        <Cell ss:StyleID="${centerStyle}"><Data ss:Type="Number">${info.durasiHari}</Data></Cell>
        <Cell ss:StyleID="${statusStyle}"><Data ss:Type="String">${escapeXml(info.shortLabel)}</Data></Cell>
        <Cell ss:StyleID="${pctStyle}"><Data ss:Type="Number">${(p.bobotProgres / 100).toFixed(4)}</Data></Cell>
        <Cell ss:StyleID="${centerStyle}"><Data ss:Type="String">${escapeXml(STATUS_META[p.status].label)}</Data></Cell>
      </Row>`;
    })
    .join("");

  // Ringkasan per instansi untuk Sheet 2
  const summaryByInstansi = new Map<
    string,
    { nama: string; jumlah: number; rab: number; nilai: number; bobotSum: number }
  >();
  rows.forEach((p) => {
    const nama = instansiMap.get(p.instansiId) ?? "Lainnya";
    const cur = summaryByInstansi.get(p.instansiId) ?? {
      nama,
      jumlah: 0,
      rab: 0,
      nilai: 0,
      bobotSum: 0,
    };
    cur.jumlah += 1;
    cur.rab += p.rabNominal;
    cur.nilai += p.nilaiKontrak;
    cur.bobotSum += p.bobotProgres;
    summaryByInstansi.set(p.instansiId, cur);
  });

  const summaryInstansiXml = Array.from(summaryByInstansi.values())
    .map(
      (item) => `
      <Row ss:Height="20">
        <Cell ss:StyleID="Cell"><Data ss:Type="String">${escapeXml(item.nama)}</Data></Cell>
        <Cell ss:StyleID="Center"><Data ss:Type="Number">${item.jumlah}</Data></Cell>
        <Cell ss:StyleID="Currency"><Data ss:Type="Number">${item.rab}</Data></Cell>
        <Cell ss:StyleID="Currency"><Data ss:Type="Number">${item.nilai}</Data></Cell>
        <Cell ss:StyleID="Percent"><Data ss:Type="Number">${(item.bobotSum / item.jumlah / 100).toFixed(4)}</Data></Cell>
      </Row>`
    )
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#1F2937"/>
  </Style>
  <Style ss:ID="Title">
   <Font ss:FontName="Calibri" ss:Size="14" ss:Bold="1" ss:Color="#0F172A"/>
   <Alignment ss:Vertical="Center"/>
  </Style>
  <Style ss:ID="Subtitle">
   <Font ss:FontName="Calibri" ss:Size="9" ss:Italic="1" ss:Color="#475569"/>
   <Alignment ss:Vertical="Center"/>
  </Style>
  <Style ss:ID="Header">
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#1E3A8A" ss:Pattern="Solid"/>
   <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#0F172A"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#0F172A"/>
   </Borders>
  </Style>
  <Style ss:ID="Cell">
   <Alignment ss:Vertical="Center" ss:WrapText="1"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="CellAlt">
   <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
   <Alignment ss:Vertical="Center" ss:WrapText="1"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="Center">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="CenterAlt">
   <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="Currency">
   <NumberFormat ss:Format="&quot;Rp&quot; #,##0"/>
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="CurrencyAlt">
   <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="&quot;Rp&quot; #,##0"/>
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="Percent">
   <NumberFormat ss:Format="0.00%"/>
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="PercentAlt">
   <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="0.00%"/>
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="AlertRed">
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#BE123C"/>
   <Interior ss:Color="#FFE4E6" ss:Pattern="Solid"/>
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#FDA4AF"/>
   </Borders>
  </Style>
  <Style ss:ID="AlertAmber">
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#92400E"/>
   <Interior ss:Color="#FEF3C7" ss:Pattern="Solid"/>
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#FCD34D"/>
   </Borders>
  </Style>
  <Style ss:ID="TotalLabel">
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#0F172A"/>
   <Interior ss:Color="#E2E8F0" ss:Pattern="Solid"/>
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#1E3A8A"/>
    <Border ss:Position="Bottom" ss:LineStyle="Double" ss:Weight="3" ss:Color="#1E3A8A"/>
   </Borders>
  </Style>
  <Style ss:ID="TotalCurrency">
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#0F172A"/>
   <Interior ss:Color="#E2E8F0" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="&quot;Rp&quot; #,##0"/>
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#1E3A8A"/>
    <Border ss:Position="Bottom" ss:LineStyle="Double" ss:Weight="3" ss:Color="#1E3A8A"/>
   </Borders>
  </Style>
  <Style ss:ID="TotalPercent">
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#0F172A"/>
   <Interior ss:Color="#E2E8F0" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="0.00%"/>
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#1E3A8A"/>
    <Border ss:Position="Bottom" ss:LineStyle="Double" ss:Weight="3" ss:Color="#1E3A8A"/>
   </Borders>
  </Style>
 </Styles>
 <Worksheet ss:Name="Rekap Pekerjaan">
  <Table>
   <Column ss:Width="35"/>
   <Column ss:Width="115"/>
   <Column ss:Width="240"/>
   <Column ss:Width="165"/>
   <Column ss:Width="75"/>
   <Column ss:Width="125"/>
   <Column ss:Width="165"/>
   <Column ss:Width="125"/>
   <Column ss:Width="90"/>
   <Column ss:Width="90"/>
   <Column ss:Width="75"/>
   <Column ss:Width="95"/>
   <Column ss:Width="80"/>
   <Column ss:Width="90"/>
   <Row ss:Height="26">
    <Cell ss:MergeAcross="13" ss:StyleID="Title"><Data ss:Type="String">${escapeXml(pengaturan.kopSubjudul)} — ${escapeXml(pengaturan.kopNamaInstansi)}</Data></Cell>
   </Row>
   <Row ss:Height="18">
    <Cell ss:MergeAcross="13" ss:StyleID="Subtitle"><Data ss:Type="String">Dicetak: ${escapeXml(printedAt)} | Pencetak: ${escapeXml(printedBy)} | Filter: ${escapeXml(filterSummary)}</Data></Cell>
   </Row>
   <Row ss:Height="8"/>
   <Row ss:Height="28">
    <Cell ss:StyleID="Header"><Data ss:Type="String">No</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Nomer</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Nama Pekerjaan</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Instansi</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Gambar</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">RAB (Rp)</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Perusahaan</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Nilai (Rp)</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Masa Mulai</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Masa Selesai</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Durasi (Hr)</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Sisa / Status Masa</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Bobot (%)</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Status</Data></Cell>
   </Row>
   ${dataRowsXml}
   <Row ss:Height="24">
    <Cell ss:MergeAcross="4" ss:StyleID="TotalLabel"><Data ss:Type="String">TOTAL / RATA-RATA (${rows.length} Pekerjaan)</Data></Cell>
    <Cell ss:StyleID="TotalCurrency"><Data ss:Type="Number">${totalRab}</Data></Cell>
    <Cell ss:StyleID="TotalLabel"><Data ss:Type="String"></Data></Cell>
    <Cell ss:StyleID="TotalCurrency"><Data ss:Type="Number">${totalNilai}</Data></Cell>
    <Cell ss:MergeAcross="3" ss:StyleID="TotalLabel"><Data ss:Type="String">Rata-rata Bobot:</Data></Cell>
    <Cell ss:StyleID="TotalPercent"><Data ss:Type="Number">${(avgBobot / 100).toFixed(4)}</Data></Cell>
    <Cell ss:StyleID="TotalLabel"><Data ss:Type="String"></Data></Cell>
   </Row>
  </Table>
  <AutoFilter x:Range="R4C1:R${4 + rows.length}C14" xmlns="urn:schemas-microsoft-com:office:excel"/>
 </Worksheet>
 <Worksheet ss:Name="Ringkasan per Instansi">
  <Table>
   <Column ss:Width="220"/>
   <Column ss:Width="95"/>
   <Column ss:Width="140"/>
   <Column ss:Width="140"/>
   <Column ss:Width="110"/>
   <Row ss:Height="24">
    <Cell ss:MergeAcross="4" ss:StyleID="Title"><Data ss:Type="String">Ringkasan Pekerjaan per Instansi</Data></Cell>
   </Row>
   <Row ss:Height="8"/>
   <Row ss:Height="26">
    <Cell ss:StyleID="Header"><Data ss:Type="String">Instansi</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Jumlah Pekerjaan</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Total RAB (Rp)</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Total Nilai (Rp)</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Rata-rata Bobot</Data></Cell>
   </Row>
   ${summaryInstansiXml}
  </Table>
 </Worksheet>
</Workbook>`;

  const blob = new Blob([xml], {
    type: "application/vnd.ms-excel;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `Laporan-Pekerjaan-${stamp}.xls`;
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return filename;
}
