import React from "react";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import {
  Document,
  Image as PdfImage,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import { auth } from "@/lib/auth";
import { getServerSession } from "@/lib/auth-server";
import { APP_LOGO_PDF_RELATIVE, APP_NAME, APP_TITLE } from "@/lib/brand";
import { queryFilteredPekerjaanForExport } from "@/lib/db-queries";
import {
  formatPersen,
  formatRupiah,
  formatTanggalID,
  formatTanggalPanjangID,
  KATEGORI_META,
  STATUS_META,
} from "@/lib/format";

const styles = StyleSheet.create({
  page: {
    paddingTop: 24,
    paddingBottom: 34,
    paddingHorizontal: 24,
    fontSize: 8,
    fontFamily: "Helvetica",
    color: "#111827",
  },
  kop: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1.5,
    borderBottomColor: "#0f172a",
    paddingBottom: 8,
    marginBottom: 8,
  },
  kopLogo: {
    width: 40,
    height: 40,
    marginRight: 10,
  },
  kopTextWrap: {
    flex: 1,
    textAlign: "center",
  },
  kopSpacer: {
    width: 50,
  },
  kopInstansi: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#334155",
    letterSpacing: 0.8,
  },
  kopJudul: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    marginTop: 2,
    color: "#0f172a",
  },
  kopAlamat: {
    fontSize: 8,
    color: "#475569",
    marginTop: 2,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: "#475569",
    marginBottom: 8,
  },
  kpiBar: {
    flexDirection: "row",
    backgroundColor: "#f8fafc",
    borderWidth: 0.75,
    borderColor: "#cbd5e1",
    borderRadius: 4,
    padding: 6,
    marginBottom: 10,
  },
  kpiBox: {
    flex: 1,
    alignItems: "center",
  },
  kpiLabel: {
    fontSize: 6.5,
    color: "#64748b",
    textTransform: "uppercase",
  },
  kpiValue: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    marginTop: 2,
  },
  table: {
    borderWidth: 0.75,
    borderColor: "#cbd5e1",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#cbd5e1",
    alignItems: "stretch",
  },
  tableHeader: {
    backgroundColor: "#1e3a8a",
    color: "#ffffff",
    fontFamily: "Helvetica-Bold",
  },
  rowAlt: {
    backgroundColor: "#f8fafc",
  },
  rowLate: {
    backgroundColor: "#fff1f2",
  },
  cell: {
    paddingVertical: 4,
    paddingHorizontal: 3.5,
    borderRightWidth: 0.5,
    borderRightColor: "#cbd5e1",
    justifyContent: "center",
  },
  cNo: { width: "2.8%", textAlign: "center" },
  cNomer: { width: "8%" },
  cNama: { width: "13.2%" },
  cInstansi: { width: "10%" },
  cGambar: { width: "4.5%", textAlign: "center" },
  cRab: { width: "9.5%", textAlign: "right" },
  cPerusahaan: { width: "10%" },
  cSpk: { width: "8.5%" },
  cNilai: { width: "9.5%", textAlign: "right" },
  cMasa: { width: "9%", textAlign: "center" },
  cBobot: { width: "4.5%", textAlign: "right" },
  cStatus: { width: "5.5%", textAlign: "center" },
  cDok: { width: "5%", textAlign: "center", borderRightWidth: 0 },
  totalRow: {
    flexDirection: "row",
    backgroundColor: "#e2e8f0",
    fontFamily: "Helvetica-Bold",
  },
  signWrap: {
    marginTop: 18,
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  signBox: {
    width: 190,
    alignItems: "center",
    fontSize: 8,
  },
  footer: {
    position: "absolute",
    bottom: 14,
    left: 24,
    right: 24,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7,
    color: "#64748b",
  },
});

