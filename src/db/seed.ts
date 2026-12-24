import "dotenv/config";
import { and, eq, isNull } from "drizzle-orm";
import { db, pgClient } from "./index";
import { user as authUser } from "./auth-schema";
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
} from "./schema";
import { auth } from "@/lib/auth";
import { createInitialDemoDatabase } from "@/lib/mock-data";
import { computeDeadlineInfo, isNotifLevel } from "@/lib/deadline";
import type { PekerjaanInput, UserRole } from "@/types/domain";

async function ensureUser(params: {
  name: string;
  username: string;
  email: string;
  password: string;
  role: UserRole;
  banned?: boolean;
}) {
  const existing = await db
    .select()
    .from(authUser)
    .where(eq(authUser.email, params.email))
    .limit(1);

  if (existing[0]) {
    if (!existing[0].username) {
      await db
        .update(authUser)
        .set({
          username: params.username,
          displayUsername: params.username,
        })
        .where(eq(authUser.id, existing[0].id));
    }
    return existing[0].id;
  }

  const created = await auth.api.createUser({
    body: {
      name: params.name,
      email: params.email,
      password: params.password,
      role: params.role,
      data: {
        username: params.username,
        displayUsername: params.username,
      },
    },
  });

  if (params.banned) {
    await db
      .update(authUser)
      .set({ banned: true, banReason: "Akun demo nonaktif" })
      .where(eq(authUser.id, created.user.id));
  }

  return created.user.id;
}

async function resolveFallbackUsers() {
  const allUsers = await db.select().from(authUser);
  const adminFallback =
    allUsers.find((u) => u.role === "admin" && !u.banned)?.id ??
    allUsers.find((u) => u.role === "admin")?.id ??
    allUsers[0]?.id;
  const operators = allUsers.filter((u) => u.role === "operator" && !u.banned);
  const op1Fallback = operators[0]?.id ?? adminFallback;
  const op2Fallback = operators[1]?.id ?? op1Fallback ?? adminFallback;

  return { adminFallback, op1Fallback, op2Fallback };
}

