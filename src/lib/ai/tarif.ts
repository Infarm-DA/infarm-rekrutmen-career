/**
 * Tarif & biaya penyedia AI — MURNI (7 Desember 2026). Dipakai adaptor, server,
 * layar, dan `cek:ai`. Semua tarif USD per 1 JUTA token.
 *
 * Biaya dihitung dari jumlah token yang DILAPORKAN API × tarif model. Tarif model
 * yang tercantum ada di berkas adaptornya (beserta sumber & tanggal); model yang
 * diketik sendiri ("Lainnya") tarifnya WAJIB diisi admin.
 */

export type Tarif = {
  masukan: number;
  keluaran: number;
  /** Masukan yang dibaca dari cache penyedia. Kosong = dihitung tarif masukan penuh. */
  bacaCache?: number;
  /** Masukan yang ditulis ke cache penyedia. Kosong = 1,25 × tarif masukan. */
  tulisCache?: number;
};

/** Token satu panggilan. `masukan` = yang TIDAK lewat cache. */
export type TokenDipakai = { masukan: number; bacaCache: number; tulisCache: number; keluaran: number };

/** Model yang diketik admin beserta tarifnya. */
export type ModelLain = { model: string; masukan: number; keluaran: number };

/** Nilai khusus pilihan "Lainnya — ketik ID model" di layar; tidak pernah tersimpan. */
export const PILIHAN_LAINNYA = '__LAINNYA__';

export function hitungUsd(t: TokenDipakai, tarif: Tarif): number {
  const usd =
    t.masukan * tarif.masukan +
    t.bacaCache * (tarif.bacaCache ?? tarif.masukan) +
    t.tulisCache * (tarif.tulisCache ?? tarif.masukan * 1.25) +
    t.keluaran * tarif.keluaran;
  return usd / 1_000_000;
}

/**
 * USD → sen, dibulatkan ke ATAS. Kolom `pemakaian_ai.biaya_sen` bilangan bulat, dan
 * satu ringkasan model kecil berharga di bawah 1 sen: pembulatan biasa mencatatnya 0,
 * jadi batas biaya bulanan tidak akan pernah tercapai. Arah selisih yang dipilih:
 * tercatat lebih MAHAL (paling banyak 1 sen per panggilan), tidak pernah lebih murah.
 */
export function senDariUsd(usd: number): number {
  return usd <= 0 ? 0 : Math.ceil(usd * 100 - 1e-9);
}

/** "US$ 0,0123" — empat desimal, untuk biaya satu panggilan. */
export function tulisUsdRinci(usd: number): string {
  return `US$ ${Math.max(0, usd).toFixed(4).replace('.', ',')}`;
}

/** "2", "0,10", "12.5" → USD per 1 juta token. Harus lebih dari 0, paling besar 1.000. */
export function bacaTarif(teks: string): number | null {
  const t = teks.trim().replace(/^US\$\s*/i, '').replace(/^\$\s*/, '');
  if (!/^\d{1,4}([.,]\d{1,4})?$/.test(t)) return null;
  const n = Number(t.replace(',', '.'));
  return n > 0 && n <= 1000 ? n : null;
}

/** ID model yang diketik: huruf, angka, titik, garis, titik dua, garis miring. */
export function idModelSah(id: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._:/-]{1,79}$/.test(id.trim());
}

/** Kalimat salah isian "Lainnya" — null = boleh disimpan. Satu pemeriksa layar & route. */
export function periksaModelLain(a: { model: string; masukan: string; keluaran: string }, terdaftar: readonly string[]): string | null {
  if (!a.model.trim()) return 'Ketik ID model dulu.';
  if (!idModelSah(a.model)) return 'ID model hanya huruf, angka, titik, dan garis — salin persis dari dokumentasi penyedia.';
  if (terdaftar.includes(a.model.trim())) return 'Model ini sudah ada di daftar — pilih dari daftar.';
  if (bacaTarif(a.masukan) === null || bacaTarif(a.keluaran) === null) return 'Isi kedua tarif (US$ per 1 juta token), mis. 2 atau 0,10.';
  return null;
}

/** Isi JSON tersimpan → ModelLain; rusak/kosong = null. */
export function bacaModelLain(teks: string | null | undefined): ModelLain | null {
  if (!teks) return null;
  try {
    const x = JSON.parse(teks) as Partial<ModelLain>;
    if (typeof x.model !== 'string' || !idModelSah(x.model)) return null;
    if (typeof x.masukan !== 'number' || typeof x.keluaran !== 'number' || !(x.masukan > 0) || !(x.keluaran > 0)) return null;
    return { model: x.model, masukan: x.masukan, keluaran: x.keluaran };
  } catch {
    return null;
  }
}
