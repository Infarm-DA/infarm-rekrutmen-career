/**
 * Aturan riwayat tahap yang MURNI (M2a, 23 Oktober 2026) — tanpa database,
 * tanpa env, supaya penulis (`riwayat-tahap.ts`), isi awal, dan
 * `cek:konsistensi` membaca daftar yang sama.
 *
 * Riwayat cuma catatan WAKTU. Tab tetap dihitung `tahapLamaran()`; tidak ada
 * yang membaca tab dari tabel ini.
 */
import type { TabLamaran } from './tahap';

/**
 * Kejadian yang dicatat. Teks, bukan enum Postgres: kejadian baru tidak
 * menuntut migrasi. Arti tiap kejadian ditentukan bersama `tahap_asal` —
 * `link_terbit` dengan asal LOLOS_CV adalah tautan prescreening, dengan asal
 * PSIKOTES link tes, dengan asal TES_TEKNIS tautan ujian.
 */
export const KEADAAN_RIWAYAT = [
  /** Lamaran masuk aplikasi (tarik email, impor CSV, ketik manual). */
  'diterima',
  /** Ditandai lolos CV. */
  'lolos_cv',
  /** Tautan/link yang ditunggu kandidat diterbitkan (prescreening email, psikotes, ujian). */
  'link_terbit',
  /** Link diganti (Sesuaikan tes, Terbitkan link baru) — link lama mati. */
  'link_diganti',
  /** Link baru yang tadinya belum terkirim sudah sampai ke kandidat. */
  'link_terkirim',
  /** Prescreening WhatsApp: WA pertama kali dibuka HRD (= dikirim). */
  'wa_dibuka',
  /** Kandidat menjawab (tautan `/s/`), atau jam jawaban WA yang dicatat HRD. */
  'menjawab',
  /** Tes pertama dimulai kandidat. */
  'mulai',
  /** Seluruh tes dalam sesi selesai. */
  'selesai',
  /** Tes yang sudah selesai dibuka lagi (tambah waktu). */
  'tes_dibuka_lagi',
  /** Keputusan atas prescreening / hasil tes / ujian / interview. */
  'diputuskan',
  /** Masa berlaku diperpanjang atau dibuka kembali. */
  'diperpanjang',
  /** Interview dijadwalkan atau dijadwal ulang (`jadwal_pada` = jam interview). */
  'dijadwalkan',
  /** Penawaran disiapkan (belum dikirim). */
  'penawaran_disiapkan',
  'penawaran_dikirim',
  'penawaran_dijawab',
  /** Rencana hari bergabung dicatat (`jadwal_pada` = tanggal itu). */
  'bergabung_dijadwalkan',
  /** Bergabung (`jadwal_pada` = tanggal masuk kerja). */
  'bergabung',
  'tidak_lolos',
  'sesi_dibatalkan',
  'cadangan',
  'batal_cadangan',
  'mundur',
  'batal_mundur',
  /** Penolakan penawaran dibatalkan HRD — kembali ke Offering, penawaran terkirim (A4, 20 November 2026). */
  'batal_tolak_tawaran',
  /** Buka lagi dari Tidak lolos, atau sesi diaktifkan kembali. */
  'dibuka_lagi',
  /** Tab berubah karena pemetaan lowongan/lamaran berubah, bukan karena aksi atas orangnya. */
  'pemetaan_berubah',
  /** Catatan tahap dicabut (hasil interview, penawaran, atau masuk kerja dikosongkan). */
  'dicabut',
  /** Ditandai tidak hadir oleh HRD (9j) — keadaan baris berubah, tab tetap Interview. */
  'tidak_hadir',
  /** Tanda tidak hadir dihapus HRD (9j) — tanda dari penilai sebelum jam ini ikut gugur. */
  'tidak_hadir_dihapus',
  /** Lamaran ini ditandai GANDA dari lamaran utama (27 Nov 2026) — tab tujuan NULL. */
  'ditandai_ganda',
  /** Tanda ganda dibatalkan — kembali ke status sebelumnya; tab asal NULL. */
  'batal_ganda',
  /** HRD memilih memakai hasil psikotes dari lamaran lain (27 Nov 2026). */
  'hasil_lama_dipakai',
  /** Rujukan hasil psikotes lama dilepas — kandidat mengerjakan psikotes ulang (link baru). */
  'psikotes_ulang',
] as const;

export type KeadaanRiwayat = (typeof KEADAAN_RIWAYAT)[number];

export type SumberRiwayat = 'aksi' | 'perkiraan';

