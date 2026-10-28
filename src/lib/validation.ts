import { z } from 'zod';

export const candidateProfileSchema = z.object({
  fullName: z.string().min(3, 'Nama minimal 3 karakter').max(120),
  email: z.string().max(254).email('Email tidak valid'),
  phone: z.string().min(8, 'Nomor HP tidak valid').max(25),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal YYYY-MM-DD'),
  gender: z.enum(['MALE', 'FEMALE']),
  address: z.string().max(400).optional().or(z.literal('')),
  /**
   * KUNCI pilihan ("S1", "LAINNYA", …), bukan teks bebas seperti sebelumnya.
   * Yang memeriksa isinya `periksaPendidikan()` — aturannya bergantung pada isi
   * kolom di sebelahnya, dan itu bukan hal yang bisa dinyatakan sebagai enum di
   * sini tanpa menuliskan daftarnya dua kali.
   */
  lastEducation: z.string().max(20).optional().or(z.literal('')),
  /** Keterangan kalau pilihannya "Lainnya". Diabaikan untuk pilihan lain. */
  lastEducationLainnya: z.string().max(100).optional().or(z.literal('')),
  major: z.string().max(120).optional().or(z.literal('')),
  positionApplied: z.string().max(120).optional().or(z.literal('')),
});

export type CandidateProfileInput = z.infer<typeof candidateProfileSchema>;

/** Jawaban DISC per blok. Most/Least wajib berbeda. */
export const discAnswerSchema = z
  .object({
    most: z.string().min(1).max(4).nullable(),
    least: z.string().min(1).max(4).nullable(),
  })
  .refine((v) => !v.most || !v.least || v.most !== v.least, {
    message: 'Most dan Least tidak boleh statement yang sama',
  });

/**
 * Jawaban Belbin per soal: pembagian poin ke pilihan.
 * Total 10 divalidasi terpisah di route, karena kandidat boleh menyimpan
 * pembagian yang belum genap selagi masih mengerjakan.
 */
export const belbinAnswerSchema = z.object({
  allocations: z.record(z.string().min(1).max(4), z.number().int().min(0).max(10)),
});

export const BELBIN_POINTS_PER_ITEM = 10;

/**
 * Jawaban PAPI Kostick per soal: satu pilihan dari dua pernyataan.
 * `null` berarti kandidat membatalkan pilihannya — tetap disimpan supaya
 * pembatalan ikut tercatat, bukan menyisakan jawaban lama yang salah.
 */
export const papiAnswerSchema = z.object({
  choice: z.string().min(1).max(4).nullable(),
});

/**
 * Jawaban Kraepelin untuk SATU KOLOM.
 *
 * Beda bentuk dari test lain, dan itu disengaja: satu penyimpanan = satu kolom,
 * bukan satu penjumlahan. Dengan tempo 15 detik, menyimpan tiap penjumlahan
 * berarti satu permintaan ke server tiap setengah detik — dan tersendat sedikit
 * saja, yang rusak justru hal yang sedang diukur.
 *
 * `jawaban[i]` adalah satuan hasil penjumlahan pasangan ke-i, urut sesuai urutan
 * kerja. Panjang array itu sendiri sudah menyatakan berapa yang dikerjakan, jadi
 * tidak ada nilai kosong di tengah — kandidat tidak bisa melompat.
 *
 * `mulaiMs`/`selesaiMs` adalah jam BROWSER kandidat, dan memang tidak bisa
 * dipercaya sepenuhnya. Gunanya sebagai pembanding terhadap jam server saat
 * kiriman ini tiba: kalau keduanya berselisih jauh, engine menandainya sebagai
 * peringatan pada hasil — bukan menolak jawabannya.
 */
export const kraepelinAnswerSchema = z.object({
  jawaban: z.array(z.number().int().min(0).max(9)).max(500),
  mulaiMs: z.number().int().nonnegative(),
  selesaiMs: z.number().int().nonnegative(),
});

