'use client';

import { useEffect, useRef, useState } from 'react';
import { kalimatDuaHrd, type CatatanJendela, type JendelaDibuka } from '@/lib/jendela-dibuka-aturan';

/**
 * Peringatan dua HRD (H7c, 21 Oktober 2026), dipasang di DALAM pop-up
 * tindakan. Saat terpasang: mencatat "akun ini membuka kandidat ini" dan
 * membaca siapa lagi yang membukanya dalam 10 menit terakhir. Saat dilepas:
 * menghapus catatannya. Tidak mengunci apa pun — kalau tidak ada yang perlu
 * disebut, tidak menggambar apa pun.
 *
 * Daftar id dibaca SEKALI saat dipasang: pop-up tindakan tidak berganti
 * kandidat di tengah jalan, dan yang dibuka lagi memasang komponen ini lagi.
 */
export function PeringatanDuaHrd({
  lamaranIds,
  jendela,
  namaKandidat,
  className = '',
}: {
  lamaranIds: readonly string[];
  jendela: JendelaDibuka;
  /** Id lamaran → nama, untuk pop-up banyak kandidat. */
  namaKandidat?: ReadonlyMap<string, string>;
  className?: string;
}) {
  const [kalimat, setKalimat] = useState<string | null>(null);
  const ids = useRef([...lamaranIds]);
  const nama = useRef(namaKandidat);

  useEffect(() => {
    const daftar = ids.current;
    if (daftar.length === 0) return;
    let batal = false;
    fetch('/api/hrd/jendela-dibuka', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aksi: 'BUKA', lamaranIds: daftar, jendela }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { lain?: (Omit<CatatanJendela, 'dibukaPada'> & { dibukaPada: string })[] } | null) => {
        if (batal || !j?.lain) return;
        setKalimat(kalimatDuaHrd(j.lain.map((c) => ({ ...c, dibukaPada: new Date(c.dibukaPada) })), nama.current));
      })
      .catch(() => null);
    return () => {
      batal = true;
      // keepalive: tetap terkirim walau pop-up tertutup karena halaman berpindah.
      fetch('/api/hrd/jendela-dibuka', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aksi: 'TUTUP', lamaranIds: daftar, jendela }),
        keepalive: true,
      }).catch(() => null);
    };
  }, [jendela]);

  if (!kalimat) return null;
  // Teks amber tanpa kotak (keputusan 13, audit copy batch 2): hampir semua
  // jendela pemakainya sudah punya satu kotak peringatan sendiri.
  return (
    <p className={`text-meta text-amber-800 ${className}`}>
      <strong className="font-semibold">Sedang dibuka HRD lain.</strong> {kalimat}
    </p>
  );
}
