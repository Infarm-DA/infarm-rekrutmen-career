/**
 * Bahan SATU tes untuk ringkasan AI — MURNI (putaran 5), dikunci `cek:ai`.
 *
 * Masukannya hasil yang SUDAH dihitung engine (`summary`) + versi tafsir hasil
 * itu. Keluarannya hanya `TesUntukAi`: kode, nama asli tes, butir skor dari
 * `ringkasHasil()` (fungsi yang sama dengan Tinjau hasil — tidak ada hitungan
 * kedua), dan kalimat tafsir yang sudah ada. Identitas kandidat tidak pernah
 * menjadi argumen fungsi ini.
 */

import { bacaKategoriCfit } from '../cfit-kategori';
import { ringkasHasil, type JenisTest } from '../hasil-ringkas';
import { interpretasiKraepelin } from '../kraepelin-interpretasi';
import type { IsiTafsir, IsiTafsirCfit, IsiTafsirKraepelin } from '../tafsir';
import type { TesUntukAi } from './ai-aturan';

function teks(x: unknown): string | null {
  return typeof x === 'string' && x.trim() !== '' ? x.trim() : null;
}
function angka(x: unknown): number | null {
  return typeof x === 'number' && Number.isFinite(x) ? x : null;
}

/** "Nama — keterangan" dari daftar objek summary (peran Belbin, faktor PAPI). */
function namaKeterangan(x: unknown, batas: number): string[] {
  if (!Array.isArray(x)) return [];
  return x
    .slice(0, batas)
    .map((b) => {
      if (typeof b !== 'object' || b === null) return null;
      const o = b as Record<string, unknown>;
      const nama = teks(o.name) ?? teks(o.nama);
      const ket = teks(o.description) ?? teks(o.deskripsi) ?? teks(o.keterangan);
      return nama ? (ket ? `${nama} — ${ket}` : nama) : null;
    })
    .filter((s): s is string => s !== null);
}

export function tesUntukAi(a: {
  kode: string;
  nama: string;
  jenis: JenisTest;
  summary: unknown;
  tafsir?: IsiTafsir | null;
}): TesUntukAi {
  const cfit = a.tafsir?.kode === 'CFIT' ? (a.tafsir as IsiTafsirCfit) : undefined;
  const skor = ringkasHasil(a.jenis, a.summary, cfit);
  const tafsir: string[] = [];
  const s = (typeof a.summary === 'object' && a.summary !== null ? a.summary : {}) as Record<string, unknown>;
  switch (a.jenis) {
    case 'CFIT': {
      const b = bacaKategoriCfit({ iq: angka(s.iq), iqTeks: teks(s.iqTeks) }, cfit);
      if (b?.kategori) tafsir.push(`${b.kategori.label}: ${b.kategori.interpretasi}`);
      break;
    }
    case 'KRAEPELIN': {
      if (s.bentuk === 'KOTAK') {
        const k = a.tafsir?.kode === 'KRAEPELIN' ? (a.tafsir as IsiTafsirKraepelin) : undefined;
        const i = interpretasiKraepelin(angka(s.skorKetelitian), angka(s.skorKecepatan), k);
        if (i) tafsir.push(i.judul, i.profilUmum, i.polaKerja, i.implikasi);
      }
      break;
    }
    case 'DISC':
      // Deskripsi kepribadian sudah ikut sebagai butir "Kepribadian" dari ringkasHasil() —
      // tidak dikirim dua kali.
      break;
    case 'BELBIN':
      tafsir.push(...namaKeterangan(s.topRoles, 3));
      break;
    case 'PAPI_KOSTICK':
      tafsir.push(...namaKeterangan(s.tertinggi, 3).map((x) => `Tinggi: ${x}`), ...namaKeterangan(s.terendah, 3).map((x) => `Rendah: ${x}`));
      break;
  }
  return { kode: a.kode, nama: a.nama, skor, tafsir };
}
