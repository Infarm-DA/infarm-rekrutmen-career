import './_sasaran-db';
import { KODE_TAFSIR, type KodeTafsir } from '../src/lib/tafsir';
import { prisma } from '../src/lib/prisma';
import { jalankanImportTafsir } from './tafsir-cli';

/**
 * Import kalimat tafsir & aturan profil DISC dari berkas di prisma/data/ —
 * sebagai VERSI BARU (1 November 2026).
 *
 *   npm run import:tafsir -- --kode PAPI --alasan "…"            (staging / lokal)
 *   npm run import:tafsir -- --kode PAPI --alasan "…" --produksi (produksi — setelah disetujui)
 *   npm run import:tafsir -- --kode SEMUA --periksa
 *
 * Kode: PAPI · DISC · BELBIN · KRAEPELIN · CFIT · SEMUA. Rincian bendera di
 * `prisma/tafsir-cli.ts`.
 */
async function main() {
  const args = process.argv.slice(2);
  const i = args.indexOf('--kode');
  const kode = (i >= 0 ? (args[i + 1] ?? '') : '').toUpperCase();
  const daftar: KodeTafsir[] =
    kode === 'SEMUA' ? [...KODE_TAFSIR] : (KODE_TAFSIR as readonly string[]).includes(kode) ? [kode as KodeTafsir] : [];
  if (daftar.length === 0) {
    throw new Error(`Sebut --kode: ${KODE_TAFSIR.join(' · ')} · SEMUA`);
  }
  try {
    for (const k of daftar) await jalankanImportTafsir(k, args);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
