import "dotenv/config";
import { and, eq, isNull } from "drizzle-orm";
import { db, pgClient } from "./index";
import { user as authUser } from "./auth-schema";
import {
  instansi,
  notifikasiMasa,
  pekerjaan,
  pekerjaanRiwayat,
  pengajuanPerubahan,
  pengaturan,
  perusahaan,
} from "./schema";
import { auth } from "@/lib/auth";
import { createInitialDemoDatabase } from "@/lib/mock-data";
import { computeDeadlineInfo, isNotifLevel } from "@/lib/deadline";
import type { PekerjaanInput } from "@/types/domain";

async function ensureUser(params: {
  name: string;
  email: string;
  password: string;
  role: "admin" | "operator";
  banned?: boolean;
}) {
  const existing = await db
    .select()
    .from(authUser)
    .where(eq(authUser.email, params.email))
    .limit(1);

  if (existing[0]) {
    return existing[0].id;
  }

  const created = await auth.api.createUser({
    body: {
      name: params.name,
      email: params.email,
      password: params.password,
      role: params.role,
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

async function main() {
  console.log("Mulai seeding database Supabase...");

  // 1. Seed Users via Better Auth
  const adminId = await ensureUser({
    name: "Budi Santoso",
    email: "admin@sipekerja.go.id",
    password: "Password123!",
    role: "admin",
  });
  const op1Id = await ensureUser({
    name: "Rina Lestari",
    email: "operator@sipekerja.go.id",
    password: "Password123!",
    role: "operator",
  });
  const op2Id = await ensureUser({
    name: "Ahmad Fauzi",
    email: "ahmad.fauzi@sipekerja.go.id",
    password: "Password123!",
    role: "operator",
  });
  await ensureUser({
    name: "Dedi Kurniawan",
    email: "dedi.k@sipekerja.go.id",
    password: "Password123!",
    role: "operator",
    banned: true,
  });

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

  // 5. Seed Pekerjaan + Riwayat + Notifikasi
  const pkjMap: Record<string, string> = {};
  const pkjUpdatedAtMap: Record<string, Date> = {};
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
        })
        .returning();

      pkjMap[p.id] = inserted.id;
      pkjUpdatedAtMap[p.id] = inserted.updatedAt;

      // Buat notifikasi masa jika relevan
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

        await db
          .insert(notifikasiMasa)
          .values({
            pekerjaanId: inserted.id,
            level: info.level,
            targetDate: p.masaSelesai,
            pesan,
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
      });
    }
  } else {
    // Backfill kolom baru (nomor_spk & dokumentasi) pada data seed yang sudah ada
    let backfilledCount = 0;
    for (const p of demo.pekerjaan) {
      const [row] = await db
        .select({
          id: pekerjaan.id,
          kategori: pekerjaan.kategori,
          nomorSpk: pekerjaan.nomorSpk,
          dokumentasiFileName: pekerjaan.dokumentasiFileName,
          dokumentasiFileUrl: pekerjaan.dokumentasiFileUrl,
        })
        .from(pekerjaan)
        .where(and(eq(pekerjaan.nomer, p.nomer), isNull(pekerjaan.deletedAt)))
        .limit(1);

      if (!row) continue;

      pkjMap[p.id] = row.id;

      const patch: Partial<typeof pekerjaan.$inferInsert> = {};
      if (row.kategori !== p.kategori && p.kategori === "REHAB_RENOVASI") {
        patch.kategori = p.kategori;
      }
      if (!row.nomorSpk && p.nomorSpk) patch.nomorSpk = p.nomorSpk;
      if (!row.dokumentasiFileName && p.dokumentasiFileName) {
        patch.dokumentasiFileName = p.dokumentasiFileName;
      }
      if (!row.dokumentasiFileUrl && p.dokumentasiFileUrl) {
        patch.dokumentasiFileUrl = p.dokumentasiFileUrl;
      }

      if (Object.keys(patch).length > 0) {
        await db.update(pekerjaan).set(patch).where(eq(pekerjaan.id, row.id));
        backfilledCount += 1;
      }
    }
    console.log(`Backfill kolom baru selesai: ${backfilledCount} baris diperbarui.`);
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
    existingPengajuanRows.map(
      (r) => `${r.pekerjaanId}::${r.alasanPengajuan}`
    )
  );
  const pendingPkjIds = new Set(
    existingPengajuanRows
      .filter((r) => r.status === "MENUNGGU")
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

    await db.insert(pengajuanPerubahan).values({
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
      ditinjauOleh: item.ditinjauOleh ? userIdMap[item.ditinjauOleh] ?? adminId : null,
      catatanAdmin: item.catatanAdmin,
      ditinjauAt: item.ditinjauAt ? new Date(item.ditinjauAt) : null,
      createdAt: new Date(item.createdAt),
      updatedAt: new Date(item.updatedAt),
    });

    existingReasonKeys.add(reasonKey);
    if (item.status === "MENUNGGU") pendingPkjIds.add(targetPkjId);
    seededPengajuan += 1;
  }
  console.log(`Seed pengajuan perubahan selesai: ${seededPengajuan} data ditambahkan.`);

  console.log("Seeding selesai!");
  console.log("Akun Admin   : admin@sipekerja.go.id / Password123!");
  console.log("Akun Operator: operator@sipekerja.go.id / Password123!");
  await pgClient.end();
}

main().catch((err) => {
  console.error("Gagal seeding:", err);
  process.exit(1);
});
