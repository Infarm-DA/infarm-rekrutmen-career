'use client';

import Link from 'next/link';
import { Fragment } from 'react';
/**
 * Bilah sub-tab bergaris bawah.
 *
 * Bentuk ini diambil dari `ui-reference/` dan menggantikan tombol berlatar penuh
 * yang dipakai sebelumnya. Bukan soal selera: tombol berlatar penuh memakan
 * tinggi dua kali lipat dan membungkus jadi beberapa baris begitu tabnya lebih
 * dari empat — di layar 1366px, bilah tab halaman Progress rekrutmen memakan
 * seperempat tinggi layar sebelum satu baris data pun terlihat. Bilah bergaris
 * bawah tinggal satu baris, dan sisanya digulir mendatar.
 *
 * Dijadikan komponen karena empat halaman memakainya. Kalau ditulis ulang di
 * tiap halaman, suatu hari ada satu yang beda sendiri — dan yang menemukannya
 * adalah orang yang mengira sedang membuka halaman yang lain.
 *
 * Tiga hal yang TIDAK ada di mockup dan sengaja dipertahankan, karena ketiganya
 * menjawab masalah yang nyata:
 *
 *  - **angka per tab** — dipakai HRD membagi pekerjaan;
 *  - **titik hijau** (`menunggu`) — memisahkan yang bolanya di tangan kita dari
 *    yang sedang menunggu orang lain;
 *  - **latar amber pada angkanya** (`perhatian`) — untuk tab yang isinya menuntut
 *    tindakan, karena judul tab tidak bisa mengatakannya.
 */

export type ButirTab<K extends string> = {
  kunci: K;
  teks: string;
  /**
   * Alamat tab ini, kalau tab yang sedang dibuka memang tinggal di alamat.
   *
   * Diisi → tabnya digambar sebagai TAUTAN, bukan tombol. Bedanya bukan
   * kerapian: Next.js menyiapkan halaman tujuan lebih dulu begitu tetikus
   * mendekat, sementara tombol baru mulai memuat sesudah ditekan. Pada bilah
   * yang tabnya berpindah halaman, selisih itu yang menentukan ia terasa
   * seketika atau tersendat. Ikutannya: tombol "kembali" peramban berfungsi,
   * dan alamat satu tab bisa disalin apa adanya.
   *
   * Dikosongkan → tetap tombol, seperti sebelumnya. Bilah yang isinya cuma
   * berpindah tampilan di halaman yang sama (jendela hasil psikotes, Dokumen &
   * Form) memang tidak punya alamat sendiri.
   */
  href?: string;
  /** Angka di sebelah judul. Dihilangkan kalau tidak diisi. */
  jumlah?: number;
  /** Ikon di kiri judul, ukurannya diserahkan ke pemanggil (`h-4 w-4`). */
  ikon?: React.ReactNode;
  /** Angka berlatar amber: ada yang perlu dikerjakan di tab ini. */
  perhatian?: boolean;
  /** Titik hijau: yang ditunggu di tab ini adalah HRD sendiri. */
  menunggu?: boolean;
  /**
   * Teks redup di sebelah judul (21 Oktober 2026) — nama samaran tes di
   * jendela hasil psikotes ("Tes PAPI Kostick  Tes A", mockup
   * `Psikotes-TinjauHasil`). Pertanyaan kandidat datang memakai samarannya.
   */
  samping?: string;
  /**
   * Tooltip tab (23 November 2026): nama samaran tes di Tinjau hasil, dan
   * kalimat keterangan sub-tab Progress rekrutmen — dulu tertulis di layar.
   */
  judul?: string;
  /** Lencana kecil di sebelah judul — "SoW tidak disetujui", misalnya. */
  lencana?: { teks: string; nada: 'amber' | 'abu' | 'hijau' };
  /**
   * Garis tegak "|" di depan tab ini (21 Oktober 2026) — memisahkan kelompok
   * tab, mis. tab tertutup Progress rekrutmen dari tab perjalanannya.
   */
  pemisahSebelum?: boolean;
};

