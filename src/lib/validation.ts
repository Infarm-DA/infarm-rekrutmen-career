import { z } from 'zod';
import { PESAN_TAHUN_LAHIR, tanggalLahirSah } from './profil-kandidat';

/**
 * Pesan batas untuk skema JAWABAN tes. Isinya dikirim runner, bukan diketik
 * orang, jadi yang melewati batas hampir pasti halaman yang basi. Tanpa pesan,
 * zod menulis bahasa Inggris ("String must contain at most …").
 */
const PESAN_JAWABAN = 'Jawaban tidak terbaca. Muat ulang halaman, lalu jawab lagi.';

export const candidateProfileSchema = z.object({
  fullName: z.string().min(3, 'Nama minimal 3 huruf.').max(120, 'Nama terlalu panjang (maksimal 120 huruf).'),
  email: z.string().max(254, 'Alamat email terlalu panjang.').email('Periksa lagi email Anda.'),
  phone: z.string().min(8, 'Nomor HP terlalu pendek.').max(25, 'Nomor HP terlalu panjang.'),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Periksa tanggal lahir.')
    // V1 (20 November 2026): umur 15–70 tahun; di luar itu hampir pasti salah ketik tahun.
    .refine((v) => tanggalLahirSah(v, new Date()), PESAN_TAHUN_LAHIR),
  gender: z.enum(['MALE', 'FEMALE']),
  address: z.string().max(400, 'Alamat terlalu panjang (maksimal 400 huruf).').optional().or(z.literal('')),
  /**
   * KUNCI pilihan ("S1", "LAINNYA", …), bukan teks bebas seperti sebelumnya.
   * Yang memeriksa isinya `periksaPendidikan()` — aturannya bergantung pada isi
   * kolom di sebelahnya, dan itu bukan hal yang bisa dinyatakan sebagai enum di
   * sini tanpa menuliskan daftarnya dua kali.
   */
  lastEducation: z.string().max(20, 'Pilih pendidikan terakhir dari daftar.').optional().or(z.literal('')),
  /** Keterangan kalau pilihannya "Lainnya". Diabaikan untuk pilihan lain. */
  lastEducationLainnya: z.string().max(100, 'Keterangan pendidikan terlalu panjang (maksimal 100 huruf).').optional().or(z.literal('')),
  major: z.string().max(120, 'Jurusan terlalu panjang (maksimal 120 huruf).').optional().or(z.literal('')),
  positionApplied: z.string().max(120, 'Posisi terlalu panjang (maksimal 120 huruf).').optional().or(z.literal('')),
});

export type CandidateProfileInput = z.infer<typeof candidateProfileSchema>;

/** Jawaban DISC per blok. Most/Least wajib berbeda. */
export const discAnswerSchema = z
  .object({
    most: z.string().min(1).max(4, PESAN_JAWABAN).nullable(),
    least: z.string().min(1).max(4, PESAN_JAWABAN).nullable(),
  })
  .refine((v) => !v.most || !v.least || v.most !== v.least, {
    message: 'Most dan Least tidak boleh statement yang sama',
  });

/**
 * Jawaban Belbin per soal: pembagian poin ke pilihan.
 * Total 10 divalidasi terpisah di route, karena kandidat boleh menyimpan
 * pembagian yang belum genap selagi masih mengerjakan.
 */
/**
 * Paling banyak pilihan dalam SATU soal Belbin: 9 — satu pernyataan per peran
 * (`PERAN_BELBIN` di tafsir.ts, 9 kode), dan `prisma/data/belbin-items.csv`
 * memang 7 soal × 9 pilihan (A–I).
 *
 * Diperiksa SEBELUM isi tiap kunci dibaca (1 Desember 2026, tambal
 * pilah-advisory GHSA-mrhx-c7xc-m3w5): zod@3 menumpuk satu galat per kunci yang
 * salah, jadi objek ribuan kunci bisa menghabiskan memori. Kunci yang bukan
 * pilihan soal itu tetap ditolak route seperti sebelumnya.
 */
export const BELBIN_PILIHAN_PER_SOAL = 9;

export const belbinAnswerSchema = z.object({
  allocations: z
    .unknown()
    .refine(
      (v) =>
        typeof v === 'object' && v !== null && !Array.isArray(v) && Object.keys(v).length <= BELBIN_PILIHAN_PER_SOAL,
      `Jawaban tidak terbaca: paling banyak ${BELBIN_PILIHAN_PER_SOAL} pilihan per soal. Muat ulang halaman, lalu jawab lagi.`,
    )
    .pipe(z.record(z.string().min(1).max(4, PESAN_JAWABAN), z.number().int().min(0).max(10, PESAN_JAWABAN))),
});

export const BELBIN_POINTS_PER_ITEM = 10;

/**
 * Jawaban PAPI Kostick per soal: satu pilihan dari dua pernyataan.
 * `null` berarti kandidat membatalkan pilihannya — tetap disimpan supaya
 * pembatalan ikut tercatat, bukan menyisakan jawaban lama yang salah.
 */
export const papiAnswerSchema = z.object({
  choice: z.string().min(1).max(4, PESAN_JAWABAN).nullable(),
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
  jawaban: z.array(z.number().int().min(0).max(9, PESAN_JAWABAN)).max(500, PESAN_JAWABAN),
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
  z.object({ angka: z.number().int().min(0).max(9, PESAN_JAWABAN) }).strict(),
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
  pilihan: z.union([hurufCfit, z.array(hurufCfit).max(8, PESAN_JAWABAN), z.null()]),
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
  .max(200, 'Password terlalu panjang (maksimal 200 huruf).')
  .refine((v) => !/^changeme/i.test(v), 'Password tidak boleh diawali changeme.');

export const newHrdUserSchema = z.object({
  name: z.string().min(3, 'Nama minimal 3 huruf.').max(120, 'Nama terlalu panjang (maksimal 120 huruf).'),
  email: z.string().max(254, 'Alamat email terlalu panjang.').email('Email tidak valid'),
  role: z.enum(['ADMIN', 'HRD']),
  password: passwordSchema,
});

export const changeOwnPasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Password sekarang wajib diisi').max(200, 'Password terlalu panjang (maksimal 200 huruf).'),
  newPassword: passwordSchema,
});

export const answerPayloadSchema = z.object({
  testItemId: z.string().min(1).max(100, PESAN_JAWABAN),
  /** Bentuknya tergantung jenis test; divalidasi lagi per jenis di route. */
  answer: z.unknown(),
  timeSpentMs: z.number().int().nonnegative().max(3_600_000, PESAN_JAWABAN).optional(),
  /** Tiket dari jawaban 503 sebelumnya (`tiket-jawaban.ts`) — hanya sah untuk isi yang sama. */
  tiket: z.string().max(200).optional(),
});
