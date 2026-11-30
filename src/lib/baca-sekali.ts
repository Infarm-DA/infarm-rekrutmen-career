/**
 * Pembacaan yang cukup SEKALI PER PERMINTAAN halaman (optimasi kecepatan #1, 30 November 2026).
 *
 * Layout HRD dan halaman digambar dalam SATU permintaan, dan keduanya dulu membaca hal yang
 * sama berulang-ulang: seluruh corong lamaran (lencana menu + angka tab + "lamaran lain" +
 * "Nomor sama" + lowongan ditutup) dan seluruh ringkasan lowongan. `cache()` React membagi
 * SATU hasil untuk seluruh pembaca dalam satu permintaan — permintaan berikutnya membaca baru.
 *
 * Tiga hal yang jangan diubah tanpa membaca ini:
 *
 *  - **Hanya fungsi TANPA argumen objek.** `cache()` mencocokkan argumen menurut identitas;
 *    saringan objek (`bacaCorongRingkas(where)`) yang ditulis ulang tiap panggilan tidak
 *    pernah cocok — atau lebih buruk, kalau dipakai bersama, cocok untuk saringan yang salah.
 *    Pembaca bersaringan tetap memanggil fungsi aslinya.
 *  - **Fungsi aslinya tidak diubah.** Route API yang menulis lalu membaca (simpan paket →
 *    ringkas ulang) tetap memanggil yang asli. Di luar penggambaran server component, React
 *    tidak punya penyimpan per permintaan dan `cache()` hanya meneruskan panggilan.
 *  - **Paket npm `react` 18.3.1 tidak punya `cache`** (yang punya React bawaan Next untuk
 *    server component). Skrip Node (`cek:*`, uji) yang mengimpor berkas ini mendapat
 *    pemanggilan biasa, bukan galat.
 *
 * Hasilnya DIBAGI, jadi pemakainya tidak boleh mengubah isi larik/objeknya.
 */
import { StatusKirim } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { SURAT_BUKAN_GANDA } from '@/lib/ganda-saring';
import { bacaCorongRingkas } from '@/lib/hitung-tab';
import { ringkasSemuaLowongan } from '@/lib/screening-paket';
import { sekaliPerPermintaan } from '@/lib/sekali-per-permintaan';

/** Seluruh lowongan + paket tahapnya (`ringkasSemuaLowongan()`), sekali per permintaan. */
export const ringkasLowonganSekali = sekaliPerPermintaan(() => ringkasSemuaLowongan());

/** Seluruh corong lamaran TANPA saringan (`bacaCorongRingkas({})`), sekali per permintaan. */
export const corongPenuhSekali = sekaliPerPermintaan(() => bacaCorongRingkas({}));

/** Jumlah surat gagal terkirim (lencana menu & halaman Kandidat), sekali per permintaan. */
export const suratGagalSekali = sekaliPerPermintaan(() =>
  prisma.mailDelivery.count({ where: { status: StatusKirim.GAGAL, ...SURAT_BUKAN_GANDA } }),
);

/** Baris corong satu permintaan — bentuk yang dikembalikan `bacaCorongRingkas()`. */
export type BarisCorong = Awaited<ReturnType<typeof bacaCorongRingkas>>[number];
