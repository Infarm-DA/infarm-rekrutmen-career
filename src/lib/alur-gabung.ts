import { AttemptStatus, SessionStatus } from '@prisma/client';
import { isAttemptFinished } from './attempt-status';
import { KUNCI_DATA_DIRI } from './info-tes-kandidat';

/**
 * Alur gabung psikotes + tes teknis (9i, keputusan HRD 30–31 Oktober 2026).
 *
 * Satu link `/t/` untuk keduanya: data diri (sekali) → psikotes → tes teknis. Tes
 * teknis TERKUNCI sampai semua tes psikotes selesai — dijaga SERVER lewat
 * `gerbangTesTeknis()`, bukan cuma tampilan. Satu masa berlaku: milik sesi.
 *
 * Penyimpanannya tetap terpisah: psikotes di `test_attempts`, tes teknis di
 * `screening_submissions` jenis UJIAN yang `test_session_id`-nya menunjuk sesi ini
 * (tanpa token sendiri — tidak bisa dibuka lewat `/s/`).
 *
 * MURNI — dipakai halaman kandidat, route, dan `cek:sesi`.
 */

/** Nilai `test_sessions.alur` untuk sesi alur baru. NULL = sesi lama. */
export const ALUR_GABUNG = 'GABUNG';

export function alurGabung(sesi: { alur: string | null }): boolean {
  return sesi.alur === ALUR_GABUNG;
}

/** Semua tes psikotes selesai — termasuk yang waktunya habis. Tanpa tes = selesai. */
export function psikotesSelesaiSemua(attempts: readonly { status: AttemptStatus }[]): boolean {
  return attempts.every((a) => isAttemptFinished(a.status));
}

/**
 * Tes teknis TETAP TERBUKA walau ada psikotes yang belum selesai (keputusan pemilik
 * 28 November 2026): kandidat yang sudah sampai di tes teknis — semua psikotes
 * selesai — lalu admin menambah psikotes lewat Ubah tes, tidak diinterupsi.
 *
 * Syaratnya: setiap psikotes yang BELUM selesai ditambahkan SESUDAH semua psikotes
 * yang lebih dulu ada selesai dikerjakan (`createdAt` tes tambahan ≥ waktu selesai
 * tiap tes sebelumnya), dan minimal satu psikotes sudah selesai sebelumnya. Ubah tes
 * selalu membuat baris tes BARU, jadi waktunya memang lebih belakang. Waktu yang tidak
 * terbaca = tidak dianggap terbuka (gerbang lama berlaku — arah yang aman).
 */
export function tesTeknisSudahTerbuka(
  attempts: readonly { status: AttemptStatus; createdAt?: Date | null; submittedAt?: Date | null }[],
): boolean {
  if (psikotesSelesaiSemua(attempts)) return true;
  const belum = attempts.filter((a) => !isAttemptFinished(a.status));
  return belum.every((u) => {
    if (!u.createdAt) return false;
    const sebelumnya = attempts.filter((a) => a !== u && a.createdAt && a.createdAt.getTime() < u.createdAt!.getTime());
    if (!sebelumnya.some((a) => isAttemptFinished(a.status))) return false;
    // Tes yang lebih dulu ada: selesai SEBELUM tes ini ditambahkan — atau juga
    // tambahan yang lebih awal (yang dinilai lewat syarat yang sama).
    return sebelumnya.every(
      (a) =>
        (isAttemptFinished(a.status) && a.submittedAt != null && a.submittedAt.getTime() <= u.createdAt!.getTime()) ||
        (!isAttemptFinished(a.status) && belum.includes(a)),
    );
  });
}

// Psikotes TAMBAHAN (lewat Ubah tes, sesudah tes teknis terbuka) LANGSUNG bisa
// dimulai — keputusan pemilik 28 November 2026 sore, menggantikan "tes teknis
// dulu, psikotes menyusul" (Putaran 7). Kandidat bebas memilih urutannya; yang
// tetap dijaga hanya aturan psikotes biasa: satu tes berwaktu yang sedang berjalan
// mengunci yang lain, termasuk tes teknis (`gerbangTesTeknis()`, PSIKOTES_BERJALAN).

/**
 * Sesi SELESAI (status COMPLETED) — untuk sesi gabung baru kalau psikotes selesai
 * DAN tes teknisnya sudah dijawab. Sebelum itu sesinya tetap terbuka, supaya
 * kandidat masih bisa masuk lewat link yang sama untuk mengerjakan tes teknis.
 *
 * Sesi lama (dan sesi gabung tanpa tes teknis) tetap aturan lama: semua attempt
 * selesai, dan minimal satu attempt.
 */
