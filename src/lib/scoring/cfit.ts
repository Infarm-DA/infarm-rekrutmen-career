import { bacaBagianCfit } from '../cfit';
import type {
  CalculationStep,
  DimensionScore,
  ScoreContribution,
  ScoringInput,
  ScoringResult,
} from './types';

/**
 * CFIT — 50 soal gambar, keluarannya satu angka IQ.
 *
 * Perhitungannya sesederhana mungkin, dan itu memang isi lembar HRD: hitung
 * jawaban BENAR, lalu cari angka itu di tabel konversi. Tidak ada denda untuk
 * jawaban salah, tidak ada bobot per bagian, tidak ada pembagian menurut waktu.
 * Jangan menambahkannya — yang tampak seperti "perbaikan" di sini berarti
 * menerbitkan IQ yang bukan milik tabel siapa pun.
 *
 * Dua hal yang membedakannya dari empat tes lain di aplikasi ini:
 *
 *  1. **Sebagian soal punya lebih dari satu kunci, dan SEMUANYA harus dijawab.**
 *     Seluruh 14 soal bagian 2 (klasifikasi) punya dua. Kandidat memilih dua
 *     huruf, dan benar hanya kalau **kedua-duanya** tepat — memilih satu saja
 *     dihitung SALAH.
 *
 *     Ditetapkan HRD 2 September 2026, menggantikan aturan sebelumnya
 *     ("menjawab salah satunya sudah dihitung benar") yang berlaku selama layar
 *     kandidat hanya bisa menerima satu pilihan. Yang berubah bukan cuma
 *     hitungannya: layarnya sekarang meminta dua huruf, dan banyaknya diambil
 *     dari `config.bagian[].jumlahJawaban` — yang diturunkan importer dari
 *     kunci yang sama dengan yang dipakai di sini.
 *
 *     **Hasil lama ikut berubah kalau dihitung ulang**, dan itu memang
 *     konsekuensinya: kandidat yang dulu menjawab satu huruf pada bagian 2 akan
 *     turun jumlah benarnya. Angka lamanya tetap tersimpan di `test_results`
 *     sampai ada yang menekan "Hitung ulang".
 *
 *  2. **Kuncinya disimpan**, berbeda dari Kraepelin yang menghitungnya ulang
 *     dari soalnya. Di sini tidak ada yang bisa dihitung: jawaban benar soal
 *     gambar tidak bisa diturunkan dari apa pun yang ada di database — ia
 *     keputusan penyusun tesnya. Yang bisa dijaga hanyalah satu sumber tunggal:
 *     `prisma/data/cfit-kunci.csv`, lewat importer.
 *
 * Konversi jumlah benar -> IQ TIDAK ada di berkas ini. Ia dibaca dari
 * `input.norm`, yang berasal dari tabel norma di database.
 *
 * KEDUA UJUNG TABEL BERUPA BATAS, BUKAN ANGKA. HRD menyatakan 0-6 jawaban benar
 * sebagai "di bawah skor 7 benar" dan 50 benar sebagai "di atas skor 49 benar",
 * tanpa menyebut angkanya. Jadi kandidat di kedua ujung itu punya `iq === null`
 * beserta `iqTeks` berbunyi "di bawah IQ 55" / "di atas IQ 183" — bukan angka,
 * dan bukan pula "tidak ada hasil". Bedanya penting:
 *
 *   iq = 100, iqTeks "IQ 100"           angka dari tabel
 *   iq = null, iqTeks "di bawah IQ 55"  tabelnya bicara, tapi berupa batas
 *   iq = null, iqTeks null              tabelnya tidak punya baris sama sekali
 *
 * Yang ketiga semestinya tidak terjadi lagi setelah HRD melengkapi kedua
 * ujungnya, tapi tetap ditangani: kalau berkas normanya nanti disunting dan
 * berlubang, yang tampil harus "—" beserta peringatan, bukan angka terdekat.
 *
 * Batas tidak disimpan sebagai angka dengan sengaja. "Di bawah 55" yang ditulis
 * 55 akan ikut terhitung begitu ada yang merata-ratakan IQ sekelompok kandidat,
 * dan tidak ada yang akan menyadarinya.
 *
 * Semuanya diuji `npm run verify:cfit`.
 */

