import { AttemptStatus, SessionStatus } from '@prisma/client';
// Dari modul DAUN, bukan dari `candidate-session.ts`: berkas ini ikut dipakai
// jendela di halaman Progress rekrutmen yang `'use client'`, dan lewat sana
// `candidate-session` menyeret `node:crypto` ke bundel browser.
import { isAttemptFinished } from './attempt-status';
import { sesiSelesai } from './alur-gabung';

/**
 * Aturan membuka kembali sesi tes yang sudah kedaluwarsa.
 *
 * MURNI — tanpa database, tanpa env, tanpa jam sistem yang dibaca sendiri.
 * Itulah yang membuat `npm run cek:sesi` bisa mengujinya, prinsip yang sama
 * dengan `tahap.ts` dan engine scoring.
 *
 * Kenapa fitur ini ada, dan kenapa bentuknya begini: link kandidat TIDAK
 * diturunkan dari isi database — yang tersimpan hanya `tokenId` dan SHA-256 dari
 * tanda tangannya. Itu sebabnya link tidak bisa ditampilkan ulang. Tapi justru
 * karena itu pula link lama **tetap sah selama barisnya masih ada**: yang
 * membuat sesi mati hanyalah perbandingan `expiresAt` dengan jam sekarang,
 * beserta status `EXPIRED` yang ditulis `resolveCandidateSession()` saat
 * menemukannya. Memajukan masa berlaku dan mengembalikan statusnya membuat
 * tautan yang sudah dipegang kandidat hidup lagi — tanpa satu pun surat baru,
 * dan tanpa kandidat perlu menebak link mana yang dipakai.
 *
 * YANG DIBUKA KEMBALI HANYA TES YANG BELUM DIKERJAKAN, dan batas itu tidak bisa
 * dilonggarkan. Alasannya psikometri, bukan teknis: IQ CFIT memang dibuat untuk
 * dibandingkan antar orang, dan seluruh skala Kraepelin 1–7 diturunkan dari
 * pengerjaan 8 menit. Membuka kembali tes yang sudah dikirim berarti memberi
 * satu orang waktu tambahan pada angka yang disandingkan dengan orang lain —
 * dan tidak ada error yang muncul saat itu terjadi, hanya angka yang tidak lagi
 * berarti apa yang dikira orang.
 *
 * Kalau HRD memang ingin seseorang mengerjakan ulang satu tes dari awal, yang
 * benar adalah SESI BARU. Hasil lamanya tetap tersimpan dan tetap bisa dibaca,
 * karena hasil yang hilang saat diulang menghapus jejak bahwa pengulangan itu
 * pernah terjadi.
 */

/** Sejauh mana masa berlaku boleh dimajukan sekali tekan. Sama dengan `EXTEND`. */
export const MAKS_HARI_BUKA = 90;

export type PengerjaanUntukBuka = {
  /** Nama test yang dibaca HRD, mis. "Tes Kraepelin". */
  nama: string;
  status: AttemptStatus;
};

export type SesiUntukBuka = {
  status: SessionStatus;
  pengerjaan: PengerjaanUntukBuka[];
};

export type HasilPeriksaBuka =
  | {
      bisa: true;
      /** Test yang jadi bisa dikerjakan lagi begitu masa berlakunya dimajukan. */
      akanTerbuka: string[];
      /** Test yang TETAP tertutup — sudah dikirim, atau waktunya sudah habis. */
      tetapTertutup: string[];
    }
  | {
      bisa: false;
      /** Kalimat yang langsung bisa dibaca HRD di layar, bukan kode error. */
      pesan: string;
    };

/**
 * Boleh atau tidak, dan apa akibatnya.
 *
 * Dipakai layar DAN server. Kalau layar memakai aturannya sendiri, keduanya
 * pasti menyimpang, dan penyimpangannya muncul sebagai "tombolnya ada kok
 * ditolak" dari orang yang tidak bisa memperbaiki apa pun.
 */
