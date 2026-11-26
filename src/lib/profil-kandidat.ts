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
 * Pilihan pendidikan terakhir, urut dari yang terendah.
 *
 * Daftarnya dari HRD (4 September 2026) dan **tidak ditambah sendiri**. Yang
 * tidak tercantum masuk lewat "Lainnya" beserta keterangannya, dan justru itulah
 * gunanya pilihan terakhir ada.
 *
 * **D4 digabung dengan S1, SMK digabung dengan SMA** — itu memang begitu di
 * daftar HRD, dan bukan penyederhanaan kami. Keduanya setara jenjangnya, dan
 * memisahkannya cuma membuat dua baris yang harus dijumlahkan lagi setiap kali
 * ada yang menghitung pelamar per jenjang.
 *
 * Urutannya dari SD ke S3, bukan sebaliknya. Kebanyakan pelamar Infarm ada di
 * tengah daftar, dan arah mana pun sama jauhnya — yang menentukan cuma
 * kebiasaan membaca jenjang pendidikan dari yang paling rendah.
 *
 * Sengaja bukan kotak isian bebas seperti sebelumnya: "S1", "s1", "Sarjana",
 * dan "Strata 1" akan jadi empat nilai berbeda untuk satu hal yang sama, dan
 * tidak ada error yang muncul saat itu terjadi — yang muncul cuma daftar
 * kandidat yang tidak bisa disaring menurut pendidikannya.
 */
// ============================================================
// DUA FORMULIR DATA DIRI (T043, keputusan pemilik 16 November 2026)
//
// Formulir pertama = /t sebelum psikotes (ProfileForm), formulir kedua = /s
// bersama undangan interview. Namanya dibedakan, dan label isian formulir
// pertama ditulis SATU KALI di sini: ProfileForm menggambarnya dari sini, dan
// penyunting formulir kedua membacanya untuk menyebut isian yang sudah
// ditanyakan — bukan daftar kedua yang diketik tetap.
// ============================================================

export const JUDUL_FORMULIR_SINGKAT = 'Formulir data diri singkat';
export const JUDUL_FORMULIR_LENGKAP = 'Formulir Data Diri Kandidat';
/**
 * Batas mengisi formulir data diri lengkap di halaman kandidat (26 November 2026,
 * keputusan HRD) — bunyinya sama dengan email undangan interview. Link tetap hidup
 * 14 hari; kalimat ini sengaja lebih pendek, tidak pernah lebih panjang.
 */
export const BATAS_FORMULIR_LENGKAP = 'Isi sebelum interview berlangsung.';

export const ISIAN_PROFIL = {
  fullName: 'Nama lengkap',
  email: 'Email',
  phone: 'No. HP / WhatsApp',
  birthDate: 'Tanggal lahir',
  gender: 'Jenis kelamin',
  lastEducation: 'Pendidikan terakhir',
  major: 'Jurusan',
  positionApplied: 'Posisi yang dilamar',
  address: 'Alamat domisili',
} as const;

/**
 * Isian formulir pertama yang TIDAK tampil lagi di formulir kedua sebagai isian
 * baku — jadi perlu disebut ke HRD supaya tidak ditulis ulang sebagai
 * pertanyaan. Nama, email, nomor, dan posisi sudah ditangani isian baku /s.
 */
export function kalimatIsianFormulirPertama(): string {
  const baku = new Set(['fullName', 'email', 'phone', 'positionApplied']);
  const label = Object.entries(ISIAN_PROFIL)
    .filter(([k]) => !baku.has(k))
    .map(([, v]) => v.toLowerCase());
  const daftar = label.length > 1 ? `${label.slice(0, -1).join(', ')}, dan ${label[label.length - 1]}` : label.join('');
  return `Formulir pertama sudah menanyakan ${daftar}.`;
}