const SCORE_SET = 'MAIN';

/** Isi `TestItem.payload` satu soal CFIT. */
type PayloadCfit = {
  /** 1..4 — jenis soalnya. Labelnya ada di `config.bagian`. */
  bagian?: number;
  /** Nomor soal di dalam bagiannya; ini yang tercetak pada gambarnya. */
  nomorDiBagian?: number;
  /** Nama berkas gambarnya, mis. "15.jpg". Tidak dipakai engine. */
  gambar?: string;
};

/**
 * Bentuk jawaban satu soal, sesuai cfitAnswerSchema — sudah dirapikan jadi
 * daftar huruf. Kosong berarti tidak dijawab.
 */
export type JawabanSoal = { pilihan: string[] };

/**
 * Membaca jawaban yang tersimpan, DUA bentuk sekaligus:
 *
 *   { pilihan: "B" }          bentuk sebelum 2 September 2026
 *   { pilihan: ["B", "D"] }   sejak bagian yang meminta dua huruf ada
 *
 * Bentuk lamanya tetap dibaca karena `raw_responses` menyimpan apa yang dulu
 * dikirim; menghitung ulang hasil lama tidak boleh gagal hanya karena bentuk
 * jawabannya bertambah.
 *
 * Diekspor (22 Oktober 2026) untuk tabel jawaban mentah di halaman hasil HRD,
 * yang dulu menganggap `pilihan` selalu satu huruf lalu galat pada setiap
 * jawaban bagian 2. Satu pembaca untuk penilaian DAN tampilan.
 */
export function bacaJawaban(answer: unknown): JawabanSoal | null {
  const a = answer as Record<string, unknown> | null;
  if (!a || typeof a !== 'object') return null;
  if (a.pilihan === null || a.pilihan === undefined) return { pilihan: [] };
  if (typeof a.pilihan === 'string') {
    return { pilihan: a.pilihan.length > 0 ? [a.pilihan] : [] };
  }
  if (Array.isArray(a.pilihan)) {
    const huruf = a.pilihan.filter((h): h is string => typeof h === 'string' && h.length > 0);
    return { pilihan: [...new Set(huruf)] };
  }
  return null;
}

/** Dua daftar huruf berisi hal yang sama, tanpa memedulikan urutannya. */
function samaPersis(jawaban: string[], kunci: string[]): boolean {
  if (jawaban.length !== kunci.length) return false;
  const kumpulan = new Set(kunci);
  return jawaban.every((h) => kumpulan.has(h));
}

type RingkasanBagian = {
  nomor: number;
  label: string;
  /** Lamanya bagian ini, detik. Null kalau config tidak menyebutkannya. */
  detik: number | null;
  jumlahSoal: number;
  dijawab: number;
  benar: number;
  salah: number;
};