/**
 * Batas transaksi aksi + riwayat, DITULIS EKSPLISIT (syarat A).
 *
 * Bawaan Prisma 5 detik; dari laptop ke pooler Supabase satu kueri kadang
 * berdetik-detik (diukur 21 Oktober 2026). 20 detik masih jauh di bawah batas
 * 60 detik route Vercel, dan satu transaksi selalu SATU lamaran — aksi massal
 * memanggil route sekali per lamaran, jadi tidak ada transaksi yang tumbuh
 * bersama jumlah kandidat.
 */
export const TRANSAKSI_RIWAYAT = { maxWait: 10_000, timeout: 20_000 } as const;

/**
 * Batas transaksi aksi LOWONGAN (paket, prescreening, template, gabung): satu
 * transaksi, tapi riwayatnya dihitung dari dua kueri ringkas + satu
 * `createMany`, bukan per lamaran — lihat `denganRiwayatLowongan()`.
 */
export const TRANSAKSI_RIWAYAT_LOWONGAN = { maxWait: 10_000, timeout: 30_000 } as const;

/**
 * Pesan untuk HRD kalau riwayat gagal ditulis. Aksinya ikut batal (satu
 * transaksi) — lebih baik HRD mengulang daripada aksi berjalan tanpa jejak
 * waktu (syarat C).
 */
export const PESAN_RIWAYAT_GAGAL =
  'Perubahan dibatalkan karena riwayat tahap gagal disimpan. Coba lagi, dan laporkan ke admin kalau berulang.';

/** Pesan untuk KANDIDAT — tidak menyebut apa pun tentang riwayat atau tahap. */
export const PESAN_GAGAL_KANDIDAT = 'Terjadi gangguan saat menyimpan. Tunggu sebentar, lalu coba lagi.';

/**
 * Perpindahan tab yang terjadi KARENA WAKTU, tanpa aksi siapa pun — tidak
 * pernah punya baris riwayat, jadi `cek:konsistensi` tidak menganggapnya
 * selisih. Daftarnya dibaca dari `tahapLamaran()`:
 *
 * - tautan ujian atau form lama yang kedaluwarsa tanpa dijawab → Tidak lolos.
 *
 * Sejak 9j (4 November 2026) jadwal interview yang lewat TIDAK lagi memindahkan
 * tab — Hasil interview digabung ke Interview. Baris riwayat lama bertahap
 * `HASIL_INTERVIEW` dibaca sebagai Interview; yang tercatat "Hasil interview"
 * karena hasil Lolos dari sebelum 9j kini terbaca di Offering (perubahan aturan,
 * bukan aksi siapa pun) dan tidak dianggap selisih.
 */
export function perpindahanKarenaWaktu(asal: string, sekarang: string): boolean {
  if (asal === sekarang) return true;
  if (asal === 'HASIL_INTERVIEW' && (sekarang === 'INTERVIEW' || sekarang === 'OFFERING')) return true;
  const pasangan: ReadonlyArray<readonly [TabLamaran, TabLamaran]> = [
    ['TES_TEKNIS', 'TIDAK_LOLOS'],
    ['LOLOS_CV', 'TIDAK_LOLOS'],
  ];
  return pasangan.some(([a, b]) => a === asal && b === sekarang);
}

/** Satu-satunya bentuk kunci isi awal — supaya diulang tidak menggandakan. */
export function kunciPerkiraan(asal: string, id: string, keadaan: KeadaanRiwayat): string {
  return `perkiraan:${asal}:${keadaan}:${id}`;
}

/** Kelonggaran pemilih jam (kelipatan 5 menit) terhadap jam WA dibuka. */
const KELONGGARAN_JAM_MENIT = 5;

/**
 * Jam "kandidat menjawab pada" yang diketik HRD di pop-up Catat keputusan
 * (M2a butir 3). Dipakai layar DAN server; `null` = sah.
 *
 * - tidak boleh di masa depan;
 * - tidak boleh lebih awal dari WA dibuka (kalau WA-nya dibuka lewat
 *   aplikasi) — dengan kelonggaran 5 menit, karena pemilih jam berkelipatan
 *   lima: WA dibuka 10.02, dijawab 10.03, yang bisa dipilih 10.00.
 */
export function periksaJamMenjawab(jam: Date, waDibuka: Date | null, sekarang: Date): string | null {
  if (jam.getTime() > sekarang.getTime() + 60_000) {
    return 'Jam jawaban kandidat tidak boleh di masa depan.';
  }
  if (waDibuka && jam.getTime() < waDibuka.getTime() - KELONGGARAN_JAM_MENIT * 60_000) {
    return 'Jam jawaban kandidat lebih awal dari saat WA prescreening dibuka. Periksa lagi tanggal dan jamnya.';
  }
  return null;
}
