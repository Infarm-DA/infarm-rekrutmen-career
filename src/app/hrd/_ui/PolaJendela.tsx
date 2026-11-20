'use client';

import { IconTutup } from './Icons';
import { kelasTombol } from './Tombol';

/**
 * Potongan POLA JENDELA KERJA (disetujui pemilik 20 November 2026, putaran 3).
 *
 * Satu tempat untuk tujuh aturan pola, supaya jendela yang ditulis ulang tidak
 * masing-masing menyusun bentuknya sendiri — yang menulis sendiri suatu hari ada
 * satu yang tertinggal (alasan yang sama dengan kartu putih di `Modal`):
 *
 *  1. lebar baku 900px → `<Modal lebar="kerja">`; penegasan kecil tetap kecil;
 *  2. judul pendek tanpa "&" dan tanpa angka; nama/jumlah + lowongan di baris
 *     kecil di bawahnya (`Kepala.sub`, atau `keterangan` pada `Modal`);
 *  3. `Bagian` bernomor: judul tebal 15px + paling banyak satu kalimat inti;
 *     keterangan lain lewat `Info` (ⓘ abu kecil) atau `Lipat`;
 *  4. pilihan yang akibatnya berbeda → `KartuPilih` berketerangan;
 *  5. `YangAkanTerjadi` di setiap jendela yang mengirim sesuatu (siapa menerima
 *     apa, termasuk salinan untuk HRD);
 *  6. satu tombol utama berlabel akibatnya; kalau mati → `SebabMati` (jingga);
 *  7. (halaman tes HP — bukan di sini).
 */

/** Satu bagian bernomor: judul tegas + satu kalimat inti. */
export function Bagian({
  nomor,
  judul,
  inti,
  children,
}: {
  nomor?: number;
  judul: string;
  inti?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className={`grid gap-x-4 gap-y-3 ${nomor !== undefined ? 'sm:grid-cols-[28px_1fr]' : ''}`}>
      {nomor !== undefined && (
        <span className="hidden h-7 w-7 items-center justify-center rounded-full bg-brand-50 text-isi font-semibold text-brand-800 sm:flex">
          {nomor}
        </span>
      )}
      <div className="min-w-0">
        <h3 className="text-[15px] font-semibold leading-7 text-tinta">{judul}</h3>
        {inti && <p className="mb-3 text-isi text-tinta-redup">{inti}</p>}
        {children}
      </div>
    </section>
  );
}

/** Pilihan berbentuk kartu: judul + satu baris keterangan. Bungkus dengan `role="radiogroup"`. */
export function KartuPilih({
  aktif,
  mati,
  onPilih,
  judul,
  ket,
}: {
  aktif: boolean;
  mati?: boolean;
  onPilih: () => void;
  judul: string;
  ket?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={aktif}
      disabled={mati}
      onClick={onPilih}
      className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
        aktif ? 'border-brand-600 bg-brand-25 ring-1 ring-brand-600' : 'border-zinc-200 bg-white hover:border-zinc-300'
      }`}
    >
      <span
        className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 ${
          aktif ? 'border-brand-600 bg-white ring-[3px] ring-inset ring-brand-600' : 'border-zinc-300'
        }`}
      />
      <span className="min-w-0">
        <span className="block text-dasar font-medium text-tinta">{judul}</span>
        {ket && <span className="block text-meta text-tinta-redup">{ket}</span>}
      </span>
    </button>
  );
}

/** Keterangan kecil abu-abu bertanda ⓘ. */
export function Info({ children, className = 'mt-2' }: { children: React.ReactNode; className?: string }) {
  return <p className={`${className} text-meta text-tinta-redup`}>ⓘ {children}</p>;
}

/** Lipatan untuk keterangan atau isian yang jarang dipakai. */
export function Lipat({ ringkas, terbuka, children }: { ringkas: React.ReactNode; terbuka?: boolean; children: React.ReactNode }) {
  return (
    <details className="group mt-3" open={terbuka}>
      <summary className="cursor-pointer text-isi font-medium text-brand-700 hover:text-brand-800">{ringkas}</summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}

/**
 * Kotak "Yang akan terjadi": siapa menerima apa. Isi `children` dengan `<li>`.
 * Salinan untuk HRD (alamat pengirim / hrd@) WAJIB ikut disebut kalau ada.
 */
export function YangAkanTerjadi({ children, judul = 'Yang akan terjadi' }: { children: React.ReactNode; judul?: string }) {
  return (
    <section className="rounded-xl bg-zinc-50 px-4 py-3.5" aria-label={judul}>
      <p className="text-isi font-semibold text-tinta">{judul}</p>
      <ul className="mt-2 space-y-1.5 text-isi text-tinta">{children}</ul>
    </section>
  );
}

/** Sebab tombol utama mati — jingga & terlihat, bukan abu kecil. Taruh di kaki, di kiri tombol. */
export function SebabMati({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <span className="mr-auto text-isi font-medium text-amber-700" role="status">
      {children}
    </span>
  );
}

/** Kepala jendela kerja: judul Montserrat 20/700, baris kecil di bawahnya, ✕. */
export function Kepala({ judul, sub, tutup }: { judul: string; sub?: React.ReactNode; tutup: () => void }) {
  return (
    <div className="flex shrink-0 items-start gap-3 border-b border-zinc-100 px-7 pb-4 pt-5">
      <div className="min-w-0 flex-auto">
        <h2 className="m-0 font-judul text-[20px] font-bold leading-[26px] text-tinta">{judul}</h2>
        {sub && <p className="m-0 mt-1 break-words text-isi text-tinta-redup">{sub}</p>}
      </div>
      <button
        type="button"
        onClick={tutup}
        aria-label="Tutup"
        title="Tutup"
        className={kelasTombol('sekunder', 'ikon', 'h-[37px] w-[37px] !p-0')}
      >
        <IconTutup className="h-[18px] w-[18px]" />
      </button>
    </div>
  );
}

/** Kaki jendela kerja: tombol kanan; `SebabMati`/kemajuan di kiri (`mr-auto`). */
export function Kaki({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-zinc-100 bg-white px-7 py-3.5">
      {children}
    </div>
  );
}
