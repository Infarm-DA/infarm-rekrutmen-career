// Pengaman produksi (Optimasi Paket 1, 24 Oktober 2026): skrip ini MENULIS ke
// database (membuat sesi tes). Ke produksi hanya dengan ref yang diketik /
// --produksi=<ref>, sama dengan skrip penulis lain.
import { pastikanSasaran } from './_sasaran';
pastikanSasaran({ menulis: true });
import { createTestSession } from '../src/lib/sessions';
import { prisma } from '../src/lib/prisma';

/**
 * Membuat link test untuk satu kandidat dari terminal.
 *
 *   npm run link
 *   npm run link -- --email kandidat@email.com --tests DISC --days 7
 *
 * Dipakai untuk uji coba dan sebagai jalan pintas sebelum tombol "Buat link"
 * tersedia di dashboard HRD. Link (bagian tanda tangannya) hanya muncul sekali
 * di sini dan tidak tersimpan sebagai teks biasa di database.
 */

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

async function main() {
  const testCodes = (arg('tests') ?? 'DISC').split(',').map((c) => c.trim().toUpperCase());
  const email = arg('email');
  const days = Number(arg('days') ?? 7);

  const { session, link, expiresAt } = await createTestSession({
    testCodes,
    invitedEmail: email,
    validForDays: days,
  });

  console.log('\nLink kandidat berhasil dibuat.\n');
  console.log(`  ${link}\n`);
  console.log(`  Test        : ${testCodes.join(', ')}`);
  console.log(`  Untuk       : ${email ?? '(belum ditentukan)'}`);
  console.log(`  Berlaku s/d : ${expiresAt.toLocaleString('id-ID')}`);
  console.log(`  ID sesi     : ${session.id}\n`);
  console.log('Buka link itu di browser untuk mencoba sebagai kandidat.');
  console.log('Simpan sekarang — link yang sama tidak bisa ditampilkan ulang.\n');
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
