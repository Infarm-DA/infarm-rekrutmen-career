import type { ScoreCategory } from '@prisma/client';

/**
 * Kontrak scoring yang dipakai SEMUA jenis test (DISC, Holland, PAPI).
 * Menambah test baru = menambah satu file engine + mendaftarkannya di registry,
 * tanpa mengubah tabel database atau UI dashboard.
 */

/** Satu langkah audit trail. Array dari ini masuk ke test_results.calculation_steps. */
export type CalculationStep = {
  /** Nomor urut langkah, 1-based. */
  step: number;
  /** Judul singkat untuk ditampilkan ke HRD, mis. "Tabulasi pilihan Most". */
  label: string;
  /** Penjelasan apa yang dilakukan di langkah ini, bahasa manusia. */
  description: string;
  /** Data masuk langkah ini (ringkas, bukan dump seluruh dataset). */
  input?: unknown;
  /** Data keluar langkah ini. */
  output?: unknown;
  /** Rumus yang diterapkan, mis. "GraphIII[dim] = GraphI[dim] - GraphII[dim]". */
  formula?: string;
  /** Catatan/anomali, mis. "Blok 7 tidak dijawab, dilewati". */
  notes?: string[];
};

/** Skor final satu dimensi pada satu kelompok skor. */
export type DimensionScore = {
  /** "D" | "I" | "S" | "C" untuk DISC. */
  dimension: string;
  /** "GRAPH_I" | "GRAPH_II" | "GRAPH_III" untuk DISC, "MAIN" untuk test lain. */
  scoreSet: string;
  rawScore: number;
  normedScore?: number | null;
  percentile?: number | null;
  category?: ScoreCategory | null;
  categoryLabel?: string | null;
  /** Id norm_bands yang dipakai — supaya bisa dilacak norma mana yang menentukan kategori. */
  normBandId?: string | null;
  rank?: number | null;
};

/** Rincian kontribusi satu pilihan ke satu dimensi (sumber tabel breakdown HRD). */
export type ScoreContribution = {
  itemNumber: number;
  testItemOptionId: string | null;
  dimension: string;
  scoreSet: string;
  /** "MOST" | "LEAST" | "ANSWER" */
  selectionType: string;
  value: number;
  statementSnapshot?: string | null;
};

export type ScoringResult = {
  /** Skor akhir per dimensi — masuk ke test_result_scores. */
  finalScores: DimensionScore[];
  /** Audit trail lengkap — masuk ke test_results.calculation_steps. */
  calculationSteps: CalculationStep[];
  /** Ringkasan siap tampil — masuk ke test_results.summary. */
  summary: Record<string, unknown>;
  /** Rincian per item — masuk ke result_score_contributions. */
  contributions: ScoreContribution[];
  /** Peringatan non-fatal yang perlu dilihat HRD. */
  warnings: string[];
};

