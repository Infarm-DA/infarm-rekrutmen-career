/**
 * Formulir data diri kandidat, dan KE MANA kabar rekrutmen dikirim.
 *
 * MURNI — tanpa database, tanpa env. Diuji `npm run cek:profil`.
 *
 * Dua urusan dalam satu berkas karena keduanya bertemu di satu layar: formulir
 * data diri adalah **satu-satunya tempat kandidat bisa membetulkan alamat email
 * dan nomor WhatsApp-nya**, dan janji "perubahan ini menentukan ke mana kabar
 * berikutnya dikirim" hanya benar kalau yang mengirim memang membaca dari sana.
 * Kalau aturannya ditulis di dua tempat, salah satunya akan menyimpang — dan
 * yang menyimpang di sini tidak memunculkan error: suratnya cuma berangkat ke
 * alamat yang sudah dibetulkan orangnya, lalu tidak ada yang tahu kenapa dia
 * tidak pernah membalas.
 */

/**
 * Pilihan pendidikan terakhir, urut dari yang tertinggi.
 *
 * Daftarnya dari HRD (4 September 2026) dan **tidak ditambah sendiri**. Tidak
 * ada S3 dan tidak ada D4 di sana; yang tidak tercantum masuk lewat "Lainnya"
 * beserta keterangannya, dan justru itulah gunanya pilihan terakhir ada.
 *
 * Sengaja bukan kotak isian bebas seperti sebelumnya: "S1", "s1", "Sarjana",
 * dan "Strata 1" akan jadi empat nilai berbeda untuk satu hal yang sama, dan
 * tidak ada error yang muncul saat itu terjadi — yang muncul cuma daftar
 * kandidat yang tidak bisa disaring menurut pendidikannya.
 */
export const PENDIDIKAN = [
  { kunci: 'S2', label: 'S2' },
  { kunci: 'S1', label: 'S1' },
  { kunci: 'D3', label: 'D3' },
  { kunci: 'D2', label: 'D2' },
  { kunci: 'D1', label: 'D1' },
  { kunci: 'SMA', label: 'SMA' },
  { kunci: 'LAINNYA', label: 'Lainnya' },
] as const;

export type PendidikanKunci = (typeof PENDIDIKAN)[number]['kunci'];

export const KUNCI_PENDIDIKAN = PENDIDIKAN.map((p) => p.kunci) as readonly PendidikanKunci[];

/** "Lainnya" tanpa keterangan tidak lebih berguna daripada tidak diisi. */
export function perluKeteranganPendidikan(kunci: string): boolean {
  return kunci === 'LAINNYA';
}

/**
 * Apa yang benar-benar disimpan di `Candidate.lastEducation`.
 *
 * Yang tersimpan **teksnya**, bukan kuncinya — kolomnya sudah berisi teks bebas
 * dari kandidat lama, dan menyimpan "LAINNYA" di sebelah "S1" membuat kolom itu
 * berisi dua jenis nilai yang tidak bisa dibedakan tanpa membaca kolom lain.
 *
 * Kosong dikembalikan sebagai `null`, bukan string kosong: pendidikan memang
 * boleh tidak diisi, dan string kosong terbaca sebagai "sudah diisi, isinya
 * kosong".
 */
export function bacaPendidikan(kunci: string, lainnya: string): string | null {
  const isi = lainnya.trim();
  if (kunci === '') return null;
  if (kunci === 'LAINNYA') return isi === '' ? null : isi;
  return KUNCI_PENDIDIKAN.includes(kunci as PendidikanKunci) ? kunci : null;
}

/**
 * Apa yang salah dengan isian pendidikan. `null` kalau tidak ada.
 *
 * Dipakai layar DAN server. Yang di layar menunjukkan masalahnya sebelum tombol
 * ditekan; yang di server yang benar-benar menjaga — panggilan langsung ke API
 * tidak melewati tombol mana pun.
 */
export function periksaPendidikan(kunci: string, lainnya: string): string | null {
  if (kunci === '') return null; // boleh tidak diisi
  if (!KUNCI_PENDIDIKAN.includes(kunci as PendidikanKunci)) {
    return 'Pendidikan terakhir tidak dikenali.';
  }
  if (perluKeteranganPendidikan(kunci) && lainnya.trim().length < 2) {
    return 'Tuliskan pendidikan terakhir Anda pada kotak di sebelahnya.';
  }
  return null;
}

/**
 * Sesi kandidat, sebatas yang dibutuhkan untuk menentukan tujuan kabar.
 *
 * DIPECAH DUA dengan sengaja: email dan nomor tidak berasal dari kolom yang
 * sama, dan menyatukannya memaksa setiap pemanggil yang cuma mau mengirim surat
 * ikut memuat daftar lamaran — join yang dibayar tanpa satu pun kegunaan.
 *
 * Bentuknya seminimal mungkin supaya fungsi di bawah tetap murni dan bisa diuji
 * tanpa database.
 */
export type SesiUntukEmail = {
  /** Alamat yang dipakai HRD saat mengundang. Jejak kejadian, bukan tujuan terkini. */
  invitedEmail: string | null;
  /** Terisi setelah kandidat mengisi formulir data diri. */
  candidate: { email: string | null } | null;
};

export type SesiUntukNomor = {
  candidate: { phone: string | null } | null;
  /** Lamaran yang menerbitkan sesi ini. Nomornya diisi HRD saat menandai lolos CV. */
  applications: { phone: string | null }[];
};

/**
 * KE MANA surat berikutnya dikirim.
 *
 * **Yang dikatakan kandidat menang atas yang diketik HRD**, dan itu inti
 * perubahan 4 September 2026. Sebelumnya `invitedEmail` selalu menang, jadi
 * kandidat yang membetulkan alamatnya di formulir data diri tetap tidak pernah
 * menerima surat berikutnya — dan tidak ada satu layar pun yang menyebutkan
 * kenapa. Lebih buruk lagi, layar HRD sudah menampilkan alamat kandidat sebagai
 * "Email", jadi yang terbaca di layar berbeda dari yang benar-benar dikirimi.
 *
 * `invitedEmail` TIDAK ditimpa saat kandidat membetulkannya. Ia mencatat ke mana
 * undangan tes dulu dikirim — kejadian sungguhan, dan pertanyaan "kok dia tidak
 * pernah menerima linknya" cuma bisa dijawab kalau alamat itu masih ada.
 */
export function emailKandidat(sesi: SesiUntukEmail): string | null {
  const dariKandidat = sesi.candidate?.email?.trim();
  if (dariKandidat) return dariKandidat;
  return sesi.invitedEmail?.trim() || null;
}

/**
 * Nomor WhatsApp yang dipakai menghubungi orangnya.
 *
 * Urutannya sama: yang dibetulkan kandidat menang atas yang diketik HRD saat
 * menandai lolos CV. Aplikasi tidak pernah mengirim WhatsApp sendiri — yang
 * dihasilkan cuma nomor dan naskahnya — tapi nomor yang salah tetap berarti
 * pesan yang berangkat ke orang lain, dan di WhatsApp tidak ada satu pun catatan
 * pengiriman yang bisa memberi tahu bahwa itu terjadi.
 */
export function nomorKandidat(sesi: SesiUntukNomor): string | null {
  const dariKandidat = sesi.candidate?.phone?.trim();
  if (dariKandidat) return dariKandidat;
  for (const lamaran of sesi.applications) {
    const nomor = lamaran.phone?.trim();
    if (nomor) return nomor;
  }
  return null;
}
