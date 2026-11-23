'use client';

import { IsianTanggal } from '@/app/_ui/IsianTanggal';
import { useState } from 'react';
import { PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { useRouter } from 'next/navigation';
import { bacaTinjauan } from '@/lib/tafsir';
import { KELAS_ISIAN } from '../../../_ui/Isian';
import { Tombol } from '../../../_ui/Tombol';
import { fetchAtauGagal } from '@/lib/fetch-aman';

/**
 * Menandai versi norma/tafsir yang SUDAH ada sebagai "ditinjau psikolog" —
 * keterangan saja; isinya tidak berubah, jadi bukan versi baru. Tercatat di
 * `catatan_pengaturan` (DITINJAU_PSIKOLOG). Admin saja; route yang menjaga.
 */
export default function TandaiDitinjau({ jenis, versiId }: { jenis: 'NORMA' | 'TAFSIR'; versiId: string }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [nama, setNama] = useState('');
  const [tgl, setTgl] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [sedang, setSedang] = useState(false);
  const t = bacaTinjauan(nama, tgl);

  if (!buka) {
    return (
      <button type="button" className="text-meta text-brand-700 underline" onClick={() => setBuka(true)}>
        Tandai ditinjau
      </button>
    );
  }
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5">
      <input value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Nama psikolog" aria-label="Nama psikolog" className={`${KELAS_ISIAN} w-36`} />
      <IsianTanggal value={tgl} onChange={(v) => setTgl(v)} aria-label="Tanggal tinjauan" className={KELAS_ISIAN} />
      <Tombol
        varian="utama"
        disabled={sedang || !t.ok || !nama.trim()}
        onClick={async () => {
          setSedang(true);
          setGalat(null);
          const res = await fetchAtauGagal('/api/hrd/psikotes/tafsir', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ aksi: 'TANDAI_DITINJAU', jenis, versiId, nama, tanggal: tgl }),
          });
          const d = (await res.json().catch(() => ({}))) as { message?: string };
          setSedang(false);
          if (!res.ok) return setGalat(d.message ?? PESAN_GAGAL_MENYIMPAN);
          setBuka(false);
          router.refresh();
        }}
      >
        Simpan
      </Tombol>
      <Tombol onClick={() => setBuka(false)}>Batal</Tombol>
      {(galat || !t.ok) && <span className="w-full text-meta text-rose-700">{galat ?? (t.ok ? '' : t.alasan)}</span>}
    </div>
  );
}