export function sesiSelesai(d: {
  gabung: boolean;
  attempts: readonly { status: AttemptStatus }[];
  /** Tautan tes teknis milik sesi ini; null = tidak ada. */
  tesTeknis: { dijawab: boolean } | null;
}): boolean {
  if (d.gabung && d.tesTeknis) return psikotesSelesaiSemua(d.attempts) && d.tesTeknis.dijawab;
  return d.attempts.length > 0 && psikotesSelesaiSemua(d.attempts);
}

export type TolakTesTeknis =
  | 'TIDAK_ADA'
  | 'BELUM_DATA_DIRI'
  | 'PSIKOTES_BELUM_SELESAI'
  | 'PSIKOTES_BERJALAN'
  | 'SUDAH_DIJAWAB'
  | 'KEDALUWARSA'
  | 'DIBATALKAN';

/**
 * Gerbang halaman & route tes teknis (9i butir 2–3). Urutannya disengaja: yang
 * tidak bisa diperbaiki kandidat lebih dulu. Masa berlakunya MILIK SESI (satu
 * masa berlaku), bukan kolom `expiresAt` tautannya.
 */
export function gerbangTesTeknis(d: {
  sesiStatus: SessionStatus;
  sesiExpiresAt: Date;
  dataDiri: boolean;
  /** `createdAt` & `submittedAt` untuk psikotes tambahan sesudah tes teknis terbuka (`tesTeknisSudahTerbuka()`). */
  attempts: readonly { status: AttemptStatus; createdAt?: Date | null; submittedAt?: Date | null }[];
  tautan: { dijawab: boolean } | null;
  sekarang: Date;
}): { boleh: true } | { boleh: false; alasan: TolakTesTeknis } {
  if (!d.tautan) return { boleh: false, alasan: 'TIDAK_ADA' };
  if (d.sesiStatus === SessionStatus.CANCELLED) return { boleh: false, alasan: 'DIBATALKAN' };
  if (d.tautan.dijawab) return { boleh: false, alasan: 'SUDAH_DIJAWAB' };
  if (d.sesiStatus === SessionStatus.EXPIRED || d.sesiExpiresAt.getTime() <= d.sekarang.getTime()) {
    return { boleh: false, alasan: 'KEDALUWARSA' };
  }
  if (!d.dataDiri) return { boleh: false, alasan: 'BELUM_DATA_DIRI' };
  if (!tesTeknisSudahTerbuka(d.attempts)) return { boleh: false, alasan: 'PSIKOTES_BELUM_SELESAI' };
  // Psikotes tambahan yang sedang dikerjakan (28 November 2026): aturan yang sama
  // dengan psikotes biasa (`bolehBukaAttempt`, ADA_YANG_BERJALAN) — waktunya tetap
  // berjalan walau ditinggalkan, jadi tes lain menunggu sampai ia selesai.
  if (d.attempts.some((a) => a.status === AttemptStatus.IN_PROGRESS)) return { boleh: false, alasan: 'PSIKOTES_BERJALAN' };
  return { boleh: true };
}

export const PESAN_TOLAK_TES_TEKNIS: Record<TolakTesTeknis, string> = {
  TIDAK_ADA: 'Tidak ada tes teknis untuk link ini.',
  // Disamakan dengan baris tes lain di daftar tes (9i butir 27).
  BELUM_DATA_DIRI: KUNCI_DATA_DIRI,
  PSIKOTES_BELUM_SELESAI: 'Tes teknis terbuka setelah semua tes sebelumnya selesai.',
  // Kalimat yang sama dengan penolakan psikotes biasa (`bolehBukaAttempt`), tanpa nama tes.
  PSIKOTES_BERJALAN: 'Selesaikan dulu tes yang sedang dikerjakan. Waktunya sedang berjalan dan tetap habis walau Anda tinggalkan.',
  SUDAH_DIJAWAB: 'Tes teknis sudah dikirim. Terima kasih.',
  KEDALUWARSA: 'Masa berlaku link ini sudah habis. Hubungi tim rekrutmen kalau Anda masih ingin melanjutkan.',
  DIBATALKAN: 'Link ini sudah tidak berlaku.',
};

/**
 * Keterangan di daftar tes saat tes teknis terbuka (9i butir 19). TANPA tanggal
 * (31 Oktober 2026, keputusan user): email menyebut "24 jam" berapa pun masa
 * berlaku sebenarnya, jadi tanggal di layar kandidat akan membantahnya.
 */
export function keteranganTesTeknis(psikotesTersisa: readonly string[] = []): string {
  // Menghitung tes yang BENAR-BENAR tersisa (28 November 2026): psikotes yang
  // ditambahkan lewat Ubah tes ikut disebut. Tanpa sisa = kalimat lama apa adanya.
  if (psikotesTersisa.length === 0) return 'Satu tes lagi: Tes teknis. Selesaikan sebelum masa berlaku link habis.';
  const semua = [...psikotesTersisa, 'Tes teknis'];
  const daftar = `${semua.slice(0, -1).join(', ')} dan ${semua[semua.length - 1]}`;
  return `${semua.length} tes lagi: ${daftar}. Selesaikan sebelum masa berlaku link habis.`;
}

