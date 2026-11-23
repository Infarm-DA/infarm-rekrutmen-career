'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTahanKeluar } from '../../../_ui/useTahanKeluar';
import { fetchAtauGagal } from '@/lib/fetch-aman';

/**
 * Menjalankan SATU jalan hitung ulang bertahap (per 10 hasil) sampai selesai,
 * dihentikan, atau gagal — dipakai panel simpan (norma & tafsir) dan bilah
 * "Lanjutkan hitung ulang". Jalannya sendiri dicatat server lebih dulu
 * (`MULAI_HITUNG_ULANG`); rentang & pilihannya dibaca dari catatan itu.
 */
export function useHitungUlang(kode: string) {
  const router = useRouter();
  const [berjalan, setBerjalan] = useState(false);
  const [kemajuan, setKemajuan] = useState<{ diproses: number; gagal: string[]; selesai: boolean } | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const hentikan = useRef(false);
  useTahanKeluar(berjalan, 'Hitung ulang masih berjalan. Tinggalkan halaman ini? Sisanya bisa dilanjutkan nanti.');

  async function jalankan(jalanId: string) {
    setBerjalan(true);
    setGalat(null);
    hentikan.current = false;
    let setelahId: string | null = null;
    let diproses = 0;
    const gagal: string[] = [];
    let selesai = false;
    setKemajuan({ diproses, gagal, selesai });
    try {
      // Batas putaran: `selesai` datang dari server; kalau suatu hari ia tidak
      // pernah datang, perulangan tanpa batas menghantam server terus-menerus.
      for (let putaran = 0; putaran < 2000 && !hentikan.current; putaran++) {
        const res = await fetchAtauGagal('/api/hrd/psikotes/norma', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ aksi: 'HITUNG_ULANG', kode, jalanId, setelahId }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          message?: string;
          diproses?: number;
          gagal?: string[];
          setelahId?: string | null;
          selesai?: boolean;
        };
        if (!res.ok) {
          setGalat(data.message ?? 'Hitung ulang terhenti.');
          break;
        }
        diproses += data.diproses ?? 0;
        gagal.push(...(data.gagal ?? []));
        setelahId = data.setelahId ?? setelahId;
        selesai = data.selesai === true;
        setKemajuan({ diproses, gagal: [...gagal], selesai });
        if (selesai) break;
      }
    } finally {
      setBerjalan(false);
      router.refresh();
    }
  }

  return { berjalan, kemajuan, galat, jalankan, hentikan: () => (hentikan.current = true) };
}