export async function GET(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const perm = await auth.api.userHasPermission({
    body: {
      userId: session.user.id,
      permissions: { laporan: ["export_pdf"] },
    },
  });

  if (!perm.success || session.user.role !== "admin") {
    return NextResponse.json(
      { error: "Forbidden: Export PDF khusus Admin." },
      { status: 403 }
    );
  }

  const sp = request.nextUrl.searchParams;
  const { rows, settings } = await queryFilteredPekerjaanForExport({
    userId: session.user.id,
    isAdmin: true,
    kategori: sp.get("kategori") ?? undefined,
    search: sp.get("search") ?? undefined,
    instansiId: sp.get("instansiId") ?? undefined,
    perusahaanId: sp.get("perusahaanId") ?? undefined,
    status: sp.get("status") ?? undefined,
    urgensi: sp.get("urgensi") ?? undefined,
    year: sp.get("year") ?? undefined,
  });

  const filterSummary = sp.get("filterSummary") || "Semua Data";
  const totalRab = rows.reduce((s, r) => s + r.rabNominal, 0);
  const totalNilai = rows.reduce((s, r) => s + r.nilaiKontrak, 0);
  const avgBobot =
    rows.length > 0
      ? rows.reduce((s, r) => s + r.bobotProgres, 0) / rows.length
      : 0;
  const todayStr = formatTanggalPanjangID(new Date().toISOString().slice(0, 10));

  let logoDataUri: string | null = null;
  try {
    const logoBuf = await readFile(
      path.join(/*turbopackIgnore: true*/ process.cwd(), APP_LOGO_PDF_RELATIVE)
    );
    logoDataUri = `data:image/png;base64,${logoBuf.toString("base64")}`;
  } catch {
    logoDataUri = null;
  }

  const doc = (
    <Document title={`Laporan Rekapitulasi Pekerjaan — ${APP_NAME}`}>
      <Page size="A4" orientation="landscape" style={styles.page}>
        {/* Kop Laporan */}
        <View style={styles.kop}>
          {logoDataUri ? (
            <PdfImage src={logoDataUri} style={styles.kopLogo} />
          ) : (
            <View style={styles.kopSpacer} />
          )}
          <View style={styles.kopTextWrap}>
            <Text style={styles.kopInstansi}>
              {settings.kopNamaInstansi.toUpperCase()}
            </Text>
            <Text style={styles.kopJudul}>{settings.kopSubjudul}</Text>
            <Text style={styles.kopAlamat}>{settings.kopAlamat}</Text>
          </View>
          <View style={styles.kopSpacer} />
        </View>

        <View style={styles.metaRow}>
          <Text>Filter: {filterSummary}</Text>
          <Text>
            Dicetak: {todayStr} | Pencetak: {session.user.name}
          </Text>
        </View>

        {/* KPI Ringkas */}
        <View style={styles.kpiBar}>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Total Pekerjaan</Text>
            <Text style={styles.kpiValue}>{rows.length} paket</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Total RAB</Text>
            <Text style={styles.kpiValue}>{formatRupiah(totalRab)}</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Total Nilai Kontrak</Text>
            <Text style={styles.kpiValue}>{formatRupiah(totalNilai)}</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Rata-rata Bobot</Text>
            <Text style={[styles.kpiValue, { color: "#1d4ed8" }]}>
              {formatPersen(avgBobot)}
            </Text>
          </View>
        </View>

        {/* Tabel Kolom Lengkap */}
        <View style={styles.table}>
          <View style={[styles.tableRow, styles.tableHeader]} fixed>
            <Text style={[styles.cell, styles.cNo]}>#</Text>
            <Text style={[styles.cell, styles.cNomer]}>No</Text>
            <Text style={[styles.cell, styles.cNama]}>Nama Pekerjaan</Text>
            <Text style={[styles.cell, styles.cInstansi]}>Instansi</Text>
            <Text style={[styles.cell, styles.cGambar]}>Gambar</Text>
            <Text style={[styles.cell, styles.cRab]}>RAB</Text>
            <Text style={[styles.cell, styles.cPerusahaan]}>Perusahaan</Text>
            <Text style={[styles.cell, styles.cSpk]}>No. SPK</Text>
            <Text style={[styles.cell, styles.cNilai]}>Nilai</Text>
            <Text style={[styles.cell, styles.cMasa]}>Masa</Text>
            <Text style={[styles.cell, styles.cBobot]}>Bobot</Text>
            <Text style={[styles.cell, styles.cStatus]}>Status</Text>
            <Text style={[styles.cell, styles.cDok]}>Dok.</Text>
          </View>

          {rows.map((p, idx) => {
            const isLate = p.deadline.level === "OVERDUE";
            return (
              <View
                key={p.id}
                wrap={false}
                style={[
                  styles.tableRow,
                  isLate
                    ? styles.rowLate
                    : idx % 2 === 1
                      ? styles.rowAlt
                      : {},
                ]}
              >
                <Text style={[styles.cell, styles.cNo]}>{idx + 1}</Text>
                <View style={[styles.cell, styles.cNomer]}>
                  <Text>{p.nomer}</Text>
                  <Text style={{ fontSize: 6.2, color: "#64748b", marginTop: 1 }}>
                    {KATEGORI_META[p.kategori].shortLabel}
                  </Text>
                </View>
                <Text style={[styles.cell, styles.cNama]}>
                  {p.namaPekerjaan}
                </Text>
                <Text style={[styles.cell, styles.cInstansi]}>
                  {p.instansiNama}
                </Text>
                <Text style={[styles.cell, styles.cGambar]}>
                  {p.gambarCount > 0 ? `${p.gambarCount}` : "-"}
                </Text>
                <Text style={[styles.cell, styles.cRab]}>
                  {formatRupiah(p.rabNominal)} {p.rabFileUrl ? "(Ada)" : "(-)"}
                </Text>
                <Text style={[styles.cell, styles.cPerusahaan]}>
                  {p.perusahaanNama}
                </Text>
                <Text style={[styles.cell, styles.cSpk]}>
                  {p.nomorSpk?.trim() || "-"}
                </Text>
                <Text style={[styles.cell, styles.cNilai]}>
                  {formatRupiah(p.nilaiKontrak)}
                </Text>
                <View style={[styles.cell, styles.cMasa]}>
                  <Text>
                    {formatTanggalID(p.masaMulai)} -{" "}
                    {formatTanggalID(p.masaSelesai)}
                  </Text>
                  <Text
                    style={{
                      fontSize: 6.5,
                      color: isLate ? "#be123c" : "#64748b",
                    }}
                  >
                    ({p.deadline.shortLabel})
                  </Text>
                </View>
                <Text style={[styles.cell, styles.cBobot]}>
                  {formatPersen(p.bobotProgres, 1)}
                </Text>
                <Text style={[styles.cell, styles.cStatus]}>
                  {STATUS_META[p.status].label}
                </Text>
                <Text style={[styles.cell, styles.cDok]}>
                  {p.dokumentasiFileUrl ? "Ada" : "Belum"}
                </Text>
              </View>
            );
          })}

          {/* Total Row */}
          <View style={styles.totalRow} wrap={false}>
            <Text style={[styles.cell, { width: "38.5%", textAlign: "right" }]}>
              TOTAL / RATA-RATA
            </Text>
            <Text style={[styles.cell, styles.cRab]}>
              {formatRupiah(totalRab)}
            </Text>
            <Text style={[styles.cell, styles.cPerusahaan]} />
            <Text style={[styles.cell, styles.cSpk]} />
            <Text style={[styles.cell, styles.cNilai]}>
              {formatRupiah(totalNilai)}
            </Text>
            <Text style={[styles.cell, styles.cMasa]}>Rata-rata:</Text>
            <Text style={[styles.cell, styles.cBobot]}>
              {formatPersen(avgBobot, 1)}
            </Text>
            <Text style={[styles.cell, styles.cStatus]} />
            <Text style={[styles.cell, styles.cDok]} />
          </View>
        </View>

        {/* Tanda Tangan */}
        <View style={styles.signWrap} wrap={false}>
          <View style={styles.signBox}>
            <Text>
              {settings.kopKota}, {todayStr}
            </Text>
            <Text style={{ marginTop: 2 }}>{settings.kopJabatanPejabat}</Text>
            <View style={{ height: 40 }} />
            <Text style={{ fontFamily: "Helvetica-Bold", textDecoration: "underline" }}>
              {settings.kopNamaPejabat}
            </Text>
            <Text style={{ fontSize: 7, color: "#475569", marginTop: 2 }}>
              NIP. {settings.kopNipPejabat}
            </Text>
          </View>
        </View>

        {/* Footer Page Number */}
        <View style={styles.footer} fixed>
          <Text>{APP_TITLE}</Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `Halaman ${pageNumber} dari ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );

  const pdfBuffer = await renderToBuffer(doc);
  const stamp = new Date().toISOString().slice(0, 10);

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Laporan-Pekerjaan-${stamp}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
