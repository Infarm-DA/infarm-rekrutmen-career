'use client';

import { useState } from 'react';
import Modal from './Modal';
import { tombolJendela } from './PolaJendela';

/**
 * Perombakan penegasan (putaran 6, 3 Desember 2026 — mockup `PenegasanDaftar` &
 * `PenegasanContoh`, kajian 2 Des bagian 2). Tiga tingkat, aturannya di
 * `src/lib/penegasan.ts` (daftar 28 tindakan, dikunci `cek:penegasan`):
 *
 * - **0 · tanpa** — langsung jalan.
 * - **1 · ringkas di tempat** — TIDAK PERNAH pop-up. Tombol berubah jadi pertanyaan
 *   + "Batal / Ya, …" di tempat yang sama: baris (`TanyaBaris`), bilah massal
 *   (`TanyaBilah`), atau kaki jendela (`TanyaKaki`, pola "Kirim sekarang?").
 * - **2 · kuat** — pop-up: daftar nama + kotak merah akibat + centang wajib, tombol
 *   mati sampai dicentang (`PenegasanKuat`, pola Tidak lolos).
 *
 * Biru tingkat 1 = token `biru-100/biru-800` (keputusan pemilik 3 Des 2026: pengecualian
 * tertulis atas larangan biru — lihat `warna.ts`). Penjaga SERVER tidak berubah; yang
 * berubah hanya layar.
 */

type Tanya = {
  /** "Loloskan ke Psikotes?" — tebal. */
  pertanyaan: React.ReactNode;
  /** Akibat singkat, mis. "Tidak bisa dikembalikan ke Lolos CV." */
  keterangan?: React.ReactNode;
  labelYa: string;
  onBatal: () => void;
  onYa: () => void;
  sedang?: boolean;
  /** Tulisan tombol batal — "Batal" (baris/bilah) atau "Kembali" (kaki jendela). */
  labelBatal?: string;
  varian?: 'utama' | 'bahaya';
  /** Tombol Ya mati (mis. tidak ada kandidat yang memenuhi) — Batal tetap hidup. */
  yaMati?: boolean;
};

const B2 = 'whitespace-nowrap rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-isi text-jendela-teks transition hover:bg-zinc-50 disabled:opacity-50';
const B1 =
  'whitespace-nowrap rounded-lg bg-jendela-hijau px-3.5 py-2 text-isi font-semibold text-white transition hover:bg-jendela-hijau-sentuh disabled:cursor-not-allowed disabled:opacity-50';
const BM = 'whitespace-nowrap rounded-lg bg-rose-700 px-3.5 py-2 text-isi font-semibold text-white transition hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50';

/** Tingkat 1 di BARIS tabel: menggantikan tombol tindakan baris itu, latar biru muda. */
export function TanyaBaris({ pertanyaan, keterangan, labelYa, onBatal, onYa, sedang, labelBatal = 'Batal', varian = 'utama', yaMati }: Tanya) {
  return (
    <span role="group" aria-label="Penegasan" className="flex flex-wrap items-center justify-end gap-2 rounded-lg bg-biru-100/50 px-2 py-1.5">
      <span className="text-isi text-biru-800">
        <strong className="font-semibold">{pertanyaan}</strong>
        {keterangan ? <> {keterangan}</> : null}
      </span>
      <button type="button" className={B2} onClick={onBatal} disabled={sedang}>
        {labelBatal}
      </button>
      <button type="button" className={varian === 'bahaya' ? BM : B1} onClick={onYa} disabled={sedang || yaMati}>
        {sedang ? 'Menyimpan…' : labelYa}
      </button>
    </span>
  );
}