export const PENDIDIKAN = [
  { kunci: 'SD', label: 'SD' },
  { kunci: 'SMP', label: 'SMP' },
  { kunci: 'SMA/SMK', label: 'SMA/SMK' },
  { kunci: 'D1', label: 'D1' },
  { kunci: 'D2', label: 'D2' },
  { kunci: 'D3', label: 'D3' },
  { kunci: 'S1/D4', label: 'S1/D4' },
  { kunci: 'S2', label: 'S2' },
  { kunci: 'S3', label: 'S3' },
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
    return 'Tuliskan pendidikan terakhir Anda di kotak di bawahnya.';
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
 * Ke mana "Kirim ulang" di Surat belum terkirim berangkat (hotfix T001,
 * 15 November 2026).
 *
 * Dulu selalu `baris.tujuan` — alamat yang DULU gagal. HRD yang membetulkan
 * alamat lewat "Ubah data" lalu menekan Kirim ulang tetap mengirim ke alamat
 * lama, gagal lagi, dan (untuk undangan tes) mematikan link setiap kali.
 *
 * Aturannya disamakan dengan PENGIRIMAN PERTAMA tiap jenis, supaya kirim
 * ulang tidak punya aturan alamat sendiri. Jenis dibandingkan sebagai teks
 * supaya berkas ini tetap tanpa impor dan bisa diuji `cek:profil`.
 *
 * Yang tidak berubah: surat ke user lowongan & surat internal interview — email
 * user tidak bisa diubah, dan tamu interview dibaca ulang dari jadwalnya.
 *
 * Keterbatasan yang diterima: kalau kandidat sudah mengisi data diri,
 * `Candidate.email` menang (aturan `emailKandidat()`), dan "Ubah data" tidak
 * mengubah kolom itu. Daftar & jendela penegasan memakai fungsi INI juga, jadi
 * alamat yang ditampilkan selalu alamat yang benar-benar dipakai.
 */
/**
 * T002 (17 November 2026): alamat LAIN yang pernah menerima link tes yang
 * SAMA. Link tes adalah kunci: kalau pernah TERKIRIM (diterima server email,
 * bukan gagal) ke alamat lain, alamat itu bisa milik orang lain, dan mengirim
 * link yang sama lagi tidak menariknya kembali. Yang gagal tidak dihitung —
 * linknya tidak pernah keluar.
 */
export function alamatLainTerkirim(
  kiriman: readonly { tujuan: string | null | undefined; terkirim: boolean }[],
  tujuan: string,
): string[] {
  const kini = tujuan.trim().toLowerCase();
  const hasil: string[] = [];
  for (const k of kiriman) {
    const a = k.tujuan?.trim().toLowerCase();
    if (!k.terkirim || !a || a === kini || hasil.includes(a)) continue;
    hasil.push(a);
  }
  return hasil;
}

export function tujuanKirimUlang(baris: {
  jenis: string;
  tujuan: string;
  testSession: SesiUntukEmail | null;
  application: { applicantEmail: string; testSession: SesiUntukEmail | null } | null;
}): string {
  const lamaran = baris.application;
  const dariSesi = (s: SesiUntukEmail | null | undefined) => (s ? emailKandidat(s) : null);
  let ke: string | null = null;
  switch (baris.jenis) {
    case 'UNDANGAN_TEST':
    case 'PENOLAKAN_TEST':
    case 'JADWAL_INTERVIEW':
      ke = dariSesi(baris.testSession) ?? lamaran?.applicantEmail?.trim() ?? null;
      break;
    case 'PENOLAKAN_SCREENING':
      ke = dariSesi(lamaran?.testSession) ?? lamaran?.applicantEmail?.trim() ?? null;
      break;
    case 'TAUTAN_SCREENING':
      ke = lamaran?.applicantEmail?.trim() ?? null;
      break;
  }
  return ke || baris.tujuan;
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

// ============================================================
// TANGGAL LAHIR — umur 15–70 (V1, keputusan pemilik 20 November 2026)
// ============================================================

export const UMUR_MIN = 15;
export const UMUR_MAKS = 70;
export const PESAN_TAHUN_LAHIR = 'Periksa tahun lahir Anda.';

/**
 * Umur WAJAR pelamar: 15–70 tahun pada hari ini (WIB). Di luar itu hampir pasti
 * salah ketik tahun (2026 alih-alih 1996, atau 1906) — dan tanggal lahir yang
 * keliru ikut tercetak di data diri yang dibaca pewawancara. `sekarang`
 * diterima sebagai argumen supaya fungsinya murni.
 */
export function tanggalLahirSah(isian: string, sekarang: Date): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isian);
  if (!m) return false;
  const [t, b, h] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const lahir = new Date(Date.UTC(t, b - 1, h));
  if (lahir.getUTCFullYear() !== t || lahir.getUTCMonth() !== b - 1 || lahir.getUTCDate() !== h) return false;
  // Hari ini menurut WIB, bukan jam mesin (Vercel UTC).
  const wib = new Date(sekarang.getTime() + 7 * 3600_000);
  const [ht, hb, hh] = [wib.getUTCFullYear(), wib.getUTCMonth() + 1, wib.getUTCDate()];
  const umur = ht - t - (hb < b || (hb === b && hh < h) ? 1 : 0);
  return umur >= UMUR_MIN && umur <= UMUR_MAKS;
}
