/**
 * Pembaca token ringkasan formulir data diri (26 November 2026, putaran akhir) —
 * SATU pembaca untuk halaman kandidat (Periksa ulang, centang domisili, kartu
 * berulang) dan layar HRD (baris gabungan, kepala bagian, judul kartu). Murni,
 * diuji `cek:screening`.
 *
 * Rujukan memakai KODE TETAP isian (`tata.kode`), bukan bunyi label: HRD boleh
 * mengganti bunyi pertanyaan tanpa membuat ringkasan kosong.
 *
 * Token (dipakai `isiTemplat()` di `tata-isian.ts`):
 *   {kode}  {kode|kecil}  {kode|pendek}      nilai isian berkode itu, ditulis rapi
 *   {#nama} {#email} {#telepon} {#posisi}   isian baku
 *   {n:kodeJudul}                            jumlah baris kelompok berulang (0 = kosong)
 *   {r1:kodeJudul:kodeIsian}                 nilai isian di baris PERTAMA kelompok
 *   {usia:kode}                              usia (tahun) dari isian tanggal
 *   {jt:kode}                                rupiah/rentang dalam juta: "Rp 6–7,5 jt"
 *   {jika:kode=NILAI:teks}                   teks kalau nilai mentahnya NILAI
 *   lainnya (mis. {ya} {yt} {terjawab})      diteruskan ke `lain()` pemanggil
 */

import { bacaRentangRupiah, bacaRupiah, tulisNilaiJawaban, type BentukJawaban, type NilaiJawaban } from './screening';
import type { Tata } from './tata-isian';

export type PertanyaanRingkas = { id: string; bentuk: string; label: string; tata?: Tata | null };

export type SumberRingkas = {
  pertanyaan: PertanyaanRingkas[];
  /** Nilai isian datar yang TERLIHAT (undefined/null = kosong atau tersembunyi). */
  nilai: (id: string) => NilaiJawaban | undefined;
  /** Baris kelompok berulang milik judul itu. */
  baris: (judulId: string) => Map<string, NilaiJawaban>[];
  baku?: Partial<Record<'nama' | 'email' | 'telepon' | 'posisi', string | null>>;
  /** Titik waktu untuk menghitung usia (waktu kirim; bawaan: sekarang). */
  pada?: Date;
  lain?: (tok: string) => string | null;
};

const kosong = (n: NilaiJawaban | undefined) =>
  n === null || n === undefined || (Array.isArray(n) ? n.length === 0 : n.trim() === '');

function juta(a: number): string {
  const j = a / 1_000_000;
  const t = Number.isInteger(j) ? String(j) : j.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  return t.replace('.', ',');
}

/** "Rp 6–7,5 jt" / "Rp 15 jt" — ringkasan, bukan angka lengkap. */
export function tulisJuta(bentuk: string, mentah: string): string | null {
  if (bentuk === 'RENTANG_RUPIAH') {
    const r = bacaRentangRupiah(mentah);
    return r ? `Rp ${juta(r.dari)}–${juta(r.sampai)} jt` : null;
  }
  const a = bacaRupiah(mentah);
  return a === null ? null : `Rp ${juta(a)} jt`;
}

/** Usia penuh (tahun) pada tanggal `pada`, dari "YYYY-MM-DD". */
export function usiaDari(iso: string, pada: Date): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  const wib = new Date(pada.getTime() + 7 * 3600_000);
  let u = wib.getUTCFullYear() - Number(m[1]);
  const bl = wib.getUTCMonth() + 1;
  if (bl < Number(m[2]) || (bl === Number(m[2]) && wib.getUTCDate() < Number(m[3]))) u -= 1;
  return u >= 0 && u < 130 ? u : null;
}

function nilaiTulis(p: PertanyaanRingkas, n: NilaiJawaban | undefined): string | null {
  if (kosong(n)) return null;
  const t = tulisNilaiJawaban(p.bentuk as BentukJawaban, n);
  return t === '—' ? null : t;
}

/** Peta kode → pertanyaan. */
export function petaKode<T extends PertanyaanRingkas>(pertanyaan: T[]): Map<string, T> {
  const m = new Map<string, T>();
  for (const p of pertanyaan) if (p.tata?.kode && !m.has(p.tata.kode)) m.set(p.tata.kode, p);
  return m;
}

/** Pembaca token atas jawaban datar + kelompok. */
export function pembacaRingkas(s: SumberRingkas): (tok: string) => string | null {
  const kode = petaKode(s.pertanyaan);
  const pada = s.pada ?? new Date();
  return (tok) => {
    if (tok.startsWith('#')) {
      const v = s.baku?.[tok.slice(1) as 'nama'];
      return v && v.trim() ? v : null;
    }
    const [jenis, ...sisa] = tok.split(':');
    if (sisa.length > 0) {
      if (jenis === 'n') {
        const j = kode.get(sisa[0]);
        const n = j ? s.baris(j.id).length : 0;
        return n > 0 ? String(n) : null;
      }
      if (jenis === 'r1') {
        const j = kode.get(sisa[0]);
        const p = kode.get(sisa[1] ?? '');
        if (!j || !p) return null;
        return nilaiTulis(p, s.baris(j.id)[0]?.get(p.id));
      }
      if (jenis === 'usia') {
        const p = kode.get(sisa[0]);
        const n = p ? s.nilai(p.id) : undefined;
        const u = typeof n === 'string' ? usiaDari(n, pada) : null;
        return u === null ? null : String(u);
      }
      if (jenis === 'jt') {
        const p = kode.get(sisa[0]);
        const n = p ? s.nilai(p.id) : undefined;
        return p && typeof n === 'string' ? tulisJuta(p.bentuk, n) : null;
      }
      if (jenis === 'jika') {
        const [syarat, ...t] = sisa;
        const [k, harap] = syarat.split('=');
        const p = kode.get(k);
        const n = p ? s.nilai(p.id) : undefined;
        return typeof n === 'string' && n === harap ? t.join(':') : null;
      }
    }
    const p = kode.get(tok);
    if (p) return nilaiTulis(p, s.nilai(p.id));
    return s.lain?.(tok) ?? null;
  };
}

/** Pembaca token atas SATU baris kelompok (judul kartu, ringkasan kartu). */
export function pembacaBaris(
  anggota: PertanyaanRingkas[],
  baris: Map<string, NilaiJawaban>,
  terlihat: Set<string>,
  induk?: (tok: string) => string | null,
): (tok: string) => string | null {
  const kode = petaKode(anggota);
  return (tok) => {
    if (tok.startsWith('jika:')) {
      const [syarat, ...t] = tok.slice(5).split(':');
      const [k, harap] = syarat.split('=');
      const p = kode.get(k);
      const n = p && terlihat.has(p.id) ? baris.get(p.id) : undefined;
      return typeof n === 'string' && n === harap ? t.join(':') : null;
    }
    const p = kode.get(tok);
    if (p) return terlihat.has(p.id) ? nilaiTulis(p, baris.get(p.id)) : null;
    return induk?.(tok) ?? null;
  };
}