/** Input yang diterima engine. Sengaja plain object supaya mudah di-unit-test. */
export type ScoringInput = {
  /** Definisi item beserta pilihannya, urut berdasarkan itemNumber. */
  items: Array<{
    id: string;
    itemNumber: number;
    /**
     * Isi `TestItem.payload` apa adanya.
     *
     * Dibutuhkan test yang soalnya BUKAN daftar pilihan. Kraepelin memakainya
     * untuk menyimpan deret angka satu kolom; tanpa ini engine tidak punya cara
     * mengetahui jawaban yang benar. Engine lain mengabaikannya.
     */
    payload?: unknown;
    options: Array<{
      id: string;
      optionKey: string;
      dimension: string;
      statement: string;
      weight: number;
      /**
       * Kelompok skor yang mendapat nilai kalau pilihan ini dipilih.
       * Array kosong = semua kelompok. Lihat TestItemOption.scoreSets.
       */
      scoreSets: string[];
    }>;
  }>;
  /** Jawaban mentah kandidat, apa adanya dari raw_responses. */
  responses: Array<{
    testItemId: string;
    itemNumber: number;
    answer: unknown;
    isLate: boolean;
    /**
     * Jam SERVER saat jawaban ini tersimpan.
     *
     * Dipakai test yang waktunya dihitung di browser: membandingkannya dengan
     * waktu versi kandidat adalah satu-satunya cara mengetahui kalau penghitung
     * di browser diutak-atik. Hasilnya jadi PERINGATAN pada hasil, bukan
     * penolakan — yang memutuskan artinya tetap manusia.
     */
    answeredAt?: Date | null;
  }>;
  /** Parameter dari test_definitions.config. */
  config: Record<string, unknown> | null;

  /**
   * Jam SERVER saat kandidat menekan "Mulai" pada test ini.
   *
   * Dipakai Kraepelin bentuk kotak sejak formula v3 (8 September 2026): berapa
   * aba-aba "pindah" yang seharusnya terdengar diturunkan dari **berapa lama
   * kandidat benar-benar mengerjakan**, bukan dari lamanya tes menurut
   * rancangan. Tanpa titik mulai ini, lamanya pengerjaan tidak bisa dihitung
   * dari apa pun — `answeredAt` sendirian cuma memberi tahu kapan jawaban
   * terakhir tersimpan, bukan sudah berapa lama ia bekerja.
   *
   * Opsional, dan engine lain mengabaikannya. Attempt yang tidak punya (dibuat
   * sebelum bidang ini ada, atau belum dimulai) membuat v3 jatuh kembali ke
   * lamanya tes menurut config — yaitu perilaku v2.
   */
  mulaiPada?: Date | null;

  /** Rumus penentuan No Profil, urut menaik. Null kalau belum diimport. */
  profileRules?: Array<{ ruleNumber: number; expression: unknown }> | null;

  /** Keterangan tiap dimensi (9 peran Belbin, 20 faktor PAPI). Null kalau belum diimport. */
  dimensionRefs?: Array<{
    dimension: string;
    name: string;
    strengths: string[];
    weaknesses: string[];
    /** Kelompok tampilan, mis. PAPI: "Arah Kerja". Null kalau test tidak mengelompokkan. */
    groupLabel?: string | null;
    /** Penjelasan dimensi ("Keterangan" pada lembar PAPI). */
    description?: string | null;
    /** Arti kalau skornya rendah / tinggi. */
    lowMeaning?: string[];
    highMeaning?: string[];
    sortOrder: number;
  }> | null;

  /** Isi rujukan tiap No Profil. Null kalau belum diimport. */
  profiles?: Array<{
    profileNumber: number;
    discCode: string;
    personality: string;
    details: string[];
    professions: string | null;
    description: string | null;
  }> | null;
  /** Norma aktif; null kalau belum ada — engine tetap harus menghasilkan rawScore. */
  norm: NormLookup | null;
};

/**
 * Pembungkus tabel norma yang sudah dimuat. Dipakai dua tahap dan berurutan:
 *   1. resolveScale()    : tally mentah -> skor standar
 *   2. resolveCategory()  : skor standar (atau tally) -> tinggi/sedang/rendah
 * Keduanya boleh mengembalikan null — engine wajib tetap menghasilkan rawScore
 * walau norma belum lengkap.
 */
export type NormLookup = {
  normTableId: string;
  code: string;
  name: string;
  version: number;

  /** Konversi skala. Null kalau tidak ada baris yang cocok. */
  resolveScale(
    dimension: string,
    scoreSet: string,
    rawScore: number,
  ): {
    id: string;
    /**
     * Skor hasil konversi. Boleh `null` walaupun barisnya DITEMUKAN, dan itu
     * bukan hal yang sama dengan baris yang tidak ada:
     *
     *   baris tidak ada (return null) = tabelnya tidak bicara soal nilai ini
     *   baris ada, normedScore null   = tabelnya bicara, tapi tidak berupa angka
     *
     * CFIT memakai bentuk kedua di kedua ujung tabelnya. HRD menyatakan 0-6
     * jawaban benar sebagai "di bawah skor 7 benar" tanpa menyebut angkanya, dan
     * "di bawah 55" bukan 55 — kalau ditulis sebagai angka, ia akan ikut
     * terhitung begitu ada yang merata-ratakan IQ sekelompok kandidat.
     * Keterangannya ada di `label`.
     */
    normedScore: number | null;
    percentile: number | null;
    /**
     * Keterangan siap tampil dari baris norma itu, mis. "IQ 100" atau
     * "di bawah IQ 55". Null kalau baris normanya tidak memberi keterangan —
     * engine lain (Kraepelin) menyusun labelnya sendiri dari angkanya dan
     * mengabaikan kolom ini.
     */
    label: string | null;
  } | null;

  /** Konversi kategori. `basis` menentukan nilai mana yang dicocokkan. */
  resolveCategory(
    dimension: string,
    scoreSet: string,
    value: number,
    basis: 'RAW' | 'NORMED',
  ): {
    id: string;
    /**
     * null = baris norma ini menentukan rentang beserta penjelasannya, tanpa
     * menyatakan tingkatan. PAPI memakai bentuk ini: jumlah rentang tiap faktor
     * berbeda-beda, jadi tinggi/sedang/rendah tidak bisa memuatnya.
     */
    category: ScoreCategory | null;
    label: string | null;
    description: string | null;
  } | null;
};

export type ScoringEngine = (input: ScoringInput) => ScoringResult;
