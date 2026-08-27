'use client';

import { useEffect } from 'react';

/**
 * Jendela mengambang di atas halaman.
 *
 * Ada karena "Catat lamaran" dan "Impor CSV Glints" sebelumnya membuka panel
 * yang **mendorong tabel ke bawah**: HRD yang sedang membaca baris tertentu
 * kehilangan tempatnya, dan setelah menutup panelnya harus mencari ulang. Yang
 * mengambang meninggalkan tabelnya di tempat.
 *
 * Tiga hal yang dijaga di sini, dan ketiganya soal bisa keluar lagi:
 *
 *  - **Esc menutup.** Jendela yang hanya bisa ditutup dengan menemukan tombol
 *    silang kecil adalah jendela yang membuat orang menutup seluruh tabnya.
 *  - **Menekan latar gelap menutup**, tapi menekan di dalam isinya tidak —
 *    kalau tidak, satu geseran saat memilih teks akan membuang isian yang
 *    sedang diketik.
 *  - **Isinya bergulir sendiri**, bukan halaman di belakangnya. Form panjang di
 *    layar pendek harus tetap bisa dicapai ujungnya.
 *
 * **Kartu putihnya disediakan DI SINI, bukan oleh isinya** (27 Agustus 2026).
 * Sebelumnya tiap pemakai menyusun kartunya masing-masing, dan lima di antaranya
 * lupa — isinya tergambar langsung di atas lapisan gelap yang buram, jadi
 * tulisannya nyaris tidak terbaca dan tombol bergaris tepi tidak lagi kelihatan
 * seperti tombol. Kegagalannya tidak memunculkan error apa pun; yang
 * menemukannya orang yang sedang memakainya. Bentuk kartu yang ditulis ulang di
 * tiap pemakai cepat atau lambat ada satu yang tertinggal.
 */
export default function Modal({
  tutup,
  children,
  label,
  tinggiTetap = false,
  lebar = false,
}: {
  tutup: () => void;
  children: React.ReactNode;
  /** Dibaca pembaca layar sebagai nama jendelanya. */
  label?: string;
  /**
   * Mengunci tinggi kartunya setinggi layar dan menjadikannya kolom flex,
   * supaya isinya sendiri yang mengatur bagian mana yang bergulir.
   *
   * Dipakai jendela yang kepala dan tombol keputusannya harus tetap terlihat
   * selagi isinya digulir — pada jendela panjang, tombol yang ikut terdorong ke
   * bawah membuat orang mengira keputusannya belum bisa diambil. Bawaannya
   * `false`: jendela pendek yang dikunci tingginya justru menyisakan ruang
   * kosong di bawah tombolnya.
   */
  tinggiTetap?: boolean;
  /**
   * Melebarkan kartunya dari `max-w-3xl` jadi `max-w-6xl`.
   *
   * Dipakai jendela yang isinya grafik — radar Belbin dan PAPI, tiga grafik
   * DISC bersebelahan, kurva Kraepelin. Pada lebar biasa grafik itu terjepit
   * jadi lajur sempit, dan yang hilang justru bentuk sebarannya: itulah satu-
   * satunya hal yang dibaca orang dari sebuah grafik.
   */
  lebar?: boolean;
}) {
  useEffect(() => {
    function tekan(e: KeyboardEvent) {
      if (e.key === 'Escape') tutup();
    }
    window.addEventListener('keydown', tekan);

    // Halaman di belakangnya dikunci supaya dua bidang tidak bergulir sekaligus.
    // Nilai aslinya disimpan, bukan diasumsikan kosong: kalau ada jendela lain
    // yang juga menguncinya, mengembalikannya ke '' akan membuka kunci yang
    // masih dibutuhkan yang lain.
    const asli = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', tekan);
      document.body.style.overflow = asli;
    };
  }, [tutup]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onClick={tutup}
      // Jarak ke tepi layar dibuat tipis pada jendela lebar: yang dikorbankan
      // oleh jarak itu adalah lebar grafiknya sendiri.
      className={`fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 backdrop-blur-sm ${
        lebar ? 'p-2 sm:p-4' : 'p-4 sm:p-8'
      }`}
    >
      <div
        // Penekanan di dalam isinya tidak diteruskan ke latar. Tanpa ini, memilih
        // teks di dalam form bisa berakhir dengan jendelanya tertutup dan
        // isiannya hilang.
        onClick={(e) => e.stopPropagation()}
        className={`w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl ${
          lebar ? 'max-w-6xl' : 'max-w-3xl'
        } ${
          tinggiTetap ? 'flex max-h-[calc(100vh-2rem)] flex-col sm:max-h-[calc(100vh-4rem)]' : ''
        }`}
      >
        {children}
      </div>
    </div>
  );
}
