/**
 * Pembanding hitung ulang audit (M4, 23 Oktober 2026) — MURNI, tanpa database.
 *
 * Menjawab satu pertanyaan HRD: "skor yang tampil ini memang hasil fungsi skor
 * aplikasi atas jawaban yang tersimpan?" Hasil tersimpan dibandingkan dengan
 * keluaran engine yang dijalankan ulang atas jawaban yang sama — dengan norma,
 * rumus, dan versi tafsir MILIK hasil itu, bukan yang berlaku sekarang.
 *
 * Yang dibandingkan tiga: `summary` (seluruh yang ditampilkan), `warnings`, dan
 * skor per dimensi (`test_result_scores`). Ketiganya turunan engine; satu saja
 * berbeda berarti yang tampil bukan keluaran engine atas jawaban yang ada.
 *
 * Dipakai `hitung-ulang-audit.ts` (layar) dan `cek:hitung-ulang` (uji) — satu
 * pembanding, supaya yang diuji memang yang tampil.
 */

export type StatusHitungUlang =
  | { status: 'COCOK'; jumlahJawaban: number }
  | { status: 'TIDAK_COCOK'; jumlahJawaban: number; selisih: string[] }
  | { status: 'TIDAK_BISA'; sebab: string };

export type SkorBanding = {
  dimension: string;
  scoreSet: string;
  rawScore: number;
  normedScore?: number | null;
  category?: string | null;
  categoryLabel?: string | null;
  rank?: number | null;
};

const BATAS_SELISIH = 6;

function urut(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(urut);
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return Object.fromEntries(Object.keys(o).sort().map((k) => [k, urut(o[k])]));
  }
  return v;
}

/** Bentuk JSON baku: urutan kunci diabaikan, `undefined` sama dengan tidak ada (seperti JSONB). */
export function kanon(v: unknown): string {
  return JSON.stringify(urut(JSON.parse(JSON.stringify(v ?? null))));
}

const pendek = (v: unknown) => {
  const s = JSON.stringify(v);
  return s === undefined ? '(tidak ada)' : s.length > 60 ? `${s.slice(0, 57)}…` : s;
};

/** Jalur-jalur yang berbeda, paling banyak `BATAS_SELISIH`. */
function cariSelisih(a: unknown, b: unknown, jalur: string, out: string[]) {
  if (out.length >= BATAS_SELISIH || kanon(a) === kanon(b)) return;
  const objek = (x: unknown) => !!x && typeof x === 'object' && !Array.isArray(x);
  if (objek(a) && objek(b)) {
    const ao = a as Record<string, unknown>;
    const bo = b as Record<string, unknown>;
    for (const k of new Set([...Object.keys(ao), ...Object.keys(bo)])) cariSelisih(ao[k], bo[k], `${jalur}.${k}`, out);
    return;
  }
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
    a.forEach((x, i) => cariSelisih(x, b[i], `${jalur}[${i}]`, out));
    return;
  }
  out.push(`${jalur}: tersimpan ${pendek(a)} · dihitung ulang ${pendek(b)}`);
}

const sama = (a: number | null | undefined, b: number | null | undefined) =>
  (a ?? null) === null || (b ?? null) === null ? (a ?? null) === (b ?? null) : Math.abs(a! - b!) < 1e-9;

export function bandingkanHasil(
  tersimpan: { summary: unknown; warnings: unknown; skor: readonly SkorBanding[] },
  dihitung: { summary: unknown; warnings: unknown; skor: readonly SkorBanding[] },
  jumlahJawaban: number,
): StatusHitungUlang {
  const selisih: string[] = [];
  cariSelisih(tersimpan.summary, dihitung.summary, 'ringkasan', selisih);
  cariSelisih(tersimpan.warnings ?? [], dihitung.warnings ?? [], 'catatan', selisih);

  const kunci = (s: SkorBanding) => `${s.dimension}/${s.scoreSet}`;
  const peta = new Map(tersimpan.skor.map((s) => [kunci(s), s]));
  const dilihat = new Set<string>();
  for (const d of dihitung.skor) {
    const t = peta.get(kunci(d));
    dilihat.add(kunci(d));
    if (!t) {
      selisih.push(`skor ${kunci(d)}: tidak tersimpan · dihitung ulang ${d.rawScore}`);
      continue;
    }
    if (
      !sama(t.rawScore, d.rawScore) ||
      !sama(t.normedScore, d.normedScore) ||
      !sama(t.rank, d.rank) ||
      (t.category ?? null) !== (d.category ?? null) ||
      (t.categoryLabel ?? null) !== (d.categoryLabel ?? null)
    ) {
      selisih.push(
        `skor ${kunci(d)}: tersimpan ${t.rawScore}${t.normedScore != null ? `→${t.normedScore}` : ''}` +
          ` · dihitung ulang ${d.rawScore}${d.normedScore != null ? `→${d.normedScore}` : ''}`,
      );
    }
  }
  for (const t of tersimpan.skor) {
    if (!dilihat.has(kunci(t))) selisih.push(`skor ${kunci(t)}: tersimpan ${t.rawScore} · tidak dihasilkan engine`);
  }

  return selisih.length === 0
    ? { status: 'COCOK', jumlahJawaban }
    : { status: 'TIDAK_COCOK', jumlahJawaban, selisih: selisih.slice(0, BATAS_SELISIH) };
}

/** Kalimat baris status di bilah bawah tab tes. */
export function kalimatHitungUlang(s: StatusHitungUlang, satuan: 'jawaban' | 'soal tersimpan' = 'jawaban'): string {
  if (s.status === 'COCOK') return `Dihitung ulang dari ${s.jumlahJawaban} ${satuan}: cocok dengan hasil tersimpan`;
  if (s.status === 'TIDAK_COCOK')
    return `Dihitung ulang dari ${s.jumlahJawaban} ${satuan}: TIDAK COCOK dengan hasil tersimpan (${s.selisih.length}${s.selisih.length >= BATAS_SELISIH ? '+' : ''} selisih)`;
  return `Tidak bisa dihitung ulang: ${s.sebab}`;
}
