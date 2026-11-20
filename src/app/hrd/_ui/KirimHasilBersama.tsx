'use client';

import { KELAS_ISIAN_JENDELA, KotakKosong } from './PolaJendela';

/**
 * Potongan bersama jendela "Kirim hasil ke user" — per kandidat (di dalam
 * Tinjau hasil) dan massal. Mockup J01 putaran 3 (20 November 2026).
 *
 * Disatukan di sini karena kedua jendela menanyakan hal yang sama (siapa
 * penerimanya, berapa lama linknya hidup). Dua salinan suatu hari berselisih,
 * lalu HRD melihat pilihan masa berlaku yang berbeda untuk keputusan yang sama.
 */

/** Pilihan masa berlaku (dropdown, mockup J01). */
export const PILIHAN_HARI = [7, 14, 30, 60, 90] as const;

/**
 * Tanggal akhir link kalau dikirim SEKARANG, ditulis menurut WIB — "Jum,
 * 27 Nov 2026". Angka hari saja menuntut HRD menghitung sendiri, padahal yang
 * ia sampaikan ke user adalah tanggalnya.
 */
export function tanggalAkhir(hari: number, sekarang = new Date()): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(sekarang.getTime() + hari * 86_400_000));
}

/** Tanggal pendek untuk lencana status: "20 Des". */
export function tanggalPendek(iso: string | null): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }).format(
    new Date(iso),
  );
}

/** Dua huruf awal nama — penanda cepat di daftar yang bisa panjang. */
export function inisial(nama: string): string {
  const kata = nama.trim().split(/\s+/).filter(Boolean);
  const huruf = (kata.length > 1 ? [kata[0], kata[kata.length - 1]] : kata).map((k) => k[0] ?? '');
  return huruf.join('').toUpperCase() || '?';
}

export function BulatanInisial({ nama, nyala }: { nama: string; nyala: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-isi font-semibold ${
        nyala ? 'bg-jendela-hijau-muda text-jendela-hijau' : 'bg-jendela-inisial text-jendela-abu'
      }`}
    >
      {inisial(nama)}
    </span>
  );
}

/**
 * Masa berlaku link: dropdown + tanggal akhirnya, sebaris dengan judul bagian
 * (mockup J01, putaran 5 — putaran 3–4 memakai chip). Nilai yang sedang
 * dipakai tetapi bukan salah satu pilihan baku (mis. bawaan server berubah)
 * tetap jadi pilihan — kalau tidak ada, dropdown menampilkan angka lain dari
 * yang akan dipakai.
 */
export function PilihMasaBerlaku({ hari, ubah }: { hari: number; ubah: (hari: number) => void }) {
  const daftar: number[] = [...PILIHAN_HARI];
  if (!daftar.includes(hari)) daftar.push(hari);
  daftar.sort((a, b) => a - b);
  return (
    <>
      <select
        value={hari}
        onChange={(e) => ubah(Number(e.target.value))}
        aria-label="Link baru berlaku (hari)"
        className={`${KELAS_ISIAN_JENDELA} w-[104px]`}
      >
        {daftar.map((h) => (
          <option key={h} value={h}>
            {h} hari
          </option>
        ))}
      </select>
      <span className="text-dasar text-jendela-abu" title="Dihitung dari saat dikirim">
        sampai {tanggalAkhir(hari)}
      </span>
    </>
  );
}

/**
 * Lowongan tanpa user: tautan ke Pengaturan lowongan di tab baru, supaya
 * jendela ini (dan hasil yang sedang dibaca) tidak hilang. Dengan id lowongan
 * (route panel satuan mengirimnya sejak putaran 4) langsung ke Rinciannya;
 * tanpa id (massal) ke daftar lowongan.
 */
export const TAUTAN_PENGATURAN_LOWONGAN = '/hrd/pengaturan-lowongan';
export const tautanLowongan = (positionId?: string | null) =>
  positionId ? `${TAUTAN_PENGATURAN_LOWONGAN}/${positionId}` : TAUTAN_PENGATURAN_LOWONGAN;

export function TanpaUser({ positionId }: { positionId?: string | null } = {}) {
  return (
    <KotakKosong
      judul="Lowongan ini belum punya user"
      ket="User penerima hasil diatur per lowongan, di Rincian lowongan."
      tautan={tautanLowongan(positionId)}
      teksTautan="Tambah user di Pengaturan lowongan"
    />
  );
}