export function periksaBukaKembali(sesi: SesiUntukBuka): HasilPeriksaBuka {
  if (sesi.status === SessionStatus.CANCELLED) {
    return {
      bisa: false,
      pesan:
        'Sesi ini dibatalkan, bukan kedaluwarsa. Tekan “Aktifkan kembali” di halaman sesinya dulu.',
    };
  }

  if (sesi.pengerjaan.length === 0) {
    return {
      bisa: false,
      pesan: 'Sesi ini tidak punya satu test pun, jadi tidak ada yang bisa dibuka kembali.',
    };
  }

  const terbuka = sesi.pengerjaan.filter((p) => !isAttemptFinished(p.status));
  const tertutup = sesi.pengerjaan.filter((p) => isAttemptFinished(p.status));

  if (terbuka.length === 0) {
    return {
      bisa: false,
      pesan:
        'Semua tes di sesi ini sudah selesai atau habis waktunya, jadi tidak bisa dibuka kembali. ' +
        'Mengulang tes butuh sesi baru, hubungi administrator.',
    };
  }

  return {
    bisa: true,
    akanTerbuka: terbuka.map((p) => p.nama),
    tetapTertutup: tertutup.map((p) => p.nama),
  };
}

/**
 * `YYYY-MM-DD` -> titik waktu akhir hari itu menurut WIB.
 *
 * Akhir hari, bukan awalnya: "berlaku sampai 28 Agustus" yang mati pukul 00.00
 * tanggal 28 sebenarnya berlaku sampai 27, dan yang menemukan selisihnya adalah
 * kandidat yang membuka linknya di hari yang disebutkan HRD.
 *
 * WIB, bukan UTC: Vercel berjam UTC, jadi batas yang dihitung apa adanya akan
 * mati pukul 07.00 pagi WIB. Aturan yang sama dengan tanggal tutup lowongan di
 * `lowongan.ts`.
 */
