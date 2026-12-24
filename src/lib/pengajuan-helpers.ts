import type { Pekerjaan, PengajuanPerubahan } from "@/types/domain";

/**
 * Mengubah snapshot `dataUsulan` (atau `dataSebelum` jika belum ada) menjadi
 * objek `Pekerjaan` sementara agar dapat dipakai ulang oleh `PekerjaanForm`
 * pada mode `admin_edit_request` dan `revise_request`.
 */
export function pengajuanToEditablePekerjaan(
  pengajuan: PengajuanPerubahan
): Pekerjaan {
  const src = pengajuan.dataUsulan ?? pengajuan.dataSebelum;
  const now = pengajuan.updatedAt;
  return {
    id: pengajuan.pekerjaanId,
    kategori: src.kategori,
    nomer: src.nomer,
    namaPekerjaan: src.namaPekerjaan,
    instansiId: src.instansiId,
    perusahaanId: src.perusahaanId,
    nomorSpk: src.nomorSpk ?? null,
    jaminanPelaksanaan: src.jaminanPelaksanaan ?? null,
    jaminanPelaksanaanFileName: src.jaminanPelaksanaanFileName ?? null,
    jaminanPelaksanaanFileUrl: src.jaminanPelaksanaanFileUrl ?? null,
    jaminanPemeliharaan: src.jaminanPemeliharaan ?? null,
    jaminanPemeliharaanFileName: src.jaminanPemeliharaanFileName ?? null,
    jaminanPemeliharaanFileUrl: src.jaminanPemeliharaanFileUrl ?? null,
    noSpm: src.noSpm ?? null,
    noSp2d: src.noSp2d ?? null,
    bpjsKetenagakerjaan: src.bpjsKetenagakerjaan ?? null,
    bpjsKetenagakerjaanFileName: src.bpjsKetenagakerjaanFileName ?? null,
    bpjsKetenagakerjaanFileUrl: src.bpjsKetenagakerjaanFileUrl ?? null,
    rabNominal: src.rabNominal,
    rabFileName: src.rabFileName ?? null,
    rabFileUrl: src.rabFileUrl ?? null,
    dokumentasiFileName: src.dokumentasiFileName ?? null,
    dokumentasiFileUrl: src.dokumentasiFileUrl ?? null,
    nilaiKontrak: src.nilaiKontrak,
    masaMulai: src.masaMulai,
    masaSelesai: src.masaSelesai,
    bobotProgres: src.bobotProgres,
    status: src.status,
    keterangan: src.keterangan ?? "",
    gambar: (src.gambar ?? []).map((g, idx) => ({
      ...g,
      pekerjaanId: pengajuan.pekerjaanId,
      urutan: g.urutan ?? idx + 1,
    })),
    dokumentasi: (src.dokumentasi ?? []).map((d, idx) => ({
      ...d,
      pekerjaanId: pengajuan.pekerjaanId,
      urutan: d.urutan ?? idx + 1,
    })),
    dokumenKelengkapan: (src.dokumenKelengkapan ?? []).map((k, idx) => ({
      ...k,
      pekerjaanId: pengajuan.pekerjaanId,
      urutan: k.urutan ?? idx + 1,
    })),
    createdBy: pengajuan.diajukanOleh,
    updatedBy: pengajuan.adminEditedBy ?? pengajuan.diajukanOleh,
    createdAt: pengajuan.createdAt,
    updatedAt: now,
    deletedAt: null,
  };
}
