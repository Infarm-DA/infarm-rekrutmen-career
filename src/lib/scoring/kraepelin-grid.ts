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

/**
 * Detik jadi "7 menit 12 detik".
 *
 * Ditulis dalam menit + detik, bukan detik saja: yang mencocokkannya dengan
 * lembar kerja membaca menit, dan "432 detik" menuntut pembagian di kepala tiap
 * kali. Detiknya tetap disebut — pembanding jumlah aba-aba dihitung dari
 * detiknya, jadi membulatkannya ke menit membuat angkanya tidak bisa
 * dicocokkan lagi.
 */
function tulisDurasi(detik: number | null): string {
  if (detik === null) return '—';
  const m = Math.floor(detik / 60);
  const d = detik % 60;
  if (m === 0) return `${d} detik`;
  return d === 0 ? `${m} menit` : `${m} menit ${d} detik`;
}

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

/**
 * Apa yang membedakan v1 dari v2 — hanya satu hal, dan hanya di ujung.
 *
 * Seluruh pembacaan kotak, pencocokan jawaban, dan pembagian segmen sama
 * persis. Yang berbeda cuma apakah selisih jumlah "pindah" ikut menentukan
 * nilai. Karena itu satu fungsi dengan satu saklar, bukan dua berkas yang
 * disalin: salinan sepanjang empat ratus baris pasti menyimpang, dan yang
 * menyimpang di sini tidak memunculkan error — hanya dua versi yang menghitung
 * jumlah benar dengan cara yang berbeda tanpa ada yang memutuskannya begitu.
 */
type Aturan = {
  /**
   * Selisih jumlah pindah ikut menentukan nilai (v2, perpindahan MANUAL).
   *
   * `false` = v1, bentuk perpindahan otomatis: selisihnya dihitung dan
   * ditampilkan sebagai pembanding lembar kerja HRD, tapi tidak menyentuh skor.
   */
  koreksiPindah: boolean;
  /**
   * Pembandingnya mengikuti LAMANYA PENGERJAAN, bukan lamanya tes (v3,
   * 8 September 2026 — keputusan HRD).
   *
   * `false` = v2: pembandingnya selalu 31, diturunkan dari 8 menit penuh. Siapa
   * pun yang menekan kurang dari itu dihukum — termasuk kandidat yang
   * menghabiskan seluruh 130 soal di menit kelima, padahal aba-aba yang
   * seharusnya ia dengar memang baru 19 kali. Itu menghukum kecepatan, dan
   * kecepatan justru salah satu dari dua hal yang diukur tes ini.
   *
   * `true` = v3: pembandingnya **jumlah aba-aba yang benar-benar terdengar**
   * sampai ia selesai. Yang mengerjakan penuh 8 menit tetap dibandingkan
   * dengan 31 — jadi v3 menghasilkan angka yang SAMA PERSIS dengan v2 untuk
   * seluruh kandidat yang waktunya habis, dan hanya berbeda untuk yang selesai
   * lebih cepat.
   */
  waktuMenyesuaikan: boolean;
  /**
   * Kekurangan pindah ikut MENGURANGI jumlah benar (v2), atau hanya menambah
   * jumlah salah (v3, 9 September 2026 — keputusan HRD).
   *
   * `true` = v2. Kekurangan memindahkan benar -> salah, supaya kandidat yang
   * mengabaikan aba-aba tidak menembus 99 lewat soal yang semestinya hangus.
   *
   * `false` = v3. **Jumlah benar apa adanya, selalu.** Yang diukur Kecepatan
   * adalah berapa soal yang benar-benar dikerjakan dengan benar, dan angka itu
   * tidak berubah karena hal lain. Kekurangan maupun kelebihan tetap menambah
   * jumlah salah — jadi yang mengabaikan aba-aba tetap dihukum, tapi di skala
   * yang memang mengukurnya: KETELITIAN.
   *
   * Ikutannya yang harus disadari: menekan PINDAH membuang satu soal, dan
   * sejak v3 tidak ada lagi yang menyeimbangkannya di sisi Kecepatan. Dua orang
   * yang sama-sama sampai soal 100 bisa berbeda lima tingkat Kecepatan-nya
   * hanya karena yang satu menekan 31 kali dan yang lain tidak sama sekali.
   * Diangkat ke HRD 9 September 2026 dan diterima, dengan syarat yang sudah
   * dipenuhi layar: **Kecepatan dan Ketelitian selalu ditampilkan berpasangan**,
   * jadi yang mengabaikan aba-aba selalu terbaca lewat Ketelitiannya yang
   * jatuh. Jangan memasang pengurangan itu kembali tanpa menanyakannya.
   */
  benarDikoreksi: boolean;
};

