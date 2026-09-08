/**
 * Nama test yang DILIHAT KANDIDAT — berbeda dari yang dilihat HRD.
 *
 * MURNI — tanpa database, tanpa env. Diuji `npm run cek:profil`.
 *
 * Ditetapkan HRD 4 September 2026:
 *
 *   | Kode            | HRD                     | Kandidat      |
 *   |-----------------|-------------------------|---------------|
 *   | PAPI            | Tes PAPI Kostick        | Tes A         |
 *   | DISC            | Tes DISC                | Tes B         |
 *   | BELBIN          | Tes Belbin Team Roles   | Tes C         |
 *   | KRAEPELIN_KOTAK | Tes Kraepelin           | Tes Kerja A   |
 *   | CFIT            | Tes CFIT                | Tes Kerja B   |
 *
 * ## Kenapa disamarkan
 *
 * Nama aslinya bisa dicari. "Kunci jawaban PAPI Kostick" dan "cara cepat
 * Kraepelin" adalah dua hal yang benar-benar beredar, dan kandidat yang
 * menghafalnya menghasilkan angka yang tidak menggambarkan dirinya — tanpa
 * satu pun tanda bahwa itu terjadi. Yang paling terpengaruh CFIT, karena IQ-nya
 * memang dibuat untuk dibandingkan antar orang.
 *
 * Ini penyamaran, bukan pengamanan: yang benar-benar mengenali tesnya dari
 * bentuk soalnya tetap bisa. Yang dihalangi cuma jalan yang paling mudah, dan
 * itu memang sudah cukup untuk sebagian besar orang.
 *
 * ## Kenapa di kode, bukan di database
 *
 * Ini pemetaan tetap dari KODE test — bukan angka psikometri, bukan pula sesuatu
 * yang disusun HRD lewat layar. Kalau ia kolom di `test_definitions`, mengubah
 * satu nama menuntut migrasi atau importer, dan yang paling mungkin terjadi
 * adalah kolomnya kosong pada satu baris lalu nama aslinya bocor ke layar
 * kandidat tanpa ada yang menyadarinya.
 *
 * `TestDefinition.name` TIDAK diubah. Itu nama yang dipakai HRD di seluruh
 * layarnya, dan menggantinya berarti HRD kehilangan cara menyebut tesnya sendiri.
 *
 * ## Dua kode Kraepelin, satu nama
 *
 * `KRAEPELIN` (bentuk kolom) dan `KRAEPELIN_KOTAK` sama-sama "Tes Kerja A".
 * Keduanya memang bernama sama di layar HRD juga, dan hanya satu yang boleh
 * aktif pada satu waktu.
 */

const NAMA_KANDIDAT: Record<string, string> = {
  PAPI: 'Tes A',
  DISC: 'Tes B',
  BELBIN: 'Tes C',
  KRAEPELIN: 'Tes Kerja A',
  KRAEPELIN_KOTAK: 'Tes Kerja A',
  CFIT: 'Tes Kerja B',
  /**
   * Bank soal CONTOH CFIT, dipakai halaman Simulasi psikotes.
   *
   * Namanya SAMA dengan CFIT yang asli, dan itu memang syaratnya: layar
   * simulasi dipakai merekam video instruksi yang ditonton kandidat, jadi nama
   * yang terbaca di rekaman harus nama yang nanti dilihat kandidat juga. Nama
   * yang berbeda — apalagi yang memuat kata "contoh" — membuat kandidat mencari
   * layar yang tidak pernah ada.
   */
  CFIT_CONTOH: 'Tes Kerja B',
};

/**
 * Nama yang ditampilkan ke kandidat.
 *
 * Kode yang tidak ada di daftar TIDAK jatuh kembali ke nama aslinya — itu
 * justru kebocoran yang hendak dicegah, dan kebocoran seperti itu tidak
 * memunculkan error apa pun. Gantinya nomor urutnya di dalam sesi: "Tes 4".
 * Bukan nama karangan, cuma penunjuk tempat — dan begitu ada test baru
 * ditambahkan, namanya didaftarkan di sini.
 */
export function namaUntukKandidat(kode: string, urutan: number): string {
  return NAMA_KANDIDAT[kode] ?? `Tes ${urutan}`;
}

/** Ada tidaknya nama samaran untuk kode ini. Dipakai layar HRD memperingatkan. */
export function punyaNamaKandidat(kode: string): boolean {
  return kode in NAMA_KANDIDAT;
}

/**
 * Sebutan di layar HRD: nama aslinya, beserta nama yang dilihat kandidat.
 *
 * "Tes Kraepelin (Tes Kerja A)". Keduanya disebut, bukan salah satu: HRD
 * bekerja dengan nama aslinya, tapi pertanyaan kandidat datang memakai nama
 * samarannya — "Tes Kerja A saya bagaimana?" — dan tanpa pemetaan di layar,
 * pertanyaan itu tidak bisa dijawab tanpa membuka kode.
 */
export function sebutanTesHrd(nama: string, kode: string): string {
  const samaran = NAMA_KANDIDAT[kode];
  return samaran ? `${nama} (${samaran})` : nama;
}
