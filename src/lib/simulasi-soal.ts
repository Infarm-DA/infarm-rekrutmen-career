/**
 * Apa yang dilihat HRD di layar SIMULASI — MURNI, tanpa database dan tanpa env.
 *
 * Diuji `npm run cek:simulasi`.
 *
 * ## Yang dijawab berkas ini
 *
 * Simulasi memakai jalur kandidat yang sama persis: sesi sungguhan, attempt
 * sungguhan, layar `/t/[token]` yang sama. Itu memang gunanya — layar tiruan
 * pasti menyimpang dari yang asli suatu hari, dan yang menemukan selisihnya HRD
 * yang terlanjur menerangkan tesnya keliru kepada kandidat.
 *
 * Tapi HRD tidak sedang dinilai. Yang dicarinya *rasanya*, bukan angkanya, dan
 * mengerjakan 90 blok PAPI atau 50 soal CFIT hanya untuk mengetahui bentuk
 * layarnya adalah setengah jam yang tidak menghasilkan satu keterangan pun.
 * Karena itu dua penyimpangan, dan HANYA dua — keduanya ditetapkan HRD
 * 8 September 2026:
 *
 *   1. **DISC, PAPI, dan Belbin dipotong 5 soal** (`BATAS_SOAL_SIMULASI`).
 *   2. **CFIT diganti bank soal CONTOH-nya sendiri** (`CFIT_CONTOH`), yang
 *      tidak punya kunci jawaban sama sekali.
 *
 * ## Kenapa hanya berlaku di sesi bertanda `simulasi`
 *
 * Pemotongan ini TIDAK pernah menyentuh kandidat. Fungsinya menerima `simulasi`
 * sebagai argumen pertama dan mengembalikan daftar apa adanya kalau `false` —
 * bukan karena rapi, melainkan karena kandidat yang mengerjakan 5 dari 90 blok
 * PAPI menghasilkan profil yang tampak sah padahal tidak diturunkan dari
 * tesnya. Tidak ada error yang muncul saat itu terjadi.
 *
 * ## Kraepelin sengaja TIDAK dipotong
 *
 * Ketiga angkanya saling mengikat — 130 soal, 8 menit, pindah tiap 15 detik —
 * dan yang membuat aba-abanya terasa justru berjalan penuh. Memotongnya berarti
 * memperlihatkan tes yang tidak pernah dialami siapa pun, padahal justru
 * Kraepelin yang paling sering ditanyakan kandidat.
 */

/**
 * Berapa soal yang ditampilkan di simulasi untuk tes yang dipotong.
 *
 * Lima: cukup untuk merasakan bentuk soal, cara memilih, dan tombolnya, tapi
 * masih di bawah ambang orang mulai mengerjakannya sungguh-sungguh.
 */
export const BATAS_SOAL_SIMULASI = 5;

/** Kode bank soal contoh CFIT — TIDAK punya kunci jawaban. */
export const KODE_CFIT_CONTOH = 'CFIT_CONTOH';

/**
 * Seluruh kode yang isinya soal CONTOH, bukan soal sungguhan.
 *
 * Dipakai importer tes aslinya untuk MENGHINDARI baris ini saat mencari
 * definisinya. `import:cfit` mencari lewat metode scoring (`CFIT_IQ`), dan bank
 * soal contoh memakai metode yang sama — tanpa pengecualian ini, satu kali
 * import bisa menimpa bank soal contoh dengan 50 soal sungguhan beserta
 * kuncinya, atau sebaliknya. Yang kedua itu yang berbahaya: kandidat
 * mengerjakan soal contoh, dan tidak ada error yang muncul.
 */
export const KODE_CONTOH: string[] = [KODE_CFIT_CONTOH];

/**
 * Tes yang di simulasi DIGANTI bank soal contohnya, bukan dipotong.
 *
 * CFIT satu-satunya, dan sebabnya bukan panjangnya melainkan isinya: soal CFIT
 * yang sungguhan adalah bank soal yang tidak boleh terlihat di luar pengerjaan
 * kandidat, sementara gunanya simulasi ini justru **merekam video instruksi**
 * yang akan ditonton semua kandidat. Merekam layar berisi soal aslinya sama
 * dengan menerbitkan bank soalnya, dan IQ CFIT satu-satunya angka di aplikasi
 * ini yang memang dibuat untuk dibandingkan antar orang.
 */
export const GANTI_DI_SIMULASI: Readonly<Record<string, string>> = {
  CFIT: KODE_CFIT_CONTOH,
};

/**
 * Tes yang soalnya dipotong di simulasi.
 *
 * Ketiganya ipsatif dan soalnya seragam — blok ke-6 tidak memperlihatkan apa
 * pun yang belum terlihat di blok ke-1. Kraepelin dan CFIT sengaja tidak ada di
 * sini; lihat catatan di kepala berkas.
 */
const DIPOTONG: string[] = ['DISC', 'PAPI', 'BELBIN'];

/**
 * Daftar soal yang benar-benar ditampilkan.
 *
 * Mengembalikan daftar yang SAMA (bukan salinan) kalau tidak ada yang dipotong,
 * supaya jalur kandidat tidak membayar apa pun untuk fitur yang bukan miliknya.
 */
export function batasiSoalSimulasi<T>(simulasi: boolean, kode: string, soal: T[]): T[] {
  if (!simulasi) return soal;
  if (!DIPOTONG.includes(kode)) return soal;
  return soal.slice(0, BATAS_SOAL_SIMULASI);
}

/** Kode ini dipotong di simulasi? Dipakai layar untuk mengatakannya lebih dulu. */
export function dipotongDiSimulasi(kode: string): boolean {
  return DIPOTONG.includes(kode);
}

/**
 * Kode yang benar-benar dipakai saat HRD memilih `kode` di halaman simulasi.
 *
 * `CFIT` -> `CFIT_CONTOH`; sisanya apa adanya.
 */
export function kodeUntukSimulasi(kode: string): string {
  return GANTI_DI_SIMULASI[kode] ?? kode;
}