/**
 * Jawaban Kraepelin bentuk KOTAK — satu soal, satu kotak angka.
 *
 * Dua bentuk jawaban yang sah, dan keduanya harus bisa dibedakan:
 *
 *   { angka: 4 }      kandidat menjawab 4
 *   { pindah: true }  pengawas mengucapkan "pindah" tepat di soal ini
 *
 * "PINDAH" bukan jawaban salah dan bukan jawaban kosong — ia penanda batas
 * antar segmen, persis seperti garis yang ditarik di lembar kertas. Kalau
 * dicampur jadi satu nilai dengan jawaban biasa, soal penanda akan terhitung
 * sebagai kesalahan kandidat, dan makin rajin pengawas memberi aba-aba makin
 * jelek nilai orangnya.
 *
 * `angka` boleh 0: hasil 5+5 = 10 diambil angka terakhirnya, yaitu 0. Pilihan
 * "0" memang tersedia di lembar aslinya.
 */
export const kraepelinGridAnswerSchema = z.union([
  z.object({ angka: z.number().int().min(0).max(9) }).strict(),
  z.object({ pindah: z.literal(true) }).strict(),
]);

/**
 * Jawaban CFIT satu soal: satu huruf pilihan, atau `null`.
 *
 * `null` berarti kandidat membatalkan pilihannya — tetap disimpan, seperti PAPI,
 * supaya pembatalan ikut tercatat dan tidak menyisakan jawaban lama yang sudah
 * tidak dimaksudkan.
 *
 * Hurufnya tidak dibatasi sampai "F" di sini walaupun lembar sekarang paling
 * banyak enam pilihan: yang benar-benar menjaga adalah route-nya, yang
 * mencocokkan huruf ini ke pilihan yang MEMANG ADA pada soal itu. Membatasi di
 * dua tempat dengan angka yang berbeda hanya menambah satu tempat lagi yang bisa
 * menyimpang.
 */
/**
 * Jawaban satu soal CFIT.
 *
 * Bentuknya DUA, dan keduanya harus tetap diterima:
 *
 *   { pilihan: "B" }          satu huruf — bentuk sebelum 2 September 2026
 *   { pilihan: ["B", "D"] }   beberapa huruf — bagian yang meminta lebih dari satu
 *
 * Bentuk lamanya tidak dibuang karena `raw_responses` menyimpan apa yang dulu
 * dikirim: attempt yang dikerjakan sebelum tanggal itu harus tetap bisa dihitung
 * ulang persis sama.
 *
 * Berapa huruf yang WAJIB dipilih tidak diperiksa di sini — angkanya ada di
 * config bagian, dan jawaban yang belum genap tetap disimpan supaya isian
 * kandidat tidak hilang saat ia berpindah soal. Yang menilai lengkap-tidaknya
 * engine, dan yang kurang dihitung salah.
 */
const hurufCfit = z.string().regex(/^[A-Z]$/, 'Pilihan harus satu huruf');

export const cfitAnswerSchema = z.object({
  pilihan: z.union([hurufCfit, z.array(hurufCfit).max(8), z.null()]),
});

/**
 * Aturan password akun HRD. Angka & larangannya disamakan dengan
 * `npm run set-password` supaya syaratnya tidak berbeda antara terminal dan
 * layar — kalau berbeda, yang lebih longgar akan selalu jadi pintu masuknya.
 */
export const MIN_PASSWORD_LENGTH = 12;

export const passwordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Password minimal ${MIN_PASSWORD_LENGTH} karakter`)
  .max(200)
  .refine((v) => !/^changeme/i.test(v), 'Jangan pakai password bawaan');

export const newHrdUserSchema = z.object({
  name: z.string().min(3, 'Nama minimal 3 karakter').max(120),
  email: z.string().max(254).email('Email tidak valid'),
  role: z.enum(['ADMIN', 'HRD']),
  password: passwordSchema,
});

export const changeOwnPasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Password sekarang wajib diisi').max(200),
  newPassword: passwordSchema,
});

export const answerPayloadSchema = z.object({
  testItemId: z.string().min(1).max(100),
  /** Bentuknya tergantung jenis test; divalidasi lagi per jenis di route. */
  answer: z.unknown(),
  timeSpentMs: z.number().int().nonnegative().max(3_600_000).optional(),
});
