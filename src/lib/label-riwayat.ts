/**
 * Kalimat untuk satu kejadian `riwayat_tahap` — SATU tempat, dipakai rincian
 * kandidat di halaman Kandidat (Pipeline) dan garis waktu Detail kandidat di
 * Progress rekrutmen (27 November 2026). Dua daftar kalimat untuk satu kejadian
 * pasti berselisih suatu hari. Murni, tanpa impor.
 */

export const LABEL_RIWAYAT: Record<string, string> = {
  diterima: 'Lamaran dicatat',
  lolos_cv: 'Lolos CV',
  link_terbit: 'Link dikirim ke kandidat',
  link_diganti: 'Link diganti',
  link_terkirim: 'Link baru sampai ke kandidat',
  wa_dibuka: 'Prescreening dikirim lewat WhatsApp',
  menjawab: 'Kandidat menjawab',
  mulai: 'Kandidat mulai mengerjakan tes',
  selesai: 'Kandidat selesai mengerjakan tes',
  tes_dibuka_lagi: 'Tes dibuka lagi',
  diputuskan: 'Keputusan dicatat',
  diperpanjang: 'Masa berlaku diperpanjang',
  dijadwalkan: 'Interview dijadwalkan',
  penawaran_disiapkan: 'Penawaran disiapkan',
  penawaran_dikirim: 'Penawaran dikirim',
  penawaran_dijawab: 'Penawaran dijawab',
  bergabung_dijadwalkan: 'Tanggal bergabung dicatat',
  bergabung: 'Bergabung',
  tidak_lolos: 'Tidak lolos',
  sesi_dibatalkan: 'Sesi dibatalkan',
  cadangan: 'Dicadangkan',
  batal_cadangan: 'Cadangan dibatalkan',
  mundur: 'Mengundurkan diri',
  batal_mundur: 'Mengundurkan diri dibatalkan',
  batal_tolak_tawaran: 'Penolakan tawaran dibatalkan',
  dibuka_lagi: 'Dibuka lagi',
  pemetaan_berubah: 'Pemetaan lowongan berubah',
  dicabut: 'Catatan tahap dicabut',
  tidak_hadir: 'Ditandai tidak hadir',
  tidak_hadir_dihapus: 'Tanda tidak hadir dihapus',
  ditandai_ganda: 'Ditandai sebagai lamaran ganda',
  batal_ganda: 'Tanda lamaran ganda dibatalkan',
  hasil_lama_dipakai: 'Memakai hasil psikotes lamaran lama',
  psikotes_ulang: 'Diminta psikotes ulang',
};

/**
 * "Link dikirim" saja tidak menyebut link APA (permintaan pemilik 26 November 2026).
 * Riwayat tidak menyimpan jenis link, tapi tahap asal → tujuan sudah membedakannya,
 * sesuai penulis `link_terbit` (dicocokkan ke data staging, 26 Nov):
 *  - Lolos CV → Lolos CV       : tautan prescreening lewat aplikasi (`terbitkanTautan`)
 *  - Tes teknis → Tes teknis   : tautan tes teknis alur lama `/s/`
 *  - Tes teknis → Psikotes     : "Tambahkan tes teknis ke link" (route lamaran)
 *  - … → Psikotes (selain itu) : link tes psikotes (`terbitkanLinkTes`, juga Input lamaran)
 *  - … → Interview             : formulir data diri (hanya tercatat kalau memindahkan tab)
 * Pasangan lain jatuh ke label umum — tidak ditebak.
 */
export function labelRiwayat(x: { keadaan: string; asal: string | null; tujuan: string | null }): string {
  if (x.keadaan === 'link_terbit') {
    if (x.tujuan === 'LOLOS_CV') return 'Link prescreening dikirim ke kandidat';
    if (x.tujuan === 'TES_TEKNIS') return 'Link tes teknis dikirim ke kandidat';
    if (x.tujuan === 'PSIKOTES') {
      return x.asal === 'TES_TEKNIS' ? 'Tes teknis ditambahkan ke link tes kandidat' : 'Link tes psikotes dikirim ke kandidat';
    }
    if (x.tujuan === 'INTERVIEW') return 'Link formulir data diri dikirim ke kandidat';
  }
  return LABEL_RIWAYAT[x.keadaan] ?? x.keadaan.replace(/_/g, ' ');
}

/**
 * Kejadian yang memang TINDAKAN KANDIDAT (28 November 2026, keputusan pemilik) — tanpa
 * pelaku HRD, ditulis "oleh kandidat". Kejadian tanpa pelaku lain (lamaran masuk dari
 * email, link sampai, kedaluwarsa, otomatis) "oleh sistem". Yang ragu sengaja TIDAK
 * dimasukkan (jadi "oleh sistem"): `link_terkirim` (dicatat otomatis saat surat sampai)
 * dan `tidak_hadir` tanpa pelaku (bisa dari penilai, bukan kandidat). SATU daftar,
 * dikunci `cek:sesi` terhadap `KEADAAN_RIWAYAT`.
 */
export const KEJADIAN_KANDIDAT: readonly string[] = ['menjawab', 'mulai', 'selesai', 'penawaran_dijawab', 'mundur'];

/**
 * Pelaku satu kejadian (keputusan pemilik 27–28 November 2026 — keputusan 9d hanya
 * melarang ANGKA per HRD, bukan nama di satu kejadian):
 *  - ada nama → "oleh {nama}";
 *  - pelaku HRD tanpa nama (baris "perkiraan", akun terhapus) → "oleh HRD";
 *  - tanpa pelaku: tindakan kandidat (`KEJADIAN_KANDIDAT`) → "oleh kandidat", selebihnya
 *    → "oleh sistem".
 * Dipakai garis waktu Detail kandidat DAN rincian riwayat halaman Kandidat. Tidak ada
 * hitungan per HRD di mana pun.
 */
export function tulisOleh(x: { keadaan: string; olehHrd: boolean; oleh?: string | null }): string {
  if (x.oleh) return `oleh ${x.oleh}`;
  if (x.olehHrd) return 'oleh HRD';
  return KEJADIAN_KANDIDAT.includes(x.keadaan) ? 'oleh kandidat' : 'oleh sistem';
}
