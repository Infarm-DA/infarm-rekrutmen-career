import type {
  CalculationStep,
  DimensionScore,
  ScoreContribution,
  ScoringInput,
  ScoringResult,
} from './types';

/**
 * Kraepelin bentuk KOTAK — meniru lembar/form yang dipakai HRD Infarm.
 *
 * Satu soal = satu kotak angka. Di dalamnya ada tiga macam angka: dua bergaris
 * BAWAH (yang dijumlahkan), beberapa bergaris ATAS (pengecoh), dan sisanya
 * polos. Jawabannya angka terakhir dari penjumlahan kedua angka bergaris bawah
 * — 9 + 5 = 14, jawabannya 4.
 *
 * Bedanya dengan bentuk kolom (`kraepelin.ts`) bukan sekadar tampilan. Bentuk
 * kolom mengukur KECEPATAN berhitung di bawah tempo; bentuk kotak mengukur
 * KETELITIAN MEMBACA — pekerjaan tersulitnya menemukan dua angka yang benar di
 * antara pengecoh, bukan menjumlahkannya. Karena itu keduanya punya engine
 * sendiri dan angkanya tidak boleh dibandingkan satu sama lain.
 *
 * Keluarannya dua skala 1..7, keduanya "7 = terbaik", mengikuti lembar norma HRD
 * (dikonfirmasi 18 Agustus 2026):
 *
 *   KECEPATAN   dari jumlah jawaban BENAR
 *   KETELITIAN  dari jumlah jawaban SALAH — makin sedikit salah makin tinggi
 *
 * Konversinya TIDAK ada di berkas ini. Ia dibaca dari `input.norm`, yang berasal
 * dari tabel norma di database. Batas-batasnya milik psikolog, bukan milik kode.
 *
 * Soal yang hangus jadi penanda perpindahan tidak dihitung benar maupun salah.
 * Itu bukan kelonggaran, melainkan penopang tabel normanya: 130 soal dikurangi
 * 31 penanda menyisakan 99 jawaban, dan 99 itulah puncak skala KECEPATAN.
 */

/** Isi `TestItem.payload` satu soal. */
type KotakSoal = {
  /** Angka per baris, mis. [[4,9,7,7,3],[7,3,4,8,2],...]. */
  kotak: number[][];
  /** Tanda tiap sel, ukurannya sama dengan `kotak`. "B" bawah, "A" atas, "." polos. */
  tanda: string[][];
};

/** Bentuk jawaban satu soal, sesuai kraepelinGridAnswerSchema. */
type JawabanSoal = { angka: number } | { pindah: true };

const SCORE_SET = 'MAIN';

function bacaKotak(payload: unknown): KotakSoal | null {
  const p = payload as Partial<KotakSoal> | null;
  if (!p || !Array.isArray(p.kotak) || !Array.isArray(p.tanda)) return null;
  if (p.kotak.length === 0 || p.kotak.length !== p.tanda.length) return null;
  for (let b = 0; b < p.kotak.length; b++) {
    const baris = p.kotak[b];
    const tandaBaris = p.tanda[b];
    if (!Array.isArray(baris) || !Array.isArray(tandaBaris)) return null;
    if (baris.length !== tandaBaris.length) return null;
  }
  return { kotak: p.kotak, tanda: p.tanda };
}

/**
 * Jawaban benar TIDAK disimpan di berkas data, melainkan dihitung dari kotaknya
 * setiap kali. Kalau kuncinya ikut disimpan, suatu saat kotak dan kuncinya
 * berbeda — dan yang berbeda itu tidak menimbulkan error, hanya skor yang salah.
 */
function kunciJawaban(soal: KotakSoal): { nilai: number; suku: number[] } | null {
  const suku: number[] = [];
  for (let b = 0; b < soal.kotak.length; b++) {
    for (let k = 0; k < soal.kotak[b].length; k++) {
      if (soal.tanda[b][k] === 'B') suku.push(soal.kotak[b][k]);
    }
  }
  // Bukan 2 angka bergaris bawah = soalnya rusak, bukan kandidatnya yang salah.
  if (suku.length !== 2) return null;
  return { nilai: (suku[0] + suku[1]) % 10, suku };
}

function bacaJawaban(answer: unknown): JawabanSoal | null {
  const a = answer as Record<string, unknown> | null;
  if (!a || typeof a !== 'object') return null;
  if (a.pindah === true) return { pindah: true };
  if (typeof a.angka === 'number' && Number.isInteger(a.angka) && a.angka >= 0 && a.angka <= 9) {
    return { angka: a.angka };
  }
  return null;
}

type Segmen = {
  nomor: number;
  dariSoal: number;
  sampaiSoal: number;
  dikerjakan: number;
  benar: number;
  salah: number;
};

