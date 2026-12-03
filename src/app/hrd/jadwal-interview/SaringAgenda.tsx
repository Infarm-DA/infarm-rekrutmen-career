'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { KELAS_ISIAN } from '../_ui/Isian';

/**
 * Saringan Penilai & Lowongan (mockup Agenda) — tinggal di ALAMAT, seperti
 * saringan Progress rekrutmen: muat ulang dan tombol "kembali" peramban bekerja.
 */
export default function SaringAgenda({
  chip,
  penilai,
  lowongan,
  opsiPenilai,
  opsiLowongan,
}: {
  chip: string;
  penilai: string | null;
  lowongan: string | null;
  opsiPenilai: string[];
  opsiLowongan: { id: string; nama: string }[];
}) {
  const router = useRouter();
  // Chip dibaca dari ALAMAT yang berlaku, bukan prop: prop bisa tertinggal satu langkah
  // kalau saringan diganti tepat sesudah chip ditekan (navigasinya belum selesai).
  const sp = useSearchParams();
  const ke = (ubah: { penilai?: string | null; lowongan?: string | null }) => {
    const q = new URLSearchParams();
    q.set('chip', sp.get('chip') ?? chip);
    const p = 'penilai' in ubah ? ubah.penilai : penilai;
    const l = 'lowongan' in ubah ? ubah.lowongan : lowongan;
    if (p) q.set('penilai', p);
    if (l) q.set('lowongan', l);
    router.push(`/hrd/jadwal-interview?${q.toString()}`);
  };
  const kelas = `${KELAS_ISIAN} !h-9 !w-auto min-w-[180px]`;
  return (
    <>
      <label className="text-meta text-tinta-redup" htmlFor="saring-penilai">
        Penilai
      </label>
      <select id="saring-penilai" className={kelas} value={penilai ?? ''} onChange={(e) => ke({ penilai: e.target.value || null })}>
        <option value="">Semua penilai</option>
        {opsiPenilai.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
      <label className="text-meta text-tinta-redup" htmlFor="saring-lowongan">
        Lowongan
      </label>
      <select id="saring-lowongan" className={kelas} value={lowongan ?? ''} onChange={(e) => ke({ lowongan: e.target.value || null })}>
        <option value="">Semua lowongan</option>
        {opsiLowongan.map((l) => (
          <option key={l.id} value={l.id}>
            {l.nama}
          </option>
        ))}
      </select>
    </>
  );
}
