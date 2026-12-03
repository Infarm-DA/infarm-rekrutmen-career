import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';

/**
 * Catatan perubahan pengaturan psikotes (Tahap H4, 25 Oktober 2026) — siapa,
 * kapan, sebelum, sesudah. HANYA SERVER.
 *
 * Ditulis di DALAM transaksi yang sama dengan perubahannya (`tx`): perubahan
 * tanpa catatan adalah perubahan yang tidak bisa ditanyakan "siapa yang
 * menyalakan ini" berbulan-bulan kemudian, dan catatan tanpa perubahan
 * menuduh orang atas hal yang tidak pernah terjadi.
 */

/**
 * `KUNCI_CFIT_DIBUKA` (Tahap H6) bukan perubahan, melainkan PEMBUKAAN kunci
 * jawaban CFIT oleh admin — dicatat di sini karena inilah jejak siapa-kapan
 * pengaturan psikotes; `sebelum`/`sesudah` kosong selain keterangan bank-nya.
 */
export type JenisCatatan =
  | 'TES_AKTIF'
  | 'VIDEO_YOUTUBE'
  | 'NORMA'
  | 'GAMBAR_CFIT'
  | 'KUNCI_CFIT_DIBUKA'
  /** Satu jalan hitung ulang hasil setelah norma baru (21 Oktober 2026): mulai dan selesai. */
  | 'HITUNG_ULANG_NORMA'
  | 'HITUNG_ULANG_NORMA_SELESAI'
  /**
   * "Hitung ulang" SATU hasil oleh admin (H7b, 21 Oktober 2026): versi norma
   * yang dipilih tegas, rumus hasil itu sendiri, beserta alasannya.
   */
  | 'HITUNG_ULANG_HASIL'
  /** Versi tafsir baru — kalimat atau aturan profil DISC (1 November 2026). */
  | 'TAFSIR'
  /** Penanda "ditinjau psikolog" ditambahkan pada versi norma/tafsir yang sudah ada. */
  | 'DITINJAU_PSIKOLOG'
  /**
   * Perpanjang link (9h, 30 Oktober 2026) — sasaran `sesi:<id>` atau
   * `tautan:<id>`; tenggat lama → baru, alasan, dan bahwa link ditampilkan
   * (siapa yang melihatnya). Tautan prescreening tidak punya sesi tempat
   * `review_logs` menempel, jadi catatannya di sini (9h jawaban 10).
   */
  | 'PERPANJANG_LINK'
  /**
   * "Salin link" (10 November 2026, permintaan HRD) — link tautan `/s/`
   * ditampilkan untuk disalin TANPA mengubah tenggat. Sasaran `tautan:<id>`.
   */
  | 'LIHAT_LINK'
  /**
   * Jalan darurat admin membuka kunci paket psikotes / tes teknis lowongan yang
   * sudah mengirim link (9i C5) — sasaran `lowongan:<id>`; berlaku untuk simpanan
   * itu saja. Juga dipakai dokumen tes teknis yang terkunci (sasaran `dokumen:<akar>`).
   */
  | 'BUKA_KUNCI_PAKET'
  /**
   * Laporan PERAMBAN kandidat (K05, 17 November 2026): jumlah jawaban yang tidak
   * sampai ke server walau sudah diulang (koneksi terputus). Sasaran
   * `attempt:<id>`, `sesudah: { jumlah }`, `olehId` kosong. KETERANGAN saja —
   * tidak mengubah skor, tidak memakai tiket. Ditampilkan ke HRD (hasil tes),
   * tidak pernah ke /u.
   */
  | 'JAWABAN_TIDAK_TERKIRIM'
  /**
   * Kraepelin kotak: koneksi terputus ≥15 detik (T048, 18 November 2026). Sasaran
   * `attempt:<id>`, `sesudah: { detik, sumber: 'SIMPAN' | 'BUKA_ULANG' }`.
   * KETERANGAN untuk HRD saja — skor tidak berubah, tidak pernah ke /u.
   */
  | 'KONEKSI_TERPUTUS'
  /**
   * J1 (audit 18 November 2026): penyimpanan perangkat kandidat ditolak saat tes
   * dimulai, jadi jawaban yang belum sampai TIDAK punya cadangan. Sasaran
   * `attempt:<id>`, sekali per attempt. KETERANGAN untuk HRD saja — skor tidak
   * berubah, tidak pernah ke /u.
   */
  | 'CADANGAN_PERANGKAT_DITOLAK'
  /**
   * Kontak tim rekrutmen di halaman link mati (25 November 2026, tanpa migrasi).
   * Sasaran `kontak-hrd`; `sesudah: { email }` baris TERBARU = yang berlaku
   * (`kontak-hrd-simpan.ts`). Admin saja.
   */
  | 'KONTAK_HRD'
  /**
   * Pengaturan → Hari libur (fitur #8, 3 Desember 2026). Sasaran `libur:YYYY-MM-DD`
   * (tambah/ubah/hapus, `sebelum`/`sesudah` = isi baris) atau `isi-awal`
   * (`npm run libur:isi-awal`). Baris terbaru ikut menentukan "per {tanggal}" di Laporan.
   */
  | 'HARI_LIBUR'
  /**
   * Pengaturan → Jam kerja · Batas waktu · Batas "diam" (3 Desember 2026). Sasaran =
   * kunci (`JAM_KERJA`, `BATAS_WAKTU`, `BATAS_DIAM`); `sebelum`/`sesudah` = nilai utuh
   * (perubahan pertama: `sebelum` = nilai bawaan kode). Admin saja (`pengaturan-db.ts`).
   */
  | 'PENGATURAN'
  /**
   * Pengaturan → Alasan (3 Desember 2026). Sasaran `JENIS:KODE`; `sebelum`/`sesudah` =
   * isi alasan (label, label pendek, catatan wajib, aktif); tambah: `sebelum` null.
   */
  | 'ALASAN'
  /**
   * Template pesan → Surat internal (3 Desember 2026). Sasaran = jenis surat
   * (JADWAL_INTERNAL, PEMBATALAN_INTERVIEW, HASIL_KE_USER); `sebelum`/`sesudah` = isi
   * template (`sebelum` null = bawaan aplikasi).
   */
  | 'SURAT_INTERNAL'
  /**
   * Daftar hitam (putaran 4): tambah / ubah / cabut entri — sasaran `daftar-hitam:<id>`,
   * ringkasan tanpa email/nomor/NIK utuh. `SUDAH_DICEK`: tombol "Sudah dicek",
   * sasaran `lamaran:<id>`.
   */
  | 'DAFTAR_HITAM'
  | 'SUDAH_DICEK'
  /**
   * Catatan pengerjaan (putaran 4, pola perangkat ganda, `olehId` kosong): sasaran
   * `attempt:<id>` / `tes-teknis:<id>`. `KELUAR_HALAMAN` { ms } per kejadian,
   * `TEMPEL_TEKS` { soal } sekali per soal. Lihat `catatan-pengerjaan.ts`.
   */
  | 'KELUAR_HALAMAN'
  | 'TEMPEL_TEKS'
  | 'MULAI_TES_TEKNIS'
  /**
   * Pengaturan → AI (putaran 5): saklar, penyedia/model, kunci (hanya 4 huruf terakhir
   * yang dicatat — kunci tidak pernah masuk catatan), prompt versi baru, berkas aturan,
   * batas biaya. Sasaran `ai:<fitur>:<bagian>`. `RINGKASAN_AI`: susun / simpan draf /
   * setujui ringkasan untuk user, sasaran `sesi:<id>`.
   */
  | 'AI'
  | 'RINGKASAN_AI';

