import { existsSync, readFileSync } from 'node:fs';
import { bacaBerkasEnv } from '../scripts/_baca-env';
import { tolakTulisProduksi } from '../src/lib/lingkungan';

/**
 * Pengaman importer & seed (23 Oktober 2026) — WAJIB jadi impor PERTAMA.
 *
 * Prisma memuat `.env` sendiri saat menyambung, jadi di titik ini
 * `DATABASE_URL` mungkin belum ada di `process.env`. Berkasnya dibaca dengan
 * aturan yang sama (kunci yang sudah diisi shell / `seed:staging` MENANG),
 * supaya yang diperiksa adalah database yang benar-benar akan disambung.
 *
 * `--produksi` dibuang dari argv sesudah dibaca: sebagian importer membaca
 * argumen pertama sebagai jalur berkas (`import:disc-items`).
 */
if (existsSync('.env')) {
  for (const [k, v] of Object.entries(bacaBerkasEnv(readFileSync('.env', 'utf8')))) {
    if (process.env[k] === undefined) process.env[k] = v;
  }
}
const pesan = tolakTulisProduksi(process.env, process.argv.slice(2));
if (pesan) {
  console.error(`\n${pesan}\n`);
  process.exit(2);
}
const i = process.argv.indexOf('--produksi');
if (i >= 0) process.argv.splice(i, 1);
