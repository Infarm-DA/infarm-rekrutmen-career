import { createHash } from 'node:crypto';
import { prisma } from '../bantu/db';

/** Awalan data uji; `UJI_AWALAN` untuk spek lain (mis. uji/papi: "UJI-PAPI —"). */
export const AWALAN = process.env.UJI_AWALAN || 'UJI-OTOMATIS —';
/** Awalan alamat email data uji. */
export const EMAIL_UJI = process.env.UJI_EMAIL || 'uji-otomatis.';

/**
 * Berkas snapshot SEBELUM uji — ditulis `persiapan.ts` (globalSetup), dibaca
 * zz-akhir, bersihkan, m1/bersihkan-jenis, perbaikan/periksa-akhir. SATU sumber
 * (T121, 16 November 2026): isi `UJI_AWAL_BERKAS` supaya putaran baru tidak
 * menimpa snapshot putaran lain; tanpa itu tetap berkas lama.
 */
export const BERKAS_AWAL = process.env.UJI_AWAL_BERKAS || 'uji/hasil/f1f2-awal.json';
const sidik = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);

/** Yang TIDAK boleh berubah oleh uji ini: psikotes + data milik user (bukan UJI-OTOMATIS). */
export async function ambilSnapshot() {
  const bukan = { not: { startsWith: AWALAN } };
  const [defs, items, opsi, normT, normB, video, gambar, tafsir] = await Promise.all([
    prisma.testDefinition.findMany({ orderBy: { id: 'asc' } }),
    prisma.testItem.findMany({ orderBy: { id: 'asc' } }),
    prisma.testItemOption.findMany({ orderBy: { id: 'asc' } }),
    prisma.normTable.findMany({ orderBy: { id: 'asc' } }),
    prisma.normBand.findMany({ orderBy: { id: 'asc' } }),
    prisma.videoYoutube.findMany({ orderBy: { kunci: 'asc' } }),
    prisma.gambarSoalCfit.findMany({ orderBy: { id: 'asc' } }),
    // Tafsir berversi (1 November 2026) — versi buatan uji dibuang pembersih.
    prisma.tafsirVersi.findMany({ orderBy: { id: 'asc' } }).catch(() => []),
  ]);
  return {
    psikotes: {
      test_definitions: `${defs.length} · ${sidik(defs)}`,
      test_items: `${items.length} · ${sidik(items)}`,
      test_item_options: `${opsi.length} · ${sidik(opsi)}`,
      norm_tables: `${normT.length} · ${sidik(normT)}`,
      norm_bands: `${normB.length} · ${sidik(normB)}`,
      video_youtube: `${video.length} · ${sidik(video)}`,
      gambar_soal_cfit: `${gambar.length} · ${sidik(gambar)}`,
      tafsir_versi: `${tafsir.length} · ${sidik(tafsir)}`,
    },
    dataUser: {
      lowongan: await prisma.position.count({ where: { OR: [{ posisi: null }, { posisi: bukan }] } }),
      lamaran: await prisma.application.count({ where: { OR: [{ applicantName: null }, { applicantName: bukan }] } }),
      userPeminta: await prisma.positionUser.count({ where: { nama: bukan } }),
      form: await prisma.screeningForm.count({ where: { judul: bukan } }),
      naskah: await prisma.agreementDoc.count(),
      templateKiriman: await prisma.templateKiriman.count({ where: { isi: bukan } }),
      templateWa: await prisma.templateWa.count(),
      departemen: await prisma.departemen.count(),
      akunHrd: await prisma.hrdUser.count(),
      suratBukanUji: await prisma.mailDelivery.count({ where: { tujuan: { not: { startsWith: EMAIL_UJI } } } }),
      catatanPengaturan: await prisma.catatanPengaturan.count(),
      // Riwayat tahap (M2a) milik lamaran BUKAN uji — baris uji ikut terhapus
      // bersama lamarannya (Cascade). Sebelum migrasinya terpasang: -1.
      riwayatBukanUji: await prisma.riwayatTahap
        .count({ where: { application: { OR: [{ applicantName: null }, { applicantName: bukan }] } } })
        .catch(() => -1),
    },
  };
}
