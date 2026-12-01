/**
 * Isi halaman daftar tes kandidat (`/t/[token]`) menurut KOMBINASI sesi —
 * keputusan HRD atas laporan Tahap 8 (9i butir 27, 31 Oktober 2026).
 *
 * Sebelumnya panel "Informasi Penting Pelaksanaan Psikotes" dan teks di bawah
 * daftar tes selalu khusus psikotes: lowongan tes teknis saja menampilkan batas
 * waktu dan tombol "Mulai tes sekarang" yang tidak ada, dan lowongan gabungan
 * tidak menjelaskan tes teknis sama sekali.
 *
 * MURNI — dipakai halaman dan dikunci `npm run cek:profil`. Naskah psikotes HRD
 * (15 September 2026) tetap di halamannya apa adanya; modul ini hanya menentukan
 * BAGIAN mana yang tampil dan menyusun teks yang ditulis aplikasi.
 */

export type KombinasiSesi = 'PSIKOTES' | 'KEDUANYA' | 'TES_TEKNIS';

export function kombinasiSesi(d: { psikotes: boolean; tesTeknis: boolean }): KombinasiSesi {
  if (d.psikotes && d.tesTeknis) return 'KEDUANYA';
  if (d.tesTeknis) return 'TES_TEKNIS';
  return 'PSIKOTES';
}

/** Keterangan terkunci yang SAMA untuk setiap baris (butir 27). */
export const KUNCI_DATA_DIRI = 'Isi formulir data diri dulu.';

export type InfoPelaksanaan = {
  /** Judul panel. Psikotes saja = judul naskah HRD apa adanya. */
  judul: string;
  /** Naskah psikotes HRD (batas waktu & tombol Mulai) ditampilkan? */
  naskahPsikotes: boolean;
  /** Bagian psikotes diberi judul "Tes psikotes" (lowongan dengan tes teknis). */
  tandaiUntukPsikotes: boolean;
  /** Poin tes teknis (kosong = tidak ada tes teknis). */
  poinTesTeknis: string[];
  /** Teks di bawah daftar tes, satu paragraf per butir. */
  teksBawah: string[];
};

/** Judul naskah HRD 15 September 2026 — ejaan diseragamkan jadi "Psikotes" (31 Oktober 2026). */
export const JUDUL_NASKAH_PSIKOTES = 'Informasi Penting Pelaksanaan Psikotes';

/** Tanpa tanggal masa berlaku sama sekali — email menyebut "24 jam" (31 Oktober 2026). */
export function infoPelaksanaan(k: KombinasiSesi): InfoPelaksanaan {
  const poinTesTeknis = [
    // TANPA tanggal (31 Oktober 2026, keputusan user): email menyebut "24 jam" berapa pun
    // masa berlaku sebenarnya — tanggal di sini akan membantahnya.
    'Tes teknis tidak punya batas waktu pengerjaan selain masa berlaku link.',
    'Jawaban tes teknis tersimpan otomatis selama Anda mengetik.',
    'Jawaban tes teknis hanya bisa dikirim satu kali.',
    'Selesaikan tes teknis sebelum masa berlaku link habis.',
    ...(k === 'KEDUANYA' ? ['Tes teknis terbuka setelah semua tes psikotes selesai.'] : []),
  ];
  /**
   * Teks bawah DIRINGKAS jadi satu paragraf (20 November 2026). Panel
   * "Informasi Penting" sudah menyebut bahwa waktu langsung berjalan dan tidak
   * bisa dihentikan, dan sudah meminta tes dikerjakan berurutan; dua paragraf
   * di bawah daftar yang mengulangnya membuat halaman 360 px menyebut hal yang
   * sama empat kali. Yang tinggal di sini hanya yang BELUM disebut panel:
   * jangan pindah tes di tengah jalan, dan apa yang terjadi saat waktunya habis.
   * "Berurutan" sekarang cuma SATU kali di halaman, di panel (T049).
   */
  const bawahPsikotes =
    'Selesaikan satu tes sebelum pindah ke tes berikutnya. Saat waktunya habis, jawaban terkirim otomatis dan tes itu tidak bisa dibuka lagi.';

  if (k === 'TES_TEKNIS') {
    return {
      judul: 'Informasi penting pelaksanaan tes teknis',
      naskahPsikotes: false,
      tandaiUntukPsikotes: false,
      poinTesTeknis,
      // Paragraf kedua (batas waktu, tersimpan otomatis) dibuang — isinya sama
      // persis dengan poin tes teknis di panel.
      teksBawah: ['Isi formulir data diri dulu, lalu kerjakan tes teknis.'],
    };
  }
  if (k === 'KEDUANYA') {
    return {
      judul: 'Informasi penting pelaksanaan tes',
      naskahPsikotes: true,
      tandaiUntukPsikotes: true,
      poinTesTeknis,
      // "Tes teknis terbuka setelah …" cukup SEKALI, di poin tes teknis panel
      // (putaran 5, 20 November 2026 — dulu diulang di sini juga).
      teksBawah: [bawahPsikotes.replace('satu tes', 'satu tes psikotes')],
    };
  }
  return {
    judul: JUDUL_NASKAH_PSIKOTES,
    naskahPsikotes: true,
    tandaiUntukPsikotes: false,
    poinTesTeknis: [],
    teksBawah: [bawahPsikotes],
  };
}
