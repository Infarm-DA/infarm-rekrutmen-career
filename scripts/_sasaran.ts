import { existsSync, readFileSync, readSync, writeSync } from 'node:fs';
import { bacaBerkasEnv } from './_baca-env';
import { perluKetikRef, refKetikanCocok, tolakTulisProduksi } from '../src/lib/lingkungan';

/** Satu baris dari terminal, sinkron (pengaman dipanggil sebelum kode lain jalan). */
function bacaBarisTerminal(tanya: string): string | null {
  if (!process.stdin.isTTY) return null;
  writeSync(2, tanya);
  const buf = Buffer.alloc(256);
  let teks = '';
  try {
    for (;;) {
      const n = readSync(0, buf, 0, buf.length, null);
      if (n <= 0) break;
      teks += buf.toString('utf8', 0, n);
      if (teks.includes('\n')) break;
    }
  } catch {
    return null;
  }
  return teks.split(/\r?\n/)[0];
}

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
export function pastikanSasaran(opsi: { menulis: boolean; produksiDilarang?: boolean; dukungPeriksa?: boolean }): void {
  if (existsSync('.env')) {
    for (const [k, v] of Object.entries(bacaBerkasEnv(readFileSync('.env', 'utf8')))) {
      if (process.env[k] === undefined) process.env[k] = v;
    }
  }
  if (opsi.menulis || opsi.produksiDilarang) {
    const argv = process.argv.slice(2);
    const pesan = tolakTulisProduksi(process.env, argv, {
      produksiDilarang: opsi.produksiDilarang,
      dukungPeriksa: opsi.dukungPeriksa,
    });
    if (pesan) {
      console.error(`\n${pesan}\n`);
      process.exit(2);
    }
    // `--produksi` polos: ref proyek diketik dulu. Tanpa terminal interaktif
    // (dijalankan program lain) ditolak — pakai --produksi=<ref>.
    if (!(opsi.dukungPeriksa && argv.includes('--periksa')) && perluKetikRef(process.env, argv)) {
      const ketik = bacaBarisTerminal('\nIni PRODUKSI. Ketik ref proyek produksi untuk melanjutkan: ');
      if (ketik === null) {
        console.error('\nTidak ada terminal interaktif untuk mengetik ref — ulangi dengan --produksi=<ref>. Tidak dijalankan.\n');
        process.exit(2);
      }
      if (!refKetikanCocok(ketik)) {
        console.error('\nRef tidak cocok. Tidak dijalankan.\n');
        process.exit(2);
      }
    }
  }
  for (let i = process.argv.length - 1; i >= 2; i--) {
    if (process.argv[i] === '--produksi' || process.argv[i].startsWith('--produksi=')) process.argv.splice(i, 1);
  }
}
