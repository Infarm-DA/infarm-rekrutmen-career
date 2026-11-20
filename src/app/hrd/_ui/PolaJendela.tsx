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
    // Pola B putaran 4 (mockup J04/J08/J09): bulatan 22px SEBARIS dengan judul,
    // isi bagian di bawahnya selebar penuh — bukan kolom nomor tersendiri.
    <section className="min-w-0">
      <h3 className="flex items-center gap-2.5 text-[15px] font-semibold leading-6 text-tinta">
        {nomor !== undefined && (
          <span className="inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-brand-50 text-meta font-medium text-brand-700">
            {nomor}
          </span>
        )}
        {judul}
      </h3>
      {inti && <p className="mt-1 text-meta text-tinta-redup">{inti}</p>}
      {children && <div className="mt-2.5">{children}</div>}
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
      className={`flex items-start gap-2.5 rounded-[10px] text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
        aktif ? 'border-2 border-brand-600 bg-brand-25 p-[11px]' : 'border border-zinc-300 bg-white p-3 hover:border-zinc-400'
      }`}
    >
      <span
        className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 ${
          aktif ? 'border-brand-600 bg-white ring-[3px] ring-inset ring-brand-600' : 'border-zinc-300'
        }`}
      />
      <span className="min-w-0">
        <span className="block text-dasar font-medium text-tinta">{judul}</span>
        {ket && <span className="mt-0.5 block text-meta text-tinta-redup">{ket}</span>}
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
    // Pola B: satu jenis penanda saja (butir bulat), isinya mengikuti pilihan aktif.
    <section className="rounded-[10px] bg-zinc-50 px-4 py-3.5" aria-label={judul}>
      <p className="mb-2 text-dasar font-semibold text-tinta">{judul}</p>
      <ul className="list-disc space-y-1 pl-[18px] text-isi leading-relaxed text-zinc-700 marker:text-zinc-400">{children}</ul>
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
    <div className="flex shrink-0 items-start justify-between gap-3 border-b border-zinc-200 px-7 pb-4 pt-[22px]">
      <div className="min-w-0 flex-auto">
        <h2 className="m-0 text-[20px] font-semibold leading-[26px] text-tinta">{judul}</h2>
        {sub && <p className="m-0 mt-1 break-words text-isi text-tinta-redup">{sub}</p>}
      </div>
      <button
        type="button"
        onClick={tutup}
        aria-label="Tutup"
        title="Tutup"
        className={kelasTombol('sekunder', 'ikon', 'h-9 w-9 !rounded-lg !p-0')}
      >
        <IconTutup className="h-4 w-4" />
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

/** Isian pola B: tinggi 38px, sudut 8px. Dipakai bersama `KELAS_ISIAN` lama tanpa mengubahnya di layar lain. */
export const KELAS_ISIAN_JENDELA =
  'h-[38px] rounded-lg border border-zinc-300 bg-white px-3 text-isi text-tinta outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300 disabled:bg-zinc-50';

/** Garis jingga untuk isian wajib yang masih kosong — HANYA sesudah disentuh / tombol utama ditekan. */
export const KELAS_ISIAN_KURANG = '!border-amber-500 ring-1 ring-amber-500';

/** Kartu pilihan pola B: 3 kolom sama lebar (1 kolom di HP). */
export const KELAS_KISI_KARTU = 'grid gap-2.5 sm:grid-cols-3';

/**
 * Keadaan kosong (mis. lowongan belum punya penilai/user): kotak garis putus,
 * judul, satu kalimat, satu tautan ke Pengaturan lowongan di tab baru.
 */
export function KotakKosong({ judul, ket, tautan, teksTautan }: { judul: string; ket: React.ReactNode; tautan: string; teksTautan: string }) {
  return (
    // Mendatar seperti mockup J01/J08 (tombol di kanan); turun ke bawah di layar sempit.
    <div className="flex flex-col gap-2.5 rounded-[10px] border border-dashed border-zinc-300 px-4 py-3.5 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-auto">
        <p className="text-dasar font-medium text-tinta">{judul}</p>
        <p className="mt-0.5 text-meta text-tinta-redup">{ket}</p>
      </div>
      <a href={tautan} target="_blank" rel="noopener" className={kelasTombol('sekunder', 'kecil', 'shrink-0 self-start sm:self-center')}>
        {teksTautan} ↗
      </a>
    </div>
  );
}

/** Baris pilihan bertanda chip (mis. "Besok 09.00", "7 hari"): pilih cepat, bukan pengganti isian. */
export function ChipCepat({ pilihan, onPilih }: { pilihan: { kunci: string; teks: string; aktif?: boolean }[]; onPilih: (kunci: string) => void }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {pilihan.map((p) => (
        <button
          key={p.kunci}
          type="button"
          onClick={() => onPilih(p.kunci)}
          aria-pressed={p.aktif ?? false}
          className={`rounded-full border px-2.5 py-1 text-meta transition ${
            p.aktif ? 'border-brand-600 bg-brand-25 text-brand-700' : 'border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400'
          }`}
        >
          {p.teks}
        </button>
      ))}
    </div>
  );
}
