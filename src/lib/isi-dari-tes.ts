/**
 * Isian formulir data diri yang terisi dari formulir data TES (`Candidate`) —
 * keputusan pemilik 26 November 2026. Murni, diuji `cek:screening`.
 *
 * - Isian dipilih dari DATA: `tata.dariTes` (birthDate · gender · lastEducation ·
 *   major), bukan dari bunyi pertanyaan — HRD boleh mengganti bunyinya tanpa
 *   mematikan pengisian otomatisnya.
 * - Hanya kalau datanya ada dan cocok dengan bentuk/pilihan isiannya. Yang tidak
 *   cocok dibiarkan kosong, tidak ditebak.
 * - Kandidat boleh mengoreksinya; koreksinya tersimpan sebagai jawaban formulir
 *   ini. `Candidate` TIDAK ditimpa — tidak ada penulis di jalur ini.
 */

import type { NilaiJawaban } from './screening';
import type { Tata } from './tata-isian';

export type DataTes = {
  birthDate: Date | string | null;
  gender: 'MALE' | 'FEMALE' | null;
  lastEducation: string | null;
  major: string | null;
};

type PertanyaanIsi = { id: string; bentuk: string; pilihan: string[]; tata?: Tata | null };

const rapi = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

function isoTanggal(v: Date | string): string | null {
  const d = typeof v === 'string' ? new Date(v) : v;
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

/** id pertanyaan → nilai awal dari formulir tes. Kosong kalau tidak ada yang cocok. */
export function isiDariFormulirTes(pertanyaan: PertanyaanIsi[], data: DataTes | null): Record<string, NilaiJawaban> {
  const hasil: Record<string, NilaiJawaban> = {};
  if (!data) return hasil;
  for (const p of pertanyaan) {
    const kolom = p.tata?.dariTes;
    if (!kolom) continue;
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
