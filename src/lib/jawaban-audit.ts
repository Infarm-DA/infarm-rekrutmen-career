/**
 * Data tampilan JAWABAN per tes (M4, 23 Oktober 2026) — MURNI, tanpa database.
 *
 * Bahannya tiga, dan tidak ada yang keempat:
 *   1. masukan engine (`hitungKering().masukan`) — soal yang BENAR-BENAR dinilai,
 *      termasuk kotak Kraepelin yang disusun dari benih, dan jawaban tersimpan;
 *   2. keluaran engine yang sama — `rincian` per soal di `calculationSteps`
 *      (CFIT, Kraepelin) dan `contributions` (PAPI, DISC, Belbin);
 *   3. keterangan tampilan dari database (kalimat pengantar soal Belbin, waktu
 *      jawab dari browser, waktu tiap bagian CFIT).
 *
 * **Status benar/salah tiap soal TIDAK dihitung di sini.** Ia dibaca dari
 * keluaran engine. Aturan kedua untuk hal yang sama pasti menyimpang suatu hari,
 * dan yang menyimpang di sini menampilkan soal "benar" yang tidak pernah
 * terhitung benar — persis yang hendak dibuktikan tampilan ini.
 *
 * Kalimat soal dan pernyataan dibawa APA ADANYA dari bank soal (aturan B).
 * Benih Kraepelin tidak pernah ikut; yang ikut cuma versi pembuat soalnya.
 */
import type { ScoreContribution, ScoringInput } from './scoring/types';
import { bacaJawaban as bacaJawabanCfit } from './scoring/cfit';
import { bacaKotak, kunciJawaban } from './scoring/kraepelin-grid';
import type { StatusHitungUlang } from './hitung-ulang-banding';

type Langkah = { input?: unknown; output?: unknown };

/** Daftar `rincian` engine — ada di `input` (CFIT, Kraepelin) satu langkahnya. */
function rincianEngine(steps: readonly Langkah[]): Array<Record<string, unknown>> {
  for (const s of steps) {
    const r = (s.input as { rincian?: unknown } | undefined)?.rincian;
    if (Array.isArray(r)) return r as Array<Record<string, unknown>>;
  }
  return [];
}

export type Tambahan = {
  /** Waktu jawab dari browser (ms) & tanda terlambat, per nomor soal. */
  waktu: Map<number, { ms: number | null; terlambat: boolean; pada: string | null }>;
  /** Kalimat pengantar tiap soal (`TestItem.prompt`) — Belbin. */
  pengantar: Map<number, string | null>;
  /** Bagian CFIT yang sudah dimulai: nomor → mulai & lamanya. */
  bagianCfit: Map<number, { mulaiPada: string; detik: number }>;
};

export type SoalCfit = {
  nomor: number;
  nomorDiBagian: number | null;
  bagian: number;
  kunci: string[];
  jawaban: string[];
  status: 'BENAR' | 'SALAH' | 'KOSONG' | 'TANPA_KUNCI';
  /** Keterangan engine apa adanya, mis. "harus 2 huruf, dijawab 1". */
  masalah: string | null;
  /** Soal berkunci ganda yang dijawab dengan huruf lebih sedikit dari kuncinya. */
  kurangHuruf: number;
  waktuMs: number | null;
  terlambat: boolean;
};

export type SoalKraepelin = {
  nomor: number;
  kotak: number[][];
  tanda: string[][];
  suku: number[] | null;
  kunci: number | null;
  jawaban: number | null;
  status: 'BENAR' | 'SALAH' | 'PINDAH' | 'RUSAK' | 'TIDAK_DICAPAI';
  masalah: string | null;
  /** Bagian (segmen antar PINDAH) tempat soal ini — null kalau tidak dicapai. */
  bagian: number | null;
  /** Jeda sejak soal sebelumnya, dicatat browser. */
  jedaMs: number | null;
  terlambat: boolean;
};

