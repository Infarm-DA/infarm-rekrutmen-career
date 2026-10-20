'use client';

import { kelasTombol } from '@/app/hrd/_ui/Tombol';

/**
 * Bagian bawah runner: tombol "Selesai & kirim", atau peringatan kalau masih
 * ada yang kosong.
 *
 * Dipakai ketiga runner supaya perilakunya tidak bercabang — kandidat DISC dan
 * kandidat PAPI harus mendapat perlakuan yang sama persis.
 *
 * Tiga aturan yang dipegang di sini:
 *
 *  1. **Tombol kirim hanya ada kalau semuanya sudah terisi.** Bukan tombol mati
 *     — benar-benar tidak digambar. Tombol mati tidak menjelaskan apa pun:
 *     kandidat menekannya, tidak terjadi apa-apa, lalu mengira aplikasinya
 *     rusak. Yang menempati tempatnya adalah peringatan yang bisa dibaca.
 *
 *  2. **Jawaban tidak lengkap tidak bisa dikirim.** Keputusan HRD, 14 Agustus
 *     2026: mengurangi risiko salah hitung. Tidak ada jalan pintas di layar ini.
 *
 *  3. **Tombolnya ada di soal mana pun.** Dulu ia hanya muncul di soal terakhir,
 *     sehingga kandidat yang mengisi tidak berurutan harus menyusuri kembali
 *     sampai nomor 90 hanya untuk menemukannya.
 *
 * Perlu diingat: aturan nomor 2 hanya berlaku pada pengiriman yang ditekan
 * kandidat. Jawaban yang kehabisan waktu tetap terkirim otomatis apa adanya,
 * termasuk yang belum lengkap — dan engine scoring memang sudah menandai
 * keadaan itu lewat peringatan pada hasilnya.
 */
export default function AksiKirim({
  lengkap,
  sisa,
  satuan,
  sedang,
  onKirim,
  onLompat,
}: {
  lengkap: boolean;
  /** Berapa soal/blok yang belum lengkap. */
  sisa: number;
  /** "soal" untuk PAPI & Belbin, "blok" untuk DISC. */
  satuan: string;
  sedang: boolean;
  onKirim: () => void;
  /** Melompat ke soal pertama yang belum lengkap. */
  onLompat: () => void;
}) {
  if (!lengkap) {
    return (
      <div
        role="status"
        className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-dasar text-amber-900"
      >
        <p className="font-semibold">
          Anda belum selesai mengerjakan, mohon cek {satuan} yang belum lengkap.
        </p>
        <p className="mt-1">
          Masih ada <strong>{sisa}</strong> {satuan} yang belum terisi. Tombol kirim akan muncul
          setelah semuanya lengkap.
        </p>
        <button
          type="button"
          onClick={onLompat}
          className={kelasTombol('utama', 'sedang', 'mt-3')}
        >
          Periksa yang belum terisi
        </button>
      </div>
    );
  }

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4">
      <p className="text-meta text-tinta-redup">Semua {satuan} sudah terisi.</p>
      <button
        type="button"
        onClick={onKirim}
        disabled={sedang}
        className={kelasTombol('utama', 'sedang')}
      >
        {sedang ? 'Mengirim…' : 'Selesai & kirim'}
      </button>
    </div>
  );
}
