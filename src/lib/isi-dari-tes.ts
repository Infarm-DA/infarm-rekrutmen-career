/**
 * Isian formulir data diri yang terisi dari formulir data TES (`Candidate`) —
 * keputusan pemilik 26 November 2026. Murni, diuji `cek:screening`.
 *
 * - Hanya empat isian: tanggal lahir, jenis kelamin, pendidikan terakhir,
 *   jurusan — dicocokkan dari BUNYI pertanyaannya (huruf besar-kecil & spasi
 *   diabaikan). HRD yang mengganti bunyinya mematikan pengisian otomatisnya,
 *   tidak lebih: kandidat tetap bisa mengisi sendiri.
 * - Hanya kalau datanya ada dan cocok dengan bentuk/pilihan isiannya. Yang tidak
 *   cocok dibiarkan kosong, tidak ditebak.
 * - Kandidat boleh mengoreksinya; koreksinya tersimpan sebagai jawaban formulir
 *   ini. `Candidate` TIDAK ditimpa — tidak ada penulis di jalur ini.
 */

import type { NilaiJawaban } from './screening';

export type DataTes = {
  birthDate: Date | string | null;
  gender: 'MALE' | 'FEMALE' | null;
  lastEducation: string | null;
  major: string | null;
};

type PertanyaanIsi = { id: string; label: string; bentuk: string; pilihan: string[] };

const rapi = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** Bunyi pertanyaan → kolom data tes. */
export const LABEL_DARI_TES = {
  'tanggal lahir': 'birthDate',
  'jenis kelamin': 'gender',
  'pendidikan terakhir': 'lastEducation',
  jurusan: 'major',
} as const;

function isoTanggal(v: Date | string): string | null {
  const d = typeof v === 'string' ? new Date(v) : v;
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

/** id pertanyaan → nilai awal dari formulir tes. Kosong kalau tidak ada yang cocok. */
export function isiDariFormulirTes(pertanyaan: PertanyaanIsi[], data: DataTes | null): Record<string, NilaiJawaban> {
  const hasil: Record<string, NilaiJawaban> = {};
  if (!data) return hasil;
  // Hanya pertanyaan PERTAMA per kolom: "Jenis kelamin" saudara kandung di
  // langkah keluarga bukan jenis kelamin kandidat.
  const sudah = new Set<string>();
  for (const p of pertanyaan) {
    const kolom = LABEL_DARI_TES[rapi(p.label) as keyof typeof LABEL_DARI_TES];
    if (!kolom || sudah.has(kolom)) continue;
    sudah.add(kolom);
    if (kolom === 'birthDate' && data.birthDate && p.bentuk === 'TANGGAL') {
      const t = isoTanggal(data.birthDate);
      if (t) hasil[p.id] = t;
    } else if (kolom === 'gender' && data.gender && p.bentuk === 'PILIHAN_SATU') {
      const cari = data.gender === 'MALE' ? 'laki-laki' : 'perempuan';
      const cocok = p.pilihan.find((x) => rapi(x) === cari);
      if (cocok) hasil[p.id] = cocok;
    } else if (kolom === 'lastEducation' && data.lastEducation && p.bentuk === 'PILIHAN_SATU') {
      const cocok = p.pilihan.find((x) => rapi(x) === rapi(data.lastEducation!));
      if (cocok) hasil[p.id] = cocok;
    } else if (kolom === 'major' && data.major?.trim() && (p.bentuk === 'TEKS_SINGKAT' || p.bentuk === 'TEKS_PANJANG')) {
      hasil[p.id] = data.major.trim();
    }
  }
  return hasil;
}
