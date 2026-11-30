'use client';

/**
 * "Riwayat lamaran kandidat ini" (mockup R-02, 27 November 2026) — SATU bagian di Detail
 * kandidat, di atas Kontak. Putaran 2 (hari yang sama): bagian "Lamaran lain dari
 * kandidat ini" dilebur ke sini — dulu keduanya menampilkan lamaran yang sama dua kali.
 *
 * Satu paragraf rata kanan-kiri per lamaran lain dari orang yang sama (email ATAU nomor),
 * terbaru dulu; kalimatnya `kalimatRiwayatLamaran()` / `kalimatGanda()` (murni, `cek:tahap`).
 * Tindakan yang dulu di "Lamaran lain" ada di baris tautan di bawah paragrafnya:
 * Buka lamaran · Lihat hasil psikotes · Batalkan tanda ganda · Tandai lamaran ini sebagai
 * ganda (aturan sama dengan menu ⋯; pemilihan utama tetap lewat jendela R-03).
 * Hanya untuk HRD — kandidat tidak diberi tahu apa pun.
 */

import Link from 'next/link';
import { Fragment, useState } from 'react';
import { kalimatGanda, kalimatRiwayatLamaran, pilahRiwayat, susunRiwayatLamaran, type LamaranLain } from '@/lib/lamaran-ganda';

const tglPendek = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date(iso));

const TAUTAN = 'text-brand-600 hover:text-brand-700 disabled:opacity-50';

