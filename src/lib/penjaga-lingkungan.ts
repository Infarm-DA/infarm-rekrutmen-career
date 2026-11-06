/**
 * Penjaga saat modul dimuat: lingkungan uji yang menunjuk produksi berhenti sebelum apa pun menyambung.
 *
 * Berkas sendiri, diimpor `prisma.ts` DAN `env.ts`. Sebelum 6 November 2026 penjaganya hanya di
 * `env.ts`, dan halaman /t, /s, /u serta route kirim jawaban & sisa waktu sampai ke database tanpa
 * memuat berkas itu. `prisma.ts` tidak bisa mengimpor `env.ts` langsung: env.ts mewajibkan seluruh
 * variabel aplikasi, yang tidak dimiliki skrip. Di produksi `periksaLingkungan()` selalu kosong.
 */
import { periksaLingkungan } from './lingkungan';

const tolak = periksaLingkungan(process.env);
if (tolak.length) {
  throw new Error(`Lingkungan uji ditolak:\n${tolak.map((t) => `  - ${t}`).join('\n')}`);
}
