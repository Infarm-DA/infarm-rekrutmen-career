/**
 * Aturan bentuk tes CFIT — MURNI, tanpa database dan tanpa env.
 *
 * Yang ada di sini hanya cara membaca dan menghitung. Angkanya sendiri ada di
 * `prisma/data/`:
 *
 *   cfit-kunci.csv   kunci jawaban tiap soal + jumlah pilihannya
 *   cfit-bagian.csv  label, lamanya, dan video instruksi tiap bagian
 *   cfit-norma.csv   konversi jumlah benar -> IQ
 *
 * Jangan memindahkan angka dari ketiga berkas itu ke sini. Termasuk lamanya
 * bagian: ia ikut menentukan hasil, jadi ia angka psikometri.
 *
 * Berkas ini dipakai TIGA tempat sekaligus — runner kandidat, route jawaban, dan
 * route "mulai bagian". Itu disengaja: kalau layar dan server menghitung batas
 * waktunya sendiri-sendiri, keduanya pasti menyimpang, dan yang kehilangan
 * jawabannya kandidat.
 *
 * Diuji `npm run verify:cfit`.
 */

/** Satu bagian CFIT, sebagaimana tersimpan di `TestDefinition.config.bagian`. */
export type BagianCfitConfig = {
  nomor: number;
  label: string;
  jumlahSoal: number;
  /** Lamanya bagian ini, detik. */
  detik: number;
  /**
   * Berapa huruf yang HARUS dipilih kandidat pada tiap soal bagian ini.
   *
   * Satu untuk hampir semua bagian; **dua** untuk bagian klasifikasi, tempat
   * lembar CFIT memang meminta dua jawaban (ditetapkan HRD, 2 September 2026 —
   * menggantikan aturan lama "menjawab salah satunya sudah dihitung benar").
   *
   * Angkanya TIDAK ditulis di berkas data tersendiri: importer menurunkannya
   * dari banyaknya kunci soal-soal bagian itu di `cfit-kunci.csv`. Kalau ia
   * kolom sendiri, ia bisa berselisih dengan kuncinya — dan selisihnya tidak
   * memunculkan error, hanya soal yang tidak mungkin dijawab benar oleh siapa
   * pun.
   *
   * Yang sampai ke browser cuma ANGKA-nya, tidak pernah huruf kuncinya.
   */
  jumlahJawaban: number;
  /**
   * Nama berkas video instruksi bagian ini, atau null kalau belum ada.
   *
   * Null bukan keadaan darurat: halaman instruksinya tetap muncul dan tetap
   * menunggu kandidat menekan "Mulai". Yang hilang cuma videonya.
   */
  video: string | null;
};

/**
 * Membaca daftar bagian dari `TestDefinition.config`, dengan tidak memercayai
 * isinya.
 *
 * Config berisi JSON yang ditulis importer, dan bentuknya bisa berbeda dari yang
 * diharapkan kalau importer versi lama yang menulisnya. Baris yang tidak lengkap
 * DIBUANG, bukan diberi nilai bawaan: bagian tanpa lamanya yang jelas akan
 * berjalan dengan waktu yang dikarang program, dan itu mengubah hasil tes.
 */
export function bacaBagianCfit(config: unknown): BagianCfitConfig[] {
  const daftar = (config as { bagian?: unknown } | null)?.bagian;
  if (!Array.isArray(daftar)) return [];

  const hasil: BagianCfitConfig[] = [];
  for (const b of daftar) {
    const o = b as Partial<BagianCfitConfig> | null;
    if (!o || typeof o !== 'object') continue;
    if (typeof o.nomor !== 'number' || !Number.isInteger(o.nomor)) continue;
    if (typeof o.detik !== 'number' || !Number.isInteger(o.detik) || o.detik <= 0) continue;
    hasil.push({
      nomor: o.nomor,
      label: typeof o.label === 'string' && o.label !== '' ? o.label : `Bagian ${o.nomor}`,
      jumlahSoal: typeof o.jumlahSoal === 'number' ? o.jumlahSoal : 0,
      detik: o.detik,
      /**
       * Config lama tidak punya bidang ini — attempt yang dibuat sebelum
       * 2 September 2026 memakai satu jawaban per soal, dan itu memang yang
       * berlaku waktu itu. Jadi bawaannya 1, bukan penolakan.
       */
      jumlahJawaban:
        typeof o.jumlahJawaban === 'number' && Number.isInteger(o.jumlahJawaban)
          ? Math.max(1, o.jumlahJawaban)
          : 1,
      video: typeof o.video === 'string' && o.video !== '' ? o.video : null,
    });
  }
  return hasil.sort((a, b) => a.nomor - b.nomor);
}

/** Lamanya seluruh pengerjaan, detik: jumlah lamanya tiap bagian. */
export function durasiTesCfit(bagian: BagianCfitConfig[]): number {
  return bagian.reduce((jumlah, b) => jumlah + b.detik, 0);
}

