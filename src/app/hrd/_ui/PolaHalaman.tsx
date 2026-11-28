import Link from 'next/link';

/**
 * POLA HALAMAN (usulan 23 November 2026, contoh — belum disetujui pemilik).
 *
 * Turunan pola jendela (`PolaJendela.tsx`): token warna `jendela-*` yang sama,
 * jenjang huruf yang sama satu tingkat lebih besar untuk judul bagian. Aturannya
 * ditulis di `audit-halaman-2026-11-23/pola-halaman.md`:
 *
 *  1. lima tingkat huruf: judul halaman 24/700 · judul bagian 17/600 · label
 *     12/600 abu · isi 14 · keterangan 13 abu; angka 28/700;
 *  2. teks tiga warna: tinta, abu, samar (jingga hanya untuk yang mendesak);
 *  3. antarbagian 32px, judul → isi 12px, satu kartu per bagian;
 *  4. yang mendesak bergaris kiri jingga & di depan; yang 0 redup;
 *  5. paling banyak satu kalimat keterangan per bagian, sisanya ⓘ;
 *  6. keadaan kosong = satu kalimat yang menyebut sebabnya;
 *  7. label tanpa huruf kapital.
 *
 * Server component (tanpa `'use client'`), jadi bisa dipakai halaman server.
 */

/** Satu bagian halaman: judul tegas + paling banyak satu kalimat + isinya. */
export function BagianHalaman({
  judul,
  inti,
  kanan,
  children,
  className = 'mt-8',
  skala = 'lama',
}: {
  judul: React.ReactNode;
  /** Paling banyak SATU kalimat. Penjelasan lain lewat `InfoHalaman`. */
  inti?: React.ReactNode;
  /** Ringkasan pendek atau kendali sebaris dengan judul, rata kanan. */
  kanan?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  /**
   * 'lama' = 17/600 Geist (halaman Kandidat & Pengguna, 23 Nov). 's05' = aturan
   * skala huruf terbaru (mockup S-05, 27 November 2026): judul bagian
   * Montserrat 16/700 — dipakai halaman yang diterapkan 28 November 2026.
   */
  skala?: 'lama' | 's05';
}) {
  return (
    <section className={className}>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        {/* font-sans: h2 di globals.css otomatis Montserrat; judul bagian memakai Geist seperti popup. */}
        <h2 className={skala === 's05' ? KELAS_JUDUL_BAGIAN_S05 : 'm-0 font-sans text-[17px] font-semibold leading-6 text-jendela-teks'}>
          {judul}
        </h2>
        {kanan && <div className="flex flex-wrap items-center gap-3 text-isi text-jendela-abu">{kanan}</div>}
      </div>
      {inti && <p className="m-0 mt-1 text-isi text-jendela-abu">{inti}</p>}
      {children && <div className="mt-3">{children}</div>}
    </section>
  );
}

/** Judul bagian menurut S-05 (27 Nov 2026): Montserrat 16/700 hitam. */
export const KELAS_JUDUL_BAGIAN_S05 = 'm-0 font-judul text-[16px] font-bold leading-6 text-jendela-teks';

/** Kartu putih satu bagian (sudut 12, garis kartu jendela, tanpa bayangan tebal). */
export const KELAS_KARTU_HALAMAN = 'rounded-xl border border-jendela-garis-kartu bg-white';

/** Keterangan tambahan bertanda ⓘ — sama dengan `Info` di popup. */
export function InfoHalaman({ children, className = 'mt-2' }: { children: React.ReactNode; className?: string }) {
  return <p className={`${className} m-0 text-meta text-jendela-abu`}>ⓘ {children}</p>;
}

/** Keadaan kosong: satu kalimat yang menyebut sebabnya. */
export function KosongHalaman({ children }: { children: React.ReactNode }) {
  return <p className="m-0 px-6 py-5 text-isi text-jendela-abu">{children}</p>;
}

/**
 * Kartu angka yang bisa diklik. `mendesak` > 0 → garis kiri & kalimat jingga;
 * `angka` 0 → redup. Urutannya diatur pemanggil (mendesak di depan, 0 di belakang).
 */
export function KartuAngka({
  href,
  judul,
  angka,
  sub,
  mendesak = 0,
  mendesakTeks,
}: {
  href: string;
  judul: string;
  angka: number;
  sub?: string;
  mendesak?: number;
  mendesakTeks?: string;
}) {
  const desak = mendesak > 0;
  const nol = angka === 0;
  return (
    <Link
      href={href}
      className={`${KELAS_KARTU_HALAMAN} group block px-5 py-4 transition hover:border-jendela-garis-isian hover:bg-jendela-panel ${
        desak ? 'border-l-[3px] border-l-jendela-kurang' : ''
      }`}
    >
      <span className={`block text-isi font-medium ${nol ? 'text-jendela-samar' : 'text-jendela-teks'}`}>{judul}</span>
      <span
        className={`mt-1 block text-[28px] font-bold leading-8 tabular-nums ${
          desak ? 'text-jendela-kurang' : nol ? 'text-jendela-samar' : 'text-jendela-teks'
        }`}
      >
        {angka}
      </span>
      {desak && mendesakTeks && (
        <span className="mt-1 block text-isi font-semibold text-jendela-kurang">
          {mendesak} {mendesakTeks}
        </span>
      )}
      {sub && !nol && <span className="mt-0.5 block text-meta text-jendela-abu">{sub}</span>}
    </Link>
  );
}