export function BilahTab<K extends string>({
  butir,
  aktif,
  onPilih,
  label,
  pola = false,
}: {
  butir: ButirTab<K>[];
  aktif: K;
  onPilih: (kunci: K) => void;
  /**
   * Bentuk pola halaman (mockup halaman 28 November 2026): teks 14px, hijau &
   * abu token jendela, angka berlencana hijau/abu muda. Dipakai Pengaturan
   * lowongan & Psikotes; bilah lain tetap bentuk lama.
   */
  pola?: boolean;
  /** Nama bilahnya untuk pembaca layar — "Sub-tab dokumen", misalnya. */
  label: string;
}) {
  return (
    // Garis bawahnya di WADAH, bukan di tiap tombol: kalau di tombol, tab
    // terakhir menyisakan potongan garis yang berhenti di tengah layar.
    <div
      role="tablist"
      aria-label={label}
      // Jarak antar-tab 22px dan teks 13px, mengikuti mockup Oktober 2026
      // (bagian 8.4). Bilah tetap SATU baris yang digulir mendatar, bukan
      // membungkus: tab yang pindah baris mengubah letak tab lain setiap kali
      // satu angka bertambah digitnya.
      //
      // Garisnya BAYANGAN DALAM, bukan border + `-mb-px` pada tab (21 Oktober
      // 2026). `overflow-x-auto` ikut membuat arah tegak bisa digulir, dan
      // tab yang menjorok 1px ke border memunculkan scrollbar TEGAK berpanah
      // ▲▼ di ujung bilah — tanpa ada yang bisa digulir. Bayangan dalam
      // digambar di dalam kotak, jadi tidak ada yang menjorok; garis hijau tab
      // aktif tetap menutupinya karena anak digambar di atas bayangan induk.
      className="flex gap-[22px] overflow-x-auto overflow-y-hidden [box-shadow:inset_0_-1px_0_theme(colors.zinc.200)]"
    >
      {butir.map((b) => {
        const dipilih = b.kunci === aktif;
        const gaya = `flex shrink-0 items-center gap-1.5 border-b-2 px-0.5 py-2.5 ${pola ? 'text-dasar' : 'text-isi'} transition ${
          dipilih
            ? pola
              ? 'border-jendela-hijau font-semibold text-jendela-hijau hover:text-jendela-hijau'
              : 'border-brand-600 font-semibold text-brand-600 hover:text-brand-600'
            : pola
              ? 'border-transparent font-medium text-jendela-abu hover:text-jendela-teks'
              : 'border-transparent font-medium text-zinc-600 hover:text-tinta'
        }`;
        /**
         * Tautan atau tombol — bentuknya sama persis, yang berbeda cuma
         * elemennya. Ditulis begini, bukan dua cabang yang menyalin seluruh
         * isinya: salinan kedua pasti menyimpang suatu hari, dan yang
         * menyimpang di sini muncul sebagai satu bilah yang angkanya digambar
         * berbeda dari bilah di sebelahnya.
         *
         * `onPilih` tetap dipanggil pada jalur tautan: halaman memang berpindah
         * sendiri, tapi pemanggilnya masih perlu membereskan keadaan yang tidak
         * ikut berpindah — centangan tindakan massal, misalnya.
         */
        const isi = (
          <>
            {b.menunggu && (
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"
                aria-label="menunggu tindakan"
              />
            )}
            {/* Tab tanpa angka tapi bertanda `perhatian` tetap perlu penanda.
                Tanpa ini, `perhatian` diam-diam tidak berakibat apa pun pada
                bilah yang tabnya tidak berangka — dan yang mengandalkannya
                (jendela hasil psikotes: test yang angkanya belum bisa dibaca)
                tampak baik-baik saja. */}
            {b.perhatian && b.jumlah === undefined && (
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
                aria-label="perlu diperiksa"
              />
            )}
            {b.ikon}
            <span className="whitespace-nowrap">{b.teks}</span>
            {b.samping && (
              <span className="whitespace-nowrap text-meta font-normal text-tinta-redup">{b.samping}</span>
            )}
            {b.lencana && (
              <span
                className={`whitespace-nowrap rounded-full px-2 py-0.5 text-label font-semibold ${
                  b.lencana.nada === 'amber'
                    ? 'bg-amber-100 text-amber-800'
                    : b.lencana.nada === 'hijau'
                      ? 'bg-brand-100 text-brand-800'
                      : 'bg-zinc-100 text-zinc-600'
                }`}
              >
                {b.lencana.teks}
              </span>
            )}
            {b.jumlah !== undefined && (
              <span
                className={`rounded-full px-[7px] text-label font-semibold tabular-nums ${
                  dipilih
                    ? pola
                      ? 'bg-jendela-hijau-muda text-jendela-hijau'
                      : 'bg-brand-100 text-brand-800'
                    : b.perhatian
                      ? 'bg-amber-100 text-amber-800'
                      : pola
                        ? 'bg-jendela-garis-bagian text-jendela-isi'
                        : 'bg-zinc-100 text-zinc-600'
                }`}
              >
                {b.jumlah}
              </span>
            )}
          </>
        );

        // Sifat yang sama untuk keduanya, ditulis sekali.
        const sifat = {
          role: 'tab' as const,
          'aria-selected': dipilih,
          onClick: () => onPilih(b.kunci),
          className: gaya,
          title: b.judul,
        };

        const tab = b.href ? (
          <Link href={b.href} {...sifat}>
            {isi}
          </Link>
        ) : (
          <button type="button" {...sifat}>
            {isi}
          </button>
        );

        return (
          <Fragment key={b.kunci}>
            {b.pemisahSebelum && (
              <span aria-hidden className="flex shrink-0 select-none items-center text-isi text-zinc-300">
                |
              </span>
            )}
            {tab}
          </Fragment>
        );
      })}
    </div>
  );
}
