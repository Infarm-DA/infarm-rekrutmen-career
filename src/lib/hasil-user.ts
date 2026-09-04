/**
 * Aturan pengiriman hasil tes ke USER departemen pengguna.
 *
 * MURNI — tanpa database, tanpa env. Diuji `npm run cek:hasil-user`.
 *
 * ## Masalah yang dijawab
 *
 * User yang mewawancarai kandidat tidak punya akun dashboard, jadi hasil tesnya
 * selama ini disampaikan lewat tangkapan layar. Itu **lebih buruk daripada
 * tautan**: tangkapan layar tidak pernah kedaluwarsa, tidak tercatat siapa
 * membukanya, tinggal di galeri ponsel selamanya, dan kehilangan peringatan
 * bahwa skor DISC/Belbin/PAPI tidak boleh dibandingkan antar orang.
 *
 * ## Bertahap DAN kumulatif
 *
 * Ditetapkan HRD 4 September 2026: hasil dikirim per tahap — psikotes lebih
 * dulu, ujian tulis menyusul — dan kiriman kedua **ikut memuat yang pertama**.
 *
 * Aturan itu dipenuhi bukan dengan menjahit isi tiap kiriman, melainkan dengan
 * **membaca hasil terkini setiap kali halamannya dibuka**. Satu tautan per orang
 * per kandidat, diterbitkan sekali, dikirim berkali-kali; kiriman kedua cuma
 * surat pemberitahuan bahwa ada yang baru.
 *
 * Kalau isinya dibekukan seperti tautan screening, "kumulatif" harus disusun
 * tangan dan tiap pengiriman jadi tautan baru yang mematikan yang lama — user
 * yang membuka surat pertama menemukan halaman mati tepat saat ia hendak
 * membacanya.
 *
 * ## Yang TIDAK ikut
 *
 * Form kandidat (data pribadi, susunan keluarga, gaji terakhir) tidak
 * dibutuhkan siapa pun untuk menilai kecocokan kerja, dan tautan tanpa login
 * yang bocor membawa semuanya keluar. Kalau suatu saat ada user yang minta
 * melihat alasan melamar: yang benar HRD memilih bagian mana yang ikut, bukan
 * membuka seluruh formnya.
 */

/** Bagian yang bisa ada di halaman user. Urutannya urutan tampil. */
export type BagianHasil = 'PSIKOTES' | 'UJIAN';

export const LABEL_BAGIAN: Record<BagianHasil, string> = {
  PSIKOTES: 'Hasil psikotes',
  UJIAN: 'Jawaban ujian tulis',
};

/**
 * Apa yang tersedia untuk satu kandidat pada saat ini.
 *
 * Bentuknya seminimal mungkin supaya fungsi di bawah tetap murni dan bisa diuji
 * tanpa database.
 */
export type BahanHasil = {
  /** Tes yang hasilnya sudah dihitung. Kosong = psikotes belum ada apa-apa. */
  hasilTes: { kode: string; nama: string }[];
  /** Ujian tulis sudah dijawab kandidat. */
  ujianDijawab: boolean;
};

/**
 * Bagian mana yang benar-benar ada isinya sekarang.
 *
 * Yang KOSONG tidak ikut — bukan ditampilkan sebagai bagian kosong. Halaman
 * yang memuat judul "Jawaban ujian tulis" tanpa satu jawaban pun membuat
 * pembacanya mengira ujiannya sudah dikerjakan tapi hasilnya hilang.
 */
export function bagianTersedia(bahan: BahanHasil): BagianHasil[] {
  const ada: BagianHasil[] = [];
  if (bahan.hasilTes.length > 0) ada.push('PSIKOTES');
  if (bahan.ujianDijawab) ada.push('UJIAN');
  return ada;
}

export type IzinKirim =
  | { boleh: true; bagian: BagianHasil[] }
  | { boleh: false; alasan: string };

/**
 * Boleh tidak hasilnya dikirim sekarang.
 *
 * Satu-satunya penghalang: tidak ada apa-apa untuk dikirim. Surat yang menunjuk
 * halaman kosong membuat user membukanya, tidak menemukan apa pun, lalu tidak
 * membukanya lagi ketika hasilnya benar-benar ada.
 *
 * Tahapnya sendiri TIDAK dijadikan syarat. Ini disengaja: HRD boleh mengirim
 * kapan pun ada hasilnya — di tahap Psikotes maupun Tes teknis — dan yang
 * menentukan isi suratnya adalah apa yang sudah ada, bukan tab tempat
 * kandidatnya kebetulan berada.
 */
export function bolehKirimHasil(bahan: BahanHasil): IzinKirim {
  const bagian = bagianTersedia(bahan);
  if (bagian.length === 0) {
    return {
      boleh: false,
      alasan:
        'Belum ada hasil yang bisa dikirim. Psikotesnya belum selesai dihitung, dan ujian tulisnya belum dijawab.',
    };
  }
  return { boleh: true, bagian };
}

/**
 * Apa yang BARU sejak kiriman terakhir ke orang ini.
 *
 * Dipakai menyusun kalimat suratnya, dan dipakai layar memberi tahu HRD apakah
 * kiriman keduanya benar-benar membawa sesuatu. Mengirim ulang hal yang sama
 * boleh — kadang memang perlu, kalau suratnya tidak sampai — tapi HRD harus tahu
 * bedanya sebelum menekan.
 */
