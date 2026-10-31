import { z } from 'zod';
import {
  BATAS_EMAIL,
  BATAS_NAMA,
  BATAS_PERTANYAAN,
  BATAS_TEKS_PANJANG,
  BATAS_MAKS_BARIS,
} from './screening';

/**
 * Skema zod isian kandidat — SATU untuk route `/s/` (`api/screening/[token]`) dan
 * route tes teknis alur gabung (`api/candidate/[token]/tes-teknis`, 9i Tahap 6).
 * Dipindah dari route `/s/` apa adanya: dua salinan batas yang sama pasti
 * menyimpang, dan penyimpangannya muncul di tangan kandidat (lihat `jawaban`).
 */

const nilaiSatu = z.object({
  questionId: z.string().min(1).max(60),
  nilai: z.union([z.string().max(BATAS_TEKS_PANJANG + 1000), z.array(z.string().max(300)).max(100), z.null()]),
});

const jawaban = z.object({
  /**
   * Kelompok berulang (M1b, K-J): entri ber-id judul bagiannya, tiap baris
   * daftar jawaban biasa. Batasnya diturunkan dari `BATAS_MAKS_BARIS`; yang
   * memberi pesan terbaca tetap `periksaIsianKandidat()`.
   */
  baris: z.array(z.array(nilaiSatu).max(BATAS_PERTANYAAN)).max(BATAS_MAKS_BARIS + 5).optional(),
  questionId: z.string().min(1).max(60),
  // Panjangnya dibatasi di sini juga, bukan hanya di pemeriksaan isian: yang di
  // sana memberi pesan yang enak dibaca, yang di sini menolak kiriman yang
  // ukurannya memang dimaksudkan untuk membebani.
  //
  // Angkanya DITURUNKAN dari `BATAS_TEKS_PANJANG`, bukan angka bulat yang
  // kebetulan cukup — alasannya sama dengan `jawaban` di bawah. Kelonggarannya
  // disengaja: yang menolak dengan pesan yang bisa dibaca orang
  // `periksaIsianKandidat()`, dan pemeriksaan itu harus sempat berjalan.
  nilai: z.union([
    z.string().max(BATAS_TEKS_PANJANG + 1000),
    z.array(z.string().max(300)).max(100),
    z.null(),
  ]),
});

/** Isian kandidat — sama untuk SETUJU dan, sejak 20 Oktober 2026, TOLAK ber-SoW. */
export const isianSchema = {
    nama: z.string().max(BATAS_NAMA + 50),
    email: z.string().max(BATAS_EMAIL + 50),
    jabatan: z.string().max(200),
    posisi: z.string().max(200),
    /** Nomor WhatsApp — formulir data diri saja (K-K). */
    telepon: z.string().max(60).optional(),
    /**
     * Batasnya diturunkan dari `BATAS_PERTANYAAN`, BUKAN angka tersendiri
     * (29 Agustus 2026).
     *
     * Sebelumnya `.max(60)`, ditulis waktu form paling panjang masih belasan
     * pertanyaan. Batas penyusunan form dinaikkan 40 → 250 pada 27 Agustus
     * supaya form kandidat Infarm yang ±130 pertanyaan bisa diterbitkan —
     * tetapi angka di sini ikut tertinggal. Akibatnya form itu **bisa disusun,
     * bisa diterbitkan, bisa dibuka kandidat, lalu ditolak saat dikirim**,
     * dengan pesan "Data yang dikirim tidak dikenali" yang tidak menerangkan
     * apa pun dan tidak bisa diperbaiki orang yang membacanya.
     *
     * Tidak ada error di sisi HRD saat itu terjadi: yang menemukannya kandidat,
     * setelah mengisi seratus tiga puluh kotak.
     *
     * Karena itu angkanya sekarang DITURUNKAN dari sumber yang sama. Dua angka
     * untuk satu batas pasti menyimpang lagi suatu hari — dan penyimpangannya
     * muncul persis di titik ini, di tangan orang yang sedang dinilai.
     *
     * Kelonggaran sedikit di atasnya disengaja: tautan yang membawa beberapa
     * form sekaligus (formulir + ujian) menghasilkan jawaban sebanyak jumlah
     * seluruh pertanyaannya, bukan satu form saja.
     */
    jawaban: z.array(jawaban).max(BATAS_PERTANYAAN * 4),
};