/**
 * "Tambahkan tes teknis ke link" (keputusan pemilik 24 November 2026) — untuk
 * kandidat ALUR LAMA yang sudah lolos psikotes di tab "Tes teknis (alur lama)"
 * tetapi belum pernah dikirimi tautan tes teknis. Tautan `/s/` tes teknis tidak
 * bisa diterbitkan lagi (9i Tahap 6), jadi satu-satunya jalan: tes teknis
 * ditambahkan ke link `/t/` lamanya (`tarikKeAlurGabung()`), psikotes tidak
 * diulang. Dipakai tombol DAN route — tombol yang muncul tidak boleh ditolak
 * server dengan alasan yang tidak disebut layar.
 */
export function bolehTambahTesTeknis(d: {
  tab: string;
  adaSesi: boolean;
  alurGabung: boolean;
  adaTautanUjian: boolean;
  tesSelesai: number;
}): { boleh: true } | { boleh: false; sebab: string } {
  if (d.tab !== 'TES_TEKNIS') return { boleh: false, sebab: 'Hanya untuk kandidat di tab Tes teknis (alur lama).' };
  if (!d.adaSesi) return { boleh: false, sebab: 'Kandidat ini belum punya link tes.' };
  if (d.alurGabung) return { boleh: false, sebab: 'Tes teknis kandidat ini sudah ikut link tesnya.' };
  if (d.adaTautanUjian) return { boleh: false, sebab: 'Kandidat ini sudah pernah dikirimi tautan tes teknis.' };
  if (d.tesSelesai === 0) return { boleh: false, sebab: 'Belum ada tes psikotes yang selesai.' };
  return { boleh: true };
}

/**
 * Kandidat ALUR LAMA yang tes teknis `/s/`-nya SUDAH DIJAWAB dan menunggu
 * keputusan di tab "Tes teknis (alur lama)" (keputusan pemilik 25 November
 * 2026, temuan B5). Keputusan sesi yang tersimpan ("lanjut interview") milik
 * PSIKOTES lama, bukan tes teknis — kandidat di tab ini pasti belum diputuskan
 * atas tes teknisnya (yang sudah diputuskan pindah tab). Karena itu barisnya
 * dapat tombol utama "Tinjau hasil", dan jendelanya tidak menampilkan lencana
 * "Lanjut interview" maupun "Keputusan sudah tercatat". Satu aturan untuk baris
 * (`LamaranList`) dan jendela (`TinjauHasilTes`).
 */
export function tesTeknisLamaMenungguKeputusan(d: {
  tab: string | null;
  /** Status tautan tes teknis bertoken LAMA; null = tidak ada. */
  ujianStatus: 'MENUNGGU' | 'SETUJU' | 'TIDAK_BERSEDIA' | null;
  alurGabung: boolean;
}): boolean {
  return d.tab === 'TES_TEKNIS' && !d.alurGabung && (d.ujianStatus === 'SETUJU' || d.ujianStatus === 'TIDAK_BERSEDIA');
}

/**
 * Sesi gabung yang tinggal menunggu TES TEKNIS: psikotesnya ada dan sudah selesai
 * semua, tes teknisnya belum dijawab. Undangan untuk sesi seperti ini memakai
 * template "Tes teknis", bukan undangan psikotes (keputusan pemilik 24 November
 * 2026) — psikotesnya tidak perlu dikerjakan lagi, dan kalimat "waktunya berjalan
 * sejak Anda menekan Mulai" tidak berlaku untuk tes teknis.
 */
export function tinggalTesTeknis(d: {
  alur: string | null;
  attempts: readonly { status: AttemptStatus }[];
  tesTeknis: { dijawab: boolean } | null;
}): boolean {
  return (
    d.alur === ALUR_GABUNG &&
    d.attempts.length > 0 &&
    psikotesSelesaiSemua(d.attempts) &&
    d.tesTeknis !== null &&
    !d.tesTeknis.dijawab
  );
}

/**
 * BUNYI "Kirim ulang undangan" & kirim ulang di "Surat belum terkirim" (keputusan
 * pemilik 25 November 2026, temuan A6u): mengikuti surat undangan TERAKHIR yang
 * dikirim untuk sesi itu SESUDAH tes teknis ditambahkan ke sesinya
 * (`undanganSesudahTesTeknis()`) — undangan tes teknis kalau itu yang terakhir,
 * undangan psikotes kalau itu yang terakhir. Kalau belum ada surat sesudah itu,
 * jatuh ke `tinggalTesTeknis()`: psikotes selesai semua → undangan tes teknis,
 * masih ada psikotes → undangan psikotes. `true` = undangan tes teknis.
 * Dipakai server (route sesi, `pengiriman.ts`) DAN penegasan di layar.
 */
