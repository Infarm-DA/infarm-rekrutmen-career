'use client';

import { useState } from 'react';
import { MIN_ALASAN_BUKA, samaIsiTes, urutkanTesKhusus } from '@/lib/sesi-buka';
import { pesanKunciPaket } from '@/lib/kunci-paket';
import { PESAN_KONEKSI_PUTUS } from '@/lib/galat-klien';
import { KELAS_ISIAN } from './Isian';
import { kelasTombol } from './Tombol';
import { Lencana } from './Lencana';

/**
 * Editor "Ubah tes" di jendela "Kirim link psikotes" (keputusan HRD 12 November
 * 2026) — menyusun tes psikotes SATU kandidat sebelum linknya dibuat.
 *
 * Dua pilihan berlaku (keputusan HRD, nomor 3):
 *  - **Hanya kandidat ini** (bawaan) — semua HRD. Susunannya dikirim bersama
 *    permintaan KIRIM kandidat itu; paket lowongan tidak disentuh.
 *  - **Jadikan paket lowongan ini** — paket lowongan diperbarui lewat route
 *    lowongan yang SAMA dengan Rincian lowongan (`PAKET`), jadi aturan kuncinya
 *    sama: lowongan yang sudah mengirim link terkunci, dan hanya admin yang bisa
 *    membukanya dengan alasan wajib (jalan darurat 9i C5). Jendela ini tidak
 *    punya jalan pintas melewati kunci itu.
 *
 * Tes teknis tidak ikut (keputusan HRD, nomor 2).
 */
export type TesPilihan = { kode: string; nama: string; samaran: string };

