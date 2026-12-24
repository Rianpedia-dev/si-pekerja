import React from "react";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import {
  Circle,
  Document,
  Image as PdfImage,
  Page,
  Path,
  StyleSheet,
  Svg,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import { auth } from "@/lib/auth";
import { getServerSession } from "@/lib/auth-server";
import { APP_LOGO_PDF_RELATIVE, APP_NAME, APP_TITLE } from "@/lib/brand";
import { queryFilteredPekerjaanForExport } from "@/lib/db-queries";
import {
  countDibatalkan,
  formatExportFilterSummary,
} from "@/lib/export-utils";
import {
  formatPersen,
  formatRupiah,
  formatTanggalID,
  formatTanggalPanjangID,
  KATEGORI_META,
  STATUS_META,
} from "@/lib/format";

function PdfStatusIcon({ ok }: { ok: boolean }) {
  return (
    <Svg width={11.5} height={11.5} viewBox="0 0 24 24">
      <Circle
        cx="12"
        cy="12"
        r="10"
        stroke={ok ? "#059669" : "#e11d48"}
        strokeWidth="2.2"
        fill={ok ? "#ecfdf5" : "#fff1f2"}
      />
      {ok ? (
        <Path
          d="M8.5 12.5l2.3 2.3 4.7-5.2"
          stroke="#059669"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      ) : (
        <>
          <Path
            d="M9 9l6 6"
            stroke="#e11d48"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />
          <Path
            d="M15 9l-6 6"
            stroke="#e11d48"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />
        </>
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 28,
    paddingBottom: 38,
    paddingHorizontal: 28,
    fontSize: 8.5,
    fontFamily: "Helvetica",
    color: "#111827",
  },
  kop: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1.5,
    borderBottomColor: "#0f172a",
    paddingBottom: 10,
    marginBottom: 10,
  },
  kopLogo: {
    width: 112,
    height: 48,
    objectFit: "contain",
    marginRight: 12,
  },
  kopTextWrap: {
    flex: 1,
    textAlign: "center",
  },
  kopSpacer: {
    width: 124,
  },
  kopInstansi: {
    fontSize: 10.5,
    fontFamily: "Helvetica-Bold",
    color: "#334155",
    letterSpacing: 0.8,
  },
  kopJudul: {
    fontSize: 15,
    fontFamily: "Helvetica-Bold",
    marginTop: 2,
    color: "#0f172a",
  },
  kopAlamat: {
    fontSize: 9,
    color: "#475569",
    marginTop: 2,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8.5,
    color: "#475569",
    marginBottom: 8,
  },
  noteText: {
    fontSize: 7.5,
    color: "#64748b",
    marginBottom: 8,
  },
  table: {
    borderWidth: 0.75,
    borderColor: "#cbd5e1",
    marginTop: 4,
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
    paddingVertical: 4.5,
    paddingHorizontal: 3.5,
    fontSize: 7.2,
    borderRightWidth: 0.5,
    borderRightColor: "#cbd5e1",
    justifyContent: "center",
    overflow: "hidden",
  },
  iconCell: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 1.5,
  },
  cNo: { width: "2.0%", textAlign: "center" },
  cNomer: { width: "5.8%" },
  cNama: { width: "11.4%" },
  cInstansi: { width: "7.6%" },
  cGambar: { width: "3.8%", textAlign: "center" },
  cRab: { width: "7.6%", textAlign: "right" },
  cPerusahaan: { width: "7.8%" },
  cSpk: { width: "7.6%", fontSize: 6.8 },
  cNilai: { width: "7.4%", textAlign: "right" },
  cMasa: { width: "7.2%", textAlign: "center" },
  cBobot: { width: "3.8%", textAlign: "right" },
  cStatus: { width: "4.6%", textAlign: "center" },
  cBpjsTk: { width: "3.3%", textAlign: "center" },
  cJaminan: { width: "3.6%", textAlign: "center" },
  cDok: { width: "2.8%", textAlign: "center" },
  cSpm: { width: "3.5%", textAlign: "center" },
  cJaminanPem: { width: "3.6%", textAlign: "center" },
  cSp2d: { width: "3.6%", textAlign: "center" },
  cKel: { width: "3.0%", textAlign: "center", borderRightWidth: 0 },
  totalRow: {
    flexDirection: "row",
    backgroundColor: "#e2e8f0",
    fontFamily: "Helvetica-Bold",
  },
  legendRow: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    fontSize: 7.5,
    color: "#475569",
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  signWrap: {
    marginTop: 22,
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  signBox: {
    width: 220,
    alignItems: "center",
    fontSize: 9,
  },
  footer: {
    position: "absolute",
    bottom: 16,
    left: 28,
    right: 28,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8,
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
  const excludeDraft = sp.get("excludeDraft") === "1";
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
    excludeDraft,
  });

  const filterSummary = formatExportFilterSummary(
    sp.get("filterSummary"),
    excludeDraft
  );
  const dibatalkanCount = countDibatalkan(rows);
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
      <Page size="A3" orientation="landscape" style={styles.page}>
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
            Dicetak: {todayStr} | Pencetak: {session.user.name} | Kertas: A3 Landscape
          </Text>
        </View>

        {dibatalkanCount > 0 && (
          <Text style={styles.noteText}>
            Catatan: Laporan ini mencakup {dibatalkanCount} paket berstatus Dibatalkan.
          </Text>
        )}

        {/* Tabel Lengkap 19 Kolom pada A3 Landscape */}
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
            <Text style={[styles.cell, styles.cBpjsTk]}>BPJS{"\n"}TK</Text>
            <Text style={[styles.cell, styles.cJaminan]}>Jaminan{"\n"}Pel.</Text>
            <Text style={[styles.cell, styles.cDok]}>Foto</Text>
            <Text style={[styles.cell, styles.cSpm]}>No.{"\n"}SPM</Text>
            <Text style={[styles.cell, styles.cJaminanPem]}>Jaminan{"\n"}Pem.</Text>
            <Text style={[styles.cell, styles.cSp2d]}>No.{"\n"}SP2D</Text>
            <Text style={[styles.cell, styles.cKel]}>Kel.</Text>
          </View>

          {rows.map((p, idx) => {
            const isLate = p.deadline.level === "OVERDUE";
            const hasGambar = p.gambarCount > 0;
            const hasDok = p.dokumentasiCount > 0 || Boolean(p.dokumentasiFileUrl);
            const hasSpm = Boolean(p.noSpm?.trim());
            const hasSp2d = Boolean(p.noSp2d?.trim());
            const hasAllKel =
              p.hasLaporan &&
              p.hasShopDrawing &&
              p.hasAsBuiltDrawing &&
              p.hasCco;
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
                <View style={[styles.cell, styles.cGambar, styles.iconCell]}>
                  <PdfStatusIcon ok={hasGambar} />
                </View>
                <View style={[styles.cell, styles.cRab]}>
                  <Text>{formatRupiah(p.rabNominal)}</Text>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "flex-end",
                      marginTop: 2,
                    }}
                  >
                    <PdfStatusIcon ok={Boolean(p.rabFileUrl)} />
                  </View>
                </View>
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
                  <Text style={{ fontSize: 6.4 }}>
                    {formatTanggalID(p.masaMulai)} -{"\n"}
                    {formatTanggalID(p.masaSelesai)}
                  </Text>
                </View>
                <Text style={[styles.cell, styles.cBobot]}>
                  {formatPersen(p.bobotProgres, 1)}
                </Text>
                <Text style={[styles.cell, styles.cStatus]}>
                  {STATUS_META[p.status].label}
                </Text>
                <View style={[styles.cell, styles.cBpjsTk, styles.iconCell]}>
                  <PdfStatusIcon ok={Boolean(p.bpjsKetenagakerjaanFileUrl)} />
                </View>
                <View style={[styles.cell, styles.cJaminan, styles.iconCell]}>
                  <PdfStatusIcon ok={Boolean(p.jaminanPelaksanaanFileUrl)} />
                </View>
                <View style={[styles.cell, styles.cDok, styles.iconCell]}>
                  <PdfStatusIcon ok={hasDok} />
                </View>
                <View style={[styles.cell, styles.cSpm, styles.iconCell]}>
                  <PdfStatusIcon ok={hasSpm} />
                </View>
                <View style={[styles.cell, styles.cJaminanPem, styles.iconCell]}>
                  <PdfStatusIcon ok={Boolean(p.jaminanPemeliharaanFileUrl)} />
                </View>
                <View style={[styles.cell, styles.cSp2d, styles.iconCell]}>
                  <PdfStatusIcon ok={hasSp2d} />
                </View>
                <View style={[styles.cell, styles.cKel, styles.iconCell]}>
                  <PdfStatusIcon ok={hasAllKel} />
                </View>
              </View>
            );
          })}

          {/* Total Row */}
          <View style={styles.totalRow} wrap={false}>
            <Text style={[styles.cell, { width: "30.6%", textAlign: "right" }]}>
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
            <Text style={[styles.cell, styles.cBpjsTk]} />
            <Text style={[styles.cell, styles.cJaminan]} />
            <Text style={[styles.cell, styles.cDok]} />
            <Text style={[styles.cell, styles.cSpm]} />
            <Text style={[styles.cell, styles.cJaminanPem]} />
            <Text style={[styles.cell, styles.cSp2d]} />
            <Text style={[styles.cell, styles.cKel]} />
          </View>
        </View>

        {/* Legenda Ikon */}
        <View style={styles.legendRow} wrap={false}>
          <Text style={{ fontFamily: "Helvetica-Bold" }}>Keterangan Ikon:</Text>
          <View style={styles.legendItem}>
            <PdfStatusIcon ok={true} />
            <Text>Ada / Lengkap</Text>
          </View>
          <View style={styles.legendItem}>
            <PdfStatusIcon ok={false} />
            <Text>Belum ada</Text>
          </View>
        </View>

        {/* Tanda Tangan */}
        <View style={styles.signWrap} wrap={false}>
          <View style={styles.signBox}>
            <Text>
              {settings.kopKota}, {todayStr}
            </Text>
            <Text style={{ marginTop: 2 }}>{settings.kopJabatanPejabat}</Text>
            <View style={{ height: 48 }} />
            <Text style={{ fontFamily: "Helvetica-Bold", textDecoration: "underline" }}>
              {settings.kopNamaPejabat}
            </Text>
            <Text style={{ fontSize: 8, color: "#475569", marginTop: 2 }}>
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
