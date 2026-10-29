/**
 * Klien Prisma yang MENGULANG kueri saat sambungan gagal DIBUKA — khusus
 * proses staging (seed, uji alur, dan server uji lewat `--require`).
 * Server produksi tidak pernah memuat berkas ini.
 *
 * Kenapa ada: dari laptop HRD, pooler Supabase kerap tidak menyelesaikan
 * sambungan baru (diukur 21 Oktober 2026: TCP & TLS lancar, tapi ±4 dari 10
 * sambungan menggantung sampai batas waktu, di wifi kantor maupun hotspot).
 * Uji alur membuka ratusan sambungan, jadi satu yang macet menggagalkan
 * skenario yang aplikasinya benar.
 *
 * Yang DIULANG hanya kegagalan yang pasti terjadi SEBELUM kueri sampai ke
 * database — P1001 (tidak terjangkau), P2024 (antre sambungan habis waktu),
 * dan galat inisialisasi. Di situ kuerinya belum dijalankan, jadi penulisan
 * pun aman diulang. Putusnya sambungan DI TENGAH kueri (mis. P1017) TIDAK
 * diulang: kuerinya bisa saja sudah tertulis, dan mengulangnya menulis dua kali.
 *
 * Dipasang ke `globalThis.prisma` — `src/lib/prisma.ts` memakai yang ada di
 * sana lebih dulu, jadi seluruh kode aplikasi di proses ini ikut memakainya
 * tanpa satu baris pun diubah.
 */
const { PrismaClient, Prisma } = require('@prisma/client');

const KODE_ULANG = new Set(['P1001', 'P2024']);
const COBA = 6;

function bisaDiulang(e) {
  if (!e) return false;
  if (e instanceof Prisma.PrismaClientInitializationError) return true;
  if (e instanceof Prisma.PrismaClientKnownRequestError && KODE_ULANG.has(e.code)) return true;
  return /Can't reach database server|Timed out fetching a new connection/i.test(String(e.message || ''));
}

async function denganUlang(jalan, nama) {
  for (let i = 1; ; i++) {
    try {
      return await jalan();
    } catch (e) {
      if (i >= COBA || !bisaDiulang(e)) throw e;
      if (process.env.UJI_LOG_ULANG) console.warn(`[prisma-ulang] ${nama}: percobaan ${i} gagal, ulang`);
      await new Promise((r) => setTimeout(r, 400 * i));
    }
  }
}

/** Membungkus satu klien Prisma dengan pengulang sambungan. */
function pasangUlang(dasar) {
  // Kueri mentah diulang lewat ekstensi `query`, BUKAN dengan menimpa
  // `$queryRaw` di tingkat klien (BUG-034, 29 Oktober 2026). Penimpaan di
  // tingkat klien ikut diwarisi klien transaksi lalu memanggil `dasar`, yang
  // menjalankan kuerinya di sambungan LAIN, di luar transaksi. Akibatnya setiap
  // `tx.$queryRaw` ... FOR UPDATE di server staging langsung melepas kuncinya,
  // dan penjaga balapan aplikasi tidak bekerja di sana (produksi tidak memuat
  // berkas ini). `query(args)` selalu berjalan dalam konteks pemanggilnya.
  const ulangMentah = (operation) => ({ args, query }) => denganUlang(() => query(args), operation);
  return dasar.$extends({
    name: 'ulang-sambungan',
    query: {
      $allModels: {
        $allOperations({ model, operation, args, query }) {
          return denganUlang(() => query(args), `${model}.${operation}`);
        },
      },
      $queryRaw: ulangMentah('$queryRaw'),
      $executeRaw: ulangMentah('$executeRaw'),
      $queryRawUnsafe: ulangMentah('$queryRawUnsafe'),
      $executeRawUnsafe: ulangMentah('$executeRawUnsafe'),
    },
  });
}

if (!globalThis.prisma) {
  globalThis.prisma = pasangUlang(new PrismaClient({ log: ['error'] }));
  // Dicatat untuk `_staging-env.ts` (24 Oktober 2026): klien ini dibuat SAAT
  // berkas ini di-`require`, dengan env apa pun yang sedang berlaku. Kalau itu
  // terjadi SEBELUM `.env.staging` dimuat (mis. NODE_OPTIONS=--require di shell),
  // klien ini menunjuk `.env` = PRODUKSI. `_staging-env` membandingkan alamat ini
  // dengan DATABASE_URL staging dan berhenti kalau berbeda.
  globalThis.__prismaDibuatDenganUrl = process.env.DATABASE_URL ?? null;
}

module.exports = { bisaDiulang, pasangUlang };