export function scoreKraepelinGrid(input: ScoringInput): ScoringResult {
  const warnings: string[] = [];
  const contributions: ScoreContribution[] = [];
  const steps: CalculationStep[] = [];

  const items = [...input.items].sort((a, b) => a.itemNumber - b.itemNumber);
  const jawabanPer = new Map(input.responses.map((r) => [r.itemNumber, r]));

  let benar = 0;
  let salah = 0;
  let dikerjakan = 0;
  let belumDijawab = 0;
  let soalRusak = 0;
  let jumlahPindah = 0;

  const segmen: Segmen[] = [];
  let berjalan: Segmen = {
    nomor: 1,
    dariSoal: items[0]?.itemNumber ?? 1,
    sampaiSoal: items[0]?.itemNumber ?? 1,
    dikerjakan: 0,
    benar: 0,
    salah: 0,
  };

  /** Soal terakhir yang benar-benar dijawab — batas sejauh mana kandidat sampai. */
  let soalTerakhir = 0;
  const rincian: Array<Record<string, unknown>> = [];

  for (const item of items) {
    const soal = bacaKotak(item.payload);
    const kunci = soal ? kunciJawaban(soal) : null;
    const resp = jawabanPer.get(item.itemNumber);
    const jawab = resp ? bacaJawaban(resp.answer) : null;

    berjalan.sampaiSoal = item.itemNumber;

    if (!resp) {
      belumDijawab++;
      continue;
    }
    soalTerakhir = item.itemNumber;

    if (jawab && 'pindah' in jawab) {
      /**
       * Penanda batas segmen, bukan jawaban. Segmen ditutup di sini dan yang
       * baru dimulai pada soal berikutnya. Soal penandanya sendiri tidak masuk
       * hitungan benar maupun salah — kandidat memang tidak diminta
       * menjawabnya.
       */
      jumlahPindah++;
      segmen.push({ ...berjalan });
      berjalan = {
        nomor: segmen.length + 1,
        dariSoal: item.itemNumber + 1,
        sampaiSoal: item.itemNumber + 1,
        dikerjakan: 0,
        benar: 0,
        salah: 0,
      };
      rincian.push({ soal: item.itemNumber, penanda: 'PINDAH' });
      continue;
    }

    if (!kunci) {
      // Soal yang kotaknya tidak memuat tepat dua angka bergaris bawah tidak
      // punya jawaban benar. Dikeluarkan dari hitungan, bukan dianggap salah.
      soalRusak++;
      rincian.push({ soal: item.itemNumber, masalah: 'kotak tidak punya tepat 2 angka bergaris bawah' });
      continue;
    }

    if (!jawab) {
      // Jawaban tersimpan tapi bentuknya tidak dikenali — data rusak, bukan
      // kesalahan berhitung. Sama perlakuannya: dikeluarkan dan dicatat.
      soalRusak++;
      rincian.push({ soal: item.itemNumber, masalah: 'bentuk jawaban tidak dikenali' });
      continue;
    }

    const cocok = jawab.angka === kunci.nilai;
    dikerjakan++;
    berjalan.dikerjakan++;
    if (cocok) {
      benar++;
      berjalan.benar++;
    } else {
      salah++;
      berjalan.salah++;
    }

    contributions.push({
      itemNumber: item.itemNumber,
      testItemOptionId: null,
      dimension: cocok ? 'BENAR' : 'SALAH',
      scoreSet: SCORE_SET,
      selectionType: 'ANSWER',
      value: cocok ? 1 : 0,
      statementSnapshot:
        `${kunci.suku[0]} + ${kunci.suku[1]} = ${kunci.suku[0] + kunci.suku[1]} ` +
        `-> ${kunci.nilai}; dijawab ${jawab.angka}`,
    });

    rincian.push({
      soal: item.itemNumber,
      suku: kunci.suku,
      kunci: kunci.nilai,
      jawaban: jawab.angka,
      benar: cocok,
    });

    if (resp.isLate) {
      warnings.push(`Soal ${item.itemNumber} tersimpan setelah batas waktu server.`);
    }
  }

  // Segmen terakhir hanya dicatat kalau ada isinya — kandidat yang menekan
  // "pindah" tepat di soal terakhir tidak boleh menghasilkan segmen kosong yang
  // membuat grafiknya terjun di ujung padahal tidak terjadi apa-apa.
  if (berjalan.dikerjakan > 0) segmen.push({ ...berjalan });

  const akurasi = dikerjakan > 0 ? Math.round((benar / dikerjakan) * 1000) / 10 : 0;

  /**
   * Dua skala utama. `rawScore`-nya angka mentah yang dicocokkan, `normedScore`
   * skor 1..7 hasil konversi norma.
   *
   * KETELITIAN memakai jumlah SALAH sebagai angka mentah, dan arah normanya
   * terbalik: makin kecil angkanya makin tinggi skornya. Yang membalikkannya
   * adalah isi tabel norma, bukan kode di sini — jadi jangan pernah menambahkan
   * pembalikan tambahan di tempat ini.
   */
  const skala: Array<{ dimension: string; rawScore: number }> = [
    { dimension: 'KECEPATAN', rawScore: benar },
    { dimension: 'KETELITIAN', rawScore: salah },
  ];

  const tanpaBand: string[] = [];
  const finalScores: DimensionScore[] = skala.map(({ dimension, rawScore }) => {
    const hit = input.norm?.resolveScale(dimension, SCORE_SET, rawScore) ?? null;
    if (input.norm && !hit) tanpaBand.push(`${dimension} (nilai ${rawScore})`);
    return {
      dimension,
      scoreSet: SCORE_SET,
      rawScore,
      normedScore: hit?.normedScore ?? null,
      percentile: hit?.percentile ?? null,
      category: null,
      categoryLabel: hit ? `Skor ${hit.normedScore}` : null,
      normBandId: hit?.id ?? null,
      rank: null,
    };
  });

  // Angka pendukung: tidak punya norma dan memang tidak perlu.
  for (const [dimension, rawScore] of [
    ['DIKERJAKAN', dikerjakan],
    ['AKURASI', akurasi],
  ] as Array<[string, number]>) {
    finalScores.push({
      dimension,
      scoreSet: SCORE_SET,
      rawScore,
      normedScore: null,
      percentile: null,
      category: null,
      categoryLabel: null,
      normBandId: null,
      rank: null,
    });
  }

  const skorKecepatan = finalScores[0].normedScore;
  const skorKetelitian = finalScores[1].normedScore;

  if (segmen.length >= 2) {
    const benarPerSegmen = segmen.map((s) => s.benar);
    const puncak = Math.max(...benarPerSegmen);
    const terendah = Math.min(...benarPerSegmen);
    const rata = Math.round((benarPerSegmen.reduce((a, b) => a + b, 0) / segmen.length) * 10) / 10;

    for (const [dimension, rawScore] of [
      ['SEGMEN_RATA', rata],
      ['SEGMEN_PUNCAK', puncak],
      ['SEGMEN_TERENDAH', terendah],
      ['SEGMEN_RENTANG', puncak - terendah],
    ] as Array<[string, number]>) {
      finalScores.push({
        dimension,
        scoreSet: SCORE_SET,
        rawScore,
        normedScore: null,
        percentile: null,
        category: null,
        categoryLabel: null,
        normBandId: null,
        rank: null,
      });
    }
  }

  steps.push({
    step: 1,
    label: 'Menentukan jawaban benar tiap soal',
    description:
      'Pada tiap kotak dicari dua angka yang bergaris bawah, keduanya dijumlahkan, ' +
      'lalu diambil angka terakhir hasilnya. Contoh: 9 + 5 = 14, jawaban benarnya 4. ' +
      'Angka bergaris atas adalah pengecoh dan tidak ikut dijumlahkan. Kunci ini ' +
      'dihitung ulang dari kotaknya, tidak disimpan terpisah — supaya kotak dan ' +
      'kuncinya tidak mungkin berbeda.',
    output: { jumlahSoal: items.length, soalTidakBisaDinilai: soalRusak },
    formula: 'jawaban = (garisBawah1 + garisBawah2) mod 10',
  });

  steps.push({
    step: 2,
    label: 'Mencocokkan jawaban kandidat',
    description:
      `Dari ${items.length} soal yang tersedia, ${dikerjakan} dijawab dengan angka, ` +
      `${jumlahPindah} ditandai "pindah", dan ${belumDijawab} tidak sempat dibuka. ` +
      `Hasilnya ${benar} benar dan ${salah} salah.`,
    input: { rincian: rincian.slice(0, 200) },
    output: { dikerjakan, benar, salah, akurasi: `${akurasi}%` },
    formula: 'akurasi = benar / dikerjakan x 100',
    notes:
      rincian.length > 200 ? [`Rincian dipotong; ${rincian.length} baris seluruhnya.`] : undefined,
  });

  steps.push({
    step: 3,
    label: 'Membagi menjadi segmen',
    description:
      jumlahPindah > 0
        ? `Setiap kali pengawas mengucapkan "pindah", kandidat menekan tombol PINDAH. ` +
          `Penanda itu memotong pengerjaan menjadi ${segmen.length} segmen. Naik-turunnya ` +
          'jumlah benar antar segmen adalah grafik kerjanya — bagian ini yang menunjukkan ' +
          'daya tahan dan kestabilan, bukan angka totalnya.'
        : 'Tidak ada penanda "pindah" sama sekali, jadi seluruh pengerjaan dihitung sebagai ' +
          'satu segmen dan grafik kerja tidak bisa dibuat.',
    output: { segmen },
  });

  steps.push({
    step: 4,
    label: 'Mengubah jumlah benar & salah menjadi skor 1-7',
    description: input.norm
      ? `Jumlah benar (${benar}) dicocokkan ke skala KECEPATAN, jumlah salah (${salah}) ke ` +
        'skala KETELITIAN. Keduanya 1-7 dan keduanya "7 = terbaik" — pada KETELITIAN, ' +
        `makin sedikit salah makin tinggi skornya. Batas rentangnya berasal dari tabel ` +
        `norma "${input.norm.name}" versi ${input.norm.version}, bukan dari program.`
      : 'Tidak ada tabel norma aktif, jadi kedua skor dikosongkan. Yang bisa dibaca hanya ' +
        'angka mentahnya.',
    input: { benar, salah },
    output: { KECEPATAN: skorKecepatan ?? '—', KETELITIAN: skorKetelitian ?? '—' },
  });

  if (!input.norm) {
    warnings.push(
      'Tidak ada tabel norma aktif, sehingga skor Kecepatan dan Ketelitian tidak bisa ' +
        'ditentukan dan ditampilkan sebagai "—". Jalankan npm run import:kraepelin-norma.',
    );
  }

  if (tanpaBand.length > 0) {
    // Importer norma menolak berkas yang berlubang, jadi ini semestinya tidak
    // pernah terjadi. Kalau terjadi, normanya diubah langsung di database tanpa
    // lewat importer — dan itu harus kelihatan, bukan diam-diam diberi angka.
    warnings.push(
      `Tabel norma tidak punya rentang untuk ${tanpaBand.join(' dan ')}. Skornya dikosongkan, ` +
        'BUKAN dibulatkan ke rentang terdekat. Periksa prisma/data/kraepelin-norma.csv lalu ' +
        'import ulang.',
    );
  }

  if (jumlahPindah === 0 && dikerjakan > 0) {
    warnings.push(
      'Tidak ada satu pun penanda perpindahan, sehingga grafik kerja tidak bisa dibuat. ' +
        'Perpindahan seharusnya berjalan otomatis tiap beberapa detik, jadi ini menandakan ' +
        'pengerjaannya berhenti sangat cepat atau ada yang tidak berjalan semestinya.',
    );
  }

  if (soalRusak > 0) {
    warnings.push(
      `${soalRusak} soal tidak bisa dinilai (kotaknya tidak memuat tepat dua angka bergaris ` +
        'bawah, atau jawabannya tersimpan dalam bentuk yang tidak dikenali). Soal-soal itu ' +
        'DIKELUARKAN dari hitungan, bukan dianggap salah. Periksa berkas soalnya.',
    );
  }

  /**
   * Kehabisan soal sebelum waktunya perlu diberitahukan.
   *
   * Tes dirancang supaya soalnya tidak habis: 130 soal untuk 8 menit. Kandidat
   * yang menghabiskannya lebih cepat berhenti sebelum 31 penanda terjadi, jadi
   * jawaban yang bisa ia kumpulkan LEBIH banyak daripada 99 — bukan karena lebih
   * hebat dari kandidat lain, tapi karena penandanya lebih sedikit. HRD sudah
   * memutuskan angka di atas 99 tetap skor 7, jadi ini tidak mengubah hasilnya;
   * yang perlu diketahui adalah bank soalnya sudah kekecilan.
   */
  if (items.length > 0 && soalTerakhir >= items[items.length - 1].itemNumber) {
    warnings.push(
      `Kandidat menghabiskan seluruh ${items.length} soal sebelum waktunya berakhir, sehingga ` +
        `penandanya hanya ${jumlahPindah} kali. Skor Kecepatan tetap sah, tapi bank soalnya ` +
        'perlu ditambah supaya kandidat tercepat pun tidak kehabisan.',
    );
  }

  return {
    finalScores,
    calculationSteps: steps,
    summary: {
      bentuk: 'KOTAK',
      jumlahSoal: items.length,
      dikerjakan,
      benar,
      salah,
      akurasi,
      skorKecepatan,
      skorKetelitian,
      normaNama: input.norm?.name ?? null,
      normaVersi: input.norm?.version ?? null,
      belumDijawab,
      soalTidakBisaDinilai: soalRusak,
      jumlahPindah,
      soalTerakhir,
      segmen,
    },
    contributions,
    warnings,
  };
}
