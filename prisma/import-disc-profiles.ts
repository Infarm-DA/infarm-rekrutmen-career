import './_sasaran-db';
import { prisma } from '../src/lib/prisma';
import { jalankanImportTafsir } from './tafsir-cli';

/**
 * Import 40 aturan penentuan No Profil DISC dan isi rujukan tiap profil.
 *
 *   npm run import:disc-profiles -- --alasan "…"
 *   npm run import:disc-profiles -- --periksa
 *
 * Sumber: prisma/data/disc-profile-rules.json + prisma/data/disc-profiles.txt.
 *
 * Sejak 1 November 2026 keduanya masuk sebagai VERSI TAFSIR DISC
 * (`tafsir_versi`), lewat pembaca & penyimpan yang sama dengan layar
 * Psikotes → Norma & tafsir — tidak lagi menimpa `profile_rules` dan
 * `profile_references`. Sama dengan `npm run import:tafsir -- --kode DISC`.
 */
jalankanImportTafsir('DISC', process.argv.slice(2))
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