async function main() {
  console.log("Mulai seeding database Supabase...");

  // 1. Pastikan akun demo tersedia (tanpa mengubah akun yang sudah ada)
  const existingUsers = await db.select().from(authUser);
  let adminId: string;
  let op1Id: string;
  let op2Id: string;

  if (existingUsers.length === 0) {
    adminId = await ensureUser({
      name: "Budi Santoso",
      username: "admin",
      email: "admin@sipekerja.go.id",
      password: "Password123!",
      role: "admin",
    });
    op1Id = await ensureUser({
      name: "Rina Lestari",
      username: "operator",
      email: "operator@sipekerja.go.id",
      password: "Password123!",
      role: "operator",
    });
    op2Id = await ensureUser({
      name: "Ahmad Fauzi",
      username: "ahmad.fauzi",
      email: "ahmad.fauzi@sipekerja.go.id",
      password: "Password123!",
      role: "operator",
    });
    await ensureUser({
      name: "Dedi Kurniawan",
      username: "dedi.k",
      email: "dedi.k@sipekerja.go.id",
      password: "Password123!",
      role: "operator",
      banned: true,
    });
    await ensureUser({
      name: "Observer Monitoring",
      username: "observer",
      email: "observer@sipekerja.go.id",
      password: "Password123!",
      role: "observer",
    });
  } else {
    const byEmail = new Map(existingUsers.map((u) => [u.email, u.id]));
    const fallback = await resolveFallbackUsers();
    adminId = byEmail.get("admin@sipekerja.go.id") ?? fallback.adminFallback;
    op1Id = byEmail.get("operator@sipekerja.go.id") ?? fallback.op1Fallback;
    op2Id =
      byEmail.get("ahmad.fauzi@sipekerja.go.id") ?? fallback.op2Fallback;
    console.log(
      `Memakai ${existingUsers.length} akun yang sudah ada di better_auth.user (tidak diubah).`
    );
  }

  const userIdMap: Record<string, string> = {
    "usr-admin-1": adminId,
    "usr-op-1": op1Id,
    "usr-op-2": op2Id,
  };

  const demo = createInitialDemoDatabase();

  // 2. Seed Pengaturan
  const existingSet = await db
    .select()
    .from(pengaturan)
    .where(eq(pengaturan.key, "sistem"))
    .limit(1);

  if (!existingSet[0]) {
    await db.insert(pengaturan).values({
      key: "sistem",
      value: demo.pengaturan,
    });
  }

  // 3. Seed Instansi
  const instansiMap: Record<string, string> = {};
  for (const ins of demo.instansi) {
    const found = await db
      .select()
      .from(instansi)
      .where(eq(instansi.nama, ins.nama))
      .limit(1);

    if (found[0]) {
      instansiMap[ins.id] = found[0].id;
    } else {
      const [inserted] = await db
        .insert(instansi)
        .values({ nama: ins.nama, kode: ins.kode })
        .returning();
      instansiMap[ins.id] = inserted.id;
    }
  }

  // 4. Seed Perusahaan
  const perusahaanMap: Record<string, string> = {};
  for (const per of demo.perusahaan) {
    const found = await db
      .select()
      .from(perusahaan)
      .where(eq(perusahaan.nama, per.nama))
      .limit(1);

    if (found[0]) {
      perusahaanMap[per.id] = found[0].id;
    } else {
      const [inserted] = await db
        .insert(perusahaan)
        .values({
          nama: per.nama,
          kontak: per.kontak,
          alamat: per.alamat,
        })
        .returning();
      perusahaanMap[per.id] = inserted.id;
    }
  }

  // 5. Seed Pekerjaan + Gambar + Dokumentasi + Riwayat + Notifikasi
  const pkjMap: Record<string, string> = {};
  const pkjUpdatedAtMap: Record<string, Date> = {};
  let notifIndex = 0;

  const existingPkj = await db.select().from(pekerjaan).limit(1);
  if (!existingPkj[0]) {
    for (const p of demo.pekerjaan) {
      const creatorId = userIdMap[p.createdBy] ?? adminId;
      const updaterId = userIdMap[p.updatedBy] ?? creatorId;

      const [inserted] = await db
        .insert(pekerjaan)
        .values({
          kategori: p.kategori,
          nomer: p.nomer,
          namaPekerjaan: p.namaPekerjaan,
          instansiId: instansiMap[p.instansiId],
          perusahaanId: perusahaanMap[p.perusahaanId],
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
          rabNominal: p.rabNominal.toFixed(2),
          rabFileName: p.rabFileName ?? null,
          rabFileUrl: p.rabFileUrl ?? null,
          dokumentasiFileName: p.dokumentasiFileName ?? null,
          dokumentasiFileUrl: p.dokumentasiFileUrl ?? null,
          nilaiKontrak: p.nilaiKontrak.toFixed(2),
          masaMulai: p.masaMulai,
          masaSelesai: p.masaSelesai,
          bobotProgres: p.bobotProgres.toFixed(2),
          status: p.status,
          keterangan: p.keterangan,
          createdBy: creatorId,
          updatedBy: updaterId,
          createdAt: new Date(p.createdAt),
          updatedAt: new Date(p.updatedAt),
        })
        .returning();

      pkjMap[p.id] = inserted.id;
      pkjUpdatedAtMap[p.id] = inserted.updatedAt;

      // Insert seluruh gambar lapangan
      if (p.gambar && p.gambar.length > 0) {
        await db.insert(pekerjaanGambar).values(
          p.gambar.map((g, idx) => ({
            pekerjaanId: inserted.id,
            fileUrl: g.fileUrl,
            fileName: g.fileName,
            mimeType: g.mimeType,
            fileSize: g.fileSize,
            caption: g.caption,
            urutan: g.urutan ?? idx + 1,
            uploadedBy: userIdMap[g.uploadedBy] ?? creatorId,
            createdAt: new Date(g.createdAt),
          }))
        );
      }

      // Insert seluruh dokumentasi (multi-file) atau fallback legacy single-file
      if (p.dokumentasi && p.dokumentasi.length > 0) {
        await db.insert(pekerjaanDokumentasi).values(
          p.dokumentasi.map((d, idx) => ({
            pekerjaanId: inserted.id,
            fileUrl: d.fileUrl,
            fileName: d.fileName,
            mimeType: d.mimeType,
            fileSize: d.fileSize,
            urutan: d.urutan ?? idx + 1,
            uploadedBy: userIdMap[d.uploadedBy] ?? creatorId,
            createdAt: new Date(d.createdAt),
          }))
        );
      } else if (p.dokumentasiFileUrl) {
        await db.insert(pekerjaanDokumentasi).values({
          pekerjaanId: inserted.id,
          fileUrl: p.dokumentasiFileUrl,
          fileName: p.dokumentasiFileName?.trim() || "dokumentasi",
          mimeType: "application/pdf",
          fileSize: 0,
          urutan: 1,
          uploadedBy: creatorId,
        });
      }

      // Insert dokumen kelengkapan bila tersedia pada mock data
      if (p.dokumenKelengkapan && p.dokumenKelengkapan.length > 0) {
        await db.insert(pekerjaanDokumenKelengkapan).values(
          p.dokumenKelengkapan.map((k, idx) => ({
            pekerjaanId: inserted.id,
            jenis: k.jenis,
            fileUrl: k.fileUrl,
            fileName: k.fileName,
            mimeType: k.mimeType,
            fileSize: k.fileSize,
            urutan: k.urutan ?? idx + 1,
            uploadedBy: userIdMap[k.uploadedBy] ?? creatorId,
            createdAt: new Date(k.createdAt),
          }))
        );
      }

      // Buat notifikasi masa jika relevan; tandai 2 notifikasi sebagai sudah dibaca
      const info = computeDeadlineInfo(
        p.masaMulai,
        p.masaSelesai,
        p.status,
        p.bobotProgres,
        demo.pengaturan
      );
      if (isNotifLevel(info.level)) {
        const pesan =
          info.level === "OVERDUE"
            ? `Pekerjaan "${p.namaPekerjaan}" (${p.nomer}) telah melewati masa pelaksanaan selama ${Math.abs(info.sisaHari)} hari dengan bobot ${p.bobotProgres}%.`
            : info.level === "H0"
              ? `Pekerjaan "${p.namaPekerjaan}" (${p.nomer}) jatuh tempo HARI INI dengan bobot progres ${p.bobotProgres}%.`
              : info.level === "H3"
                ? `KRITIS: Pekerjaan "${p.namaPekerjaan}" (${p.nomer}) tersisa ${info.sisaHari} hari lagi (bobot ${p.bobotProgres}%). Segera tindak lanjuti.`
                : `Peringatan: Pekerjaan "${p.namaPekerjaan}" (${p.nomer}) mendekati akhir masa pelaksanaan (${info.sisaHari} hari lagi, bobot ${p.bobotProgres}%).`;

        const markRead = notifIndex < 2;
        notifIndex += 1;

        await db
          .insert(notifikasiMasa)
          .values({
            pekerjaanId: inserted.id,
            level: info.level,
            targetDate: p.masaSelesai,
            pesan,
            isRead: markRead,
            readAt: markRead ? new Date() : null,
            readBy: markRead ? adminId : null,
          })
          .onConflictDoNothing();
      }
    }

    for (const r of demo.riwayat) {
      const targetId = pkjMap[r.pekerjaanId];
      if (!targetId) continue;
      await db.insert(pekerjaanRiwayat).values({
        pekerjaanId: targetId,
        bobotLama: r.bobotLama.toFixed(2),
        bobotBaru: r.bobotBaru.toFixed(2),
        statusLama: r.statusLama,
        statusBaru: r.statusBaru,
        catatan: r.catatan,
        changedBy: userIdMap[r.changedBy] ?? adminId,
        createdAt: new Date(r.createdAt),
      });
    }
    console.log(
      `Seed pekerjaan selesai: ${demo.pekerjaan.length} data pekerjaan ditambahkan.`
    );
  } else {
    console.log(
      "Tabel pekerjaan sudah berisi data — lewati insert ulang pekerjaan (idempoten)."
    );
  }

  // 6. Seed Pengajuan Perubahan oleh Operator (idempoten per item)
  const existingPengajuanRows = await db
    .select({
      pekerjaanId: pengajuanPerubahan.pekerjaanId,
      alasanPengajuan: pengajuanPerubahan.alasanPengajuan,
      status: pengajuanPerubahan.status,
    })
    .from(pengajuanPerubahan);

  const existingReasonKeys = new Set(
    existingPengajuanRows.map((r) => `${r.pekerjaanId}::${r.alasanPengajuan}`)
  );
  const pendingPkjIds = new Set(
    existingPengajuanRows
      .filter((r) => r.status === "MENUNGGU" || r.status === "PERLU_REVISI")
      .map((r) => r.pekerjaanId)
  );

  const remapSnapshot = (
    input: PekerjaanInput,
    fallbackUserId: string
  ): PekerjaanInput => ({
    ...input,
    instansiId: instansiMap[input.instansiId] ?? input.instansiId,
    perusahaanId: perusahaanMap[input.perusahaanId] ?? input.perusahaanId,
    gambar: (input.gambar ?? []).map((g) => ({
      ...g,
      uploadedBy: g.uploadedBy
        ? userIdMap[g.uploadedBy] ?? g.uploadedBy
        : fallbackUserId,
    })),
    dokumentasi: (input.dokumentasi ?? []).map((d) => ({
      ...d,
      uploadedBy: d.uploadedBy
        ? userIdMap[d.uploadedBy] ?? d.uploadedBy
        : fallbackUserId,
    })),
  });

  let seededPengajuan = 0;
  for (const item of demo.pengajuan) {
    let targetPkjId = pkjMap[item.pekerjaanId];
    let baseUpdatedAt = pkjUpdatedAtMap[item.pekerjaanId];

    if (!targetPkjId) {
      const [foundPkj] = await db
        .select({ id: pekerjaan.id, updatedAt: pekerjaan.updatedAt })
        .from(pekerjaan)
        .where(
          and(
            eq(pekerjaan.nomer, item.dataSebelum.nomer),
            isNull(pekerjaan.deletedAt)
          )
        )
        .limit(1);
      if (!foundPkj) continue;
      targetPkjId = foundPkj.id;
      baseUpdatedAt = foundPkj.updatedAt;
    } else if (!baseUpdatedAt) {
      const [foundPkj] = await db
        .select({ updatedAt: pekerjaan.updatedAt })
        .from(pekerjaan)
        .where(eq(pekerjaan.id, targetPkjId))
        .limit(1);
      baseUpdatedAt = foundPkj?.updatedAt ?? new Date(item.baseUpdatedAt);
    }

    const reasonKey = `${targetPkjId}::${item.alasanPengajuan}`;
    if (existingReasonKeys.has(reasonKey)) continue;
    if (item.status === "MENUNGGU" && pendingPkjIds.has(targetPkjId)) continue;

    const pengajuId = userIdMap[item.diajukanOleh] ?? op1Id;

    const [createdPengajuan] = await db
      .insert(pengajuanPerubahan)
      .values({
        pekerjaanId: targetPkjId,
        tipe: item.tipe,
        status: item.status,
        diajukanOleh: pengajuId,
        alasanPengajuan: item.alasanPengajuan,
        dataSebelum: remapSnapshot(item.dataSebelum, pengajuId),
        dataUsulan: item.dataUsulan
          ? remapSnapshot(item.dataUsulan, pengajuId)
          : null,
        daftarPerubahan: item.daftarPerubahan,
        baseUpdatedAt,
        ditinjauOleh: item.ditinjauOleh
          ? userIdMap[item.ditinjauOleh] ?? adminId
          : null,
        catatanAdmin: item.catatanAdmin,
        catatanRevisiField: item.catatanRevisiField ?? {},
        dieditOlehAdmin: Boolean(item.dieditOlehAdmin),
        adminEditedAt: item.adminEditedAt ? new Date(item.adminEditedAt) : null,
        adminEditedBy: item.adminEditedBy
          ? userIdMap[item.adminEditedBy] ?? adminId
          : null,
        ditinjauAt: item.ditinjauAt ? new Date(item.ditinjauAt) : null,
        createdAt: new Date(item.createdAt),
        updatedAt: new Date(item.updatedAt),
      })
      .returning({ id: pengajuanPerubahan.id });

    // Buat notifikasi awal untuk admin / pengaju
    if (item.status === "MENUNGGU") {
      await db.insert(notifikasiPengajuan).values({
        pengajuanId: createdPengajuan.id,
        pekerjaanId: targetPkjId,
        penerimaUserId: adminId,
        event: "DIAJUKAN",
        judul: "Pengajuan Perubahan Baru",
        pesan: `Pengajuan baru pada "${item.dataSebelum.namaPekerjaan}" (${item.dataSebelum.nomer}).`,
        isRead: false,
      });
    } else if (item.status === "PERLU_REVISI" || item.status === "DITOLAK") {
      await db.insert(notifikasiPengajuan).values({
        pengajuanId: createdPengajuan.id,
        pekerjaanId: targetPkjId,
        penerimaUserId: pengajuId,
        event: item.status === "PERLU_REVISI" ? "PERLU_REVISI" : "DITOLAK",
        judul:
          item.status === "PERLU_REVISI"
            ? "Pengajuan Perlu Revisi"
            : "Pengajuan Ditolak",
        pesan: item.catatanAdmin || `Tindak lanjut pada ${item.dataSebelum.nomer}.`,
        isRead: false,
      });
    }

    existingReasonKeys.add(reasonKey);
    if (item.status === "MENUNGGU" || item.status === "PERLU_REVISI") {
      pendingPkjIds.add(targetPkjId);
    }
    seededPengajuan += 1;
  }
  console.log(
    `Seed pengajuan perubahan selesai: ${seededPengajuan} data ditambahkan.`
  );

  console.log("Seeding selesai!");
  await pgClient.end();
}

main().catch((err) => {
  console.error("Gagal seeding:", err);
  process.exit(1);
});