export function akhirHariWib(tanggal: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return null;
  const d = new Date(`${tanggal}T23:59:59.999+07:00`);
  if (Number.isNaN(d.getTime())) return null;

  // Tanggal yang tidak ada di kalender TIDAK ditolak peramban maupun `Date`:
  // "2026-02-31" digeser diam-diam jadi 3 Maret. Kotak isian tanggal memang
  // tidak bisa menghasilkannya, tapi panggilan langsung ke API bisa — dan yang
  // tersimpan jadi tanggal yang tidak pernah diketik siapa pun, tanpa satu pun
  // error. Karena itu hasilnya dibaca ULANG: kalau tanggalnya bergeser,
  // yang masuk bukan tanggal yang dimaksud.
  const kembali = new Date(d.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return kembali === tanggal ? d : null;
}

export type HasilPeriksaTanggal =
  | { ok: true; berlakuSampai: Date }
  | { ok: false; pesan: string };

/**
 * Tanggal yang diketik HRD, diperiksa terhadap jam server.
 *
 * `sekarang` selalu diterima sebagai argumen, tidak dibaca sendiri — itulah yang
 * membuat fungsi ini bisa diuji tanpa menunggu tanggal tertentu tiba.
 */
export function periksaTanggalBuka(tanggal: string, sekarang: Date): HasilPeriksaTanggal {
  const berlakuSampai = akhirHariWib(tanggal);
  if (!berlakuSampai) {
    return { ok: false, pesan: 'Tanggal tidak terbaca. Isi dengan tanggal yang benar.' };
  }

  if (berlakuSampai.getTime() <= sekarang.getTime()) {
    return {
      ok: false,
      pesan:
        'Tanggalnya sudah lewat, jadi linknya akan langsung mati lagi. Pilih tanggal setelah hari ini.',
    };
  }

  const batas = sekarang.getTime() + MAKS_HARI_BUKA * 24 * 60 * 60 * 1000;
  if (berlakuSampai.getTime() > batas) {
    return {
      ok: false,
      pesan: `Paling lama ${MAKS_HARI_BUKA} hari dari sekarang. Pilih tanggal yang lebih dekat.`,
    };
  }

  return { ok: true, berlakuSampai };
}

/**
 * Alasan wajib, dan bukan formalitas.
 *
 * Membuka kembali sesi berarti memberi satu orang kesempatan yang tidak
 * diberikan kepada yang lain. Tanpa catatan, pertanyaan "kenapa dia boleh"
 * beberapa bulan kemudian tidak ada yang bisa menjawab — dan kotak alasan yang
 * boleh dikosongkan sama saja dengan tidak ada.
 *
 * Batas bawahnya sengaja bukan sekadar "tidak kosong": satu huruf lolos dari
 * pemeriksaan seperti itu, dan yang tertulis di catatan jadi "a".
 */
export const MIN_ALASAN_BUKA = 10;

export function periksaAlasanBuka(alasan: string): string | null {
  const bersih = alasan.trim();
  if (bersih === '') return 'Alasan wajib diisi.';
  if (bersih.length < MIN_ALASAN_BUKA) {
    return `Alasannya terlalu pendek. Tuliskan yang bisa dibaca orang lain beberapa bulan lagi, minimal ${MIN_ALASAN_BUKA} huruf.`;
  }
  return null;
}

// ============================================================
// PERPANJANG LINK (keputusan HRD 30 Oktober 2026, 9h butir 1 & jawaban 1–2)
//
// Menggantikan "Buka kembali" untuk sesi tes dan tautan /s/ (prescreening mode
// aplikasi, tes teknis). Bedanya dari aturan di atas:
//   - tenggat = TANGGAL + JAM WIB (bawaan 23.59), bukan akhir hari;
//   - alasan OPSIONAL — yang tercatat otomatis: siapa, kapan, tenggat lama → baru;
//   - link yang masih aktif juga boleh diperpanjang.
// Yang tetap: sesi dibatalkan, tanpa tes, atau seluruh tesnya sudah selesai tidak
// bisa diperpanjang (`periksaBukaKembali()`); tautan yang sudah dijawab juga tidak
// (`periksaBukaTautan()`); paling lama MAKS_HARI_BUKA hari dari sekarang.
// ============================================================

/** Jam bawaan tenggat Perpanjang link (9h jawaban 1). */
export const JAM_TENGGAT_BAWAAN = '23:59';

/**
 * Bentuk tanggal `YYYY-MM-DD` dan jam `HH:mm` — SATU tempat untuk route sesi
 * dan pemeriksa di berkas ini. Route sempat menulis ulang polanya tanpa garis
 * miring terbalik di depan `d` (30 Oktober 2026): tanggal yang sah ditolak
 * "Payload tidak valid" dan Perpanjang link tidak pernah berhasil. `cek:sesi`
 * menguncinya.
 */
export const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;
export const POLA_JAM = /^\d{2}:\d{2}$/;
export const BATAS_ALASAN_PERPANJANG = 500;

/**
 * `YYYY-MM-DD` + `HH:mm` menurut WIB → titik waktu, atau null kalau tidak
 * terbaca. Dibaca ULANG seperti `akhirHariWib()`: tanggal/jam yang tidak ada
 * (31 Februari, 24.30) digeser diam-diam oleh `Date`, dan yang tersimpan jadi
 * tenggat yang tidak pernah diketik siapa pun.
 */
export function tenggatWib(tanggal: string, jam: string): Date | null {
  if (!POLA_TANGGAL.test(tanggal) || !POLA_JAM.test(jam)) return null;
  const d = new Date(`${tanggal}T${jam}:59.999+07:00`);
  if (Number.isNaN(d.getTime())) return null;
  const wib = new Date(d.getTime() + 7 * 60 * 60 * 1000).toISOString();
  return wib.slice(0, 10) === tanggal && wib.slice(11, 16) === jam ? d : null;
}

/** Tenggat baru Perpanjang link: terbaca, belum lewat, paling lama MAKS_HARI_BUKA hari. */
export function periksaTenggatBaru(tanggal: string, jam: string, sekarang: Date): HasilPeriksaTanggal {
  const berlakuSampai = tenggatWib(tanggal, jam);
  if (!berlakuSampai) {
    return { ok: false, pesan: 'Tanggal atau jam tidak terbaca. Isi dengan tanggal dan jam yang benar.' };
  }
  if (berlakuSampai.getTime() <= sekarang.getTime()) {
    return { ok: false, pesan: 'Tenggat baru sudah lewat. Pilih tanggal dan jam setelah sekarang.' };
  }
  if (berlakuSampai.getTime() > sekarang.getTime() + MAKS_HARI_BUKA * 24 * 60 * 60 * 1000) {
    return { ok: false, pesan: `Paling lama ${MAKS_HARI_BUKA} hari dari sekarang.` };
  }
  return { ok: true, berlakuSampai };
}

/** Alasan Perpanjang link — opsional, hanya dibatasi panjangnya. */
export function periksaAlasanPerpanjang(alasan: string | null | undefined): string | null {
  return (alasan ?? '').trim().length > BATAS_ALASAN_PERPANJANG
    ? `Alasan paling panjang ${BATAS_ALASAN_PERPANJANG} huruf.`
    : null;
}

// ============================================================
// MENYESUAIKAN PAKET TES SATU KANDIDAT (keputusan HRD 21 Oktober 2026)
// ============================================================

/** Satu tes di sesi kandidat, sebagaimana yang dibaca aturan penyesuaian. */
export type TesSesi = { kode: string; nama: string; status: AttemptStatus };
/** Satu tes di paket lowongan. Paket yang memuat tes mati sudah ditolak pemanggilnya (H7b). */
export type TesPaket = { kode: string; nama: string };

export type RencanaSesuaikan = {
  /** Tes di paket yang belum ada di sesi — dibuat baru. */
  ditambah: TesPaket[];
  /** Tes di sesi yang tidak ada di paket DAN belum disentuh — dibuang. */
  dibuang: TesPaket[];
  /** Tes yang tetap. `disentuh` = sudah dimulai/dikerjakan; tidak pernah hilang. */
  tetap: (TesPaket & { disentuh: boolean })[];
  /**
   * Tes yang sudah disentuh tapi tidak ada di paket baru. Kalau ada, SELURUH
   * penyesuaian ditolak — sesi yang separuh disesuaikan lebih buruk daripada
   * yang jelas-jelas keliru, karena yang kedua masih kelihatan.
   */
  tertahan: string[];
  sudahCocok: boolean;
};

/**
 * Selisih antara tes di sesi dan paket lowongannya — MURNI, dipakai pratinjau
 * jendela Ubah tes (aksi `SESUAIKAN_TES`) DAN pelaksananya di `sessions.ts`, diuji
 * `cek:sesi`.
 *
 * Linknya TETAP SAMA sejak 12 November 2026 (Ubah tes; 21 Oktober–12 November
 * penyesuaian ini sempat menerbitkan link baru), jadi jendelanya wajib menyebut apa persisnya yang berubah sebelum link lama
 * dimatikan: yang ditambah, yang dibuang, dan yang tetap — termasuk bahwa tes
 * yang sudah dikerjakan tidak hilang.
 */
export function rencanaSesuaikanTes(sesi: TesSesi[], paket: TesPaket[]): RencanaSesuaikan {
  const kodePaket = new Set(paket.map((t) => t.kode));
  const kodeSesi = new Set(sesi.map((t) => t.kode));
  const disentuh = (t: TesSesi) => t.status !== AttemptStatus.NOT_STARTED;

  const keluar = sesi.filter((t) => !kodePaket.has(t.kode));
  const tertahan = keluar.filter(disentuh).map((t) => t.nama);
  const ditambah = paket.filter((t) => !kodeSesi.has(t.kode));
  const dibuang = keluar.filter((t) => !disentuh(t)).map(({ kode, nama }) => ({ kode, nama }));
  const tetap = sesi
    .filter((t) => kodePaket.has(t.kode))
    .map((t) => ({ kode: t.kode, nama: t.nama, disentuh: disentuh(t) }));

  return {
    ditambah,
    dibuang,
    tetap,
    tertahan,
    sudahCocok: ditambah.length === 0 && keluar.length === 0,
  };
}

// ============================================================
// UBAH TES — KHUSUS ADMIN (keputusan HRD 30–31 Oktober 2026, 9i C7; aturan PER
// TES sejak 12 November 2026). Disembunyikan untuk HRD biasa; alasan wajib dan
// tercatat. Tes yang sudah dimulai/selesai TERKUNCI (tidak bisa dibuang); tes
// yang belum dimulai boleh ditambah atau dibuang selama link berlaku dan sesinya
// belum selesai. Paket lowongan dikunci setelah link pertama (9i C1), jadi ini
// jalan darurat per kandidat.
// ============================================================

/**
 * "Ganti link" di Detail kandidat (9i butir 9, 31 Oktober 2026) — untuk link yang
 * bocor atau salah kirim. KHUSUS ADMIN, alasan wajib. Link lama langsung mati;
 * kandidat harus dikirimi link baru. `null` = boleh.
 */
export function periksaGantiLink(d: { admin: boolean; alasan: string | null | undefined }): string | null {
  if (!d.admin) return 'Ganti link hanya untuk admin.';
  return periksaAlasanBuka(d.alasan ?? '');
}

/**
 * Boleh membuka "Ubah tes"? `null` = boleh. Aturan PER TES (12 November 2026):
 * kandidat yang sudah mengerjakan sebagian tetap boleh diubah — yang terkunci
 * hanya tes yang sudah dimulai (dijaga `rencanaSesuaikanTes()`).
 *
 * **Sesi SELESAI boleh ditambah tesnya** sejak T012 (keputusan pemilik
 * 16 November 2026), membatalkan penolakan 9h. Syaratnya: admin, alasan wajib,
 * link tetap sama, tes yang sudah dikerjakan tidak dibuka lagi (semuanya
 * terkunci), dan HANYA selama kandidat belum diputuskan (masih di tab
 * Psikotes) — sesudah keputusan, hasilnya sudah dipakai menilai orang itu.
 * `statusSesi` tetap diterima untuk pemanggil lama; tidak lagi menolak apa pun.
 */
export function periksaSesuaikanTes(d: {
  admin: boolean;
  statusSesi: SessionStatus;
  alasan: string | null | undefined;
  /** Ada keputusan sesudah tes, atau lamarannya sudah tidak di tab Psikotes. */
  sudahDiputuskan?: boolean;
}): string | null {
  if (!d.admin) return 'Ubah tes hanya untuk admin.';
  if (d.sudahDiputuskan) return PESAN_SUDAH_DIPUTUSKAN;
  return periksaAlasanBuka(d.alasan ?? '');
}

export const PESAN_SUDAH_DIPUTUSKAN = 'Kandidat ini sudah diputuskan, jadi tesnya tidak bisa diubah lagi.';

/**
 * Tambah tes ke sesi SELESAI yang linknya sudah lewat masa berlaku (T012):
 * tanggal berlaku baru WAJIB, supaya kandidat bisa membuka link yang sama untuk
 * tes tambahannya. Tanggal mutlak, akhir hari WIB (`periksaTanggalBuka()`).
 * `berlakuSampai: null` = masa berlaku tidak diubah.
 */
export function berlakuTambahTes(d: {
  selesai: boolean;
  expiresAt: Date;
  berlakuSampai: string | null | undefined;
  sekarang: Date;
}): { ok: true; berlakuSampai: Date | null } | { ok: false; pesan: string } {
  if (!d.selesai || d.expiresAt.getTime() > d.sekarang.getTime()) return { ok: true, berlakuSampai: null };
  if (!d.berlakuSampai) return { ok: false, pesan: 'Link sudah lewat masa berlaku. Isi tanggal berlaku baru.' };
  const t = periksaTanggalBuka(d.berlakuSampai, d.sekarang);
  return t.ok ? { ok: true, berlakuSampai: t.berlakuSampai } : { ok: false, pesan: t.pesan };
}

/**
 * Versi susunan tes satu sesi — dibaca jendela "Ubah tes" saat dibuka dan
 * dikirim balik saat menyimpan (penjaga dua admin). Berubah kalau susunan tes
 * atau penanda "khusus"-nya berubah; TIDAK berubah karena kandidat mulai
 * mengerjakan (yang itu dijaga aturan per tes di dalam transaksi).
 */
export function versiTesSesi(kodeUrut: readonly string[], tesKhususPada: Date | null): string {
  return `${kodeUrut.join(',')}|${tesKhususPada ? tesKhususPada.toISOString() : '-'}`;
}

/**
 * Status sesi sesudah tesnya diubah — dari status tes yang TERSISA. Aturan
 * selesainya `sesiSelesai()` (alur gabung: psikotes selesai DAN tes teknis
 * dijawab), sama dengan `closeAttempt()`. Membuang semua tes yang belum dimulai
 * bisa menyisakan tes yang semuanya selesai — tanpa ini sesinya macet "berjalan"
 * padahal tidak ada lagi yang bisa dikerjakan.
 */
export function statusSesudahUbahTes(d: {
  sisa: readonly { status: AttemptStatus }[];
  gabung: boolean;
  tesTeknis: { dijawab: boolean } | null;
  dataDiriDiisi: boolean;
}): SessionStatus {
  if (sesiSelesai({ gabung: d.gabung, attempts: d.sisa, tesTeknis: d.tesTeknis })) return SessionStatus.COMPLETED;
  if (d.sisa.some((a) => a.status !== AttemptStatus.NOT_STARTED)) return SessionStatus.IN_PROGRESS;
  return d.dataDiriDiisi ? SessionStatus.PROFILE_COMPLETED : SessionStatus.PENDING;
}

// ============================================================
// TES DISUSUN KHUSUS PER KANDIDAT (keputusan HRD 12 November 2026)
//
// Paket lowongan tetap bawaannya. "Ubah tes" — di jendela kirim (semua HRD,
// sebelum link terbit) atau di baris kandidat (khusus admin, sesudah link terbit
// dan belum mulai) — menyusun tes psikotes satu kandidat. Link TIDAK diganti:
// daftar tes dibaca dari database setiap kali halaman kandidat dibuka, jadi
// cukup dimuat ulang. Tes teknis tidak ikut (keputusan HRD, nomor 2).
// ============================================================

/** Urutan tampil tes di pemilih — sama dengan Psikotes → Tes. */
export const URUTAN_TES_BAKU = ['PAPI', 'DISC', 'BELBIN', 'KRAEPELIN_KOTAK', 'KRAEPELIN', 'CFIT'];

/**
 * Urutan kerja tes yang disusun khusus: yang ada di paket lowongan mengikuti
 * urutan paket (bagian dari keputusan HRD di Rincian lowongan), sisanya di ekor
 * menurut `URUTAN_TES_BAKU`.
 */
export function urutkanTesKhusus(kode: readonly string[], paket: readonly string[]): string[] {
  const posisi = (k: string) => {
    const p = paket.indexOf(k);
    if (p !== -1) return p;
    const b = URUTAN_TES_BAKU.indexOf(k);
    return paket.length + (b === -1 ? URUTAN_TES_BAKU.length : b);
  };
  return [...new Set(kode)].sort((a, b) => posisi(a) - posisi(b));
}

/** Isi tes sama, urutan tidak dihitung — pembanding "tidak cocok" Progress rekrutmen juga begitu. */
export function samaIsiTes(a: readonly string[], b: readonly string[]): boolean {
  const x = [...new Set(a)].sort();
  const y = [...new Set(b)].sort();
  return x.length === y.length && x.every((k, i) => k === y[i]);
}

/**
 * Susunan tes khusus boleh dipakai? `null` = boleh. `bisaDikirim` = kode tes
 * yang aktif dan bukan bank soal contoh — dihitung server, dibaca layar.
 * Psikotes kosong ditolak: kandidat tanpa satu pun psikotes bukan "tes yang
 * lebih pendek", melainkan lowongan tes teknis saja, dan itu diatur di paket
 * lowongan.
 */
export function periksaTesKhusus(kode: readonly string[], bisaDikirim: readonly string[]): string | null {
  if (kode.length === 0) return 'Pilih minimal satu tes.';
  if (new Set(kode).size !== kode.length) return 'Ada tes yang terpilih dua kali.';
  const asing = kode.filter((k) => !bisaDikirim.includes(k));
  if (asing.length > 0) return `Tes ${asing.join(', ')} tidak aktif atau tidak bisa dikirim ke kandidat.`;
  return null;
}