export type JawabanAudit =
  | {
      jenis: 'CFIT';
      bank: 'ASLI' | 'CONTOH';
      bagian: { nomor: number; label: string; detik: number | null; mulaiPada: string | null; jumlahSoal: number }[];
      soal: SoalCfit[];
    }
  | {
      jenis: 'KRAEPELIN_KOTAK';
      versiSoal: 'v1' | 'v2' | null;
      jumlahSoal: number;
      segmen: { nomor: number; dariSoal: number; sampaiSoal: number; benar: number; salah: number; dilewati: number }[];
      soal: SoalKraepelin[];
    }
  | {
      jenis: 'PAPI';
      faktor: { kode: string; nama: string }[];
      soal: {
        nomor: number;
        pilihan: { kunci: string; pernyataan: string; faktor: string }[];
        dipilih: string | null;
        /** Faktor yang mendapat poin — dari kontribusi engine; null = tidak ada. */
        faktorPoin: string | null;
        waktuMs: number | null;
      }[];
    }
  | {
      jenis: 'DISC';
      lines: { dimensi: string; line1: number; line2: number; line3: number }[];
      blok: {
        nomor: number;
        kata: { kunci: string; pernyataan: string; dimensi: string }[];
        most: string | null;
        least: string | null;
        /** Poin yang benar-benar dihitung engine: Line 1 (Paling) & Line 2 (Kurang). */
        poin: { kunci: string; line: 1 | 2; dimensi: string }[];
        waktuMs: number | null;
      }[];
    }
  | {
      jenis: 'BELBIN';
      peran: { kode: string; nama: string; total: number }[];
      soal: {
        nomor: number;
        pengantar: string | null;
        pernyataan: { kunci: string; teks: string; peran: string; poin: number }[];
        total: number;
        waktuMs: number | null;
      }[];
    }
  | { jenis: 'LAIN' };

export type DataJawaban = { hitungUlang: StatusHitungUlang; jawaban: JawabanAudit };

