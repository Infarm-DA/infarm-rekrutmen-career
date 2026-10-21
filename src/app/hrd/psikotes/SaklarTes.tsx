'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lencana } from '../_ui/Lencana';
import { Tombol } from '../_ui/Tombol';

/**
 * Saklar aktif/mati satu test (Psikotes → Tes, Tahap H4).
 *
 * Non-admin melihat lencananya saja — server tetap yang menjaga (route
 * `/api/hrd/psikotes/tes` menolak non-admin dengan 403).
 *
 * MEMATIKAN ditegaskan dua langkah, inline: test yang mati berhenti bisa
 * dikirim ke kandidat baru, dan yang menekannya perlu tahu bahwa link yang
 * SUDAH terbit tidak ikut berubah. Menyalakan langsung — penolakannya (bank
 * soal kosong, bentuk Kraepelin lain masih aktif) disebut di bawahnya.
 *
 * Sejak H7b (21 Oktober 2026) tes mati di paket lowongan MENOLAK link baru,
 * jadi penegasannya menyebut lowongan masih dibuka yang paketnya memuat tes
 * ini — dan server menolak tanpa `sadarLowongan` (panggilan langsung ke API
 * tidak melewati kotak ini).
 */
export default function SaklarTes({
  kode,
  nama,
  aktif,
  bolehUbah,
  lowonganDibuka,
}: {
  kode: string;
  nama: string;
  aktif: boolean;
  bolehUbah: boolean;
  /** Lowongan masih dibuka yang paketnya memuat tes ini. */
  lowonganDibuka: string[];
}) {
  const router = useRouter();
  const [tanya, setTanya] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  if (!bolehUbah) {
    return <Lencana nada={aktif ? 'hijau' : 'netral'}>{aktif ? 'Aktif' : 'Mati'}</Lencana>;
  }

  async function ubah(nilai: boolean) {
    setSibuk(true);
    setGalat(null);
    try {
      const res = await fetch('/api/hrd/psikotes/tes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // `sadarLowongan` hanya dikirim dari kotak penegasan, yang memang
        // menyebut lowongannya.
        body: JSON.stringify({ kode, aktif: nilai, ...(nilai ? {} : { sadarLowongan: true }) }),
      });
      const data = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) {
        setGalat(data?.message ?? 'Gagal mengubah.');
        return;
      }
      setTanya(false);
      router.refresh();
    } catch {
      setGalat('Tidak tersambung ke server. Coba lagi.');
    } finally {
      setSibuk(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        role="switch"
        aria-checked={aktif}
        aria-label={`${nama} ${aktif ? 'aktif' : 'mati'}`}
        disabled={sibuk}
        onClick={() => (aktif ? setTanya(true) : ubah(true))}
        className={`relative inline-flex h-5 w-[34px] shrink-0 items-center rounded-full transition disabled:opacity-50 ${
          aktif ? 'bg-brand-600' : 'bg-zinc-300'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white shadow transition ${aktif ? 'translate-x-4' : 'translate-x-0.5'}`}
        />
      </button>
      {tanya && (
        <div className="w-64 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-meta text-amber-900">
          <p>
            Matikan {nama}? Berhenti bisa dikirim ke kandidat baru. Link yang sudah dikirim tidak berubah.
          </p>
          {lowonganDibuka.length > 0 && (
            <p className="mt-1.5 text-rose-800">
              Dipakai paket lowongan yang masih dibuka: <strong>{lowonganDibuka.join(', ')}</strong>. Link
              baru untuk kandidat lowongan itu akan DITOLAK sampai tesnya dinyalakan lagi atau
              dikeluarkan dari paketnya.
            </p>
          )}
          <div className="mt-2 flex gap-1.5">
            <Tombol varian="bahaya" disabled={sibuk} onClick={() => ubah(false)}>
              {sibuk ? 'Mematikan…' : 'Ya, matikan'}
            </Tombol>
            <Tombol disabled={sibuk} onClick={() => setTanya(false)}>
              Batal
            </Tombol>
          </div>
        </div>
      )}
      {galat && <p className="w-56 text-meta text-rose-700">{galat}</p>}
    </div>
  );
}
