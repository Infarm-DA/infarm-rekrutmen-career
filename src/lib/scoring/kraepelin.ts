import type { CalculationStep, DimensionScore, ScoringInput, ScoringResult } from './types';

/**
 * Scoring Kraepelin.
 *
 * =====================================================================
 * YANG DIHITUNG DI SINI, DAN YANG SENGAJA TIDAK
 * =====================================================================
 *
 * Engine ini hanya menghitung hal yang **pasti secara aritmetika**: berapa
 * penjumlahan yang dikerjakan tiap kolom, berapa yang benar, berapa yang salah,
 * dan bentuk grafik kerjanya dari kolom pertama sampai terakhir.
 *
 * Yang TIDAK dihitung: panker, tianker, janker, hanker.
 *
 * Bukan karena sulit — justru sebaliknya, semuanya cuma rata-rata, nilai
 * tertinggi, dan selisih. Masalahnya definisinya **berbeda antar sumber**:
 * ada yang menghitung rata-rata dari seluruh kolom, ada yang membuang beberapa
 * kolom awal sebagai pemanasan; ada yang mengurangkan kesalahan dari hasil, ada
 * yang melaporkannya terpisah. Memilih salah satunya sendiri berarti menerbitkan
 * angka yang kelihatan sah padahal belum tentu sesuai lembar kerja HRD — persis
 * hal yang dilarang di proyek ini.
 *
 * Jadi keenam angka di bawah diberi nama **apa adanya** (KECEPATAN, PUNCAK,
 * TERENDAH, RENTANG, BENAR, SALAH). Begitu HRD memberikan definisi resminya,
 * pemetaan ke panker/tianker/janker/hanker ditambahkan sebagai formulaVersion
 * baru — hasil lama tetap bisa dibaca dengan formula lamanya.
 *
 * Grafik kerja sendiri sudah bermakna tanpa norma apa pun: kandidat yang
 * kecepatannya ambruk di sepertiga akhir, atau yang naik-turunnya liar, terlihat
 * langsung dari bentuknya.
 *
 * =====================================================================
 * SOAL WAKTU
 * =====================================================================
 *
 * Tempo per kolom dihitung di browser kandidat — harus begitu, karena menunggu
 * jawaban server tiap pergantian kolom membuat jeda jaringan ikut terhitung
 * sebagai waktu kerja.
 *
 * Konsekuensinya waktu versi kandidat tidak bisa dipercaya sepenuhnya. Engine
 * membandingkannya dengan jam server saat tiap kolom tersimpan. Selisih yang
 * mencurigakan jadi PERINGATAN pada hasil, bukan penolakan: yang menilai artinya
 * tetap SPV HRD.
 */

/** Bentuk jawaban satu kolom — lihat kraepelinAnswerSchema di src/lib/validation.ts. */
type JawabanKolom = {
  jawaban: number[];
  mulaiMs: number;
  selesaiMs: number;
};

/** Kelonggaran waktu per kolom sebelum dianggap janggal. */
const TOLERANSI_KOLOM_MS = 3_000;
/** Kelonggaran selisih total antara jam kandidat dan jam server. */
const TOLERANSI_TOTAL_MS = 20_000;

type Hasil = {
  itemNumber: number;
  dikerjakan: number;
  benar: number;
  salah: number;
  durasiMs: number | null;
};

function bacaJawaban(nilai: unknown): JawabanKolom | null {
  if (!nilai || typeof nilai !== 'object') return null;
  const o = nilai as Record<string, unknown>;
  if (!Array.isArray(o.jawaban)) return null;
  const jawaban = o.jawaban.filter((v): v is number => typeof v === 'number');
  if (jawaban.length !== o.jawaban.length) return null;
  return {
    jawaban,
    mulaiMs: typeof o.mulaiMs === 'number' ? o.mulaiMs : 0,
    selesaiMs: typeof o.selesaiMs === 'number' ? o.selesaiMs : 0,
  };
}