export default function UbahTesKirim({
  namaKandidat,
  tesPilihan,
  paket,
  awal,
  lowongan,
  admin,
  batal,
  pakaiUntukKandidat,
  paketLowonganDiubah,
}: {
  namaKandidat: string;
  tesPilihan: TesPilihan[];
  /** Paket lowongan sekarang (kode, urut). */
  paket: string[];
  /** Susunan yang berlaku untuk kandidat ini sekarang (khusus atau paket). */
  awal: string[];
  lowongan: { positionId: string; nama: string; jumlahPenerima: number; diubahPada: string | null };
  admin: boolean;
  batal: () => void;
  /** `null` = sama dengan paket lowongan (penanda khusus dilepas). */
  pakaiUntukKandidat: (kode: string[] | null) => void;
  /** Paket lowongan tersimpan — pemanggil memperbarui datanya. */
  paketLowonganDiubah: (kode: string[], diubahPada: string | null) => void;
}) {
  const [pilih, setPilih] = useState<string[]>(awal);
  const [ruang, setRuang] = useState<'KANDIDAT' | 'LOWONGAN'>('KANDIDAT');
  const [alasan, setAlasan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const terkunci = lowongan.jumlahPenerima > 0;
  const urut = urutkanTesKhusus(pilih, paket);
  const samaPaket = samaIsiTes(urut, paket);
  const kosong = pilih.length === 0;
  const butuhAlasan = ruang === 'LOWONGAN' && terkunci;
  const ditolakKunci = butuhAlasan && !admin;
  const bisa =
    !kosong &&
    !sibuk &&
    !ditolakKunci &&
    !(ruang === 'LOWONGAN' && samaPaket) &&
    (!butuhAlasan || alasan.trim().length >= MIN_ALASAN_BUKA);

  function centang(kode: string, nyala: boolean) {
    setPilih((p) => (nyala ? [...p, kode] : p.filter((k) => k !== kode)));
  }

  async function terapkan() {
    setGalat(null);
    if (ruang === 'KANDIDAT') {
      pakaiUntukKandidat(samaPaket ? null : urut);
      return;
    }
    setSibuk(true);
    const res = await fetch(`/api/hrd/lowongan/${lowongan.positionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'PAKET',
        testCodes: urut,
        diubahPada: lowongan.diubahPada,
        ...(terkunci ? { darurat: { alasan: alasan.trim() } } : {}),
      }),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : { message: PESAN_KONEKSI_PUTUS };
    setSibuk(false);
    if (!res?.ok) {
      setGalat(json.message ?? 'Paket lowongan belum tersimpan. Coba lagi.');
      return;
    }
    paketLowonganDiubah(urut, json.diubahPada ?? null);
  }

  return (
    <div className="mt-2 w-full rounded-xl border border-brand-200 bg-brand-50/40 p-3 text-isi">
      <p className="font-semibold text-tinta">Ubah tes · {namaKandidat}</p>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
        {tesPilihan.map((t) => (
          <li key={t.kode}>
            <label className="flex cursor-pointer items-center gap-1.5 text-tinta">
              <input type="checkbox" checked={pilih.includes(t.kode)} onChange={(e) => centang(t.kode, e.target.checked)} />
              {t.nama}
              {paket.includes(t.kode) && <span className="text-meta text-tinta-redup">(paket)</span>}
            </label>
          </li>
        ))}
      </ul>
      {kosong && <p className="mt-1 text-meta text-rose-700">Pilih minimal satu tes.</p>}

      <fieldset className="mt-3 space-y-1">
        <legend className="sr-only">Berlaku untuk</legend>
        <label className="flex items-start gap-2 text-tinta">
          <input type="radio" name="ruang-ubah-tes" checked={ruang === 'KANDIDAT'} onChange={() => setRuang('KANDIDAT')} className="mt-1" />
          <span>
            Hanya kandidat ini
            <span className="block text-meta text-tinta-redup">Paket lowongan tidak berubah.</span>
          </span>
        </label>
        <label className="flex items-start gap-2 text-tinta">
          <input type="radio" name="ruang-ubah-tes" checked={ruang === 'LOWONGAN'} onChange={() => setRuang('LOWONGAN')} className="mt-1" />
          <span>
            Jadikan paket lowongan {lowongan.nama}
            <span className="block text-meta text-tinta-redup">Berlaku juga untuk kandidat berikutnya di lowongan ini.</span>
          </span>
        </label>
      </fieldset>

      {ruang === 'LOWONGAN' && terkunci && (
        <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-meta text-amber-900">
          <p className="m-0">
            {pesanKunciPaket(lowongan.jumlahPenerima)}{' '}
            {admin
              ? 'Mengubahnya lewat jalan darurat admin. Kandidat yang sudah menerima link tetap memakai tes lamanya.'
              : 'Hanya admin yang bisa mengubah paket lowongan ini. Pakai “Hanya kandidat ini”.'}
          </p>
          {admin && (
            <label className="mt-2 block">
              <span className="font-semibold">Alasan (wajib, tercatat)</span>
              <textarea
                value={alasan}
                onChange={(e) => setAlasan(e.target.value)}
                rows={2}
                className={`${KELAS_ISIAN} mt-1 w-full`}
              />
              {alasan.trim().length < MIN_ALASAN_BUKA && <span className="mt-0.5 block">Minimal {MIN_ALASAN_BUKA} huruf.</span>}
            </label>
          )}
        </div>
      )}
      {ruang === 'LOWONGAN' && samaPaket && !kosong && (
        <p className="mt-1 text-meta text-tinta-redup">Susunan ini sama dengan paket lowongan sekarang.</p>
      )}
      {galat && <p className="mt-2 text-meta text-rose-700">{galat}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void terapkan()} disabled={!bisa} className={kelasTombol('utama', 'kecil')}>
          {sibuk ? 'Menyimpan…' : ruang === 'KANDIDAT' ? 'Pakai untuk kandidat ini' : 'Simpan paket lowongan'}
        </button>
        <button type="button" onClick={batal} disabled={sibuk} className={kelasTombol('sekunder', 'kecil')}>
          Batal
        </button>
        {ruang === 'KANDIDAT' && !kosong && !samaPaket && <Lencana nada="amber">berbeda dari paket lowongan</Lencana>}
      </div>
    </div>
  );
}
