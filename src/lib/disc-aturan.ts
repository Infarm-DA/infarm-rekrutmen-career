/**
 * Pemeriksa perubahan ATURAN PROFIL DISC (K-P5, 1 November 2026) — MURNI.
 * Diuji `npm run cek:tafsir`.
 *
 * Lewat layar ke-40 aturan boleh DIUBAH, tidak boleh ditambah atau dibuang.
 * Sebelum disimpan, setiap kombinasi skor standar yang BISA dicapai jawaban
 * sungguhan dijalankan terhadap aturan lama dan baru — dengan
 * `evaluateProfileRules()`, evaluator yang sama dengan engine — lalu:
 *
 *   - DITOLAK kalau ada kombinasi yang tadinya berprofil menjadi tanpa profil;
 *   - DITOLAK kalau perubahan menimbulkan TUMPANG TINDIH BARU (dua aturan
 *     cocok untuk kombinasi yang sama, dan pasangan itu tidak bertumpang
 *     tindih di aturan lama). Tumpang tindih yang SUDAH ADA disebut sebagai
 *     peringatan, tidak menghalangi (keputusan 22 Oktober 2026);
 *   - DISEBUT setiap kombinasi yang No Profil-nya berubah, per Line.
 *
 * "Bisa dicapai" disusun dari bank soal & norma yang berlaku, cara yang sama
 * dengan enumerasi audit psikotes 22 Oktober 2026 bagian 4: tally Paling
 * (Line 1) dan Kurang (Line 2) sebagai jumlah Minkowski pilihan per blok,
 * selisihnya (Line 3) dari pasangan Paling ≠ Kurang per blok — lalu
 * dikonversi tabel norma. Kombinasi dengan skor standar kosong dilewati: di
 * sana tidak ada aturan yang bisa cocok, apa pun isinya.
 */

import { evaluateProfileRules, type ParsedRule } from './scoring/profile-rules';
import type { NormLookup } from './scoring/types';
import { DIMENSI_DISC, type AturanDisc } from './tafsir';

export type BlokDisc = { options: readonly { dimension: string; scoreSets?: readonly string[] | null }[] };
export type LineDisc = 'P' | 'K' | '-';
export const NAMA_LINE: Record<LineDisc, string> = {
  P: 'Line 1 (Paling)',
  K: 'Line 2 (Kurang)',
  '-': 'Line 3 (selisih)',
};
const SET: Record<LineDisc, string> = { P: 'GRAPH_I', K: 'GRAPH_II', '-': 'GRAPH_III' };

/**
 * Satu KELAS kombinasi skor: semua vektor dengan pola tanda dan urutan
 * antar-dimensi yang sama. Aturan profil hanya membaca tanda ("> 0" / "≤ 0")
 * dan perbandingan "kiri ≥ kanan", jadi setiap anggota kelas pasti cocok ke
 * aturan yang sama — cukup satu contoh per kelas. `jumlah` = banyaknya tally
 * jawaban yang jatuh ke kelas itu.
 */
export type VektorDisc = {
  line: LineDisc;
  skor: [number, number, number, number];
  tally: [number, number, number, number];
  jumlah: number;
};

const GESER = 32;
const kunci = (v: readonly number[]) => (((v[0] + GESER) * 64 + (v[1] + GESER)) * 64 + (v[2] + GESER)) * 64 + (v[3] + GESER);
const urai = (k: number): [number, number, number, number] => [
  Math.floor(k / 262144) - GESER,
  (Math.floor(k / 4096) % 64) - GESER,
  (Math.floor(k / 64) % 64) - GESER,
  (k % 64) - GESER,
];

function satuan(dim: string): [number, number, number, number] {
  const i = (DIMENSI_DISC as readonly string[]).indexOf(dim);
  const v: [number, number, number, number] = [0, 0, 0, 0];
  if (i >= 0) v[i] = 1;
  return v;
}

