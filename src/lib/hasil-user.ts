import { BAWAAN } from './pengaturan-aturan';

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

/**
 * Bagian yang bisa ada di halaman user. Urutannya urutan tampil.
 *
 * PRESCREENING ditambahkan Tahap H2 (23 Oktober 2026). Yang terbaca di sana
 * HANYA keputusan HRD, sikap SoW, dan tanggalnya — catatan HRD dan jawaban
 * kandidat tidak pernah ikut (mode WhatsApp memang tidak menyimpan jawaban;
 * mode aplikasi menyimpannya, tapi itu bahan HRD, bukan bacaan user).
 */
export type BagianHasil = 'PRESCREENING' | 'PSIKOTES' | 'UJIAN';

export const URUTAN_BAGIAN: readonly BagianHasil[] = ['PRESCREENING', 'PSIKOTES', 'UJIAN'];

export const LABEL_BAGIAN: Record<BagianHasil, string> = {
  PRESCREENING: 'Keputusan prescreening',
  PSIKOTES: 'Hasil psikotes',
  UJIAN: 'Jawaban ujian tulis',
};

/** Sebutan pendek untuk centang di panel kirim. */
export const LABEL_BAGIAN_PENDEK: Record<BagianHasil, string> = {
  PRESCREENING: 'Prescreening',
  PSIKOTES: 'Psikotes',
  UJIAN: 'Tes teknis',
};

/**
 * Bagian yang boleh dibaca lewat satu tautan, dari kolom `result_links.bagian`.
 *
 * DAFTAR KOSONG = tautan yang terbit sebelum kolom ini ada (Tahap H2), dan
 * dibaca sebagai psikotes + ujian — persis yang dulu terbaca lewatnya. Kalau
 * kosong dibaca "tidak ada", seluruh tautan lama berubah jadi halaman kosong
 * tanpa satu pun error. Nilai yang tidak dikenal dibuang, bukan ditebak.
 */
export function bagianIzin(tersimpan: readonly string[]): BagianHasil[] {
  if (tersimpan.length === 0) return ['PSIKOTES', 'UJIAN'];
  return URUTAN_BAGIAN.filter((b) => tersimpan.includes(b));
}

/**
 * Lembar Kandidat (Oktober 2026): penanda bahwa pemegang tautan ini PENILAI
 * interview — tab "Penilaian interview" di /u. Disimpan di kolom `bagian`
 * yang sama (text[]), bukan di `BagianHasil`: ia bukan hasil yang dikirim,
 * dan `bagianIzin()` sengaja membuangnya supaya hitungan "apa yang sudah
 * sampai" tidak berubah. Daftar yang isinya HANYA penanda ini = penilai tanpa
 * izin hasil apa pun (bukan tautan lama).
 */
export const BAGIAN_INTERVIEW = 'INTERVIEW';

export function punyaInterview(tersimpan: readonly string[]): boolean {
  return tersimpan.includes(BAGIAN_INTERVIEW);
}

/**
 * Isi kolom `bagian` sesudah izin hasil ditulis ulang — penanda penilai yang
 * sudah ada TIDAK ikut terhapus. Tanpa ini, "Kirim hasil ke user" sesudah
 * interview diam-diam menghapus tab penilaian si penilai.
 */
export function gabungBagian(izin: readonly BagianHasil[], tersimpanLama: readonly string[] | null): string[] {
  return tersimpanLama && punyaInterview(tersimpanLama) ? [...izin, BAGIAN_INTERVIEW] : [...izin];
}

/**
 * Isi `bagian` tautan sesudah "Kirim hasil ke user", dan apakah ia tetap tautan
 * penilai. Tautan yang DICABUT lalu dikirimi hasil lagi tetap penilai selama
 * orangnya masih tamu interview sesi itu (B5, audit 4 November 2026) — dulu
 * penandanya selalu terbuang, lalu penilaiannya hilang dari layar HRD. Yang
 * sudah tidak diundang kembali jadi penerima hasil biasa.
 */
export function bagianKirimHasil(
  izin: readonly BagianHasil[],
  lama: { bagian: readonly string[]; dicabut: boolean } | null,
  masihTamu: boolean,
): { bagian: string[]; tetapPenilai: boolean } {
  const tetapPenilai = Boolean(lama?.dicabut) && masihTamu && punyaInterview(lama?.bagian ?? []);
  const pakaiLama = lama && (!lama.dicabut || tetapPenilai) ? lama.bagian : null;
  return { bagian: gabungBagian(izin, pakaiLama), tetapPenilai };
}