/**
 * Satu baris `attempt_sections` — bagian yang sudah DIMULAI kandidat.
 *
 * Bentuknya sengaja seminimal mungkin supaya fungsi di bawah tetap murni dan
 * bisa diuji tanpa database.
 */
export type SesiBagianCfit = {
  bagian: number;
  startedAt: Date;
  deadlineAt: Date;
};

export type KeadaanBagianCfit =
  /** Videonya belum ditonton / tombol Mulai belum ditekan. Waktunya belum jalan. */
  | 'BELUM'
  /** Sedang dikerjakan; batas waktunya sudah ditetapkan server. */
  | 'BERJALAN'
  /** Waktunya sudah habis. Tertutup selamanya. */
  | 'SELESAI';

export type BacaanBagianCfit = BagianCfitConfig & {
  keadaan: KeadaanBagianCfit;
  /** Sisa detik kalau BERJALAN; null kalau belum mulai atau sudah selesai. */
  sisaDetik: number | null;
  mulaiPada: Date | null;
  batasPada: Date | null;
};

/**
 * Membaca keadaan seluruh bagian pada satu saat.
 *
 * Ini pengganti "jendela waktu tetap" yang dipakai rancangan sebelumnya. Dulu
 * bagian 2 selalu mulai di detik ke-180 karena keempatnya berjalan berurutan
 * tanpa jeda. Sekarang tidak: tiap bagian punya video instruksinya sendiri,
 * ditonton TANPA dihitung waktu, dan waktunya baru berjalan setelah kandidat
 * menekan "Mulai bagian ini".
 *
 * Akibatnya batas tiap bagian tidak bisa dihitung dari waktu mulai attempt — ia
 * harus dibaca dari baris yang dicatat server saat kejadiannya. Fungsi ini yang
 * merangkumnya jadi satu bacaan yang dipakai layar maupun server.
 */
export function keadaanBagianCfit(
  bagian: BagianCfitConfig[],
  sesi: SesiBagianCfit[],
  sekarang: Date,
): {
  daftar: BacaanBagianCfit[];
  /** Bagian yang sedang dikerjakan, kalau ada. */
  berjalan: BacaanBagianCfit | null;
  /** Bagian yang boleh dimulai berikutnya. Null kalau ada yang sedang berjalan. */
  berikutnya: BacaanBagianCfit | null;
  /** Seluruh bagian sudah habis waktunya — tes boleh ditutup. */
  selesaiSemua: boolean;
} {
  const daftar: BacaanBagianCfit[] = bagian
    .slice()
    .sort((a, b) => a.nomor - b.nomor)
    .map((b) => {
      const baris = sesi.find((s) => s.bagian === b.nomor) ?? null;
      if (!baris) {
        return { ...b, keadaan: 'BELUM', sisaDetik: null, mulaiPada: null, batasPada: null };
      }
      const sisaMs = baris.deadlineAt.getTime() - sekarang.getTime();
      if (sisaMs <= 0) {
        return {
          ...b,
          keadaan: 'SELESAI',
          sisaDetik: null,
          mulaiPada: baris.startedAt,
          batasPada: baris.deadlineAt,
        };
      }
      return {
        ...b,
        keadaan: 'BERJALAN',
        sisaDetik: Math.ceil(sisaMs / 1000),
        mulaiPada: baris.startedAt,
        batasPada: baris.deadlineAt,
      };
    });

  const berjalan = daftar.find((b) => b.keadaan === 'BERJALAN') ?? null;

  /**
   * Yang boleh dimulai berikutnya hanya ada kalau TIDAK ada yang sedang
   * berjalan. Tanpa syarat itu, kandidat bisa membuka dua bagian sekaligus di dua
   * tab dan mengerjakan keduanya dengan satu waktu.
   */
  const berikutnya = berjalan ? null : (daftar.find((b) => b.keadaan === 'BELUM') ?? null);

  return {
    daftar,
    berjalan,
    berikutnya,
    selesaiSemua: daftar.length > 0 && daftar.every((b) => b.keadaan === 'SELESAI'),
  };
}

/**
 * Boleh tidak bagian `nomor` dimulai sekarang.
 *
 * Dipakai route "mulai bagian" — dan HARUS dipakai di sana, bukan hanya di layar.
 * Tiga hal yang ditolak, dan ketiganya nyata bisa terjadi:
 *
 *   - **Bagian yang sudah pernah dimulai.** Kalau boleh, memuat ulang halaman
 *     atau menekan tombolnya dua kali memberi waktu baru.
 *   - **Melompati bagian yang belum dikerjakan.** Kandidat bisa menyimpan bagian
 *     yang mudah untuk terakhir, padahal urutannya bagian dari tesnya.
 *   - **Memulai selagi ada yang berjalan.** Dua bagian terbuka bersamaan berarti
 *     satu waktu dipakai mengerjakan dua-duanya.
 */
