/**
 * Klien Prisma PENCATAT KUERI — hanya untuk server ukur kecepatan (uji/kecepatan).
 * Dimuat lewat `NODE_OPTIONS=--require`; `src/lib/prisma.ts` memakai `globalThis.prisma`
 * yang sudah ada, jadi kode aplikasi tidak berubah. Server produksi tidak pernah memuatnya.
 *
 * Setiap kueri ditulis ke `KECEPATAN_LOG_KUERI` (JSONL): t = jam selesai (ms), d = lama (ms),
 * q = 400 huruf pertama teks SQL (parameter $1…, tanpa nilai).
 */
const fs = require('node:fs');
const { PrismaClient } = require(require.resolve('@prisma/client', { paths: [process.cwd()] }));

const BERKAS = process.env.KECEPATAN_LOG_KUERI;
if (!globalThis.prisma && BERKAS) {
  const p = new PrismaClient({ log: [{ emit: 'event', level: 'query' }, 'error'] });
  p.$on('query', (e) => {
    fs.appendFileSync(BERKAS, JSON.stringify({ t: Date.now(), d: e.duration, q: String(e.query).slice(0, 400) }) + '\n');
  });
  globalThis.prisma = p;
}