/**
 * Lembar Kandidat: hari sesudah keputusan akhir sebelum tautan penilai berhenti
 * (keputusan HRD T7) — BAWAAN. Yang berlaku: Pengaturan → Batas waktu
 * (`lembarSesudahKeluar`, 0–30), dibaca `tautanLembarHidup()`. Karena dihitung saat
 * tautan dibuka, angkanya ikut berlaku untuk tautan Lembar yang sudah ada (keputusan
 * pemilik 3 Desember 2026).
 */
export const HARI_SESUDAH_KEPUTUSAN = BAWAAN.BATAS_WAKTU.lembarSesudahKeluar;
/** Batas luar `expiresAt` tautan penilai — pengaman, bukan masa berlaku yang dibaca orang. */
export const HARI_BATAS_LUAR_PENILAI = 180;

/**
 * Tautan "ikut proses" (penilai interview) masih hidup atau tidak.
 *
 * Hidup selama lamarannya MASIH BERJALAN (tab perjalanan selain Bergabung —
 * `masihBerjalan()`), lalu `HARI_SESUDAH_KEPUTUSAN` hari sesudah keluar dari
 * proses: Tidak lolos, Mengundurkan diri, Bergabung, atau Cadangan (T7).
 * Dihitung, tidak disimpan — Cadangan yang dibatalkan menghidupkannya lagi.
 * `keluarPada` null pada lamaran yang sudah keluar = jamnya tidak tercatat;
 * dianggap baru keluar sekarang (arah aman: tautan tetap hidup 3 hari).
 */
export function tautanIkutProsesHidup(a: {
  berjalan: boolean;
  keluarPada: Date | null;
  sekarang: Date;
  /** Pengaturan → Batas waktu; tanpa = bawaan. */
  hariSesudah?: number;
}): boolean {
  if (a.berjalan) return true;
  const dari = a.keluarPada ?? a.sekarang;
  return a.sekarang.getTime() < dari.getTime() + (a.hariSesudah ?? HARI_SESUDAH_KEPUTUSAN) * 24 * 3600_000;
}

/** Pengaturan "Terima hasil" satu user di Rincian lowongan. */
export type TerimaHasil = {
  terimaPrescreening: boolean;
  terimaPsikotes: boolean;
  terimaUjian: boolean;
};

/** Centang "Terima …" → bagian yang diizinkannya. */
export const BAGIAN_TERIMA: Record<keyof TerimaHasil, BagianHasil> = {
  terimaPrescreening: 'PRESCREENING',
  terimaPsikotes: 'PSIKOTES',
  terimaUjian: 'UJIAN',
};

/**
 * Tautan yang SUDAH TERBIT setelah izin bagian dicabut (keputusan HRD 22 Oktober
 * 2026, K1 — temuan audit 8 / N2).
 *
 * Mencabut centang "Terima psikotes" menghapus bagian itu dari tautan yang masih
 * berlaku — sebelumnya cuma mengubah centang bawaan kiriman berikutnya, sementara
 * tautan lama tetap menampilkan psikotes kepada orang yang izinnya sudah dicabut.
 *
 * Daftar KOSONG (tautan lama) diwujudkan lebih dulu lewat `bagianIzin()`. Kalau
 * langsung dikurangi, daftar kosong yang tersisa terbaca lagi sebagai
 * psikotes + ujian — persis yang barusan dicabut. Karena itu juga, tautan yang
 * tidak menyisakan bagian apa pun DICABUT (`cabut`), bukan disimpan kosong.
 *
 * Arahnya satu: mencentang kembali TIDAK melebarkan tautan lama; HRD mengirim
 * ulang.
 *
 * Penanda PENILAI (`INTERVIEW`) tidak disentuh, dan tautan penilai TIDAK dicabut
 * walau bagian hasilnya habis (B6, audit 4 November 2026) — "Terima hasil" adalah
 * izin atas hasil, bukan atas peran penilai. Dulu penandanya ikut terbuang, lalu
 * tab Penilaian interview hilang dari tautannya.
 */
