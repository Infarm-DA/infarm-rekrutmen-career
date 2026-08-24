import { AttemptStatus } from '@prisma/client';

/**
 * "Sudah selesai" untuk satu pengerjaan test.
 *
 * BERDIRI DI BERKASNYA SENDIRI, dan itu bukan kerapian. Fungsi ini tadinya di
 * `candidate-session.ts`, yang menarik `candidate-token.ts` dan lewat situ
 * `node:crypto`. Begitu satu komponen `'use client'` ikut memakainya —
 * jendela "Buka kembali" di halaman Progress rekrutmen — seluruh rantai itu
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