export function scoreCfit(input: ScoringInput): ScoringResult {
  const warnings: string[] = [];
  const contributions: ScoreContribution[] = [];
  const steps: CalculationStep[] = [];

  const items = [...input.items].sort((a, b) => a.itemNumber - b.itemNumber);
  const jawabanPer = new Map(input.responses.map((r) => [r.itemNumber, r]));

  let benar = 0;
  let salah = 0;
  let kosong = 0;
  let soalTanpaKunci = 0;
  let soalKunciGanda = 0;
  /** Soal berkunci ganda yang dijawab, tapi hurufnya kurang dari yang diminta. */
  let jawabanKurangLengkap = 0;

  /**
   * Label dan lamanya bagian dibaca dari `config`, bukan dari daftar di dalam
   * kode. Keduanya datang dari `prisma/data/cfit-bagian.csv` lewat importer —
   * lamanya bagian ikut menentukan hasil, jadi tempatnya di berkas data.
   */
  const bagianConfig = bacaBagianCfit(input.config);
  const bagian = new Map<number, RingkasanBagian>();
  const ambilBagian = (nomor: number): RingkasanBagian => {
    const ada = bagian.get(nomor);
    if (ada) return ada;
    const dariConfig = bagianConfig.find((b) => b.nomor === nomor);
    const baru: RingkasanBagian = {
      nomor,
      label: dariConfig?.label ?? `Bagian ${nomor}`,
      detik: dariConfig?.detik ?? null,
      jumlahSoal: 0,
      dijawab: 0,
      benar: 0,
      salah: 0,
    };
    bagian.set(nomor, baru);
    return baru;
  };

  const rincian: Array<Record<string, unknown>> = [];
  /** Soal yang jawabannya menunjuk pilihan yang tidak ada di soal itu. */
  const pilihanAsing: number[] = [];

  for (const item of items) {
    const payload = (item.payload ?? {}) as PayloadCfit;
    const nomorBagian = typeof payload.bagian === 'number' ? payload.bagian : 0;
    const bag = ambilBagian(nomorBagian);
    bag.jumlahSoal++;

    /**
     * Kuncinya adalah pilihan yang berbobot lebih dari nol. Bisa lebih dari
     * satu, dan itu bukan kekeliruan data — lihat catatan di kepala berkas.
     */
    const kunci = item.options.filter((o) => o.weight > 0).map((o) => o.optionKey);
    if (kunci.length === 0) {
      // Soal tanpa kunci tidak punya jawaban benar. Dikeluarkan dari hitungan,
      // BUKAN dianggap salah — itu cacat data, bukan kesalahan kandidat.
      soalTanpaKunci++;
      rincian.push({ soal: item.itemNumber, masalah: 'soal ini tidak punya kunci jawaban' });
      continue;
    }
    if (kunci.length > 1) soalKunciGanda++;

    const resp = jawabanPer.get(item.itemNumber);
    const jawab = resp ? bacaJawaban(resp.answer) : null;
    const pilihan = jawab?.pilihan ?? [];

    if (!resp || pilihan.length === 0) {
      kosong++;
      rincian.push({ soal: item.itemNumber, jawaban: null });
      continue;
    }

    /**
     * Pilihan yang tidak ada pada soal itu tetap dihitung SALAH, tidak
     * dikeluarkan. Bedanya dengan soal tanpa kunci: di sini soalnya utuh dan
     * kandidat benar-benar mengirim sesuatu. Yang ganjil cuma isinya, dan itu
     * dicatat sebagai peringatan supaya kelihatan.
     */
    const dikenali = pilihan.every((h) => item.options.some((o) => o.optionKey === h));
    if (!dikenali) pilihanAsing.push(item.itemNumber);

    /**
     * BENAR HANYA KALAU SELURUH KUNCINYA DIJAWAB — dan tidak ada yang berlebih.
     *
     * Soal berkunci dua yang dijawab satu huruf dihitung SALAH (aturan HRD,
     * 2 September 2026). Bukan "setengah benar": tabel konversi IQ hanya punya
     * satu kolom jumlah benar, dan nilai pecahan di sana menghasilkan angka
     * yang bukan milik tabel siapa pun.
     */
    const cocok = samaPersis(pilihan, kunci);
    if (kunci.length > 1 && pilihan.length < kunci.length) jawabanKurangLengkap++;
    bag.dijawab++;
    if (cocok) {
      benar++;
      bag.benar++;
    } else {
      salah++;
      bag.salah++;
    }

    /**
     * Satu contribution per SOAL, bukan per huruf, walau hurufnya bisa dua.
     * Yang menentukan IQ adalah soal yang benar, dan baris per huruf akan
     * terbaca seolah setengah jawaban bernilai setengah.
     */
    contributions.push({
      itemNumber: item.itemNumber,
      testItemOptionId:
        pilihan.length === 1
          ? (item.options.find((o) => o.optionKey === pilihan[0])?.id ?? null)
          : null,
      dimension: 'IQ',
      scoreSet: SCORE_SET,
      selectionType: 'ANSWER',
      value: cocok ? 1 : 0,
      statementSnapshot:
        `dijawab ${pilihan.join('+')}; kunci ${kunci.join('+')}` +
        (kunci.length > 1 ? ` (harus ${kunci.length} huruf, semuanya tepat)` : ''),
    });

    rincian.push({
      soal: item.itemNumber,
      bagian: nomorBagian,
      jawaban: pilihan.length === 1 ? pilihan[0] : pilihan,
      kunci,
      benar: cocok,
      ...(kunci.length > 1 && pilihan.length !== kunci.length
        ? { masalah: `harus ${kunci.length} huruf, dijawab ${pilihan.length}` }
        : {}),
    });

    if (resp.isLate) {
      warnings.push(`Soal ${item.itemNumber} tersimpan setelah batas waktu server.`);
    }
  }

  const dinilai = benar + salah;
  const dapatDinilai = items.length - soalTanpaKunci;

  /**
   * Jumlah benar -> IQ. Satu-satunya angka resmi tes ini.
   *
   * Tiga kemungkinan, dan ketiganya berbeda arti — lihat catatan di kepala
   * berkas. `iqTeks` selalu berisi keterangan yang boleh ditampilkan apa adanya;
   * `iq` hanya berisi angka kalau tabelnya memang memberi angka.
   */
  const hit = input.norm?.resolveScale('IQ', SCORE_SET, benar) ?? null;
  const iq = hit?.normedScore ?? null;
  /** Keterangan siap tampil dari tabel: "IQ 100", "di bawah IQ 55", atau null. */
  const iqTeks = hit ? (hit.label ?? (iq === null ? null : `IQ ${iq}`)) : null;
  /** Tabelnya menjawab, tapi jawabannya batas — bukan angka. */
  const iqBerupaBatas = hit !== null && iq === null;

  const finalScores: DimensionScore[] = [
    {
      dimension: 'IQ',
      scoreSet: SCORE_SET,
      rawScore: benar,
      /**
       * Tetap null untuk baris batas, dan itu bukan kelalaian.
       *
       * `normedScore` adalah kolom angka: ia yang akan dijumlahkan, dirata-rata,
       * dan diurutkan oleh apa pun yang dibuat nanti. "Di bawah 55" bukan 55,
       * jadi ia tidak boleh masuk ke kolom itu. Keterangannya ada di
       * `categoryLabel`, yang memang teks.
       */
      normedScore: iq,
      percentile: hit?.percentile ?? null,
      category: null,
      categoryLabel: iqTeks,
      normBandId: hit?.id ?? null,
      rank: null,
    },
  ];

  // Angka pendukung: tidak punya norma dan memang tidak perlu. Gunanya melihat
  // di bagian mana kandidat kuat, dan berapa yang tidak sempat dijawab.
  const pendukung: Array<[string, number]> = [
    ['SALAH', salah],
    ['KOSONG', kosong],
  ];
  const daftarBagian = [...bagian.values()].sort((a, b) => a.nomor - b.nomor);
  for (const b of daftarBagian) {
    pendukung.push([`BAGIAN_${b.nomor}`, b.benar]);
  }
  for (const [dimension, rawScore] of pendukung) {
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

  steps.push({
    step: 1,
    label: 'Membaca kunci jawaban',
    description:
      `Bank soal berisi ${items.length} soal gambar. Kunci tiap soal diambil dari bank soal ` +
      'yang diimport dari lembar HRD, bukan dihitung sendiri — jawaban benar soal gambar tidak ' +
      'bisa diturunkan dari apa pun. ' +
      (soalKunciGanda > 0
        ? `${soalKunciGanda} soal punya lebih dari satu kunci. Pada soal seperti itu kandidat ` +
          'harus memilih SEMUA hurufnya, dan dihitung benar hanya kalau semuanya tepat — ' +
          'memilih satu saja dihitung salah (aturan HRD, 2 September 2026).'
        : 'Tidak ada soal yang berkunci ganda.'),
    output: { jumlahSoal: items.length, soalKunciGanda, soalTanpaKunci },
  });

  steps.push({
    step: 2,
    label: 'Mencocokkan jawaban kandidat',
    description:
      `Dari ${dapatDinilai} soal yang bisa dinilai, ${dinilai} dijawab dan ${kosong} dibiarkan ` +
      `kosong. Hasilnya ${benar} benar dan ${salah} salah. Soal yang tidak dijawab bukan ` +
      'jawaban salah — ia hanya tidak menambah jumlah benar, dan hanya jumlah benar yang ' +
      'menentukan IQ.',
    input: { rincian: rincian.slice(0, 100) },
    output: { dijawab: dinilai, benar, salah, kosong },
    notes:
      rincian.length > 100 ? [`Rincian dipotong; ${rincian.length} baris seluruhnya.`] : undefined,
  });

  steps.push({
    step: 3,
    label: 'Jumlah benar per bagian',
    description:
      'Empat bagian CFIT menguji hal yang berbeda dan waktunya masing-masing berbeda, jadi ' +
      'sebarannya bisa dibaca sendiri. Angka-angka ini TIDAK ikut menentukan IQ — IQ hanya ' +
      'dari jumlah benar seluruhnya. Jangan membandingkan bagian yang jumlah soalnya berbeda ' +
      'tanpa memperhatikan penyebutnya.',
    output: { bagian: daftarBagian },
  });

  steps.push({
    step: 4,
    label: 'Mengubah jumlah benar menjadi IQ',
    description: input.norm
      ? `Jumlah benar (${benar}) dicari di tabel konversi "${input.norm.name}" versi ` +
        `${input.norm.version}. ` +
        (iqBerupaBatas
          ? `Tabel HRD menyatakan jumlah itu sebagai BATAS, bukan angka: "${iqTeks}". Jadi ` +
            'yang ditampilkan keterangan itu apa adanya, dan kolom angkanya dibiarkan kosong — ' +
            'kalau batas ditulis sebagai angka, ia akan ikut terhitung begitu ada yang ' +
            'merata-ratakan IQ sekelompok kandidat.'
          : iq === null
            ? 'Tabel itu tidak punya baris untuk jumlah tersebut, jadi IQ-nya dikosongkan. ' +
              'Lihat peringatan di atas — jangan mengira-ngira angkanya.'
            : `Hasilnya IQ ${iq}. Tidak ada penyesuaian lain: tidak ada pengurangan untuk ` +
              'jawaban salah dan tidak ada pembobotan per bagian.')
      : 'Tidak ada tabel norma aktif, jadi IQ tidak bisa ditentukan. Yang bisa dibaca hanya ' +
        'jumlah benarnya.',
    input: { benar },
    output: { IQ: iqTeks ?? '—', angka: iq },
    formula: 'IQ <- tabel(jumlah benar)',
  });

  if (!input.norm) {
    warnings.push(
      'Tidak ada tabel konversi IQ yang aktif, sehingga IQ tidak bisa ditentukan dan ' +
        'ditampilkan sebagai "—". Jalankan npm run import:cfit-norma.',
    );
  } else if (iqBerupaBatas) {
    /**
     * BUKAN kerusakan, dan bukan pula peringatan tentang data yang kurang.
     *
     * Ini keadaan yang memang ada di lembar HRD: kedua ujung tabelnya dinyatakan
     * sebagai batas. Yang perlu diketahui pembacanya cuma satu — angkanya tidak
     * bisa dipakai membandingkan orang, karena tidak ada angkanya.
     */
    warnings.push(
      `Untuk ${benar} jawaban benar, tabel HRD tidak memberi angka melainkan BATAS: ` +
        `"${iqTeks}". Itu bukan kekurangan aplikasi — memang begitu tabelnya ditulis, dan ` +
        'angka persisnya tidak ada. Hasil ini tidak bisa disandingkan sebagai angka dengan ' +
        'kandidat lain; yang bisa dibaca hanya bahwa ia berada di luar rentang yang bertabel.',
    );
  } else if (iq === null) {
    /**
     * Semestinya tidak terjadi: importer normanya menolak berkas yang berlubang,
     * diperiksa angka per angka dari 0 sampai jumlah soal. Kalau tetap terjadi,
     * normanya disunting langsung di database tanpa lewat importer — dan itu
     * harus kelihatan, bukan diam-diam diberi angka terdekat.
     */
    warnings.push(
      `Tabel konversi tidak punya baris untuk ${benar} jawaban benar, jadi IQ-nya dikosongkan ` +
        'dan TIDAK dibulatkan ke baris terdekat. Ini semestinya tidak mungkin — importer ' +
        'menolak tabel yang berlubang — jadi periksa apakah norma di database pernah disunting ' +
        'langsung. Perbaikannya: perbaiki prisma/data/cfit-norma.csv lalu import ulang. Jangan ' +
        'mengisinya dengan tebakan; kenaikan IQ pada tabel itu tidak tetap, jadi menarik garis ' +
        'dari ujung-ujungnya menghasilkan angka yang bukan milik tabel siapa pun.',
    );
  }

  if (soalTanpaKunci > 0) {
    warnings.push(
      `${soalTanpaKunci} soal tidak punya kunci jawaban, jadi DIKELUARKAN dari hitungan dan ` +
        'tidak dianggap salah. Akibatnya jumlah benar tertinggi yang mungkin lebih kecil ' +
        'daripada jumlah soal, dan IQ-nya ikut lebih rendah daripada semestinya. Periksa ' +
        'prisma/data/cfit-kunci.csv lalu jalankan npm run import:cfit.',
    );
  }

  if (pilihanAsing.length > 0) {
    warnings.push(
      `Jawaban pada soal ${pilihanAsing.slice(0, 12).join(', ')}` +
        (pilihanAsing.length > 12 ? ', …' : '') +
        ' menunjuk pilihan yang tidak ada pada soal itu. Semuanya dihitung SALAH. Ini ' +
        'menandakan bank soal berganti setelah kandidat menjawab, atau jawaban dikirim bukan ' +
        'dari halaman tesnya.',
    );
  }

  if (jawabanKurangLengkap > 0) {
    /**
     * Bukan cacat data dan bukan kekeliruan aplikasi — ini keadaan yang memang
     * mungkin terjadi, dan pembacanya perlu tahu supaya tidak mengira angkanya
     * salah hitung. Kandidat yang tidak memahami instruksi "pilih dua huruf"
     * akan tampak jauh lebih rendah daripada kemampuannya.
     */
    warnings.push(
      `${jawabanKurangLengkap} soal berkunci ganda dijawab dengan huruf yang kurang dari yang ` +
        'diminta, jadi dihitung SALAH — aturan HRD: semua kuncinya harus dijawab. Kalau ' +
        'jumlahnya banyak, kemungkinan besar yang keliru bukan kemampuan kandidat melainkan ' +
        'pemahamannya atas instruksi bagian itu.',
    );
  }

  if (kosong > 0 && dinilai > 0) {
    warnings.push(
      `${kosong} soal tidak dijawab. IQ dihitung dari ${benar} benar apa adanya — tabel HRD ` +
        'tidak punya penyesuaian untuk pengerjaan yang tidak selesai. Perhatikan itu sebelum ' +
        'membandingkannya dengan kandidat yang mengerjakan penuh.',
    );
  }

  if (dinilai === 0) {
    warnings.push(
      'Tidak ada satu pun soal yang dijawab. Angka yang tampil bukan hasil pengerjaan, ' +
        'melainkan hasil dari nol jawaban.',
    );
  }

  return {
    finalScores,
    calculationSteps: steps,
    summary: {
      jumlahSoal: items.length,
      dapatDinilai,
      dijawab: dinilai,
      benar,
      salah,
      kosong,
      /** Angka IQ. Null kalau tabelnya memberi batas, bukan angka. */
      iq,
      /** Keterangan siap tampil: "IQ 100", "di bawah IQ 55", atau null. */
      iqTeks,
      iqBerupaBatas,
      normaNama: input.norm?.name ?? null,
      normaVersi: input.norm?.version ?? null,
      soalTanpaKunci,
      soalKunciGanda,
      /** Soal berkunci ganda yang dijawab kurang dari jumlah kuncinya. */
      jawabanKurangLengkap,
      bagian: daftarBagian,
    },
    contributions,
    warnings,
  };
}