function hitungKraepelinGrid(input: ScoringInput, aturan: Aturan): ScoringResult {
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
   * Berapa penanda yang SEHARUSNYA terjadi kalau kandidat mengerjakan penuh.
   *
   * 8 menit / 15 detik = 32 bagian, dan 32 bagian dipisahkan 31 batas. Dihitung
   * dari config, bukan ditulis 31 di sini — kalau durasi atau temponya diubah
   * dan angka ini tertinggal, angka pembandingnya ikut salah tanpa memunculkan
   * error.
   */
  const cfg = input.config ?? {};
  const durasiTesDetik = typeof cfg.durasiTesDetik === 'number' ? cfg.durasiTesDetik : null;
  const tempoDetik = typeof cfg.tempoDetik === 'number' ? cfg.tempoDetik : null;

  /** Pembanding kalau kandidat memakai seluruh waktunya — 8 menit → 31. */
  const penandaPenuh =
    durasiTesDetik && tempoDetik && tempoDetik > 0
      ? Math.max(0, Math.floor(durasiTesDetik / tempoDetik) - 1)
      : null;

  /**
   * Seluruh 130 soal sudah dilewati — entah dijawab atau ditandai pindah.
   *
   * Inilah SATU-SATUNYA cara tes ini berakhir lebih awal: tidak ada tombol
   * kirim yang bisa ditekan sebelum soalnya habis. Kalau ini `false`, tesnya
   * berhenti karena waktunya habis, dan lamanya pengerjaan = lamanya tes.
   */
  const kehabisanSoal = items.length > 0 && soalTerakhir >= items[items.length - 1].itemNumber;

  /**
   * Berapa lama kandidat BENAR-BENAR mengerjakan, detik.
   *
   * Dihitung dari jam server: menekan "Mulai" sampai jawaban terakhir
   * tersimpan. **Bukan** sampai tombol Kirim ditekan — kalau dari situ,
   * kandidat yang ragu beberapa menit sebelum menekannya akan mendapat
   * pembanding yang lebih besar lalu dihukum karena keraguannya, bukan karena
   * pengerjaannya.
   *
   * Yang waktunya habis memakai lamanya tes apa adanya. Memakai jawaban
   * terakhir untuk mereka justru salah: kandidat yang jawaban terakhirnya
   * tersimpan pada detik ke-470 tetap mengerjakan 8 menit penuh — sepuluh detik
   * terakhir memang tidak ada yang bisa dikerjakan lagi.
   */
  const jawabanTerakhirPada = input.responses.reduce<Date | null>((paling, r) => {
    if (!r.answeredAt) return paling;
    return paling === null || r.answeredAt.getTime() > paling.getTime() ? r.answeredAt : paling;
  }, null);

  const waktuPengerjaanDetik =
    kehabisanSoal && input.mulaiPada && jawabanTerakhirPada
      ? Math.max(
          0,
          Math.min(
            durasiTesDetik ?? Number.POSITIVE_INFINITY,
            Math.round((jawabanTerakhirPada.getTime() - input.mulaiPada.getTime()) / 1000),
          ),
        )
      : durasiTesDetik;

  /**
   * Berapa penanda yang SEHARUSNYA terjadi.
   *
   * v2: selalu `penandaPenuh` (31) — diturunkan dari 8 menit penuh.
   *
   * v3: **`ceil(waktu / tempo) - 1`**, dibatasi `penandaPenuh`. Ditetapkan HRD
   * lewat dokumen "Revisi Business Logic PINDAH — Kraepelin Online"
   * (9 September 2026), dan angkanya dikunci `verify:kraepelin-grid`:
   *
   *   480 dtk (8:00) -> 31     420 dtk (7:00) -> 27
   *   465 dtk (7:45) -> 30     412 dtk (6:52) -> 27
   *   450 dtk (7:30) -> 29     439 dtk (7:19) -> 29
   *                            300 dtk (5:00) -> 19
   *
   * **Aturan pokoknya satu kalimat, dan seluruh rumus ini turunannya:** kandidat
   * yang mengikuti SELURUH aba-aba yang benar-benar berbunyi sampai soal
   * terakhirnya selesai harus berselisih NOL.
   *
   * **Dibulatkan ke ATAS**, dan itu yang memenuhinya. Pada 412 detik aba-aba
   * sudah berbunyi 27 kali (yang terakhir di detik ke-405); semuanya sudah jadi
   * kewajiban, jadi pembandingnya 27. `ceil(412/15) - 1 = 28 - 1 = 27`.
   *
   * **Yang dikurangi satu menangani kasus batas**: kalau pengerjaannya selesai
   * TEPAT pada detik aba-aba, aba-aba itu tidak jadi kewajiban — tidak ada soal
   * lagi untuk dipindahkan. Pada 300 detik aba-aba ke-20 jatuh persis di detik
   * ke-300, jadi yang dihitung 19. Logika yang sama menghasilkan 31 untuk tes
   * penuh: 480 detik berisi 32 aba-aba, yang ke-32 jatuh saat tesnya sudah
   * berakhir.
   *
   * Riwayat yang perlu diingat kalau membaca commit lamanya: bentuk sebelumnya
   * memakai `floor`, yang menghasilkan 26 untuk 412 detik. Akibatnya kandidat
   * yang menurut sempurna tercatat KELEBIHAN SATU — sempat diterima sebagai
   * konsekuensi, lalu dikoreksi HRD lewat dokumen di atas. `ceil` menghapusnya,
   * dan lima dari enam angka lama tidak ikut berubah: yang bergeser cuma waktu
   * yang bukan kelipatan tempo.
   */
  const penandaSeharusnya =
    aturan.waktuMenyesuaikan && waktuPengerjaanDetik !== null && tempoDetik && tempoDetik > 0
      ? Math.min(
          penandaPenuh ?? Number.POSITIVE_INFINITY,
          Math.max(0, Math.ceil(waktuPengerjaanDetik / tempoDetik) - 1),
        )
      : penandaPenuh;

  /**
   * KOLOM ANTARA LEMBAR KERJA HRD — ditampilkan, TIDAK ikut menentukan skor.
   *
   *   skor 0         = jumlah pindah + salah
   *   salah          = skor 0 - jumlah pindah
   *   selisih pindah = 31 - jumlah pindah
   *   total salah    = salah + selisih pindah
   *
   * Pada tes MANUAL, selisih itu ikut menentukan nilai dan berlaku dua arah:
   * pindah lebih dari 31 -> kelebihannya dihitung sebagai benar; kurang dari 31
   * -> kekurangannya dihitung sebagai salah. Gunanya menaksir jumlah salah yang
   * sebenarnya, karena kandidat dikhawatirkan curang. (Alasan persisnya masih
   * ditanyakan HRD ke psikolog — jangan menebak-nebak di sini.)
   *
   * Di aplikasi, koreksi itu TIDAK DIPAKAI. Keputusan HRD, 19 Agustus 2026,
   * dengan alasan yang sudah dipastikan:
   *
   *   - Perpindahan berjalan otomatis, jadi jumlah pindah tidak pernah MELEBIHI
   *     31. Arah pertama rumus itu mustahil terjadi.
   *   - Kurang dari 31 hanya berarti kandidat kehabisan soal lebih cepat. Yang
   *     ia dapat cuma SISA WAKTU, bukan sisa soal — dan sisa waktu tidak bisa
   *     dipakai apa-apa, karena soal tidak bisa ditambah dan jawaban sebelumnya
   *     tidak bisa dikoreksi.
   *
   * Tidak ada keuntungan yang perlu dinetralkan, jadi tidak ada yang dikurangi:
   * kecepatan murni dari jumlah benar, ketelitian murni dari jumlah salah.
   *
   * Angkanya tetap dihitung dan ditampilkan supaya hasil di layar bisa
   * disandingkan baris demi baris dengan berkas Excel HRD.
   */
  /**
   * Selisih jumlah pindah, DIPISAH menurut arahnya.
   *
   * Dipisah karena kedua arah tidak berakibat sama, dan itu bukan pilihan gaya
   * melainkan aritmetika:
   *
   *   KEKURANGAN pindah — kandidat menekan lebih sedikit dari 31, jadi ia
   *   sempat menjawab soal yang semestinya hangus jadi penanda. Jawaban
   *   sebanyak itu memang tidak pernah jadi haknya, dan tanpa koreksi ia bisa
   *   menembus 99 — puncak skala Kecepatan. Karena itu di v2 kekurangan
   *   MEMINDAHKAN sebanyak itu dari benar ke salah: 130 soal dijawab semua
   *   tanpa satu pun pindah tetap berhenti di 99, persis seperti yang menekan
   *   31 kali.
   *
   *   KELEBIHAN pindah — kandidat menekan lebih dari 31, jadi soal yang bisa
   *   ia jawab justru berkurang. Tidak ada jawaban berlebih yang perlu
   *   dipindahkan; angka benarnya sudah tertahan dengan sendirinya. Yang
   *   ditambahkan cuma angka salahnya.
   *
   * Pembagian arah itu BACAAN KAMI atas instruksi HRD 28 Agustus 2026
   * ("kelebihan dan kekurangan pindah dihitung sebagai jawaban salah") beserta
   * dua angka yang disebutkan di sana: tidak menekan sama sekali = 31 soal
   * salah tambahan, dan batas jawaban benar tetap 99. Keduanya hanya konsisten
   * kalau kekurangan memindahkan benar->salah sementara kelebihan hanya
   * menambah salah. Kalau HRD memaksudkan kelebihan juga mengurangi jumlah
   * benar, yang diubah cukup satu baris di bawah — tapi jangan mengubahnya
   * tanpa menanyakannya lebih dulu.
   */
  const kekuranganPindah =
    penandaSeharusnya === null ? 0 : Math.max(0, penandaSeharusnya - jumlahPindah);
  const kelebihanPindah =
    penandaSeharusnya === null ? 0 : Math.max(0, jumlahPindah - penandaSeharusnya);

  /**
   * `selisihPindah` yang tampil di rincian — dan v1 TIDAK boleh ikut berubah.
   *
   * Pada v1 ia menyalin kolom lembar kerja HRD apa adanya, termasuk sifatnya
   * yang berhenti di nol saat pindah berlebih. Angka itu ikut tersimpan di
   * `summary` dan terbaca di halaman hasil; kalau ia berubah arti sekarang,
   * hasil lama yang dihitung ulang menampilkan angka berbeda dari saat pertama
   * dinilai — persis hal yang dicegah oleh pemversian formula.
   *
   * Pada v2 kedua arah dihitung, karena keduanya memang menambah jumlah salah.
   */
  const selisihPindah = aturan.koreksiPindah
    ? kekuranganPindah + kelebihanPindah
    : kekuranganPindah;
  const skorNol = jumlahPindah + salah;
  const totalSalah = salah + selisihPindah;

  /**
   * Angka mentah yang benar-benar dicocokkan ke tabel norma.
   *
   * Jumlah SALAH dikoreksi selisih pindah sejak v2. Jumlah BENAR hanya
   * dikoreksi di v2; sejak v3 ia apa adanya — lihat `Aturan.benarDikoreksi`.
   */
  const benarDinilai =
    aturan.koreksiPindah && aturan.benarDikoreksi
      ? Math.max(0, benar - kekuranganPindah)
      : benar;
  const salahDinilai = aturan.koreksiPindah ? totalSalah : salah;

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
    { dimension: 'KECEPATAN', rawScore: benarDinilai },
    { dimension: 'KETELITIAN', rawScore: salahDinilai },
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
    description:
      (input.norm
        ? `Jumlah benar (${benarDinilai}) dicocokkan ke skala KECEPATAN, jumlah salah ` +
          `(${salahDinilai}) ke skala KETELITIAN. Keduanya 1-7 dan keduanya "7 = terbaik" — ` +
          'pada KETELITIAN, makin sedikit salah makin tinggi skornya. Batas rentangnya berasal ' +
          `dari tabel norma "${input.norm.name}" versi ${input.norm.version}, bukan dari program.`
        : 'Tidak ada tabel norma aktif, jadi kedua skor dikosongkan. Yang bisa dibaca hanya ' +
          'angka mentahnya.') +
      '\n\n' +
      (aturan.koreksiPindah
        ? (aturan.waktuMenyesuaikan
            ? `Angka pembandingnya mengikuti LAMANYA PENGERJAAN: kandidat mengerjakan ` +
              `${tulisDurasi(waktuPengerjaanDetik)}` +
              (kehabisanSoal
                ? ' (seluruh soal habis sebelum waktunya)'
                : ' (waktunya habis)') +
              `, dan ${waktuPengerjaanDetik ?? '?'} detik : ${tempoDetik ?? '?'} detik ` +
              `dibulatkan ke ATAS lalu dikurangi 1 = ${penandaSeharusnya ?? '?'} perpindahan. ` +
              'Dibulatkan ke atas karena seluruh aba-aba yang sempat berbunyi sudah jadi ' +
              'kewajibannya; dikurangi satu karena aba-aba yang jatuh tepat saat pengerjaannya ' +
              'selesai tidak bisa ditekan — tidak ada soal lagi untuk dipindahkan. ' +
              `Yang mengerjakan penuh dibandingkan dengan ${penandaPenuh ?? '?'}. `
            : '') +
          `Kandidat berjalan sampai soal ${soalTerakhir} dari ${items.length}; sisanya tidak ` +
          'dihitung apa-apa — bukan benar, bukan salah. Dari soal yang dicapai itu, ' +
          `${jumlahPindah} hangus jadi penanda PINDAH, jadi yang terjawab ${dikerjakan}. ` +
          `Penanda seharusnya ${penandaSeharusnya ?? '?'} kali, terjadi ${jumlahPindah} kali — ` +
          `kurang ${kekuranganPindah}, lebih ${kelebihanPindah}.` +
          (aturan.benarDikoreksi
            ? ` Kekurangan memindahkan sebanyak itu dari benar ke salah ` +
              `(${benar} - ${kekuranganPindah} = ${benarDinilai}), karena soal yang terjawab ` +
              'akibat tidak menekan pindah memang tidak pernah jadi haknya. Kelebihan hanya ' +
              'menambah salah.'
            : ` Jumlah benar dipakai APA ADANYA (${benarDinilai}) — selisih pindah tidak ` +
              'pernah mengurangi Kecepatan. Kekurangan maupun kelebihan hanya menambah jumlah ' +
              'salah, jadi yang meleset menekan terbaca lewat Ketelitiannya.') +
          ` Jumlah salah dinilai: ${salah} + ${selisihPindah} = ${salahDinilai}.`
        : `Angka pembanding lembar kerja HRD, DITAMPILKAN SAJA dan tidak ikut menentukan ` +
          `skor: skor 0 = ${jumlahPindah} + ${salah} = ${skorNol}; selisih pindah = ` +
          `${penandaSeharusnya ?? '?'} - ${jumlahPindah} = ${selisihPindah}; total salah = ` +
          `${salah} + ${selisihPindah} = ${totalSalah}. Pada bentuk ini perpindahan berjalan ` +
          'otomatis, jadi kandidat hanya bisa berkelebihan WAKTU, bukan berkelebihan soal — dan ' +
          'sisa waktu tidak bisa dipakai apa-apa karena jawaban sebelumnya tidak bisa ' +
          'dikoreksi. (Keputusan HRD, 19 Agustus 2026.)'),
    input: { benar, salah },
    output: {
      KECEPATAN: skorKecepatan ?? '—',
      KETELITIAN: skorKetelitian ?? '—',
      benarDinilai,
      salahDinilai,
      pembandingLembarKerja: {
        skorNol,
        jumlahPindah,
        penandaSeharusnya,
        kekuranganPindah,
        kelebihanPindah,
        selisihPindah,
        totalSalah,
      },
    },
    formula: !aturan.koreksiPindah
      ? 'KECEPATAN <- benar; KETELITIAN <- salah'
      : aturan.benarDikoreksi
        ? 'KECEPATAN <- benar - kekuranganPindah; KETELITIAN <- salah + kekuranganPindah + kelebihanPindah'
        : 'KECEPATAN <- benar; KETELITIAN <- salah + kekuranganPindah + kelebihanPindah',
  });

  if (!input.norm) {
    warnings.push(
      'Tidak ada tabel norma aktif, sehingga skor Kecepatan dan Ketelitian tidak bisa ' +
        'ditentukan dan ditampilkan sebagai "—". Jalankan npm run import:kraepelin-norma.',
    );
  }

  if (penandaSeharusnya === null) {
    warnings.push(
      'config.durasiTesDetik atau config.tempoDetik belum diisi, sehingga angka pembanding ' +
        '"selisih pindah" pada rincian tidak bisa dihitung. Skor Kecepatan dan Ketelitian ' +
        'TIDAK terpengaruh — keduanya dihitung dari jumlah benar dan salah saja. ' +
        'Jalankan npm run db:seed untuk melengkapinya.',
    );
  } else if (aturan.koreksiPindah && selisihPindah > 0) {
    /**
     * Di v2 selisih pindah MENGUBAH NILAI, jadi ini keterangan yang wajib
     * terbaca — bukan catatan pinggir. HRD yang melihat Kecepatan 3 pada
     * kandidat yang menjawab 99 soal dengan benar berhak tahu bahwa yang
     * menurunkannya adalah jumlah pindah, bukan hitungannya.
     */
    const arah =
      kekuranganPindah > 0 ? `kurang ${kekuranganPindah}` : `lebih ${kelebihanPindah}`;
    const pembuka =
      `Tombol PINDAH ditekan ${jumlahPindah} kali dari ${penandaSeharusnya} yang ` +
      `seharusnya — ${arah}.`;

    warnings.push(
      aturan.benarDikoreksi && kekuranganPindah > 0
        ? `${pembuka} Kekurangan itu memindahkan ${kekuranganPindah} soal dari benar ke salah: ` +
          `Kecepatan dinilai dari ${benarDinilai} (bukan ${benar}), Ketelitian dari ` +
          `${salahDinilai} (bukan ${salah}).`
        : `${pembuka} Selisih itu menambah ${selisihPindah} pada jumlah salah: Ketelitian ` +
          `dinilai dari ${salahDinilai} (bukan ${salah}). **Kecepatan tidak terpengaruh** — ` +
          `ia tetap dinilai dari ${benarDinilai} jawaban benar. Baca kedua angka itu ` +
          'bersama-sama: Ketelitian yang rendah di sini menandakan aba-aba banyak yang ' +
          'meleset, bukan jawabannya yang banyak salah.',
    );
  } else if (selisihPindah > 0) {
    /**
     * v1 saja. Dua sebab yang berbeda, gejalanya sama — dan HRD perlu tahu
     * bedanya.
     *
     * Kehabisan soal itu PRESTASI: kandidat menyelesaikan seluruh bank soal
     * sebelum waktunya habis. Berhenti sendiri itu lain hal. Kalau keduanya
     * dijelaskan dengan kalimat yang sama, kandidat terbaik akan terbaca seperti
     * kandidat yang menyerah.
     *
     * Keduanya keterangan, bukan peringatan: tidak ada nilai yang berkurang.
     */
    warnings.push(
      kehabisanSoal
        ? `Kandidat menyelesaikan seluruh ${items.length} soal sebelum waktunya habis, sehingga ` +
          `penanda terjadi ${jumlahPindah} kali dari ${penandaSeharusnya}. Nilainya TIDAK ` +
          'dikurangi: sisa waktu tidak bisa dipakai apa-apa karena soal tidak ditambah dan ' +
          'jawaban sebelumnya tidak bisa dikoreksi. Perhatikan bahwa berkas Excel HRD memakai ' +
          'aturan lain untuk tes manual, jadi angka ketelitiannya bisa berbeda dari yang di sini.'
        : `Pengerjaan berhenti lebih awal: penanda terjadi ${jumlahPindah} kali dari ` +
          `${penandaSeharusnya} yang seharusnya, dan hanya ${dikerjakan} soal yang dijawab. ` +
          'Nilainya tidak dikurangi, tapi Ketelitian di sini dihitung dari jawaban sesedikit itu ' +
          '— jangan dibaca setara dengan ketelitian kandidat yang mengerjakan penuh.',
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
      aturan.koreksiPindah
        ? 'Tombol PINDAH tidak ditekan sama sekali, sehingga grafik kerja tidak bisa dibuat. ' +
          'Penekanannya memang tugas kandidat pada bentuk ini — nilainya sudah dikoreksi ' +
          'sepenuhnya, tapi periksa juga apakah instruksinya terbaca olehnya.'
        : 'Tidak ada satu pun penanda perpindahan, sehingga grafik kerja tidak bisa dibuat. ' +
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
   * Kehabisan soal membuat skala Kecepatan mentok.
   *
   * Ini BUKAN cacat rancangan: bank soalnya memang disusun supaya kandidat
   * terbaik pas menghabiskannya, dan 99 di puncak skala justru angka
   * habis-terpakai itu. Yang perlu diketahui HRD hanya satu — begitu bank soal
   * habis, skala berhenti membedakan. Dua kandidat yang sama-sama menghabiskan
   * soal dengan jumlah benar berbeda bisa sama-sama mendapat skor 7.
   */
  if (benarDinilai > 99) {
    warnings.push(
      `Jumlah benar yang dinilai ${benarDinilai} — di atas 99, yaitu angka tertinggi yang ` +
        'dirancang (130 soal dikurangi 31 penanda). Skor Kecepatan tetap 7 dan tetap sah, tapi ' +
        'pada rentang ini skalanya sudah tidak membedakan: kandidat lain dengan jumlah benar ' +
        'berbeda bisa mendapat skor yang sama. Pakai jumlah benar mentahnya untuk membandingkan ' +
        'kandidat-kandidat terbaik.' +
        (kekuranganPindah > 0
          ? ` Perhatikan juga bahwa ia menekan PINDAH ${kekuranganPindah} kali lebih sedikit ` +
            'daripada seharusnya — soal yang semestinya hangus jadi penanda ikut terjawab, dan ' +
            'itulah sebagian dari kelebihan ini. Ketelitiannya sudah menghitung selisih itu.'
          : ''),
    );
  }

  return {
    finalScores,
    calculationSteps: steps,
    summary: {
      bentuk: 'KOTAK',
      jumlahSoal: items.length,
      /**
       * Sampai soal ke berapa kandidat berjalan — angka PERTAMA dari tiga yang
       * menyusun hitungannya (dicapai - pindah = terjawab), dan sejak
       * 9 September 2026 ia ditampilkan di kartu hasil.
       *
       * Soal di atasnya tidak dihitung apa-apa: bukan benar, bukan salah.
       * Kandidat yang berhenti di soal 120 tidak boleh dibebani sepuluh soal
       * yang tidak pernah ia lihat — yang terbaca dari kelambatannya sudah
       * cukup lewat jumlah benarnya yang sedikit.
       *
       * Isinya sama dengan `soalTerakhir`; namanya diulang di sini karena
       * itulah sebutan yang dipakai HRD di lembar kerjanya, dan yang membaca
       * `summary` mentah tidak bisa menebak keduanya satu hal.
       */
      soalDicapai: soalTerakhir,
      dikerjakan,
      benar,
      salah,
      akurasi,
      // Kolom-kolom lembar kerja HRD, dinamai sama supaya bisa disandingkan.
      skorNol,
      penandaSeharusnya,
      /**
       * Berapa lama kandidat mengerjakan, detik — DITAMPILKAN di kartu hasil.
       *
       * Diminta HRD (8 September 2026) supaya jumlah pindah dan lamanya
       * pengerjaan bisa dicocokkan tangan dengan lembar kerjanya. Sejak v3 ia
       * bukan sekadar keterangan: angka inilah yang menentukan `penandaSeharusnya`.
       */
      waktuPengerjaanDetik,
      /** Seluruh bank soal habis sebelum waktunya — satu-satunya cara selesai lebih awal. */
      kehabisanSoal,
      kekuranganPindah,
      kelebihanPindah,
      selisihPindah,
      totalSalah,
      /**
       * Angka yang BENAR-BENAR dicocokkan ke tabel norma.
       *
       * Pada v1 sama dengan `benar` dan `salah`; pada v2 sudah dikoreksi selisih
       * pindah. Ikut disimpan supaya halaman hasil bisa memperlihatkan keduanya
       * bersebelahan — HRD yang melihat Kecepatan turun berhak tahu angka mana
       * yang menurunkannya.
       */
      benarDinilai,
      salahDinilai,
      koreksiPindah: aturan.koreksiPindah,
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

/**
 * v1 — bentuk dengan perpindahan OTOMATIS tiap 15 detik.
 *
 * Selisih jumlah pindah dihitung dan ditampilkan, tapi tidak menyentuh skor.
 * Ditinggalkan, tidak dihapus: hasil yang pernah dihitung dengan formula ini
 * harus tetap bisa dihitung ulang persis sama. Lihat catatan `Aturan`.
 */
export function scoreKraepelinGrid(input: ScoringInput): ScoringResult {
  return hitungKraepelinGrid(input, {
    koreksiPindah: false,
    waktuMenyesuaikan: false,
    benarDikoreksi: false,
  });
}

/**
 * v2 — bentuk dengan perpindahan MANUAL (28 Agustus 2026).
 *
 * Kandidat sendiri yang menekan tombol PINDAH tiap kali aba-aba 15 detik
 * muncul, jadi jumlah pindah tidak lagi dijamin tepat 31 — dan begitu ia bisa
 * meleset, selisihnya kembali bermakna. Keputusan HRD: kelebihan maupun
 * kekurangan dihitung sebagai jawaban salah.
 *
 * Rumus persisnya beserta alasan pembagian arahnya ada di dalam
 * `hitungKraepelinGrid()`, pada catatan `kekuranganPindah`.
 */
export function scoreKraepelinGridV2(input: ScoringInput): ScoringResult {
  return hitungKraepelinGrid(input, {
    koreksiPindah: true,
    waktuMenyesuaikan: false,
    benarDikoreksi: true,
  });
}

/**
 * v3 — pembandingnya mengikuti LAMANYA PENGERJAAN (8 September 2026).
 *
 * Ditetapkan HRD. Yang berubah dari v2 hanya satu angka: berapa kali PINDAH
 * yang "seharusnya" terjadi. v2 selalu memakai 31, diturunkan dari 8 menit
 * penuh; v3 memakai jumlah aba-aba yang benar-benar terdengar sampai kandidat
 * selesai.
 *
 * **Untuk kandidat yang waktunya habis, v3 = v2 persis.** Ia hanya berbeda
 * untuk yang menghabiskan seluruh 130 soal lebih cepat — dan di sanalah v2
 * keliru: ia menghukum kandidat sebanyak aba-aba yang tidak pernah sempat
 * berbunyi.
 *
 * **Yang KEDUA berubah (9 September 2026, keputusan HRD): jumlah benar tidak
 * lagi dikurangi.** Kekurangan maupun kelebihan pindah hanya menambah jumlah
 * SALAH. Kecepatan mengukur berapa soal yang dikerjakan dengan benar, titik;
 * yang mengabaikan aba-aba dihukum di skala yang memang mengukurnya —
 * Ketelitian. Lihat `Aturan.benarDikoreksi` untuk akibatnya beserta syarat yang
 * membuatnya bisa diterima.
 */
export function scoreKraepelinGridV3(input: ScoringInput): ScoringResult {
  return hitungKraepelinGrid(input, {
    koreksiPindah: true,
    waktuMenyesuaikan: true,
    benarDikoreksi: false,
  });
}