export function sempitkanIzin(
  tersimpan: readonly string[],
  dicabut: readonly BagianHasil[],
): { bagian: string[]; cabut: boolean; berubah: boolean } {
  const izin = bagianIzin(tersimpan);
  const sisa = izin.filter((b) => !dicabut.includes(b));
  const berubah = sisa.length !== izin.length;
  const penilai = punyaInterview(tersimpan);
  return {
    bagian: penilai ? [...sisa, BAGIAN_INTERVIEW] : sisa,
    cabut: berubah && sisa.length === 0 && !penilai,
    berubah,
  };
}

/**
 * Centang bawaan satu user: bagian yang TERSEDIA dan memang diterimanya.
 * Bawaan saja — HRD masih bisa mengubahnya saat mengirim.
 */
export function bagianBawaanUser(user: TerimaHasil, tersedia: readonly BagianHasil[]): BagianHasil[] {
  const tes = terimaHasilTes(user);
  return tersedia.filter(
    (b) => (b === 'PRESCREENING' && user.terimaPrescreening) || ((b === 'PSIKOTES' || b === 'UJIAN') && tes),
  );
}

/* ────────────────────────────────────────────────────────────────────────────
 * IZIN GABUNGAN "Terima hasil tes" (9i butir 8 + keputusan B, Tahap 9 — 31
 * Oktober 2026). Psikotes dan tes teknis satu alur, jadi satu izin. Prescreening
 * tetap sendiri.
 *
 * TANPA migrasi: kolom `terima_psikotes` & `terima_ujian` tetap ada dan SELALU
 * ditulis sama (`satukanTerima()`, di satu-satunya penulis: `aturUserPeminta()`
 * dan penambah user). Produksi 30 Oktober 2026: 0 user bercentang berbeda.
 * Kalau tetap ada yang berbeda, dibaca sebagai TIDAK menerima (AND) — arah aman:
 * hasil tidak terkirim ke orang yang izinnya separuh.
 * ──────────────────────────────────────────────────────────────────────────── */

export const LABEL_HASIL_TES = 'Hasil tes (psikotes & tes teknis)';

export function terimaHasilTes(u: Pick<TerimaHasil, 'terimaPsikotes' | 'terimaUjian'>): boolean {
  return u.terimaPsikotes && u.terimaUjian;
}

/** Perubahan centang: menyebut salah satu kolom tes = keduanya ikut, nilainya sama. */
export function satukanTerima<T extends Partial<TerimaHasil>>(d: T): T {
  const tes = d.terimaPsikotes ?? d.terimaUjian;
  if (tes === undefined) return d;
  return { ...d, terimaPsikotes: tes, terimaUjian: tes };
}

/** Bagian pilihan HRD: psikotes ATAU tes teknis dipilih = keduanya diizinkan. */
export function satukanBagianTes(b: readonly BagianHasil[]): BagianHasil[] {
  const tes = b.includes('PSIKOTES') || b.includes('UJIAN');
  return URUTAN_BAGIAN.filter((x) => (x === 'PRESCREENING' ? b.includes(x) : tes));
}

/** Centang di panel kirim: Prescreening · Hasil tes — hanya yang ada isinya. */
export type KelompokBagian = { kunci: 'PRESCREENING' | 'TES'; label: string; bagian: BagianHasil[] };
export function kelompokBagian(tersedia: readonly BagianHasil[]): KelompokBagian[] {
  const hasil: KelompokBagian[] = [];
  if (tersedia.includes('PRESCREENING')) hasil.push({ kunci: 'PRESCREENING', label: LABEL_BAGIAN_PENDEK.PRESCREENING, bagian: ['PRESCREENING'] });
  const tes = tersedia.filter((b) => b === 'PSIKOTES' || b === 'UJIAN');
  if (tes.length > 0) hasil.push({ kunci: 'TES', label: 'Hasil tes', bagian: tes });
  return hasil;
}

/** Sebutan izin untuk dibaca orang: "Prescreening, Hasil tes". */
export function sebutanIzin(izin: readonly BagianHasil[]): string {
  return kelompokBagian(izin).map((k) => k.label).join(', ');
}

/**
 * Tes teknis di tautan BEKU (9i butir 8): tampil hanya kalau dijawab SEBELUM
 * kiriman terakhir — aturan yang sama dengan psikotes ("yang selesai sesudah
 * kiriman terakhir belum tampil"). Jawaban tes teknis tidak bisa diubah sesudah
 * dikirim kandidat, jadi waktu jawabnya cukup sebagai pembekunya; tanpa tabel
 * salinan. Tautan lama yang belum beku tetap dibaca terkini.
 */
