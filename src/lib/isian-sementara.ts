import type { IsianKandidat, NilaiJawaban } from './screening';

// Dipindah dari halaman `/s/` (9i Tahap 6): tes teknis alur gabung memakai
// pembaca yang sama, dan salinan kedua pasti menyimpang.

/**
 * Isian sementara (K-I) dibaca DENGAN HATI-HATI — JSONB yang ditulis halaman
 * ini sendiri, tapi bentuk yang tidak dikenal tidak boleh membuat halaman
 * gagal dibuka: yang tidak terbaca dibuang, kandidat mulai dari langkah awal.
 */
export function bacaSementara(isi: unknown, langkah: number | null): { isian: IsianKandidat; langkah: number } | null {
  if (!isi || typeof isi !== 'object') return null;
  const o = isi as Record<string, unknown>;
  const teks = (x: unknown) => (typeof x === 'string' ? x : '');
  const nilai = (x: unknown): NilaiJawaban =>
    typeof x === 'string' ? x : Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : null;
  const satu = (x: unknown) => {
    const j = (x ?? {}) as Record<string, unknown>;
    return typeof j.questionId === 'string' ? { questionId: j.questionId, nilai: nilai(j.nilai) } : null;
  };
  const jawaban = (Array.isArray(o.jawaban) ? o.jawaban : []).flatMap((x) => {
    const s = satu(x);
    if (!s) return [];
    const b = (x as Record<string, unknown>).baris;
    if (Array.isArray(b)) {
      return [{ ...s, baris: b.map((r) => (Array.isArray(r) ? r.map(satu).filter((y): y is NonNullable<typeof y> => y !== null) : [])) }];
    }
    return [s];
  });
  return {
    isian: {
      nama: teks(o.nama),
      email: teks(o.email),
      jabatan: teks(o.jabatan),
      posisi: teks(o.posisi),
      telepon: teks(o.telepon),
      jawaban,
    },
    langkah: langkah ?? 0,
  };
}
