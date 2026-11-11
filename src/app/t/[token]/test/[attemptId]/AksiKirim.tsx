'use client';

import { kelasTombol } from '@/app/hrd/_ui/Tombol';

/**
 * Bagian bawah runner DISC, PAPI, dan Belbin: Sebelumnya · Berikutnya ·
 * Selesai & kirim, ditambah satu baris keadaan.
 *
 * Dipakai ketiga runner supaya perilakunya tidak bercabang — kandidat DISC dan
 * kandidat PAPI harus mendapat perlakuan yang sama persis. Sejak 27 Oktober
 * 2026 tombol pindah soal ikut dipegang di sini, karena yang perlu dijaga
 * justru HUBUNGAN antara keduanya: **hanya satu tombol hijau di layar pada
 * satu waktu** (permintaan HRD). Dulu Berikutnya dan Selesai & kirim
 * sama-sama hijau begitu semua terisi, dan kandidat tidak tahu harus menekan
 * yang mana.
 *
 * | Keadaan        | Hijau            | Garis                     |
 * |----------------|------------------|---------------------------|
 * | belum lengkap  | Berikutnya       | Sebelumnya                |
 * | sudah lengkap  | Selesai & kirim  | Sebelumnya · Berikutnya   |
 *
 * Tiga aturan lama yang tetap dipegang:
 *
 *  1. **Tombol kirim hanya ada kalau semuanya sudah terisi.** Bukan tombol mati
 *     — benar-benar tidak digambar. Tombol mati tidak menjelaskan apa pun:
 *     kandidat menekannya, tidak terjadi apa-apa, lalu mengira aplikasinya
 *     rusak. Yang menempati tempatnya adalah keterangan yang bisa dibaca.
 *
 *  2. **Jawaban tidak lengkap tidak bisa dikirim.** Keputusan HRD, 14 Agustus
 *     2026: mengurangi risiko salah hitung. Tidak ada jalan pintas di layar ini.
 *
 *  3. **Tombolnya ada di soal mana pun.** Dulu ia hanya muncul di soal terakhir,
 *     sehingga kandidat yang mengisi tidak berurutan harus menyusuri kembali
 *     sampai nomor 90 hanya untuk menemukannya.
 *
 * Kotak kuning "Anda belum selesai mengerjakan" beserta tombol hijau "Periksa
 * yang belum terisi" diganti SATU baris kecil bertautan (27 Oktober 2026):
 * deret nomor di bawahnya sudah menandai mana yang kosong, dan kotak sebesar
 * itu yang tampil sejak soal pertama terbaca seperti kesalahan.
 *
 * Perlu diingat: aturan nomor 2 hanya berlaku pada pengiriman yang ditekan
 * kandidat. Jawaban yang kehabisan waktu tetap terkirim otomatis apa adanya,
 * termasuk yang belum lengkap — dan engine scoring memang sudah menandai
 * keadaan itu lewat peringatan pada hasilnya.
 */
export default function AksiKirim({
  bisaMundur,
  bisaMaju,
  onSebelumnya,
  onBerikutnya,
  lengkap,
  sisa,
  satuan,
  sedang,
  onKirim,
  onLompat,
}: {
  bisaMundur: boolean;
  bisaMaju: boolean;
  onSebelumnya: () => void;
  onBerikutnya: () => void;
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
  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onSebelumnya}
            disabled={!bisaMundur}
            className={kelasTombol('sekunder', 'sedang', 'disabled:opacity-40')}
          >
            Sebelumnya
          </button>
          {lengkap && (
            <button
              type="button"
              onClick={onBerikutnya}
              disabled={!bisaMaju}
              className={kelasTombol('sekunder', 'sedang', 'disabled:opacity-40')}
            >
              Berikutnya
            </button>
          )}
        </div>

        {lengkap ? (
          <button
            type="button"
            onClick={onKirim}
            disabled={sedang}
            className={kelasTombol('utama', 'sedang')}
          >
            {sedang ? 'Mengirim…' : 'Selesai & kirim'}
          </button>
        ) : (
          <button
            type="button"
            onClick={onBerikutnya}
            disabled={!bisaMaju}
            className={kelasTombol('utama', 'sedang', 'disabled:opacity-40')}
          >
            Berikutnya
          </button>
        )}
      </div>

      <p role="status" className="mt-4 text-meta">
        {lengkap ? (
          <span className="text-brand-800">Semua {satuan} sudah terisi.</span>
        ) : (
          <span className="text-amber-900">
            {sisa} {satuan} belum terisi. Tombol kirim muncul setelah semua terisi.{' '}
            <button type="button" onClick={onLompat} className="font-medium text-brand-600 underline hover:text-brand-750">
              Buka yang kosong
            </button>
          </span>
        )}
      </p>
    </>
  );
}