function jumlahMinkowski(langkah: readonly (readonly [number, number, number, number])[][]): Set<number> {
  let kini = new Set<number>([kunci([0, 0, 0, 0])]);
  for (const pilihan of langkah) {
    const unik = [...new Map(pilihan.map((p) => [kunci(p), p])).values()];
    const berikut = new Set<number>();
    for (const k of kini) {
      const v = urai(k);
      for (const p of unik) berikut.add(kunci([v[0] + p[0], v[1] + p[1], v[2] + p[2], v[3] + p[3]]));
    }
    kini = berikut;
  }
  return kini;
}

const menskor = (o: BlokDisc['options'][number], set: string) => !o.scoreSets || o.scoreSets.length === 0 || o.scoreSets.includes(set);

/**
 * Semua vektor skor standar (D, I, S, C) yang bisa keluar per Line untuk bank
 * soal dan norma ini — unik, dengan satu contoh tally. Hanya jawaban LENGKAP
 * (setiap blok dijawab Paling dan Kurang yang berbeda).
 */
export function vektorDiscMungkin(blok: readonly BlokDisc[], norm: NormLookup): VektorDisc[] {
  const nol: [number, number, number, number] = [0, 0, 0, 0];
  const nilaiP = (o: BlokDisc['options'][number]) => (menskor(o, SET.P) ? satuan(o.dimension) : nol);
  const nilaiK = (o: BlokDisc['options'][number]) => (menskor(o, SET.K) ? satuan(o.dimension) : nol);

  const tally: Record<LineDisc, Set<number>> = {
    P: jumlahMinkowski(blok.map((b) => b.options.map(nilaiP))),
    K: jumlahMinkowski(blok.map((b) => b.options.map(nilaiK))),
    '-': jumlahMinkowski(
      blok.map((b) =>
        b.options.flatMap((m, i) =>
          b.options
            .filter((_, j) => j !== i)
            .map((l) => {
              const p = nilaiP(m);
              const k = nilaiK(l);
              return [p[0] - k[0], p[1] - k[1], p[2] - k[2], p[3] - k[3]] as [number, number, number, number];
            }),
        ),
      ),
    ),
  };

  const hasil: VektorDisc[] = [];
  for (const line of ['P', 'K', '-'] as const) {
    const cache = DIMENSI_DISC.map(() => new Map<number, number | null>());
    const ubah = (i: number, t: number) => {
      const c = cache[i];
      if (!c.has(t)) c.set(t, norm.resolveScale(DIMENSI_DISC[i], SET[line], t)?.normedScore ?? null);
      return c.get(t)!;
    };
    const kelas = new Map<string, VektorDisc>();
    for (const k of tally[line]) {
      const t = urai(k);
      const s = t.map((x, i) => ubah(i, x));
      if (s.some((x) => x === null)) continue;
      const skor = s as [number, number, number, number];
      let id = skor.map((x) => (x > 0 ? '+' : '-')).join('');
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) id += skor[i] > skor[j] ? '>' : skor[i] < skor[j] ? '<' : '=';
      const ada = kelas.get(id);
      if (ada) ada.jumlah += 1;
      else kelas.set(id, { line, skor, tally: t, jumlah: 1 });
    }
    for (const v of kelas.values()) hasil.push(v);
  }
  return hasil;
}

export type PerubahanProfil = {
  line: LineDisc;
  /** Pola tanda, mis. "D+ I− S− C+". */
  pola: string;
  dari: number;
  ke: number;
  jumlah: number;
  contoh: { skor: number[]; tally: number[] };
};

export type HasilPeriksaAturan = {
  masalah: string[];
  peringatan: string[];
  /** Kombinasi yang No Profil-nya berubah, dikelompokkan per Line × pola × (dari → ke). */
  berubah: PerubahanProfil[];
  /** Jumlah kombinasi yang diperiksa per Line. */
  diperiksa: Record<LineDisc, number>;
};

const pola = (s: readonly number[]) => DIMENSI_DISC.map((d, i) => `${d}${s[i] > 0 ? '+' : '−'}`).join(' ');

function urai_aturan(a: readonly AturanDisc[]): ParsedRule[] {
  return a.map((x) => ({ ruleNumber: x.nomor, expression: { signs: x.signs, order: x.order } }));
}

function cocokSemua(skor: Record<string, number>, aturan: ParsedRule[]): number[] {
  return evaluateProfileRules(skor, aturan)
    .columns.filter((c) => c.value === 1)
    .map((c) => c.ruleNumber);
}

