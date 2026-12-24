import "server-only";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { user as authUser } from "@/db/auth-schema";
import {
  instansi,
  notifikasiMasa,
  notifikasiPengajuan,
  pekerjaan,
  pekerjaanDokumenKelengkapan,
  pekerjaanDokumentasi,
  pekerjaanGambar,
  pekerjaanRiwayat,
  pengajuanPerubahan,
  pengaturan,
  perusahaan,
} from "@/db/schema";
import { computeDeadlineInfo, isNotifLevel } from "@/lib/deadline";
import { normalizeUserRole } from "@/lib/permissions";
import type {
  DemoDatabase,
  DokumenKelengkapanJenis,
  Instansi,
  NotifikasiMasa,
  NotifikasiPengajuan,
  Pekerjaan,
  PekerjaanDokumenKelengkapan,
  PekerjaanDokumentasi,
  PekerjaanGambar,
  PekerjaanRiwayat,
  PengajuanPerubahan,
  PengaturanSistem,
  Perusahaan,
  UserAccount,
} from "@/types/domain";

export const DEFAULT_PENGATURAN: PengaturanSistem = {
  thresholdPeringatan: 7,
  thresholdKritis: 3,
  highlightBarisKritis: true,
  kopNamaInstansi: "ARSIPKU",
  kopSubjudul: "Laporan Rekapitulasi Pencatatan & Bobot Progres Pekerjaan",
  kopAlamat: "Jl. Merdeka Barat No. 10, Kompleks Perkantoran Terpadu",
  kopKota: "Jakarta",
  kopNamaPejabat: "Drs. Budi Santoso, M.Si.",
  kopJabatanPejabat: "Kepala Bidang Monitoring & Evaluasi",
  kopNipPejabat: "19780412 200501 1 008",
  prefixNomorOtomatis: "PKJ-2026-",
  prefixNomorPbj: "PBJ-2026-",
  prefixNomorRehab: "RHN-2026-",
};

export async function getPengaturanSistem(): Promise<PengaturanSistem> {
  const row = await db
    .select()
    .from(pengaturan)
    .where(eq(pengaturan.key, "sistem"))
    .limit(1);
  return row[0]?.value ?? DEFAULT_PENGATURAN;
}

/**
 * Menghitung & menyinkronkan notifikasi_masa secara deduplikatif
 * untuk semua pekerjaan aktif (belum selesai / belum dibatalkan).
 */
export async function syncDeadlineNotifications(): Promise<number> {
  const settings = await getPengaturanSistem();
  const activeRows = await db
    .select()
    .from(pekerjaan)
    .where(isNull(pekerjaan.deletedAt));

  let createdCount = 0;

  for (const row of activeRows) {
    const bobot = Number(row.bobotProgres);
    const info = computeDeadlineInfo(
      row.masaMulai,
      row.masaSelesai,
      row.status,
      bobot,
      settings
    );
    if (!isNotifLevel(info.level)) continue;

    const pesan =
      info.level === "OVERDUE"
        ? `Pekerjaan "${row.namaPekerjaan}" (${row.nomer}) telah melewati masa pelaksanaan selama ${Math.abs(info.sisaHari)} hari dengan bobot ${bobot}%.`
        : info.level === "H0"
          ? `Pekerjaan "${row.namaPekerjaan}" (${row.nomer}) jatuh tempo HARI INI dengan bobot progres ${bobot}%.`
          : info.level === "H3"
            ? `KRITIS: Pekerjaan "${row.namaPekerjaan}" (${row.nomer}) tersisa ${info.sisaHari} hari lagi (bobot ${bobot}%). Segera tindak lanjuti.`
            : `Peringatan: Pekerjaan "${row.namaPekerjaan}" (${row.nomer}) mendekati akhir masa pelaksanaan (${info.sisaHari} hari lagi, bobot ${bobot}%).`;

    const inserted = await db
      .insert(notifikasiMasa)
      .values({
        pekerjaanId: row.id,
        level: info.level,
        targetDate: row.masaSelesai,
        pesan,
      })
      .onConflictDoNothing()
      .returning({ id: notifikasiMasa.id });

    if (inserted.length > 0) {
      createdCount += 1;
    }
  }

  return createdCount;
}