export function bolehMulaiBagianCfit(
  daftar: BacaanBagianCfit[],
  nomor: number,
): { boleh: true } | { boleh: false; alasan: string } {
  const target = daftar.find((b) => b.nomor === nomor);
  if (!target) return { boleh: false, alasan: `Bagian ${nomor} tidak ada pada test ini.` };

  if (target.keadaan === 'BERJALAN') {
    return { boleh: false, alasan: `Bagian ${nomor} sudah berjalan.` };
  }
  if (target.keadaan === 'SELESAI') {
    return { boleh: false, alasan: `Waktu bagian ${nomor} sudah habis.` };
  }

  const berjalan = daftar.find((b) => b.keadaan === 'BERJALAN');
  if (berjalan) {
    return {
      boleh: false,
      alasan: `Bagian ${berjalan.nomor} masih berjalan, selesaikan dulu.`,
    };
  }

  const belumSebelumnya = daftar.find((b) => b.nomor < nomor && b.keadaan === 'BELUM');
  if (belumSebelumnya) {
    return {
      boleh: false,
      alasan: `Bagian ${belumSebelumnya.nomor} belum dikerjakan. Bagian dikerjakan berurutan.`,
    };
  }

  return { boleh: true };
}

/**
 * Kelonggaran jaringan saat memeriksa batas bagian di SERVER, detik.
 *
 * Jawaban yang ditekan tepat sebelum batas bisa tiba di server sesudahnya. Tanpa
 * kelonggaran, yang hilang adalah jawaban yang sah — dan kandidat tidak punya
 * cara mengetahuinya, apalagi mengulangnya.
 *
 * Sepuluh detik: cukup untuk jaringan yang tersendat, jauh dari cukup untuk
 * mengerjakan satu bagian di luar waktunya. Bandingkan dengan `GRACE_MS` pada
 * route jawaban, yang menjaga batas luar keseluruhan tes.
 */
export const KELONGGARAN_BAGIAN_DETIK = 10;

/**
 * Boleh tidak gambar satu soal dilayani ke KANDIDAT sekarang (21 Oktober 2026).
 *
 * Hanya soal milik bagian yang SEDANG berjalan. Sebelumnya route gambar cukup
 * memeriksa token, jadi seluruh 50 gambar bisa diunduh sebelum bagian 1 dimulai
 * lalu dipelajari tanpa batas waktu — dan yang dijaga waktu per bagian di route
 * jawaban kehilangan artinya, karena soalnya sudah dipikirkan jauh sebelum
 * waktunya berjalan. IQ CFIT dibandingkan antar orang; inilah yang membuatnya
 * lebih dari sekadar kerapian.
 *
 * Runner hanya meminta gambar bagian yang berjalan (soal yang tampil + dua
 * tetangganya di bagian yang sama), jadi kandidat yang jujur tidak terhalang.
 * Kelonggarannya sama dengan route jawaban: gambar tetangga yang dimuat lebih
 * dulu beberapa detik sebelum batas tidak boleh tampil sebagai soal rusak.
 *
 * Config tanpa daftar bagian DITOLAK, bukan diloloskan: tanpa itu tidak ada cara
 * mengetahui bagian mana yang sedang berjalan, dan runner sendiri menolak
 * berjalan pada config seperti itu.
 */
export function bolehAmbilGambarCfit(args: {
  /** Attempt berstatus IN_PROGRESS. */
  berjalan: boolean;
  /** Batas luar attempt, dari server. */
  batasAttempt: Date | null;
  /** `payload.bagian` soal itu; null kalau tidak ada. */
  bagianSoal: number | null;
  /** Config test punya daftar bagian. */
  punyaBagian: boolean;
  sesi: SesiBagianCfit[];
  sekarang: Date;
}): boolean {
  const longgar = KELONGGARAN_BAGIAN_DETIK * 1000;
  if (!args.berjalan || !args.batasAttempt) return false;
  if (args.batasAttempt.getTime() + longgar < args.sekarang.getTime()) return false;
  if (!args.punyaBagian || args.bagianSoal === null) return false;
  const baris = args.sesi.find((s) => s.bagian === args.bagianSoal);
  if (!baris) return false;
  return baris.deadlineAt.getTime() + longgar >= args.sekarang.getTime();
}

/** Huruf pilihan ke-i, 0-based: 0 -> "A". Dipakai importer, runner, dan verifier. */
export function hurufOpsi(i: number): string {
  return String.fromCharCode('A'.charCodeAt(0) + i);
}

/**
 * Banyaknya pilihan yang paling masuk akal untuk diterima.
 *
 * Bukan aturan psikometri, melainkan penjaga salah berkas: lembar CFIT memberi
 * lima atau enam pilihan, jadi angka di luar rentang ini hampir pasti kolom yang
 * tergeser saat berkasnya diedit.
 */
export const MIN_OPSI_CFIT = 2;
export const MAX_OPSI_CFIT = 8;

/** Jumlah soal pada lembar CFIT Infarm. Penjaga salah berkas, sama seperti di atas. */
export const JUMLAH_SOAL_CFIT = 50;