export async function catatPengaturan(
  tx: Prisma.TransactionClient,
  data: {
    jenis: JenisCatatan;
    sasaran: string;
    sebelum: Prisma.InputJsonValue | null;
    sesudah: Prisma.InputJsonValue | null;
    /** `null` = lewat terminal. */
    olehId: string | null;
  },
): Promise<void> {
  await tx.catatanPengaturan.create({
    data: {
      jenis: data.jenis,
      sasaran: data.sasaran,
      sebelum: data.sebelum ?? undefined,
      sesudah: data.sesudah ?? undefined,
      olehId: data.olehId,
    },
  });
}

export type CatatanTampil = {
  id: string;
  jenis: string;
  sasaran: string;
  sebelum: unknown;
  sesudah: unknown;
  oleh: string;
  pada: Date;
};

/**
 * Catatan terbaru untuk ditampilkan. Nama dicari dengan satu kueri sendiri —
 * `olehId` sengaja tanpa relasi (pola `TemplateKiriman.diubahOlehId`).
 *
 * TIDAK pernah melempar: tabelnya baru ada setelah migrasi H4, dan riwayat
 * yang gagal dibaca tidak boleh membuat halaman Psikotes ikut mati.
 */
export async function bacaCatatan(jenis: JenisCatatan[], batas = 20): Promise<CatatanTampil[]> {
  try {
    const baris = await prisma.catatanPengaturan.findMany({
      where: { jenis: { in: jenis } },
      orderBy: { createdAt: 'desc' },
      take: batas,
    });
    const nama = await namaPengguna(baris.map((b) => b.olehId));
    return baris.map((b) => ({
      id: b.id,
      jenis: b.jenis,
      sasaran: b.sasaran,
      sebelum: b.sebelum,
      sesudah: b.sesudah,
      oleh: b.olehId ? (nama.get(b.olehId) ?? 'akun yang sudah dihapus') : 'lewat terminal',
      pada: b.createdAt,
    }));
  } catch (e) {
    console.warn(`[catatan-pengaturan] ${e instanceof Error ? e.message : e}`);
    return [];
  }
}

/** Peta id → nama untuk sekumpulan id akun HRD (yang kosong dilewati). */
export async function namaPengguna(ids: (string | null)[]): Promise<Map<string, string>> {
  const unik = [...new Set(ids.filter((x): x is string => Boolean(x)))];
  if (unik.length === 0) return new Map();
  const pengguna = await prisma.hrdUser.findMany({
    where: { id: { in: unik } },
    select: { id: true, name: true },
  });
  return new Map(pengguna.map((p) => [p.id, p.name]));
}