export function bunyiUndanganTesTeknis(d: { undanganTerakhir: 'PSIKOTES' | 'UJIAN' | null; tinggal: boolean }): boolean {
  return d.undanganTerakhir !== null ? d.undanganTerakhir === 'UJIAN' : d.tinggal;
}

/**
 * Undangan terakhir yang dihitung untuk `bunyiUndanganTesTeknis()`: hanya surat
 * yang dikirim SESUDAH tes teknis ditambahkan ke sesi (`tesTeknisSejak` = waktu
 * baris tes teknis sesi itu dibuat — `tarikKeAlurGabung()` atau saat link gabung
 * terbit). Undangan psikotes dari sebelum itu tidak dihitung: ia tidak pernah
 * menyebut tes teknis. Sesi tanpa tes teknis → null. `undangan` boleh tak urut.
 */
export function undanganSesudahTesTeknis(
  undangan: readonly { jenis: 'PSIKOTES' | 'UJIAN'; pada: Date }[],
  tesTeknisSejak: Date | null,
): 'PSIKOTES' | 'UJIAN' | null {
  if (!tesTeknisSejak) return null;
  let pilih: { jenis: 'PSIKOTES' | 'UJIAN'; pada: Date } | null = null;
  for (const u of undangan) {
    if (u.pada.getTime() < tesTeknisSejak.getTime()) continue;
    if (!pilih || u.pada.getTime() > pilih.pada.getTime()) pilih = u;
  }
  return pilih ? pilih.jenis : null;
}

/**
 * Boleh-tidaknya jendela "Kirim tes teknis" (link /t/ lama + template "Tes
 * teknis") dipakai untuk sesi ini — LEBIH LONGGAR dari `tinggalTesTeknis()`:
 * cukup sesi gabung yang SUDAH punya psikotes selesai (kandidat alur lama yang
 * ditarik) dan tes teknisnya belum dijawab. Psikotes yang belum pernah dimulai
 * boleh masih ada; jendelanya menyebutnya ("akan terbuka: …", aturan Perpanjang
 * link), jadi HRD tahu dan bisa menyunting pesannya (Putaran 2, 24 November 2026).
 * Bunyi "Kirim ulang undangan" tetap mengikuti `tinggalTesTeknis()`.
 */
export function bolehKirimTesTeknisLama(d: {
  alur: string | null;
  attempts: readonly { status: AttemptStatus }[];
  tesTeknis: { dijawab: boolean } | null;
}): boolean {
  return (
    d.alur === ALUR_GABUNG &&
    d.attempts.some((a) => isAttemptFinished(a.status)) &&
    d.tesTeknis !== null &&
    !d.tesTeknis.dijawab
  );
}

/**
 * "Kirim link baru" (sesudah Ganti link / Buat link baru) memakai jendela & template
 * TES TEKNIS? (P5 sisa, keputusan pemilik 27 November 2026.) Ya kalau bunyi kirim
 * ulangnya undangan tes teknis (`bunyiUndanganTesTeknis()`) DAN jalur Tes teknis memang
 * menerimanya (`bolehKirimTesTeknisLama()` — server `halanganTesTeknisSesi()`). Selain
 * itu link baru psikotes seperti dulu. Dipakai baris Progress rekrutmen.
 */
export function linkBaruBerbunyiTesTeknis(d: {
  undanganTerakhir: 'PSIKOTES' | 'UJIAN' | null;
  alur: string | null;
  attempts: readonly { status: AttemptStatus }[];
  tesTeknis: { dijawab: boolean } | null;
}): boolean {
  return bunyiUndanganTesTeknis({ undanganTerakhir: d.undanganTerakhir, tinggal: tinggalTesTeknis(d) }) && bolehKirimTesTeknisLama(d);
}

/** Pesan kunci keputusan sesi gabung (9i butir 17). */
export const PESAN_TES_TEKNIS_BELUM = 'Tes teknis belum dikerjakan.';

/**
 * Isian baku tes teknis diisi SERVER dari data diri dan lowongan sesi (9i butir 2:
 * tes teknis tidak menanyakan nama/email lagi). Bentuknya sama dengan isian yang
 * diketik kandidat di `/s/`, jadi diperiksa `periksaIsianKandidat()` yang sama.
 */
export function isianBakuDariDataDiri(d: {
  nama: string | null;
  email: string | null;
  jabatan: string | null;
  posisi: string | null;
}): { nama: string; email: string; jabatan: string; posisi: string } {
  return {
    nama: d.nama?.trim() ?? '',
    email: d.email?.trim().toLowerCase() ?? '',
    jabatan: d.jabatan?.trim() ?? '',
    posisi: d.posisi?.trim() ?? '',
  };
}
