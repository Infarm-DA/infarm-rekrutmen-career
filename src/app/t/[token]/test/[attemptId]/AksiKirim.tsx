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
 * | Keadaan        | Hijau                                 | Garis                     |
 * |----------------|---------------------------------------|---------------------------|
 * | belum lengkap  | Berikutnya (soal terakhir: Ke soal yang kosong) | Sebelumnya      |
 * | sudah lengkap  | Selesai & kirim (baris sendiri)       | Sebelumnya · Berikutnya   |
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
 * Tata letak HP (20 November 2026, contoh tampilan B2): dua tombol pindah sama
 * lebar di baris pertama, tombol kirim di BARIS SENDIRI selebar penuh — tiga
 * tombol sebaris di layar 360 px berjejal, dan "Mengirim…" mendorong yang lain
 * terlipat. Di soal terakhir yang belum lengkap, tombol hijau tidak pernah mati
 * tanpa arah: ia jadi "Ke soal yang kosong".
 *
 * Baris keadaannya tidak lagi menyebut ANGKA (20 November 2026): jumlah yang
 * belum diisi sudah tertulis di ringkasan deret nomor (`DeretNomor`), dan dua
 * angka yang sama di dua tempat terbaca seperti dua hal. `sisa` tetap diterima
 * supaya pemanggil tidak perlu disentuh.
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
  /** Berapa soal/blok yang belum lengkap (tidak lagi ditampilkan di sini). */
  sisa: number;
  /** "soal" untuk PAPI & Belbin, "blok" untuk DISC. */
  satuan: string;
  sedang: boolean;
  onKirim: () => void;
  /** Melompat ke soal pertama yang belum lengkap. */
  onLompat: () => void;
}) {
  const keKosong = !lengkap && !bisaMaju;
  return (
    <>
      <div className="mt-6 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onSebelumnya}
          disabled={!bisaMundur}
          className={kelasTombol('sekunder', 'sedang', 'w-full disabled:opacity-40')}
        >
          Sebelumnya
        </button>
        {lengkap ? (
          <button
            type="button"
            onClick={onBerikutnya}
            disabled={!bisaMaju}
            className={kelasTombol('sekunder', 'sedang', 'w-full disabled:opacity-40')}
          >
            Berikutnya
          </button>
        ) : (
          <button
            type="button"
            onClick={keKosong ? onLompat : onBerikutnya}
            className={kelasTombol('utama', 'sedang', 'w-full')}
          >
            {keKosong ? 'Ke soal yang kosong' : 'Berikutnya'}
          </button>
        )}
        {lengkap && (
          <button
            type="button"
            onClick={onKirim}
            disabled={sedang}
            className={kelasTombol('utama', 'sedang', 'col-span-2 w-full')}
          >
            {sedang ? 'Mengirim…' : 'Selesai & kirim'}
          </button>
        )}
      </div>

      {/* Ketiadaan tombol kirim tetap DIKATAKAN (aturan 1), satu kalimat pendek. */}
      {!lengkap && (
        <p role="status" className="mt-3 text-meta text-tinta-redup">
          Tombol kirim muncul setelah semua {satuan} terisi.
        </p>
      )}
    </>
  );
}