export function periksaAturanDisc(
  lama: readonly AturanDisc[],
  baru: readonly AturanDisc[],
  vektor: readonly VektorDisc[],
): HasilPeriksaAturan {
  const masalah: string[] = [];
  const peringatan: string[] = [];
  const nomorLama = lama.map((a) => a.nomor).join(',');
  const nomorBaru = baru.map((a) => a.nomor).join(',');
  if (nomorLama !== nomorBaru) {
    masalah.push('Aturan tidak boleh ditambah, dibuang, atau dinomori ulang lewat layar — hanya diubah isinya.');
  }

  const L = urai_aturan(lama);
  const B = urai_aturan(baru);
  const pasanganLama = new Set<string>();
  const tumpangBaru = new Map<string, { jumlah: number; contoh: VektorDisc }>();
  const hilang = new Map<string, { jumlah: number; contoh: VektorDisc; dari: number }>();
  const berubah = new Map<string, PerubahanProfil>();
  const diperiksa: Record<LineDisc, number> = { P: 0, K: 0, '-': 0 };
  const pasangan = (m: number[]) => m.flatMap((a, i) => m.slice(i + 1).map((b) => `${a}&${b}`));

  const isi = vektor.map((v) => {
    const skor = Object.fromEntries(DIMENSI_DISC.map((d, i) => [d, v.skor[i]]));
    const mL = cocokSemua(skor, L);
    for (const p of pasangan(mL)) pasanganLama.add(p);
    return { v, mL, mB: cocokSemua(skor, B) };
  });

  let tumpangLama = 0;
  for (const { v, mL, mB } of isi) {
    diperiksa[v.line] += v.jumlah;
    if (mL.length > 1) tumpangLama += v.jumlah;
    const dari = mL[0] ?? null;
    const ke = mB[0] ?? null;
    if (dari !== null && ke === null) {
      const k = `${v.line}|${pola(v.skor)}|${dari}`;
      const x = hilang.get(k) ?? { jumlah: 0, contoh: v, dari };
      x.jumlah += v.jumlah;
      hilang.set(k, x);
    }
    for (const p of pasangan(mB)) {
      if (pasanganLama.has(p)) continue;
      const x = tumpangBaru.get(p) ?? { jumlah: 0, contoh: v };
      x.jumlah += v.jumlah;
      tumpangBaru.set(p, x);
    }
    if (dari !== null && ke !== null && dari !== ke) {
      const k = `${v.line}|${pola(v.skor)}|${dari}|${ke}`;
      const x = berubah.get(k) ?? { line: v.line, pola: pola(v.skor), dari, ke, jumlah: 0, contoh: { skor: v.skor, tally: v.tally } };
      x.jumlah += v.jumlah;
      berubah.set(k, x);
    }
  }

  for (const x of hilang.values()) {
    masalah.push(
      `${NAMA_LINE[x.contoh.line]}, pola ${pola(x.contoh.skor)}: ${x.jumlah} kombinasi jawaban yang tadinya berprofil No ${x.dari} ` +
        `menjadi TANPA profil (mis. skor ${x.contoh.skor.join(', ')}).`,
    );
  }
  for (const [p, x] of tumpangBaru) {
    const [a, b] = p.split('&');
    masalah.push(
      `Aturan ${a} dan ${b} sekarang cocok untuk kombinasi yang sama — ${x.jumlah} kombinasi jawaban, mis. ${NAMA_LINE[x.contoh.line]} ` +
        `skor ${x.contoh.skor.join(', ')}. Aturan yang nomornya lebih kecil akan selalu menang di sana.`,
    );
  }
  if (tumpangLama > 0) {
    peringatan.push(
      `${tumpangLama} kombinasi jawaban sudah cocok ke lebih dari satu aturan di versi berlaku (aturan bernomor terkecil yang dipakai) — tidak menghalangi.`,
    );
  }
  return {
    masalah,
    peringatan,
    berubah: [...berubah.values()].sort((a, b) => b.jumlah - a.jumlah),
    diperiksa,
  };
}
