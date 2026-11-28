/**
 * Rincian lowongan: jenjang jabatan, masa buka, dan paket tes.
 *
 * Seluruh isi berkas ini MURNI — tanpa database, tanpa env, tanpa jam sistem
 * yang dibaca diam-diam (waktu sekarang selalu diterima sebagai argumen).
 * Alasannya sama dengan `tahap.ts`: aturan tanggal yang salah tidak memunculkan
 * error apa pun, hanya lamaran yang tertolak atau lolos pada hari yang keliru.
 * Kemurnian itulah yang membuat `npm run cek:lowongan` bisa mengujinya.
 */

import { bacaRupiah, tulisRupiah } from './screening';

// ============================================================
// JENJANG JABATAN
// ============================================================

/**
 * Usulan jenjang jabatan, urut sesuai penyebutan HRD.
 *
 * Sengaja BUKAN enum Postgres dan bukan daftar tertutup. HRD menyebutnya
 * "Staff/SPV/Koordinator/Manajer/Direksi, dll" — kata terakhir itu yang
 * menentukan: daftarnya belum lengkap, dan menutupnya sekarang berarti setiap
 * jenjang baru menuntut migrasi database sebelum satu lowongan pun bisa dibuat.
 *
 * Yang dijaga hanya ejaannya, lewat `rapikanJabatan()`.
 */
export const JENJANG_JABATAN = [
  'Staff',
  'SPV',
  'Koordinator',
  'Manajer',
  'Direksi',
  // Ditambahkan 29 Agustus 2026, dan sengaja di EKOR daftar — bukan disisipkan
  // menurut tingkatan. Kelima yang di atas adalah tingkatan jabatan yang
  // berurutan; kedua ini bentuk hubungan kerjanya, dan tidak ada tempat yang
  // benar untuknya di antara Staff dan Direksi. Menyisipkannya di tengah
  // membuat urutan daftar berhenti berarti apa pun.
  'Freelance',
  'Internship / Magang',
] as const;

/**
 * Rapikan ketikan jenjang jabatan.
 *
 * Kalau ejaannya cocok dengan salah satu usulan (mengabaikan besar-kecil huruf
 * dan spasi berlebih), yang disimpan adalah ejaan bakunya — supaya "spv", "SPV",
 * dan "Spv" tidak jadi tiga jenjang berbeda di daftar pilihan. Ketikan di luar
 * daftar diterima apa adanya, hanya spasinya dirapikan.
 */
/**
 * Kata lain untuk jenjang yang sama.
 *
 * Ada karena satu jenjang bisa punya dua sebutan yang sama-sama wajar, dan
 * keduanya PASTI diketik: "Internship / Magang" tidak akan pernah diketik utuh
 * oleh orang yang buru-buru — yang diketik "magang" atau "internship". Tanpa
 * daftar ini keduanya jadi jenjang baru, dan daftar pilihan di form screening
 * berisi tiga baris untuk satu hal yang sama.
 *
 * Sengaja SEMPIT: hanya untuk jenjang yang namanya memang memuat dua kata
 * bersinonim. Ini bukan tempat menebak-nebak — "Asisten Manajer" tetap diterima
 * apa adanya, karena tidak ada yang bisa memastikan itu maksudnya "Manajer".
 */
const PADANAN: Record<string, (typeof JENJANG_JABATAN)[number]> = {
  internship: 'Internship / Magang',
  magang: 'Internship / Magang',
};

export function rapikanJabatan(nilai: string | null | undefined): string | null {
  const bersih = (nilai ?? '').trim().replace(/\s+/g, ' ');
  if (!bersih) return null;

  const kunci = bersih.toLowerCase();
  const baku = JENJANG_JABATAN.find((j) => j.toLowerCase() === kunci);
  return baku ?? PADANAN[kunci] ?? bersih;
}

// ============================================================
// MASA BUKA LOWONGAN
// ============================================================

/**
 * Tanggal versi Waktu Indonesia Barat, bentuk `YYYY-MM-DD`.
 *
 * Perbandingan tanggal TIDAK boleh memakai jam UTC apa adanya. Aplikasi berjalan
 * di Vercel yang jamnya UTC, sedangkan HRD dan kandidat hidup di UTC+7 — lowongan
 * yang ditutup "20 Agustus" akan berhenti menerima lamaran pukul 07.00 pagi
 * tanggal 20 kalau jam UTC yang dipakai. Tidak ada error, hanya lamaran yang
 * hilang selama tujuh jam.
 */