/**
 * Mengambil seluruh snapshot data terotorisasi sesuai role pengguna
 * untuk hidrasi cepat komponen App Router.
 */
export async function fetchAuthorizedDatabaseSnapshot(
  currentUser: UserAccount
): Promise<DemoDatabase> {
  const isAdmin = currentUser.role === "admin";

  // Jalankan query dalam batch kecil (maks. 2-3 paralel) agar aman terhadap
  // batas koneksi serverless kecil (max: 2 di Vercel) dan menghindari pool hang.
  const [settings, instansiRows, perusahaanRows] = await Promise.all([
    getPengaturanSistem(),
    db.select().from(instansi).orderBy(asc(instansi.nama)),
    db.select().from(perusahaan).orderBy(asc(perusahaan.nama)),
  ]);

  const [pekerjaanRows, gambarRows, dokumentasiRows, kelengkapanRows] =
    await Promise.all([
      isAdmin
        ? db
            .select()
            .from(pekerjaan)
            .where(isNull(pekerjaan.deletedAt))
            .orderBy(desc(pekerjaan.updatedAt))
        : db
            .select()
            .from(pekerjaan)
            .where(
              and(
                isNull(pekerjaan.deletedAt),
                eq(pekerjaan.createdBy, currentUser.id)
              )
            )
            .orderBy(desc(pekerjaan.updatedAt)),
      db
        .select()
        .from(pekerjaanGambar)
        .orderBy(asc(pekerjaanGambar.urutan), asc(pekerjaanGambar.createdAt)),
      db
        .select()
        .from(pekerjaanDokumentasi)
        .orderBy(
          asc(pekerjaanDokumentasi.urutan),
          asc(pekerjaanDokumentasi.createdAt)
        ),
      db
        .select()
        .from(pekerjaanDokumenKelengkapan)
        .orderBy(
          asc(pekerjaanDokumenKelengkapan.urutan),
          asc(pekerjaanDokumenKelengkapan.createdAt)
        ),
    ]);

  const [riwayatRows, notifRows, notifPengajuanRows, userRows, pengajuanRows] =
    await Promise.all([
      db
        .select()
        .from(pekerjaanRiwayat)
        .orderBy(desc(pekerjaanRiwayat.createdAt)),
      db
        .select()
        .from(notifikasiMasa)
        .orderBy(asc(notifikasiMasa.isRead), desc(notifikasiMasa.createdAt)),
      db
        .select()
        .from(notifikasiPengajuan)
        .where(eq(notifikasiPengajuan.penerimaUserId, currentUser.id))
        .orderBy(
          asc(notifikasiPengajuan.isRead),
          desc(notifikasiPengajuan.createdAt)
        ),
      isAdmin
        ? db
            .select({
              id: authUser.id,
              name: authUser.name,
              username: authUser.username,
              email: authUser.email,
              role: authUser.role,
              banned: authUser.banned,
              createdAt: authUser.createdAt,
            })
            .from(authUser)
            .orderBy(desc(authUser.createdAt))
        : db
            .select({
              id: authUser.id,
              name: authUser.name,
              username: authUser.username,
              email: authUser.email,
              role: authUser.role,
              banned: authUser.banned,
              createdAt: authUser.createdAt,
            })
            .from(authUser),
      isAdmin
        ? db
            .select()
            .from(pengajuanPerubahan)
            .orderBy(desc(pengajuanPerubahan.createdAt))
        : db
            .select()
            .from(pengajuanPerubahan)
            .where(eq(pengajuanPerubahan.diajukanOleh, currentUser.id))
            .orderBy(desc(pengajuanPerubahan.createdAt)),
    ]);

  const allowedPkjIds = new Set(pekerjaanRows.map((p) => p.id));

  const gambarByPkj = new Map<string, PekerjaanGambar[]>();
  for (const g of gambarRows) {
    if (!allowedPkjIds.has(g.pekerjaanId)) continue;
    const list = gambarByPkj.get(g.pekerjaanId) ?? [];
    list.push({
      id: g.id,
      pekerjaanId: g.pekerjaanId,
      fileUrl: g.fileUrl,
      fileName: g.fileName,
      mimeType: g.mimeType,
      fileSize: g.fileSize,
      caption: g.caption,
      urutan: g.urutan,
      uploadedBy: g.uploadedBy,
      createdAt: g.createdAt.toISOString(),
    });
    gambarByPkj.set(g.pekerjaanId, list);
  }

  const dokumentasiByPkj = new Map<string, PekerjaanDokumentasi[]>();
  for (const d of dokumentasiRows) {
    if (!allowedPkjIds.has(d.pekerjaanId)) continue;
    const list = dokumentasiByPkj.get(d.pekerjaanId) ?? [];
    list.push({
      id: d.id,
      pekerjaanId: d.pekerjaanId,
      fileUrl: d.fileUrl,
      fileName: d.fileName,
      mimeType: d.mimeType,
      fileSize: d.fileSize,
      urutan: d.urutan,
      uploadedBy: d.uploadedBy,
      createdAt: d.createdAt.toISOString(),
    });
    dokumentasiByPkj.set(d.pekerjaanId, list);
  }

  const kelengkapanByPkj = new Map<string, PekerjaanDokumenKelengkapan[]>();
  for (const k of kelengkapanRows) {
    if (!allowedPkjIds.has(k.pekerjaanId)) continue;
    const list = kelengkapanByPkj.get(k.pekerjaanId) ?? [];
    list.push({
      id: k.id,
      pekerjaanId: k.pekerjaanId,
      jenis: k.jenis,
      fileUrl: k.fileUrl,
      fileName: k.fileName,
      mimeType: k.mimeType,
      fileSize: k.fileSize,
      urutan: k.urutan,
      uploadedBy: k.uploadedBy,
      createdAt: k.createdAt.toISOString(),
    });
    kelengkapanByPkj.set(k.pekerjaanId, list);
  }

  const mappedPekerjaan: Pekerjaan[] = pekerjaanRows.map((p) => {
    const dokList = dokumentasiByPkj.get(p.id) ?? [];
    const effectiveDok: PekerjaanDokumentasi[] =
      dokList.length > 0
        ? dokList
        : p.dokumentasiFileUrl
          ? [
              {
                id: `legacy-${p.id}`,
                pekerjaanId: p.id,
                fileUrl: p.dokumentasiFileUrl,
                fileName: p.dokumentasiFileName?.trim() || "dokumentasi",
                mimeType: "application/octet-stream",
                fileSize: 0,
                urutan: 1,
                uploadedBy: p.createdBy,
                createdAt: p.createdAt.toISOString(),
              },
            ]
          : [];

    return {
      id: p.id,
      kategori: p.kategori,
      nomer: p.nomer,
      namaPekerjaan: p.namaPekerjaan,
      instansiId: p.instansiId,
      perusahaanId: p.perusahaanId,
      nomorSpk: p.nomorSpk ?? null,
      jaminanPelaksanaan: p.jaminanPelaksanaan ?? null,
      jaminanPelaksanaanFileName: p.jaminanPelaksanaanFileName ?? null,
      jaminanPelaksanaanFileUrl: p.jaminanPelaksanaanFileUrl ?? null,
      jaminanPemeliharaan: p.jaminanPemeliharaan ?? null,
      jaminanPemeliharaanFileName: p.jaminanPemeliharaanFileName ?? null,
      jaminanPemeliharaanFileUrl: p.jaminanPemeliharaanFileUrl ?? null,
      noSpm: p.noSpm ?? null,
      noSp2d: p.noSp2d ?? null,
      bpjsKetenagakerjaan: p.bpjsKetenagakerjaan ?? null,
      bpjsKetenagakerjaanFileName: p.bpjsKetenagakerjaanFileName ?? null,
      bpjsKetenagakerjaanFileUrl: p.bpjsKetenagakerjaanFileUrl ?? null,
      rabNominal: Number(p.rabNominal),
      rabFileName: p.rabFileName,
      rabFileUrl: p.rabFileUrl,
      dokumentasiFileName: p.dokumentasiFileName ?? effectiveDok[0]?.fileName ?? null,
      dokumentasiFileUrl: p.dokumentasiFileUrl ?? effectiveDok[0]?.fileUrl ?? null,
      nilaiKontrak: Number(p.nilaiKontrak),
      masaMulai: p.masaMulai,
      masaSelesai: p.masaSelesai,
      bobotProgres: Number(p.bobotProgres),
      status: p.status,
      keterangan: p.keterangan,
      gambar: gambarByPkj.get(p.id) ?? [],
      dokumentasi: effectiveDok,
      dokumenKelengkapan: kelengkapanByPkj.get(p.id) ?? [],
      createdBy: p.createdBy,
      updatedBy: p.updatedBy,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
      deletedAt: p.deletedAt ? p.deletedAt.toISOString() : null,
    };
  });

  const mappedRiwayat: PekerjaanRiwayat[] = riwayatRows
    .filter((r) => allowedPkjIds.has(r.pekerjaanId))
    .map((r) => ({
      id: r.id,
      pekerjaanId: r.pekerjaanId,
      bobotLama: Number(r.bobotLama),
      bobotBaru: Number(r.bobotBaru),
      statusLama: r.statusLama,
      statusBaru: r.statusBaru,
      catatan: r.catatan,
      changedBy: r.changedBy,
      createdAt: r.createdAt.toISOString(),
    }));

  const mappedNotif: NotifikasiMasa[] = notifRows
    .filter((n) => allowedPkjIds.has(n.pekerjaanId))
    .map((n) => ({
      id: n.id,
      pekerjaanId: n.pekerjaanId,
      level: n.level,
      targetDate: n.targetDate,
      pesan: n.pesan,
      isRead: n.isRead,
      readAt: n.readAt ? n.readAt.toISOString() : null,
      readBy: n.readBy,
      createdAt: n.createdAt.toISOString(),
    }));

  const mappedInstansi: Instansi[] = instansiRows.map((i) => ({
    id: i.id,
    nama: i.nama,
    kode: i.kode,
    createdAt: i.createdAt.toISOString(),
  }));

  const mappedPerusahaan: Perusahaan[] = perusahaanRows.map((p) => ({
    id: p.id,
    nama: p.nama,
    kontak: p.kontak,
    alamat: p.alamat,
    createdAt: p.createdAt.toISOString(),
  }));

  const mappedUsers: UserAccount[] = userRows.map((u) => ({
    id: u.id,
    name: u.name,
    // Operator hanya butuh nama pemilik/pengubah, jangan ekspos username/email user lain
    username: isAdmin || u.id === currentUser.id ? (u.username ?? "") : "",
    email: isAdmin || u.id === currentUser.id ? u.email : "",
    role: normalizeUserRole(u.role),
    banned: Boolean(u.banned),
    createdAt: u.createdAt.toISOString(),
  }));

  const mappedPengajuan: PengajuanPerubahan[] = pengajuanRows.map((row) => ({
    id: row.id,
    pekerjaanId: row.pekerjaanId,
    tipe: row.tipe,
    status: row.status,
    diajukanOleh: row.diajukanOleh,
    alasanPengajuan: row.alasanPengajuan,
    dataSebelum: row.dataSebelum,
    dataUsulan: row.dataUsulan ?? null,
    daftarPerubahan: row.daftarPerubahan ?? [],
    baseUpdatedAt: row.baseUpdatedAt.toISOString(),
    ditinjauOleh: row.ditinjauOleh,
    catatanAdmin: row.catatanAdmin ?? "",
    catatanRevisiField: row.catatanRevisiField ?? {},
    dieditOlehAdmin: Boolean(row.dieditOlehAdmin),
    adminEditedAt: row.adminEditedAt ? row.adminEditedAt.toISOString() : null,
    adminEditedBy: row.adminEditedBy ?? null,
    ditinjauAt: row.ditinjauAt ? row.ditinjauAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));

  const mappedNotifPengajuan: NotifikasiPengajuan[] = notifPengajuanRows.map(
    (n) => ({
      id: n.id,
      pengajuanId: n.pengajuanId,
      pekerjaanId: n.pekerjaanId,
      penerimaUserId: n.penerimaUserId,
      event: n.event,
      judul: n.judul,
      pesan: n.pesan,
      isRead: n.isRead,
      readAt: n.readAt ? n.readAt.toISOString() : null,
      createdAt: n.createdAt.toISOString(),
    })
  );

  return {
    users: mappedUsers,
    instansi: mappedInstansi,
    perusahaan: mappedPerusahaan,
    pekerjaan: mappedPekerjaan,
    riwayat: mappedRiwayat,
    notifikasi: mappedNotif,
    notifikasiPengajuan: mappedNotifPengajuan,
    pengajuan: mappedPengajuan,
    pengaturan: settings,
  };
}

export async function queryFilteredPekerjaanForExport(params: {
  userId: string;
  isAdmin: boolean;
  search?: string;
  kategori?: string;
  instansiId?: string;
  perusahaanId?: string;
  status?: string;
  urgensi?: string;
  year?: string;
  excludeDraft?: boolean;
}) {
  const settings = await getPengaturanSistem();
  const [rows, instansiRows, perusahaanRows, gambarRows, dokumentasiRows, kelengkapanRows] =
    await Promise.all([
      params.isAdmin
        ? db
            .select()
            .from(pekerjaan)
            .where(isNull(pekerjaan.deletedAt))
            .orderBy(desc(pekerjaan.updatedAt))
        : db
            .select()
            .from(pekerjaan)
            .where(
              and(
                isNull(pekerjaan.deletedAt),
                eq(pekerjaan.createdBy, params.userId)
              )
            )
            .orderBy(desc(pekerjaan.updatedAt)),
      db.select().from(instansi),
      db.select().from(perusahaan),
      db
        .select({ pekerjaanId: pekerjaanGambar.pekerjaanId })
        .from(pekerjaanGambar),
      db
        .select({ pekerjaanId: pekerjaanDokumentasi.pekerjaanId })
        .from(pekerjaanDokumentasi),
      db
        .select({
          pekerjaanId: pekerjaanDokumenKelengkapan.pekerjaanId,
          jenis: pekerjaanDokumenKelengkapan.jenis,
        })
        .from(pekerjaanDokumenKelengkapan),
    ]);

  const instansiMap = new Map(instansiRows.map((i) => [i.id, i.nama]));
  const perusahaanMap = new Map(perusahaanRows.map((p) => [p.id, p.nama]));
  const gambarCountMap = new Map<string, number>();
  for (const g of gambarRows) {
    gambarCountMap.set(
      g.pekerjaanId,
      (gambarCountMap.get(g.pekerjaanId) ?? 0) + 1
    );
  }
  const dokumentasiCountMap = new Map<string, number>();
  for (const d of dokumentasiRows) {
    dokumentasiCountMap.set(
      d.pekerjaanId,
      (dokumentasiCountMap.get(d.pekerjaanId) ?? 0) + 1
    );
  }
  const kelengkapanSetByPkj = new Map<string, Set<DokumenKelengkapanJenis>>();
  for (const k of kelengkapanRows) {
    const set = kelengkapanSetByPkj.get(k.pekerjaanId) ?? new Set();
    set.add(k.jenis);
    kelengkapanSetByPkj.set(k.pekerjaanId, set);
  }

  const q = params.search?.trim().toLowerCase() ?? "";

  const filtered = rows
    .map((p) => {
      const bobot = Number(p.bobotProgres);
      const deadline = computeDeadlineInfo(
        p.masaMulai,
        p.masaSelesai,
        p.status,
        bobot,
        settings
      );
      const kelSet = kelengkapanSetByPkj.get(p.id);
      return {
        id: p.id,
        kategori: p.kategori,
        nomer: p.nomer,
        namaPekerjaan: p.namaPekerjaan,
        instansiId: p.instansiId,
        instansiNama: instansiMap.get(p.instansiId) ?? "-",
        perusahaanId: p.perusahaanId,
        perusahaanNama: perusahaanMap.get(p.perusahaanId) ?? "-",
        nomorSpk: p.nomorSpk ?? null,
        jaminanPelaksanaan: p.jaminanPelaksanaan ?? null,
        jaminanPelaksanaanFileName: p.jaminanPelaksanaanFileName ?? null,
        jaminanPelaksanaanFileUrl: p.jaminanPelaksanaanFileUrl ?? null,
        jaminanPemeliharaan: p.jaminanPemeliharaan ?? null,
        jaminanPemeliharaanFileName: p.jaminanPemeliharaanFileName ?? null,
        jaminanPemeliharaanFileUrl: p.jaminanPemeliharaanFileUrl ?? null,
        noSpm: p.noSpm ?? null,
        noSp2d: p.noSp2d ?? null,
        bpjsKetenagakerjaan: p.bpjsKetenagakerjaan ?? null,
        bpjsKetenagakerjaanFileName: p.bpjsKetenagakerjaanFileName ?? null,
        bpjsKetenagakerjaanFileUrl: p.bpjsKetenagakerjaanFileUrl ?? null,
        hasLaporan: Boolean(kelSet?.has("LAPORAN")),
        hasShopDrawing: Boolean(kelSet?.has("SHOP_DRAWING")),
        hasAsBuiltDrawing: Boolean(kelSet?.has("AS_BUILT_DRAWING")),
        hasCco: Boolean(kelSet?.has("CCO")),
        gambarCount: gambarCountMap.get(p.id) ?? 0,
        dokumentasiCount:
          (dokumentasiCountMap.get(p.id) ?? 0) > 0
            ? (dokumentasiCountMap.get(p.id) ?? 0)
            : p.dokumentasiFileUrl
              ? 1
              : 0,
        rabNominal: Number(p.rabNominal),
        rabFileName: p.rabFileName ?? null,
        rabFileUrl: p.rabFileUrl ?? null,
        dokumentasiFileName: p.dokumentasiFileName ?? null,
        dokumentasiFileUrl: p.dokumentasiFileUrl ?? null,
        nilaiKontrak: Number(p.nilaiKontrak),
        masaMulai: p.masaMulai,
        masaSelesai: p.masaSelesai,
        bobotProgres: bobot,
        status: p.status,
        keterangan: p.keterangan ?? null,
        deadline,
      };
    })
    .filter((item) => {
      if (
        params.year &&
        params.year !== "ALL" &&
        !item.masaMulai.startsWith(params.year) &&
        !item.masaSelesai.startsWith(params.year)
      ) {
        return false;
      }
      if (
        params.kategori &&
        params.kategori !== "ALL" &&
        item.kategori !== params.kategori
      ) {
        return false;
      }
      if (
        params.instansiId &&
        params.instansiId !== "ALL" &&
        item.instansiId !== params.instansiId
      ) {
        return false;
      }
      if (
        params.perusahaanId &&
        params.perusahaanId !== "ALL" &&
        item.perusahaanId !== params.perusahaanId
      ) {
        return false;
      }
      if (params.excludeDraft && item.status === "DRAFT") {
        return false;
      }
      if (
        params.status &&
        params.status !== "ALL" &&
        item.status !== params.status
      ) {
        return false;
      }
      if (params.urgensi && params.urgensi !== "ALL") {
        const lvl = item.deadline.level;
        if (
          params.urgensi === "PERHATIAN" &&
          lvl !== "H7" &&
          lvl !== "H3" &&
          lvl !== "H0" &&
          lvl !== "OVERDUE"
        ) {
          return false;
        }
        if (params.urgensi === "OVERDUE" && lvl !== "OVERDUE") return false;
        if (params.urgensi === "KRITIS" && lvl !== "H3" && lvl !== "H0")
          return false;
        if (params.urgensi === "H7" && lvl !== "H7") return false;
        if (params.urgensi === "AMAN" && lvl !== "AMAN") return false;
      }
      if (q) {
        const hay = [
          item.nomer,
          item.namaPekerjaan,
          item.instansiNama,
          item.perusahaanNama,
          item.nomorSpk ?? "",
          item.jaminanPelaksanaanFileName ?? "",
          item.jaminanPemeliharaanFileName ?? "",
          item.noSpm ?? "",
          item.noSp2d ?? "",
          item.bpjsKetenagakerjaanFileName ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

  return { rows: filtered, settings };
}
