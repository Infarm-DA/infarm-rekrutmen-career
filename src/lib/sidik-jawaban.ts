/**
 * Sidik jawaban kandidat (26 November 2026, putaran akhir formulir data diri).
 *
 * Saat kandidat menekan Kirim, server menyimpan SHA-256 atas seluruh jawaban +
 * isian baku + waktu kirim (`screening_submissions.jawaban_sidik`). Layar HRD
 * menghitungnya ulang dari baris yang tersimpan: sama = "✓ Jawaban utuh sejak
 * dikirim", beda = peringatan merah. Gunanya bukan mengunci — aplikasi memang
 * tidak punya jalan menyunting jawaban — melainkan supaya perubahan langsung di
 * database (atau bug yang menulis ulang) TERLIHAT, bukan diam.
 *
 * Bentuknya JSON KANONIK (kunci diurutkan): Postgres JSONB menyusun ulang urutan
 * kunci objek saat menyimpan, jadi JSON apa adanya tidak bisa dihitung ulang sama.
 * Urutan isi ARRAY tetap (urutan jawaban & baris memang bermakna).
 *
 * Server saja (node:crypto). Fungsi kanoniknya murni dan diuji `cek:screening`.
 */
import { createHash } from 'node:crypto';

export type BahanSidik = {
  jawaban: unknown;
  namaDiisi: string | null;
  emailDiisi: string | null;
  jabatanDiisi: string | null;
  posisiDiisi: string | null;
  teleponDiisi: string | null;
  /** Waktu kirim (agreedAt / declinedAt). */
  dikirimPada: Date | null;
};

/** JSON dengan kunci objek terurut — sama hasilnya sebelum dan sesudah disimpan JSONB. */
export function jsonKanonik(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return `[${v.map(jsonKanonik).join(',')}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o)
    .filter((k) => o[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${jsonKanonik(o[k])}`)
    .join(',')}}`;
}

export function sidikJawaban(b: BahanSidik): string {
  const teks = jsonKanonik({
    v: 1,
    jawaban: b.jawaban ?? null,
    nama: b.namaDiisi,
    email: b.emailDiisi,
    jabatan: b.jabatanDiisi,
    posisi: b.posisiDiisi,
    telepon: b.teleponDiisi,
    dikirimPada: b.dikirimPada ? b.dikirimPada.toISOString() : null,
  });
  return createHash('sha256').update(teks, 'utf8').digest('hex');
}

/** UTUH / BERUBAH; null = jawaban lama tanpa sidik (sebelum fitur ini). */
export function keutuhanJawaban(b: BahanSidik & { jawabanSidik: string | null }): 'UTUH' | 'BERUBAH' | null {
  if (!b.jawabanSidik) return null;
  return sidikJawaban(b) === b.jawabanSidik ? 'UTUH' : 'BERUBAH';
}