// ============================================================
// NAMA LOWONGAN — DIHITUNG, bukan diketik (31 Agustus 2026)
// ============================================================

/**
 * Nama lowongan disusun dari jenjang + posisi.
 *
 * Sebelum ini `name` adalah kotak isian tersendiri di formulir "Buka lowongan
 * baru", berdampingan dengan jenjang dan posisi. Tiga kotak untuk dua keterangan
 * berarti nama bisa berbunyi "Staff IT" sementara pecahannya "Staff" + "IT
 * Support" — dan tidak ada satu pun layar yang bisa memberi tahu mana yang
 * benar. Keputusan HRD: namanya memang jenjang + posisi, jadi kotak ketiganya
 * dibuang dan namanya dihitung.
 *
 * **Kolomnya TETAP tersimpan di database, dan itu bukan kelalaian.** `name`
 * adalah kunci yang dicocokkan dengan ketikan posisi di subjek email lamaran
 * (lewat `slugPosisi()`); kalau kolomnya ikut dibuang, tidak ada lagi yang bisa
 * dicocokkan dan seluruh lamaran email berhenti terpetakan. Yang berubah cuma
 * asalnya: berhenti diketik, mulai dihitung.
 *
 * Mengembalikan `null` kalau salah satu bagiannya belum ada — pemanggilnya
 * mempertahankan nama yang sudah tersimpan. Nama separuh ("Staff" saja) lebih
 * buruk daripada nama lama yang utuh: ia terbaca seperti nama sungguhan, dan
 * ikut jadi kunci pencocokan email.
 */
export function namaLowongan(
  jabatan: string | null | undefined,
  posisi: string | null | undefined,
): string | null {
  const j = ringkasJenjang(jabatan);
  const p = (posisi ?? '').trim().replace(/\s+/g, ' ');
  if (!j || !p) return null;
  return `${j} ${p}`;
}

/**
 * Bagian jenjang yang dipakai di dalam nama.
 *
 * Diambil sebelum garis miring: `JENJANG_JABATAN` memuat "Internship / Magang",
 * dua kata untuk satu hal yang sama, dan menyalinnya apa adanya menghasilkan
 * "Internship / Magang Data Analyst" — nama yang tidak akan ditulis siapa pun di
 * iklan lowongan, lalu tidak pernah cocok dengan subjek email mana pun.
 *
 * Yang diambil bagian PERTAMA, bukan yang terpanjang atau yang paling umum:
 * aturan yang bisa ditebak lebih berguna daripada aturan yang paling pas, karena
 * yang menyusun iklannya harus bisa menebak namanya tanpa membuka kode.
 */