/** Tingkat 1 di BILAH MASSAL: menyebut jumlah + nama + akibat + "Ya, … N". */
export function TanyaBilah({ pertanyaan, keterangan, labelYa, onBatal, onYa, sedang, labelBatal = 'Batal', varian = 'utama', yaMati }: Tanya) {
  return (
    <div role="group" aria-label="Penegasan" className="flex flex-wrap items-center gap-3 rounded-xl border border-biru-100 bg-biru-100/50 px-[18px] py-3">
      <span className="min-w-0 flex-1 text-isi text-biru-800">
        <strong className="font-semibold">{pertanyaan}</strong>
        {keterangan ? <> {keterangan}</> : null}
      </span>
      <button type="button" className={B2} onClick={onBatal} disabled={sedang}>
        {labelBatal}
      </button>
      <button type="button" className={varian === 'bahaya' ? BM : B1} onClick={onYa} disabled={sedang || yaMati}>
        {sedang ? 'Menyimpan…' : labelYa}
      </button>
    </div>
  );
}

/**
 * Tingkat 1 di KAKI JENDELA (pola "Kirim sekarang?"): isinya fragment untuk
 * diletakkan di dalam kaki yang sudah ada — kalimat di kiri, Kembali / Ya di kanan.
 */
export function TanyaKaki({ pertanyaan, keterangan, labelYa, onBatal, onYa, sedang, labelBatal = 'Kembali', varian = 'utama', yaMati }: Tanya) {
  return (
    <>
      <span className="mr-auto text-isi text-jendela-teks" role="status">
        <strong className="font-semibold">{pertanyaan}</strong>
        {keterangan ? <> {keterangan}</> : null}
      </span>
      <button type="button" className={tombolJendela('sekunder')} onClick={onBatal} disabled={sedang}>
        {labelBatal}
      </button>
      <button type="button" className={tombolJendela(varian === 'bahaya' ? 'bahaya' : 'utama')} onClick={onYa} disabled={sedang || yaMati}>
        {sedang ? 'Menyimpan…' : labelYa}
      </button>
    </>
  );
}

/**
 * Tingkat 2 (kuat): pop-up dengan daftar sasaran, kotak merah akibat, dan centang
 * wajib — tombol "Ya, …" mati sampai dicentang (mockup PenegasanContoh, Buat link baru).
 * `children` = isian tambahan (mis. alasan Ganti link); `lanjutMati` mematikan tombol.
 */
export function PenegasanKuat({
  judul,
  daftar,
  akibat,
  centang,
  labelYa,
  onBatal,
  onYa,
  sedang = false,
  galat,
  lanjutMati = false,
  children,
}: {
  judul: string;
  /** Satu baris per sasaran: "[Nama] · link berlaku sampai …". */
  daftar: React.ReactNode[];
  akibat: React.ReactNode;
  /** "Saya paham link lama akan mati." */
  centang: string;
  labelYa: string;
  onBatal: () => void;
  onYa: () => void;
  sedang?: boolean;
  galat?: string | null;
  lanjutMati?: boolean;
  children?: React.ReactNode;
}) {
  const [paham, setPaham] = useState(false);
  return (
    <Modal
      lebar="kecil"
      tutup={() => {
        if (!sedang) onBatal();
      }}
      tahan={sedang}
      judul={judul}
      kaki={
        <>
          <button type="button" className={tombolJendela('sekunder')} onClick={onBatal} disabled={sedang}>
            Batal
          </button>
          <button type="button" className={tombolJendela('bahaya')} onClick={onYa} disabled={!paham || sedang || lanjutMati}>
            {sedang ? 'Menyimpan…' : labelYa}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-3 text-dasar text-jendela-teks">
        <ul className="m-0 max-h-48 list-none overflow-y-auto rounded-lg border border-jendela-garis-kepala px-3.5 py-2.5">
          {daftar.map((d, i) => (
            <li key={i} className="py-0.5">
              {d}
            </li>
          ))}
        </ul>
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-isi text-rose-800">{akibat}</div>
        {children}
        <label className="flex items-start gap-2 text-isi">
          <input
            type="checkbox"
            checked={paham}
            onChange={(e) => setPaham(e.target.checked)}
            disabled={sedang}
            className="mt-0.5 h-4 w-4 accent-rose-700"
          />
          {centang}
        </label>
        {galat && <p className="m-0 text-meta font-semibold text-jendela-merah">{galat}</p>}
      </div>
    </Modal>
  );
}