export function bagianBaru(sekarang: BagianHasil[], sudahDikirim: BagianHasil[]): BagianHasil[] {
  return sekarang.filter((b) => !sudahDikirim.includes(b));
}

/**
 * Masa berlaku tautan, hari. Ditentukan HRD.
 *
 * Batas bawah 1: kadang hasilnya perlu dibaca hari itu juga sebelum wawancara
 * sore. Batas atas 90 disamakan dengan tautan screening — tautan tanpa login
 * yang hidup bertahun-tahun adalah tautan yang tidak ada yang mengingatnya lagi.
 */
export const MIN_HARI = 1;
export const MAX_HARI = 90;
export const HARI_BAWAAN = 30;

/**
 * Bawaannya 30 hari, jauh lebih panjang daripada tautan screening (7).
 *
 * Sebabnya beda pemakainya: tautan screening dijawab sekali lalu selesai,
 * sedangkan tautan ini dibuka berkali-kali — sebelum wawancara, sesudahnya, dan
 * lagi saat keputusan diambil. Masa berlaku pendek di sini berarti user membuka
 * halaman mati justru pada saat ia paling membutuhkannya.
 */
export function periksaHari(hari: number): string | null {
  if (!Number.isInteger(hari)) return 'Masa berlaku harus bilangan bulat hari.';
  if (hari < MIN_HARI || hari > MAX_HARI) {
    return `Masa berlaku harus antara ${MIN_HARI} dan ${MAX_HARI} hari.`;
  }
  return null;
}

export type KeadaanTautan =
  /** Belum pernah diterbitkan untuk orang ini. */
  | 'BELUM'
  /** Sudah terbit, belum pernah dibuka penerimanya. */
  | 'TERKIRIM_BELUM_DIBUKA'
  /** Sudah dibuka. */
  | 'DIBUKA'
  /** Masa berlakunya lewat. */
  | 'KEDALUWARSA'
  /** Dimatikan HRD lebih awal. */
  | 'DICABUT';

export type TautanUntukKeadaan = {
  expiresAt: Date;
  revokedAt: Date | null;
  firstAccessAt: Date | null;
} | null;

/**
 * Keadaan tautan, DIHITUNG — bukan kolom status.
 *
 * Prinsip yang sama dengan `tahap.ts` dan `keadaanScreening()`: keadaan yang
 * bisa dihitung tidak disimpan, karena kolom turunan menyimpang dari sumbernya
 * begitu ada satu jalur yang lupa memperbaruinya — dan penyimpangan itu tidak
 * menimbulkan error, hanya angka yang salah.
 *
 * Urutannya sengaja: DICABUT menang atas kedaluwarsa (keputusan orang menang
 * atas lewatnya waktu), dan "sudah dibuka" menang atas "belum dibuka" walau
 * tautannya sudah mati — yang sudah terbaca tetap terbaca.
 */
export function keadaanTautan(tautan: TautanUntukKeadaan, sekarang: Date): KeadaanTautan {
  if (!tautan) return 'BELUM';
  if (tautan.revokedAt) return 'DICABUT';
  if (tautan.expiresAt.getTime() <= sekarang.getTime()) return 'KEDALUWARSA';
  return tautan.firstAccessAt ? 'DIBUKA' : 'TERKIRIM_BELUM_DIBUKA';
}

export const LABEL_KEADAAN: Record<KeadaanTautan, string> = {
  BELUM: 'Belum dikirim',
  TERKIRIM_BELUM_DIBUKA: 'Terkirim, belum dibuka',
  DIBUKA: 'Sudah dibuka',
  KEDALUWARSA: 'Kedaluwarsa',
  DICABUT: 'Dicabut',
};

/**
 * Boleh tidak halamannya dibuka sekarang.
 *
 * Dipisah dari `keadaanTautan()` karena yang satu untuk layar HRD dan yang ini
 * gerbang di halaman user — dan gerbang tidak boleh menyimpulkan dari label.
 */
export function tautanMasihHidup(tautan: TautanUntukKeadaan, sekarang: Date): boolean {
  const k = keadaanTautan(tautan, sekarang);
  return k === 'DIBUKA' || k === 'TERKIRIM_BELUM_DIBUKA';
}

/**
 * Peringatan yang WAJIB ada di halaman user, apa pun isinya.
 *
 * Bukan hiasan dan bukan basa-basi hukum: user adalah pembaca yang paling
 * mungkin menjajarkan dua kandidat, dan skor DISC/Belbin/PAPI **ipsatif** —
 * bermakna relatif antar dimensi pada satu orang, bukan antar orang. IQ CFIT
 * satu-satunya pengecualian, dan pengecualian itu harus ikut disebut: menyamakan
 * keduanya membuat yang satu berhenti dipakai semestinya dan yang lain dipakai
 * untuk hal yang tidak bisa ditanggungnya.
 */
export const PERINGATAN_IPSATIF =
  'Skor DISC, Belbin, dan PAPI Kostick bersifat ipsatif — bermakna sebagai perbandingan ' +
  'antar dimensi pada diri orang yang sama, BUKAN antar kandidat. Jangan menjajarkan dua ' +
  'kandidat memakai angka-angka itu. Satu-satunya angka yang memang dibuat untuk ' +
  'dibandingkan antar orang adalah IQ dari tes CFIT.';