const angka = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function susunJawaban(args: {
  /** Dari `bankDariKode()` (cfit-gambar.ts) — dipilih server dari kode tes attempt. */
  bankCfit: 'ASLI' | 'CONTOH';
  jenisTes: string;
  metodeScoring: string;
  versiSoal: 'v1' | 'v2' | null;
  masukan: ScoringInput;
  summary: unknown;
  contributions: readonly ScoreContribution[];
  calculationSteps: readonly Langkah[];
  tambahan: Tambahan;
}): JawabanAudit {
  const { masukan, summary, contributions, tambahan } = args;
  const s = (summary ?? {}) as Record<string, unknown>;
  const items = [...masukan.items].sort((a, b) => a.itemNumber - b.itemNumber);
  const jawabanPer = new Map(masukan.responses.map((r) => [r.itemNumber, r]));
  const w = (n: number) => tambahan.waktu.get(n);

  // ------------------------------------------------------------------ CFIT
  if (args.metodeScoring === 'CFIT_IQ') {
    const rincian = new Map(rincianEngine(args.calculationSteps).map((r) => [Number(r.soal), r]));
    const bagianRingkas = (Array.isArray(s.bagian) ? s.bagian : []) as Array<Record<string, unknown>>;
    const soal: SoalCfit[] = items.map((item) => {
      const p = (item.payload ?? {}) as { bagian?: number; nomorDiBagian?: number };
      const kunci = item.options.filter((o) => o.weight > 0).map((o) => o.optionKey);
      const resp = jawabanPer.get(item.itemNumber);
      const jawaban = (resp ? bacaJawabanCfit(resp.answer)?.pilihan : null) ?? [];
      const r = rincian.get(item.itemNumber);
      const status: SoalCfit['status'] =
        r && typeof r.benar === 'boolean'
          ? r.benar
            ? 'BENAR'
            : 'SALAH'
          : r && 'jawaban' in r && r.jawaban === null
            ? 'KOSONG'
            : 'TANPA_KUNCI';
      return {
        nomor: item.itemNumber,
        nomorDiBagian: angka(p.nomorDiBagian),
        bagian: angka(p.bagian) ?? 0,
        kunci,
        jawaban,
        status,
        masalah: typeof r?.masalah === 'string' ? r.masalah : null,
        kurangHuruf: kunci.length > 1 && jawaban.length > 0 && jawaban.length < kunci.length ? kunci.length - jawaban.length : 0,
        waktuMs: w(item.itemNumber)?.ms ?? null,
        terlambat: w(item.itemNumber)?.terlambat ?? false,
      };
    });
    return {
      jenis: 'CFIT',
      bank: args.bankCfit,
      bagian: bagianRingkas.map((b) => {
        const nomor = Number(b.nomor);
        return {
          nomor,
          label: typeof b.label === 'string' ? b.label : `Bagian ${nomor}`,
          detik: angka(b.detik),
          mulaiPada: tambahan.bagianCfit.get(nomor)?.mulaiPada ?? null,
          jumlahSoal: Number(b.jumlahSoal ?? 0),
        };
      }),
      soal,
    };
  }

  // ------------------------------------------------------- KRAEPELIN KOTAK
  if (args.metodeScoring === 'KRAEPELIN_GRID_ACCURACY') {
    const rincian = new Map(rincianEngine(args.calculationSteps).map((r) => [Number(r.soal), r]));
    const segmenRingkas = (Array.isArray(s.segmen) ? s.segmen : []) as Array<Record<string, unknown>>;
    const bagianDari = (n: number) => {
      const seg = segmenRingkas.find((g) => n >= Number(g.dariSoal) && n <= Number(g.sampaiSoal));
      return seg ? Number(seg.nomor) : null;
    };
    const soal: SoalKraepelin[] = items.map((item) => {
      const kotak = bacaKotak(item.payload);
      const k = kotak ? kunciJawaban(kotak) : null;
      const r = rincian.get(item.itemNumber);
      const status: SoalKraepelin['status'] = !r
        ? 'TIDAK_DICAPAI'
        : r.penanda === 'PINDAH'
          ? 'PINDAH'
          : typeof r.benar === 'boolean'
            ? r.benar
              ? 'BENAR'
              : 'SALAH'
            : 'RUSAK';
      return {
        nomor: item.itemNumber,
        kotak: kotak?.kotak ?? [],
        tanda: kotak?.tanda ?? [],
        suku: k?.suku ?? null,
        kunci: k?.nilai ?? null,
        jawaban: r && typeof r.jawaban === 'number' ? r.jawaban : null,
        status,
        masalah: typeof r?.masalah === 'string' ? r.masalah : null,
        bagian: status === 'TIDAK_DICAPAI' ? null : bagianDari(item.itemNumber),
        jedaMs: w(item.itemNumber)?.ms ?? null,
        terlambat: w(item.itemNumber)?.terlambat ?? false,
      };
    });
    return {
      jenis: 'KRAEPELIN_KOTAK',
      versiSoal: args.versiSoal,
      jumlahSoal: items.length,
      segmen: segmenRingkas.map((g) => {
        const dari = Number(g.dariSoal);
        const sampai = Number(g.sampaiSoal);
        return {
          nomor: Number(g.nomor),
          dariSoal: dari,
          sampaiSoal: sampai,
          benar: Number(g.benar ?? 0),
          salah: Number(g.salah ?? 0),
          // Menghitung label PINDAH dari rincian engine, bukan aturan hitung kedua.
          dilewati: soal.filter((x) => x.status === 'PINDAH' && x.nomor >= dari && x.nomor <= sampai).length,
        };
      }),
      soal,
    };
  }

  // ------------------------------------------------------------------ PAPI
  if (args.jenisTes === 'PAPI_KOSTICK') {
    const poinPer = new Map(contributions.map((c) => [c.itemNumber, c.dimension]));
    const faktor = (Array.isArray(s.factors) ? s.factors : []) as Array<Record<string, unknown>>;
    return {
      jenis: 'PAPI',
      faktor: faktor.map((f) => ({ kode: String(f.dimension), nama: typeof f.name === 'string' ? f.name : String(f.dimension) })),
      soal: items.map((item) => {
        const a = jawabanPer.get(item.itemNumber)?.answer as { choice?: unknown } | undefined;
        return {
          nomor: item.itemNumber,
          pilihan: item.options.map((o) => ({ kunci: o.optionKey, pernyataan: o.statement, faktor: o.dimension })),
          dipilih: typeof a?.choice === 'string' ? a.choice : null,
          faktorPoin: poinPer.get(item.itemNumber) ?? null,
          waktuMs: w(item.itemNumber)?.ms ?? null,
        };
      }),
    };
  }

  // ------------------------------------------------------------------ DISC
  if (args.jenisTes === 'DISC') {
    const profil = (Array.isArray(s.profile) ? s.profile : []) as Array<Record<string, Record<string, unknown> | string>>;
    const opsiPer = new Map(items.flatMap((i) => i.options.map((o) => [o.id, o.optionKey] as const)));
    return {
      jenis: 'DISC',
      lines: profil.map((p) => ({
        dimensi: String(p.dimension),
        line1: Number((p.graphI as Record<string, unknown>)?.raw ?? 0),
        line2: Number((p.graphII as Record<string, unknown>)?.raw ?? 0),
        line3: Number((p.graphIII as Record<string, unknown>)?.raw ?? 0),
      })),
      blok: items.map((item) => {
        const a = jawabanPer.get(item.itemNumber)?.answer as { most?: unknown; least?: unknown } | undefined;
        return {
          nomor: item.itemNumber,
          kata: item.options.map((o) => ({ kunci: o.optionKey, pernyataan: o.statement, dimensi: o.dimension })),
          most: typeof a?.most === 'string' ? a.most : null,
          least: typeof a?.least === 'string' ? a.least : null,
          poin: contributions
            .filter((c) => c.itemNumber === item.itemNumber && (c.scoreSet === 'GRAPH_I' || c.scoreSet === 'GRAPH_II'))
            .map((c) => ({
              kunci: (c.testItemOptionId && opsiPer.get(c.testItemOptionId)) || '?',
              line: c.scoreSet === 'GRAPH_I' ? (1 as const) : (2 as const),
              dimensi: c.dimension,
            })),
          waktuMs: w(item.itemNumber)?.ms ?? null,
        };
      }),
    };
  }

  // ---------------------------------------------------------------- BELBIN
  if (args.jenisTes === 'BELBIN') {
    const peran = (Array.isArray(s.roles) ? s.roles : []) as Array<Record<string, unknown>>;
    return {
      jenis: 'BELBIN',
      peran: peran.map((p) => ({ kode: String(p.dimension), nama: typeof p.name === 'string' ? p.name : String(p.dimension), total: Number(p.total ?? 0) })),
      soal: items.map((item) => {
        const poinOpsi = new Map(
          contributions.filter((c) => c.itemNumber === item.itemNumber && c.testItemOptionId).map((c) => [c.testItemOptionId!, c.value]),
        );
        const pernyataan = item.options.map((o) => ({ kunci: o.optionKey, teks: o.statement, peran: o.dimension, poin: poinOpsi.get(o.id) ?? 0 }));
        return {
          nomor: item.itemNumber,
          pengantar: tambahan.pengantar.get(item.itemNumber) ?? null,
          pernyataan,
          total: pernyataan.reduce((a, b) => a + b.poin, 0),
          waktuMs: w(item.itemNumber)?.ms ?? null,
        };
      }),
    };
  }

  return { jenis: 'LAIN' };
}