export function ujianTampilDiTautan(a: {
  dibekukanPada: Date | null;
  lastSentAt: Date | null;
  dijawabPada: Date | null;
}): boolean {
  if (!a.dibekukanPada) return true;
  return a.lastSentAt !== null && a.dijawabPada !== null && a.dijawabPada.getTime() <= a.lastSentAt.getTime();
}

/**
 * Apa yang tersedia untuk satu kandidat pada saat ini.
 *
 * Bentuknya seminimal mungkin supaya fungsi di bawah tetap murni dan bisa diuji
 * tanpa database.
 */
export type BahanHasil = {
  /** Prescreening sudah DIPUTUSKAN HRD, mode apa pun. Opsional demi pemanggil lama. */
  prescreeningDiputuskan?: boolean;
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
  if (bahan.prescreeningDiputuskan) ada.push('PRESCREENING');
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
        'Belum ada hasil yang bisa dikirim. Prescreeningnya belum diputuskan, psikotesnya belum selesai dihitung, dan ujian tulisnya belum dijawab.',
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
/** BAWAAN; yang berlaku Pengaturan → Batas waktu (`tautanUser`). */
export const HARI_BAWAAN = BAWAAN.BATAS_WAKTU.tautanUser;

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

/* ────────────────────────────────────────────────────────────────────────────
 * Kirim untuk BEBERAPA KANDIDAT sekaligus (16 September 2026)
 *
 * Keputusan HRD, dan bentuknya ditetapkan bersamaan:
 *
 *   satu surat per kandidat        bukan satu surat berisi beberapa kandidat
 *   dikunci satu lowongan          penerimanya melekat pada lowongan
 *   yang sudah dikirimi dilewati   dasarnya `bagianBaru()`
 *
 * Seluruh aturannya MURNI dan ada di sini, bukan di layar maupun di route:
 * keduanya membacanya, jadi yang ditolak server sama persis dengan yang
 * dikatakan layar. Diuji `npm run cek:hasil-user`.
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * Bagian yang SUDAH pernah sampai ke satu orang, dihitung dari waktu.
 *
 * Bukan dari catatan "pernah dikirim" melainkan dari perbandingan: apa yang
 * sudah ada **sebelum** surat terakhir berangkat. Itulah yang membuat kandidat
 * yang dulu dikirimi psikotesnya, lalu ujian tulisnya baru masuk kemarin, tetap
 * terbaca sebagai "ada yang baru".
 *
 * Dipakai `hasil-link.ts` (saat menyusun kalimat suratnya) DAN jalur massal
 * (saat memutuskan siapa yang dilewati). Dua perhitungan untuk satu pertanyaan
 * pasti menyimpang, dan yang menyimpang di sini muncul sebagai user yang
 * menerima surat "ada hasil tambahan" padahal tidak ada tambahan apa pun.
 */
export function bagianSudahSampai(args: {
  lastSentAt: Date | null;
  /** Kapan keputusan prescreening dicatat. Opsional demi pemanggil lama. */
  prescreeningDiputuskanPada?: readonly (Date | null)[];
  /** Kapan tiap hasil psikotes selesai dihitung. */
  hasilDihitungPada: readonly (Date | null)[];
  /** Kapan tiap ujian tulis dijawab. */
  ujianDijawabPada: readonly (Date | null)[];
  /**
   * Bagian yang boleh dibaca lewat tautannya (`bagianIzin()`). Bagian di luar
   * izin TIDAK PERNAH sampai, walau isinya sudah lama ada — kalau ikut
   * dihitung, user yang baru diizinkan membaca psikotes dilewati sebagai
   * "sudah menerima semuanya". Tidak disebut = seluruh bagian.
   */
  izin?: readonly BagianHasil[];
  /**
   * Tautan yang SUDAH memakai pembekuan (21 Oktober 2026): berapa hasil psikotes
   * yang sudah beku di tautan itu, dan berapa yang sudah punya angka tapi BELUM.
   * Kalau disebut, PSIKOTES dihitung sampai hanya kalau tidak ada yang belum
   * beku — bukan lagi dari waktu.
   *
   * Sebabnya dua. Hitung ulang norma memajukan `calculatedAt`, jadi hasil yang
   * sudah dibacakan ke user terbaca "belum sampai" pada aturan waktu. Dan aturan
   * waktu menganggap psikotes sudah sampai begitu SATU hasil ada sebelum surat
   * terakhir — CFIT yang selesai sesudahnya tidak pernah terbaca baru, padahal
   * sejak pembekuan ia memang belum terlihat user sampai dikirim.
   */
  psikotesBeku?: { beku: number; belumBeku: number };
}): BagianHasil[] {
  if (!args.lastSentAt) return [];
  const batas = args.lastSentAt.getTime();
  const boleh = (b: BagianHasil) => !args.izin || args.izin.includes(b);
  const sebelum = (daftar: readonly (Date | null)[] | undefined) =>
    (daftar ?? []).some((t) => t !== null && t.getTime() <= batas);
  const psikotesSampai = args.psikotesBeku
    ? args.psikotesBeku.beku > 0 && args.psikotesBeku.belumBeku === 0
    : sebelum(args.hasilDihitungPada);

  const sudah: BagianHasil[] = [];
  if (boleh('PRESCREENING') && sebelum(args.prescreeningDiputuskanPada)) sudah.push('PRESCREENING');
  if (boleh('PSIKOTES') && psikotesSampai) sudah.push('PSIKOTES');
  if (boleh('UJIAN') && sebelum(args.ujianDijawabPada)) sudah.push('UJIAN');
  return sudah;
}

export type KandidatMassal = {
  sessionId: string;
  nama: string;
  positionId: string | null;
  /** Bagian yang ada isinya SEKARANG. Kosong = belum ada yang bisa dikirim. */
  bagian: BagianHasil[];
  /** Per id user: bagian yang sudah pernah sampai ke orang itu. */
  sudahDikirim: Record<string, BagianHasil[]>;
};

export type PeriksaLowongan =
  | { ok: true; positionId: string }
  | { ok: false; alasan: string };

/**
 * Seluruh yang tercentang HARUS satu lowongan.
 *
 * Penerimanya melekat pada **lowongan**, bukan pada kandidat — jadi mencentang
 * orang dari empat lowongan berarti empat daftar penerima yang berbeda, dan
 * tidak ada satu layar pun yang bisa menampilkannya sekaligus dengan jujur.
 *
 * Lebih ketat daripada "Kirim link tes" massal, yang memang membaca paket
 * lowongan masing-masing, dan ketatnya beralasan: yang salah alamat di sana
 * cuma undangan tes; di sini **hasil psikometri seseorang**, dan itu tidak bisa
 * ditarik kembali. Daftar penerimanya harus bisa dibaca sekali pandang sebelum
 * tombolnya ditekan.
 */
export function satuLowonganSaja(
  kandidat: readonly { nama: string; positionId: string | null }[],
): PeriksaLowongan {
  if (kandidat.length === 0) {
    return { ok: false, alasan: 'Belum ada kandidat yang dicentang.' };
  }

  /**
   * Yang belum dipetakan disebut NAMANYA, bukan dihitung. Sejak lowongan hanya
   * lahir di halaman Lowongan (31 Agustus 2026), lamaran tanpa posisi jadi
   * keadaan yang biasa — dan yang membacanya perlu tahu siapa yang harus
   * dibereskan, bukan berapa banyak.
   */
  const tanpaLowongan = kandidat.filter((k) => !k.positionId);
  if (tanpaLowongan.length > 0) {
    return {
      ok: false,
      alasan: `Belum dipetakan ke lowongan mana pun: ${tanpaLowongan
        .map((k) => k.nama)
        .join(', ')}. Petakan dulu lewat Detail kandidat → Edit.`,
    };
  }

  const unik = Array.from(new Set(kandidat.map((k) => k.positionId as string)));
  if (unik.length > 1) {
    return {
      ok: false,
      alasan:
        `Yang tercentang berasal dari ${unik.length} lowongan yang berbeda. ` +
        'Kirim satu lowongan sekali jalan. Saring dulu lewat pilihan Posisi di atas tabel.',
    };
  }

  return { ok: true, positionId: unik[0] };
}

export type BarisKirimMassal = {
  sessionId: string;
  nama: string;
  /** User yang benar-benar perlu dikirimi untuk kandidat ini. */
  userIds: string[];
  /** Per user: bagian yang akan terbaca lewat tautannya. */
  bagian: Record<string, BagianHasil[]>;
};

export type BarisDilewati = { nama: string; alasan: string };

export type RencanaMassal = {
  kirim: BarisKirimMassal[];
  dilewati: BarisDilewati[];
  /** Berapa surat yang benar-benar akan berangkat. */
  jumlahSurat: number;
};

/**
 * Siapa yang dikirimi, siapa yang dilewati — dan kenapa.
 *
 * Dua sebab dilewati, dan keduanya disebutkan APA ADANYA di layar:
 *
 *   belum ada hasilnya          psikotesnya belum selesai dihitung
 *   tidak ada yang baru         seluruh user pilihan sudah menerima semuanya
 *
 * Yang kedua itu inti keputusan "dilewati": dasarnya **bukan** pernah-tidaknya
 * dikirim, melainkan apakah ada yang BARU. Kandidat yang dulu dikirimi hasil
 * psikotesnya lalu ujian tulisnya baru masuk **tetap ikut terkirim** — memang
 * ada yang baru untuk dibaca. Kalau dasarnya "pernah dikirim", orang itu tidak
 * akan pernah menerima hasil ujiannya, dan tidak ada error yang muncul.
 *
 * Dihitung per PASANGAN kandidat × user: satu kandidat bisa dikirimi ke user A
 * yang belum menerima apa-apa, sambil melewati user B yang sudah menerima
 * semuanya.
 */
export function rencanaKirimMassal(
  kandidat: readonly KandidatMassal[],
  userIds: readonly string[],
  /**
   * Per user: pengaturan "Terima hasil"-nya (Tahap H2). User yang tidak
   * disebut dianggap menerima semua bagian — perilaku sebelum pengaturan ini ada.
   */
  terima: Readonly<Record<string, TerimaHasil>> = {},
): RencanaMassal {
  const kirim: BarisKirimMassal[] = [];
  const dilewati: BarisDilewati[] = [];

  for (const k of kandidat) {
    const izin = bolehKirimHasil({
      prescreeningDiputuskan: k.bagian.includes('PRESCREENING'),
      hasilTes: k.bagian.includes('PSIKOTES') ? [{ kode: '', nama: '' }] : [],
      ujianDijawab: k.bagian.includes('UJIAN'),
    });
    if (!izin.boleh) {
      dilewati.push({ nama: k.nama, alasan: izin.alasan });
      continue;
    }

    // Bagian per user = yang tersedia DAN diterimanya. Yang dihitung "baru"
    // hanya di dalam itu: kandidat yang cuma punya hasil psikotes tidak
    // dikirimkan ke user yang hanya menerima tes teknis.
    const bagianUser: Record<string, BagianHasil[]> = {};
    for (const id of userIds) {
      bagianUser[id] = terima[id] ? bagianBawaanUser(terima[id], k.bagian) : [...k.bagian];
    }
    const perlu = userIds.filter(
      (id) => bagianBaru(bagianUser[id], k.sudahDikirim[id] ?? []).length > 0,
    );

    if (perlu.length === 0) {
      const adaYangDiterima = userIds.some((id) => bagianUser[id].length > 0);
      dilewati.push({
        nama: k.nama,
        alasan: adaYangDiterima
          ? 'Sudah pernah dikirim, dan tidak ada hasil baru sejak kiriman terakhir.'
          : 'Hasil yang ada tidak diterima user mana pun yang dipilih. Atur "Terima hasil" di Rincian lowongan.',
      });
      continue;
    }

    const bagian: Record<string, BagianHasil[]> = {};
    for (const id of perlu) bagian[id] = bagianUser[id];
    kirim.push({ sessionId: k.sessionId, nama: k.nama, userIds: perlu, bagian });
  }

  return {
    kirim,
    dilewati,
    jumlahSurat: kirim.reduce((n, b) => n + b.userIds.length, 0),
  };
}

/**
 * T022 (18 November 2026): dua kandidat bernama sama di jendela massal tidak
 * bisa dibedakan. Nama yang kembar diberi pembeda (biasanya email) di dalam
 * kurung; nama yang tidak kembar tidak diubah.
 */
export function bedakanNamaKembar<T extends { nama: string }>(daftar: T[], pembeda: (t: T) => string | null): T[] {
  const hitung = new Map<string, number>();
  for (const t of daftar) hitung.set(t.nama.trim().toLowerCase(), (hitung.get(t.nama.trim().toLowerCase()) ?? 0) + 1);
  return daftar.map((t) => {
    const b = (hitung.get(t.nama.trim().toLowerCase()) ?? 0) > 1 ? pembeda(t) : null;
    return b ? { ...t, nama: `${t.nama} (${b})` } : t;
  });
}
