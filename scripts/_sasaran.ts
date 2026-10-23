import { existsSync, readFileSync } from 'node:fs';
import { bacaBerkasEnv } from './_baca-env';
import { tolakTulisProduksi } from '../src/lib/lingkungan';

/**
 * Pengaman skrip yang MENULIS ke database (23 Oktober 2026) — dipanggil
 * sebelum kueri pertama. Aturannya `tolakTulisProduksi()` (`cek:lingkungan`):
 *
 *   - bawaan: produksi hanya dengan `--produksi` (importer, `tes:aktif`,
 *     `cfit:jumlah-jawaban`, `sisakan:kandidat`, `rapikan:tanggal`);
 *   - `produksiDilarang`: produksi DITOLAK walau `--produksi` disebut
 *     (`reset:kandidat`, `reset:jenis-form`). `reset:data` & `reset:lamaran`
 *     sudah lebih ketat lagi: memuat `.env.staging` lewat `_staging-env`.
 *
 * `menulis: false` = pemanggilan yang hanya membaca (mis. daftar tes tanpa
 * `--kode`) — dibiarkan, kecuali skrip yang produksinya dilarang sama sekali.
 *
 * Prisma memuat `.env` sendiri saat dibuat, jadi `DATABASE_URL` mungkin belum
 * ada di `process.env` di titik ini. Berkasnya dibaca dengan aturan yang sama
 * (kunci dari shell / skrip staging MENANG), supaya yang diperiksa memang
 * database yang akan disambung. `--produksi` dibuang dari argv sesudah dibaca:
 * sebagian skrip membaca argumen pertama sebagai jalur berkas.
 */
export function pastikanSasaran(opsi: { menulis: boolean; produksiDilarang?: boolean }): void {
  if (existsSync('.env')) {
    for (const [k, v] of Object.entries(bacaBerkasEnv(readFileSync('.env', 'utf8')))) {
      if (process.env[k] === undefined) process.env[k] = v;
    }
  }
  if (opsi.menulis || opsi.produksiDilarang) {
    const pesan = tolakTulisProduksi(process.env, process.argv.slice(2), { produksiDilarang: opsi.produksiDilarang });
    if (pesan) {
      console.error(`\n${pesan}\n`);
      process.exit(2);
    }
  }
  const i = process.argv.indexOf('--produksi');
  if (i >= 0) process.argv.splice(i, 1);
}