function bacaAngka(payload: unknown): number[] | null {
  if (!payload || typeof payload !== 'object') return null;
  const angka = (payload as Record<string, unknown>).angka;
  if (!Array.isArray(angka)) return null;
  const bersih = angka.filter((v): v is number => typeof v === 'number');
  return bersih.length === angka.length ? bersih : null;
}

function angkaConfig(config: Record<string, unknown> | null, kunci: string): number | null {
  const nilai = config?.[kunci];
  return typeof nilai === 'number' && Number.isFinite(nilai) ? nilai : null;
}

export function scoreKraepelin(input: ScoringInput): ScoringResult {
  const warnings: string[] = [];
  const steps: CalculationStep[] = [];

  const tempoDetik = angkaConfig(input.config, 'tempoDetik');
  const tempoMs = tempoDetik ? tempoDetik * 1000 : null;

  // --- Langkah 1: cocokkan tiap kolom dengan deret angkanya ---

  const byId = new Map(input.items.map((i) => [i.id, i]));
  const hasil: Hasil[] = [];
  let kolomRusak = 0;

  for (const res of input.responses) {
    const item = byId.get(res.testItemId);
    const angka = bacaAngka(item?.payload);
    const jawab = bacaJawaban(res.answer);

    if (!angka || !jawab) {
      kolomRusak += 1;
      continue;
    }

    let benar = 0;
    // Kelebihan jawaban ditolak di route penyimpanan, tapi tetap dipotong di
    // sini — data lama tidak pernah lewat pemeriksaan yang baru.
    const dipakai = Math.min(jawab.jawaban.length, Math.max(0, angka.length - 1));
    for (let i = 0; i < dipakai; i++) {
      if (jawab.jawaban[i] === (angka[i] + angka[i + 1]) % 10) benar += 1;
    }

    const durasi = jawab.selesaiMs - jawab.mulaiMs;
    hasil.push({
      itemNumber: res.itemNumber,
      dikerjakan: dipakai,
      benar,
      salah: dipakai - benar,
      durasiMs: durasi > 0 ? durasi : null,
    });
  }

  hasil.sort((a, b) => a.itemNumber - b.itemNumber);

  if (kolomRusak > 0) {
    warnings.push(
      `${kolomRusak} kolom tidak bisa dibaca — bentuk jawaban atau deret angkanya tidak sesuai. ` +
        'Kolom itu tidak ikut dihitung.',
    );
  }

  steps.push({
    step: 1,
    label: 'Mencocokkan jawaban dengan hasil yang benar',
    description:
      'Untuk tiap kolom, jawaban kandidat dibandingkan dengan satuan dari penjumlahan dua ' +
      'angka bersebelahan. Panjang jawaban menyatakan berapa penjumlahan yang sempat ' +
      'dikerjakan sebelum kolomnya berpindah.',
    formula: 'benar[i] = jawaban[i] == (angka[i] + angka[i+1]) mod 10',
    input: { kolomDijawab: input.responses.length, kolomTersedia: input.items.length },
    output: { kolomTerhitung: hasil.length },
  });

  // --- Langkah 2: grafik kerja ---

  const kurva = hasil.map((h) => ({
    kolom: h.itemNumber,
    benar: h.benar,
    salah: h.salah,
    dikerjakan: h.dikerjakan,
  }));

  /**
   * Kolom yang TIDAK ada jawabannya tidak dianggap nol.
   *
   * Nol berarti "dikerjakan tapi tidak ada yang benar". Tidak ada barisnya
   * berarti kolomnya tidak pernah sampai ke layar — browser tertutup, atau waktu
   * server habis lebih dulu. Menyamakan keduanya membuat grafik kerja terjun
   * bebas di ujung untuk sebab yang tidak ada hubungannya dengan kandidat.
   */
  const belumDikerjakan = input.items.length - hasil.length;
  if (belumDikerjakan > 0) {
    warnings.push(
      `${belumDikerjakan} dari ${input.items.length} kolom tidak ada jawabannya dan TIDAK ikut ` +
        'dihitung. Kalau kandidat berhenti di tengah, angka rata-rata di bawah hanya mewakili ' +
        'kolom yang sempat dikerjakan.',
    );
  }

  steps.push({
    step: 2,
    label: 'Menyusun grafik kerja',
    description:
      'Jumlah jawaban benar tiap kolom disusun berurutan. Bentuk naik-turunnya inilah yang ' +
      'dibaca sebagai gambaran daya tahan dan kestabilan — bukan satu angka tunggal.',
    output: { kolom: kurva.length, kurva: kurva.map((k) => k.benar) },
    notes: belumDikerjakan > 0 ? [`${belumDikerjakan} kolom tanpa jawaban dikeluarkan.`] : undefined,
  });

  // --- Langkah 3: ringkasan ---

  const totalBenar = hasil.reduce((a, h) => a + h.benar, 0);
  const totalSalah = hasil.reduce((a, h) => a + h.salah, 0);
  const totalDikerjakan = hasil.reduce((a, h) => a + h.dikerjakan, 0);

  const benarPerKolom = hasil.map((h) => h.benar);
  const puncak = benarPerKolom.length > 0 ? Math.max(...benarPerKolom) : 0;
  const terendah = benarPerKolom.length > 0 ? Math.min(...benarPerKolom) : 0;
  const rataRata =
    benarPerKolom.length > 0
      ? Math.round((totalBenar / benarPerKolom.length) * 100) / 100
      : 0;

  steps.push({
    step: 3,
    label: 'Menghitung ringkasan',
    description:
      'Enam angka ringkas dari grafik di atas: rata-rata per kolom, kolom tertinggi dan ' +
      'terendah, selisih keduanya, serta total benar dan salah.',
    formula: 'rata-rata = total benar / jumlah kolom yang dikerjakan',
    output: {
      rataRata,
      puncak,
      terendah,
      rentang: puncak - terendah,
      totalBenar,
      totalSalah,
    },
  });

  // --- Langkah 4: kewajaran waktu ---

  let kolomJanggal = 0;
  if (tempoMs) {
    for (const h of hasil) {
      if (h.durasiMs === null) continue;
      if (Math.abs(h.durasiMs - tempoMs) > TOLERANSI_KOLOM_MS) kolomJanggal += 1;
    }
  }

  /**
   * Pemeriksaan silang terhadap jam server.
   *
   * Kalau penghitung di browser diperlambat, tiap kolom tetap MELAPORKAN 15
   * detik — jadi pemeriksaan per kolom di atas tidak akan menangkapnya. Yang
   * menangkapnya adalah jarak waktu antara kolom pertama dan terakhir menurut
   * SERVER, yang tidak bisa disentuh dari browser.
   */
  const waktuServer = hasil.length > 0 ? input.responses : [];
  const stempel = waktuServer
    .map((r) => r.answeredAt)
    .filter((d): d is Date => d instanceof Date)
    .map((d) => d.getTime())
    .sort((a, b) => a - b);

  let selisihServerMs: number | null = null;
  if (stempel.length >= 2 && tempoMs) {
    const rentangServer = stempel[stempel.length - 1] - stempel[0];
    const diharapkan = (stempel.length - 1) * tempoMs;
    selisihServerMs = rentangServer - diharapkan;

    if (Math.abs(selisihServerMs) > TOLERANSI_TOTAL_MS) {
      warnings.push(
        `Waktu yang tercatat di server berselisih ${Math.round(selisihServerMs / 1000)} detik ` +
          'dari yang seharusnya. Bisa karena gangguan jaringan, bisa juga karena penghitung ' +
          'waktu di browser diubah. Periksa sebelum memakai hasil ini.',
      );
    }
  }

  if (kolomJanggal > 0) {
    warnings.push(
      `${kolomJanggal} kolom melaporkan lama pengerjaan yang menyimpang lebih dari ` +
        `${TOLERANSI_KOLOM_MS / 1000} detik dari tempo ${tempoDetik} detik.`,
    );
  }

  if (input.responses.some((r) => r.isLate)) {
    warnings.push('Ada kolom yang tersimpan setelah batas waktu server terlewat.');
  }

  steps.push({
    step: 4,
    label: 'Memeriksa kewajaran waktu',
    description:
      'Lama pengerjaan tiap kolom menurut browser kandidat dibandingkan dengan tempo yang ' +
      'ditetapkan, lalu jarak waktu keseluruhan dibandingkan lagi dengan jam server. ' +
      'Pemeriksaan ini tidak pernah menggugurkan hasil — ia hanya menimbulkan peringatan.',
    input: { tempoDetik },
    output: {
      kolomJanggal,
      selisihServerDetik: selisihServerMs === null ? null : Math.round(selisihServerMs / 1000),
    },
  });

  // --- Skor akhir ---

  const angkaAkhir: Array<[string, number]> = [
    ['KECEPATAN', rataRata],
    ['PUNCAK', puncak],
    ['TERENDAH', terendah],
    ['RENTANG', puncak - terendah],
    ['BENAR', totalBenar],
    ['SALAH', totalSalah],
  ];

  const finalScores: DimensionScore[] = angkaAkhir.map(([dimension, rawScore]) => {
    const skala = input.norm?.resolveScale(dimension, 'MAIN', rawScore) ?? null;
    const kategori =
      input.norm?.resolveCategory(
        dimension,
        'MAIN',
        skala?.normedScore ?? rawScore,
        skala?.normedScore != null ? 'NORMED' : 'RAW',
      ) ?? null;

    return {
      dimension,
      scoreSet: 'MAIN',
      rawScore,
      normedScore: skala?.normedScore ?? null,
      percentile: skala?.percentile ?? null,
      category: kategori?.category ?? null,
      categoryLabel: kategori?.label ?? null,
      normBandId: kategori?.id ?? skala?.id ?? null,
    };
  });

  /**
   * Dua peringatan yang SELALU muncul selama keadaannya belum berubah.
   *
   * Bukan basa-basi hukum: keduanya menentukan apakah angka di layar boleh
   * dipakai mengambil keputusan atas orang atau tidak.
   */
  warnings.push(
    'Angka di atas adalah hitungan mentah, bukan panker/tianker/janker/hanker. ' +
      'Definisi keempat istilah itu berbeda antar sumber — sebagian membuang kolom awal ' +
      'sebagai pemanasan, sebagian mengurangkan kesalahan dari hasil. Penamaannya menunggu ' +
      'lembar kerja resmi HRD.',
  );

  if (!input.norm) {
    warnings.push(
      'Belum ada tabel norma untuk Kraepelin, jadi kategori tinggi/sedang/rendah tidak ' +
        'ditampilkan. Norma yang ada di HRD diturunkan dari pengerjaan TULIS TANGAN di kertas, ' +
        'sedangkan test ini diketik — kecepatan keduanya tidak sebanding, dan selisihnya berbeda ' +
        'tiap orang. Sampai Infarm punya normanya sendiri untuk mode ketik, baca grafik kerjanya ' +
        'dan bandingkan antar kandidat pada lowongan yang sama.',
    );
  }

  return {
    finalScores,
    calculationSteps: steps,
    summary: {
      tempoDetik,
      kolomTersedia: input.items.length,
      kolomDikerjakan: hasil.length,
      totalDikerjakan,
      totalBenar,
      totalSalah,
      persenBenar:
        totalDikerjakan > 0 ? Math.round((totalBenar / totalDikerjakan) * 1000) / 10 : null,
      rataRataPerKolom: rataRata,
      puncak,
      terendah,
      rentang: puncak - terendah,
      /** Dibaca halaman hasil untuk menggambar grafik kerja. */
      kurva,
      kolomJanggal,
      selisihServerDetik: selisihServerMs === null ? null : Math.round(selisihServerMs / 1000),
    },
    // Kraepelin tidak punya pilihan jawaban, jadi tidak ada rincian per pilihan
    // yang bisa dikaitkan ke dimensi.
    contributions: [],
    warnings,
  };
}