export function RiwayatLamaranKandidat({
  nama,
  ini,
  lain,
  jumlah,
  muatSemua,
  alamat,
  lihatHasil,
  tutup,
  batalGanda,
  sibukId,
  tandai,
}: {
  /** Nama depan kandidat (atau email kalau tanpa nama). */
  nama: string;
  /** Lamaran yang sedang dibuka. */
  ini: { id: string; receivedAt: string };
  /**
   * Lamaran lain dari orang yang sama (termasuk GANDA). Sejak optimasi #6 (30 Nov 2026) hanya
   * butir yang tampil di awal — lengkapnya diambil `muatSemua` saat lipatan dibuka.
   */
  lain: readonly LamaranLain[];
  /** Jumlah lengkap dari server: lamaran sebelumnya, lainnya, dan yang tersembunyi di lipatan. */
  jumlah?: { sebelum: number; lainnya: number; sembunyi: number };
  /** Mengambil SELURUH lamaran lain (null = gagal). Tanpa ini `lain` dianggap sudah lengkap. */
  muatSemua?: () => Promise<LamaranLain[] | null>;
  alamat: (id: string) => string;
  lihatHasil: (l: LamaranLain) => void;
  tutup: () => void;
  /** Batalkan tanda ganda lamaran `id` (hanya yang ditandai dari lamaran ini). */
  batalGanda: (id: string) => void;
  sibukId: string | null;
  /**
   * "Tandai lamaran ini sebagai ganda" — `utama` = calon lamaran utama (`calonUtama()`),
   * `sebab` = kenapa belum boleh (`sebabTidakBolehGanda()`), `buka` = jendela R-03.
   */
  tandai: { utama: readonly string[]; sebab: string | null; buka: (utamaId: string) => void };
}) {
  const [semua, setSemua] = useState(false);
  const [lengkap, setLengkap] = useState<readonly LamaranLain[] | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [gagal, setGagal] = useState(false);
  // `jumlah` + `muatSemua` = daftar dari server belum lengkap (optimasi #6).
  const sebagian = Boolean(jumlah && muatSemua) && lengkap === null;
  const sumber = lengkap ?? lain;
  const baris = susunRiwayatLamaran(ini, sumber);
  if (baris.length === 0) return null;
  // Hanya 3 lamaran sebelumnya terbaru yang tampil (putaran 4) — `pilahRiwayat()`, `cek:tahap`.
  // Server tetap mengirim semuanya: daftar ini sudah termuat bersama barisnya.
  const { tampil, sembunyi } = pilahRiwayat(baris);
  const daftar = semua ? baris : tampil;
  const sebelum = sebagian && jumlah ? jumlah.sebelum : baris.filter((b) => b.jenis === 'sebelum').length;
  const lainnya = sebagian && jumlah ? jumlah.lainnya : baris.length - sebelum;
  const jumlahSembunyi = sebagian && jumlah ? jumlah.sembunyi : sembunyi.length;
  const ringkas = [
    sebelum > 0 ? `${sebelum} lamaran sebelumnya` : null,
    lainnya > 0 ? `${lainnya} lainnya` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const utamaDari = (id: string | null) => {
    if (!id) return null;
    if (id === ini.id) return 'ini' as const;
    const u = sumber.find((x) => x.id === id);
    return u ? { receivedAt: u.receivedAt } : null;
  };

  return (
    <section className="rounded-xl border border-soil-200 bg-soil-25 px-5 py-[18px]">
      <div className="mb-3 flex items-center gap-2.5">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="text-soil-600">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
        <h3 className="m-0 font-judul text-[16px] font-bold text-zinc-900">Riwayat lamaran kandidat ini</h3>
        <span className="ml-auto text-[12.5px] font-semibold text-soil-600">{ringkas}</span>
      </div>
      {daftar.map(({ l, jenis, pertama }, i) => {
        const potongan = jenis === 'ganda' ? kalimatGanda(l, utamaDari(l.gandaDariId)) : kalimatRiwayatLamaran(nama, l, pertama, jenis === 'sesudah');
        const bisaBatal = jenis === 'ganda' && l.gandaDariId === ini.id;
        const bisaTandai = jenis !== 'ganda' && tandai.utama.includes(l.id);
        return (
          <Fragment key={l.id}>
            {i > 0 && <div className="mb-3.5 h-px bg-soil-200" />}
            <p className={`m-0 hyphens-auto text-justify text-[14px] leading-[1.65] ${jenis === 'ganda' ? 'text-zinc-600' : 'text-zinc-800'}`} lang="id">
              {potongan.map((p, j) => (p.tebal ? <b key={j}>{p.teks}</b> : <Fragment key={j}>{p.teks}</Fragment>))}
            </p>
            <div className={`mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13.5px] font-semibold ${i < daftar.length - 1 ? 'mb-4' : ''}`}>
              <Link href={alamat(l.id)} onClick={tutup} className={TAUTAN}>
                Buka lamaran
              </Link>
              {l.psikotes && l.psikotes.selesai > 0 && (
                <button type="button" onClick={() => lihatHasil(l)} className={TAUTAN}>
                  Lihat hasil psikotes{l.psikotes.pada ? ` ${tglPendek(l.psikotes.pada)}` : ''}
                </button>
              )}
              {bisaBatal && (
                <button type="button" onClick={() => batalGanda(l.id)} disabled={sibukId === l.id} className={TAUTAN}>
                  {sibukId === l.id ? 'Membatalkan…' : 'Batalkan tanda ganda'}
                </button>
              )}
              {bisaTandai && (
                <button
                  type="button"
                  onClick={() => tandai.buka(l.id)}
                  disabled={Boolean(tandai.sebab)}
                  title={tandai.sebab ?? 'Lamaran yang sedang dibuka jadi lamaran ganda dari lamaran ini'}
                  className="text-amber-800 hover:text-amber-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Tandai lamaran ini sebagai ganda
                </button>
              )}
            </div>
            {bisaTandai && tandai.sebab && <p className="m-0 mt-1 text-[12.5px] text-zinc-500">{tandai.sebab}</p>}
          </Fragment>
        );
      })}
      {jumlahSembunyi > 0 && (
        <>
          <div className="my-3.5 h-px bg-soil-200" />
          <button
            type="button"
            disabled={memuat}
            onClick={async () => {
              if (semua) return setSemua(false);
              // Daftar lengkap diambil sekali, saat lipatan pertama kali dibuka (optimasi #6).
              if (sebagian && muatSemua) {
                setMemuat(true);
                setGagal(false);
                const isi = await muatSemua();
                setMemuat(false);
                if (!isi) return setGagal(true);
                setLengkap(isi);
              }
              setSemua(true);
            }}
            aria-expanded={semua}
            className="text-[13.5px] font-semibold text-brand-600 hover:text-brand-700 disabled:opacity-60"
          >
            {memuat ? 'Memuat…' : semua ? 'Sembunyikan' : `Tampilkan ${jumlahSembunyi} lamaran lainnya`}
          </button>
          {gagal && <p className="m-0 mt-1 text-[12.5px] text-rose-700">Daftar lengkap gagal dimuat. Coba lagi.</p>}
        </>
      )}
    </section>
  );
}
