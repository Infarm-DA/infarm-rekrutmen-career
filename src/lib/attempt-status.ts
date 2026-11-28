import { AttemptStatus, ScoringMethod } from '@prisma/client';

/**
 * "Tambah waktu" DITOLAK untuk tes berwaktu baku per bagian (BUG-010,
 * keputusan HRD 29 Oktober 2026): CFIT (lamanya tiap bagian) dan kedua bentuk
 * Kraepelin (tempo per bagian/kolom, skala dari pengerjaan 8 menit). Dulu
 * tombolnya diterima tanpa berakibat semestinya: pada CFIT batas bagiannya
 * sudah lewat dan tes langsung menutup lagi, pada Kraepelin kotak jam layarnya
 * tidak mengikuti menit yang dipilih HRD. Mengembalikan kalimat penolakannya,
 * atau null kalau boleh. Dipakai server (`grantExtraTime`) DAN tombolnya.
 */
export function tambahWaktuDitolak(metode: ScoringMethod): string | null {
  if (
    metode === ScoringMethod.CFIT_IQ ||
    metode === ScoringMethod.KRAEPELIN_GRID_ACCURACY ||
    metode === ScoringMethod.KRAEPELIN_SPEED_ACCURACY
  ) {
    return (
      'Tes ini memakai waktu baku per bagian, jadi waktunya tidak bisa ditambah — hasilnya dibandingkan antar ' +
      'kandidat dengan waktu yang sama. Kalau kandidat memang perlu mengulang, terbitkan sesi baru.'
    );
  }
  return null;
}

/**
 * "Sudah selesai" untuk satu pengerjaan test.
 *
 * BERDIRI DI BERKASNYA SENDIRI, dan itu bukan kerapian. Fungsi ini tadinya di
 * `candidate-session.ts`, yang menarik `candidate-token.ts` dan lewat situ
 * `node:crypto`. Begitu satu komponen `'use client'` ikut memakainya —
 * jendela Perpanjang link (dulu "Buka kembali") di halaman Progress rekrutmen — seluruh rantai itu
 * ikut ke bundel browser dan `next build` gagal. Bukan gagal di layar, gagal
 * saat terbit.
 *
 * Jadi tempatnya di modul DAUN: tanpa impor apa pun selain tipe enum, aman
 * dipakai server maupun browser. `candidate-session.ts` mengekspornya kembali
 * supaya pemanggil lama tidak perlu disentuh.
 *
 * Ketiganya keadaan yang TIDAK bisa dikerjakan lagi, dan bedanya cuma sebabnya:
 * kandidat menekan kirim, waktunya habis lalu dikirim sendiri, atau waktunya
 * habis tanpa sempat dikirim. Untuk pertanyaan "masih bisa dikerjakan?"
 * ketiganya menjawab sama.
 */
export function isAttemptFinished(status: AttemptStatus) {
  return (
    status === AttemptStatus.SUBMITTED ||
    status === AttemptStatus.AUTO_SUBMITTED ||
    status === AttemptStatus.EXPIRED
  );
}

/**
 * Kandidat belum menyentuh link tesnya sama sekali: formulir data diri belum
 * diisi DAN tidak ada tes yang dimulai (22 September 2026, keputusan HRD).
 *
 * Hanya keadaan inilah yang boleh diputuskan "tidak lolos" dari tab Psikotes
 * tanpa hasil. Begitu formulirnya terisi, HRD menunggu tesnya selesai lalu
 * memutuskan lewat "Tinjau hasil" — orang yang sudah mulai tidak dihentikan di
 * tengah jalan.
 *
 * Formulir dibaca dari ada-tidaknya kandidat pada sesi, BUKAN dari `status`:
 * sesi yang kedaluwarsa berstatus EXPIRED apa pun yang sudah dikerjakan, jadi
 * status saja tidak bisa membedakan "belum mengisi" dari "sudah mengisi lalu
 * berhenti". Di sini (modul daun) supaya layar dan server memakai aturan yang
 * sama.
 */
export function belumMenyentuhLinkTes(sesi: {
  sudahIsiFormulir: boolean;
  attempts: { status: AttemptStatus }[];
}) {
  return !sesi.sudahIsiFormulir && sesi.attempts.every((a) => a.status === AttemptStatus.NOT_STARTED);
}