function ringkasJenjang(jabatan: string | null | undefined): string {
  return (jabatan ?? '')
    .split('/')[0]
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Sebutan posisi satu lamaran, untuk kolom di tabel dan naskah surat.
 *
 * **Yang ditampilkan adalah PEMETAAN HRD**, bukan ketikan pelamarnya — keputusan
 * HRD 31 Agustus 2026. Ketikan di subjek email cuma ejaan yang kebetulan dipakai
 * orangnya; yang menentukan tes, naskah, dan ujian adalah lowongan yang dipilih
 * orang.
 *
 * Ketikan itu tetap punya tempat, tapi hanya selama **belum** ada pemetaan —
 * dan di sana ia ditandai `dipetakan: false`, supaya layar bisa membedakannya.
 * Kalau tidak dibedakan, kolom itu kadang berisi keputusan orang dan kadang
 * berisi tulisan pelamar, tanpa cara membedakan keduanya.
 *
 * SATU fungsi, dipakai tabel, jendela tinjauan, dan naskah surat. Empat
 * penyusunan sendiri pasti menyimpang, dan penyimpangannya muncul sebagai
 * kandidat yang di tabel tertulis "Internship Data Analyst" sementara surat
 * undangannya menyebut "Data Analyst" — lalu orangnya bertanya mana yang benar.
 */
export type LowonganUntukSebutan = {
  name: string;
  jabatan: string | null;
  posisi: string | null;
};

/**
 * Satu baris lowongan jadi tulisan yang dibaca orang.
 *
 * Dipakai daftar pilihan di layar — di sana barisnya SELALU terpetakan, jadi
 * tidak perlu membedakan "belum dipetakan" seperti `sebutanPosisi()`.
 *
 * Ini yang membuat pemilih posisi cukup SATU dropdown: namanya sudah menyebut
 * jenjang dan posisinya sekaligus ("Internship Data Analyst"), jadi kotak
 * penyaring jenjang di sebelahnya cuma menambah satu ketukan tanpa menambah satu
 * keterangan pun. Urutan menurut tulisan ini juga mengelompok sendiri menurut
 * jenjang, karena jenjangnya ada di depan.
 *
 * Lowongan lama yang belum dirinci jatuh ke namanya sendiri — menampilkannya
 * sebagai "(belum dirinci)" berarti menghilangkan satu-satunya keterangan yang
 * dipunyainya.
 */
export function sebutanLowongan(l: LowonganUntukSebutan): string {
  return namaLowongan(l.jabatan, l.posisi) ?? l.name;
}

export function sebutanPosisi(
  lowongan: LowonganUntukSebutan | null,
  ketikan: string | null | undefined,
): { teks: string | null; dipetakan: boolean } {
  if (lowongan) {
    // Lowongan lama boleh saja belum dirinci jenjang & posisinya; namanya yang
    // tersimpan tetap sebutan yang sah, dan menggantinya dengan "—" berarti
    // menghilangkan keterangan yang sudah ada.
    return { teks: namaLowongan(lowongan.jabatan, lowongan.posisi) ?? lowongan.name, dipetakan: true };
  }
  const teks = (ketikan ?? '').trim().replace(/\s+/g, ' ');
  return { teks: teks || null, dipetakan: false };
}

export function tanggalWib(waktu: Date): string {
  return new Date(waktu.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export type StatusLowongan =
  /** Ditutup manual oleh HRD. Menang atas tanggal apa pun. */
  | 'DITUTUP'
  /** Tanggal bukanya belum tiba. */
  | 'BELUM_BUKA'
  /** Sedang menerima lamaran. */
  | 'BUKA'
  /** Tanggal tutupnya sudah lewat, tapi barisnya belum ditutup HRD. */
  | 'LEWAT_TANGGAL';

export const LABEL_STATUS_LOWONGAN: Record<StatusLowongan, string> = {
  DITUTUP: 'Ditutup',
  BELUM_BUKA: 'Belum dibuka',
  BUKA: 'Dibuka',
  LEWAT_TANGGAL: 'Lewat tanggal tutup',
};

export type MasaLowongan = {
  aktif: boolean;
  openAt: Date | null;
  closeAt: Date | null;
};

/**
 * Keadaan satu lowongan pada saat tertentu.
 *
 * Urutan pemeriksaannya penting: saklar manual HRD diperiksa lebih dulu daripada
 * tanggal. Lowongan yang sengaja ditutup lebih awal tidak boleh tampak "dibuka"
 * hanya karena tanggal tutupnya masih minggu depan.
 *
 * Lowongan tanpa tanggal sama sekali dianggap BUKA. Itu keadaan seluruh baris
 * lama, dan menganggapnya tertutup akan menandai semua lamaran yang masuk
 * sebagai lamaran di luar masa — persis kebalikan dari yang dimaksudkan.
 */
export function statusLowongan(lowongan: MasaLowongan, sekarang: Date): StatusLowongan {
  if (!lowongan.aktif) return 'DITUTUP';

  const hariIni = tanggalWib(sekarang);

  if (lowongan.openAt && tanggalWib(lowongan.openAt) > hariIni) return 'BELUM_BUKA';
  // Tanggal tutup termasuk hari itu sendiri: lowongan yang ditutup 20 Agustus
  // masih menerima lamaran sepanjang tanggal 20.
  if (lowongan.closeAt && tanggalWib(lowongan.closeAt) < hariIni) return 'LEWAT_TANGGAL';

  return 'BUKA';
}

/**
 * Lencana yang menempel pada baris KANDIDAT yang lowongannya sudah tidak
 * menerima orang (keputusan HRD 21 Oktober 2026).
 *
 * Prosesnya tetap jalan — menutup lowongan tidak memutus siapa pun — tapi yang
 * menjadwalkan interview atau mengirim penawaran perlu membacanya. Dua keadaan
 * dibedakan: "ditutup" adalah keputusan HRD (netral), "lewat tanggal tutup"
 * adalah keadaan yang belum diputuskan siapa pun (amber). `BELUM_BUKA` tidak
 * ditandai: kandidatnya memang belum seharusnya ada, dan itu urusan lain.
 */
export function tandaLowonganTutup(
  status: StatusLowongan,
): { teks: string; nada: 'netral' | 'amber' } | null {
  if (status === 'DITUTUP') return { teks: 'lowongan ditutup', nada: 'netral' };
  if (status === 'LEWAT_TANGGAL') return { teks: 'lewat tanggal tutup', nada: 'amber' };
  return null;
}

/**
 * Penolakan untuk link psikotes yang paketnya memuat tes yang SEDANG DIMATIKAN
 * — null kalau tidak ada (H7b, 21 Oktober 2026; temuan P3).
 *
 * Dulu tes mati DIBUANG diam-diam dari paket, dan linknya terbit tanpa tes itu:
 * kandidat mengerjakan dua tes padahal lowongannya meminta tiga, tanpa satu pun
 * layar yang menyebutnya — sementara Rincian lowongan sudah lama berbunyi
 * "pembuatan link akan menolaknya". Sekarang kalimat itu benar: SATU aturan,
 * dipakai pembuatan link, Input lamaran, jendela kirim, dan Ubah tes (aksi `SESUAIKAN_TES`).
 *
 * Paket KOSONG bukan urusan fungsi ini — itu penolakan tersendiri di
 * pemanggilnya (lowongan tanpa paket tes).
 */
export function tolakTesMati(
  namaLowongan: string,
  paket: readonly { nama: string; aktif: boolean }[],
): string | null {
  const mati = paket.filter((t) => !t.aktif).map((t) => t.nama);
  if (mati.length === 0) return null;
  return (
    `Paket tes lowongan ${namaLowongan} memuat tes yang sedang dimatikan: ${mati.join(', ')}. ` +
    'Link tidak diterbitkan — nyalakan tesnya di Psikotes → Tes, atau keluarkan dari paket di Rincian lowongan.'
  );
}

/** Hanya lowongan yang benar-benar dibuka yang boleh menerima lamaran baru. */
export function menerimaLamaran(status: StatusLowongan): boolean {
  return status === 'BUKA';
}

/**
 * Periksa kewajaran rentang tanggal sebelum disimpan.
 *
 * Mengembalikan pesan untuk dibaca HRD di layar, atau null kalau tidak ada
 * masalah. Rentang terbalik ditolak karena akibatnya diam: lowongan yang tutup
 * sebelum dibuka tidak pernah menerima satu lamaran pun, dan tidak ada layar
 * yang memberitahukannya.
 */
export function periksaRentang(openAt: Date | null, closeAt: Date | null): string | null {
  if (openAt && closeAt && tanggalWib(closeAt) < tanggalWib(openAt)) {
    return 'Tanggal tutup lebih awal daripada tanggal buka.';
  }
  return null;
}

// ============================================================
// PAKET TES
// ============================================================

export type ButirPaket = {
  testCode: string;
  sequence: number;
};

/**
 * Rapikan daftar kode tes jadi paket yang tersimpan.
 *
 * Dua hal yang dibereskan di sini, dan keduanya pernah jadi sumber salah pilih:
 * kode ganda (tes yang sama dikerjakan dua kali) dan nomor urut berlubang
 * (1, 3, 7) yang muncul setelah satu tes dikeluarkan dari paket. Urutan yang
 * dikirim layar dipertahankan; nomornya yang ditulis ulang rapat dari 1.
 */
export function susunPaket(kodeUrut: string[]): ButirPaket[] {
  const terpakai = new Set<string>();
  const paket: ButirPaket[] = [];

  for (const kode of kodeUrut) {
    const bersih = kode.trim();
    if (!bersih || terpakai.has(bersih)) continue;
    terpakai.add(bersih);
    paket.push({ testCode: bersih, sequence: paket.length + 1 });
  }

  return paket;
}

/**
 * Nilai saringan "belum dipetakan" pada filter posisi Progress rekrutmen
 * (`?posisi=belum-dipetakan`) — lamaran yang `positionId`-nya kosong.
 *
 * Satu tempat untuk server (`page.tsx`) dan layar (`LamaranList.tsx`): kalau
 * masing-masing menulis nilainya sendiri, suatu hari pilihan di layar
 * mengirim bunyi yang tidak dikenali server, dan saringannya diam-diam lepas.
 * Bukan cuid, jadi tidak mungkin bertabrakan dengan id lowongan mana pun.
 */
export const POSISI_BELUM_DIPETAKAN = 'belum-dipetakan';

// ============================================================
// ANGGARAN GAJI (Tahap H2, 23 Oktober 2026) — HANYA HRD
// ============================================================

/**
 * Batas atas anggaran per bulan. Lebih rendah dari `BATAS_RUPIAH` karena
 * kolomnya `INTEGER` Postgres (paling besar ±2,1 miliar) — angka yang lolos
 * pemeriksaan lalu ditolak database muncul sebagai "gagal menyimpan" tanpa
 * keterangan apa pun.
 */
export const BATAS_ANGGARAN = 1_000_000_000;

export type HasilAnggaran =
  | { ok: true; min: number | null; max: number | null }
  | { ok: false; alasan: string };

/**
 * Membaca dua kotak anggaran (min, maks) yang diketik HRD.
 *
 * Boleh kosong keduanya, boleh salah satu saja — "paling banyak 5 juta" adalah
 * anggaran yang sah. Angka dibaca `bacaRupiah()`, pembaca yang sama dengan
 * jawaban gaji kandidat, bukan aturan kedua. Min yang lebih besar dari maks
 * DITOLAK, bukan ditukar diam-diam: yang keliru mengisi tidak akan pernah tahu
 * angkanya berubah.
 */
export function bacaAnggaran(min: string, max: string): HasilAnggaran {
  const baca = (teks: string, sebutan: string): number | null | string => {
    if (teks.trim() === '') return null;
    const n = bacaRupiah(teks);
    if (n === null) return `Anggaran ${sebutan} tidak terbaca. Tulis angka bulat, mis. 3.500.000.`;
    if (n > BATAS_ANGGARAN) return `Anggaran ${sebutan} terlalu besar — periksa jumlah nolnya.`;
    return n;
  };
  const a = baca(min, 'minimum');
  if (typeof a === 'string') return { ok: false, alasan: a };
  const b = baca(max, 'maksimum');
  if (typeof b === 'string') return { ok: false, alasan: b };
  if (a !== null && b !== null && a > b) {
    return { ok: false, alasan: 'Anggaran minimum lebih besar dari maksimum.' };
  }
  return { ok: true, min: a, max: b };
}

/**
 * Sebutan ringkas anggaran di kartu lowongan: "Rp3–3,5 jt", "≥ Rp3 jt",
 * "≤ Rp5 jt", atau null kalau tidak diisi.
 */
export function sebutanAnggaran(min: number | null, max: number | null): string | null {
  const jt = (n: number) => {
    // Hanya kalau bisa ditulis tanpa membulatkan (kelipatan 100 ribu): sebutan
    // "Rp3,4 jt" untuk 3.450.000 adalah angka yang tidak pernah diketik siapa pun.
    if (n % 100_000 === 0) {
      const v = n / 1_000_000;
      return v.toLocaleString('id-ID', { maximumFractionDigits: 1 });
    }
    return null;
  };
  const tulis = (n: number) => {
    const j = jt(n);
    return j !== null ? `Rp${j} jt` : tulisRupiah(n);
  };
  if (min !== null && max !== null) {
    const a = jt(min);
    const b = jt(max);
    if (a !== null && b !== null) return min === max ? `Rp${a} jt` : `Rp${a}–${b} jt`;
    return `${tulisRupiah(min)} – ${tulisRupiah(max)}`;
  }
  if (min !== null) return `≥ ${tulis(min)}`;
  if (max !== null) return `≤ ${tulis(max)}`;
  return null;
}
