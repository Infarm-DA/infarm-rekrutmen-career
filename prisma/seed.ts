import { PrismaClient, ScoringMethod, TestType, UserRole } from '@prisma/client';
import { hash } from 'bcryptjs';

const prisma = new PrismaClient();

/**
 * Seed minimum: satu akun admin + definisi test DISC (tanpa item bank).
 *
 * Item bank dan tabel norma DIISI TERPISAH lewat seed khusus setelah jumlah
 * blok, sumber statement, dan norma dikonfirmasi. Definisi di sini sengaja
 * belum punya soal supaya tidak ada angka/asumsi yang menyelinap ke produksi.
 */
async function main() {
  const email = (process.env.SEED_ADMIN_EMAIL ?? 'admin@infarm.co.id').toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMe123!';

  const admin = await prisma.hrdUser.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: process.env.SEED_ADMIN_NAME ?? 'Admin Infarm',
      passwordHash: await hash(password, 12),
      role: UserRole.ADMIN,
    },
  });
  console.log(`Admin siap: ${admin.email}`);

  const disc = await prisma.testDefinition.upsert({
    where: { code_version: { code: 'DISC', version: 1 } },
    update: {},
    create: {
      code: 'DISC',
      name: 'Tes DISC',
      type: TestType.DISC,
      version: 1,
      // TODO: sesuaikan setelah jumlah blok dikonfirmasi.
      durationSeconds: 15 * 60,
      scoringMethod: ScoringMethod.DISC_FORCED_CHOICE,
      formulaVersion: 'v1',
      instructions:
        'Pada setiap blok terdapat 4 pernyataan. Pilih satu pernyataan yang PALING ' +
        'menggambarkan diri Anda dan satu yang KURANG menggambarkan diri Anda. ' +
        'Tidak ada jawaban benar atau salah — jawab sesuai kondisi Anda sebenarnya.',
      config: {
        dimensions: ['D', 'I', 'S', 'C'],
        scoreSets: ['GRAPH_I', 'GRAPH_II', 'GRAPH_III'],
        requireMostAndLeast: true,
      },
    },
  });
  console.log(`Definisi test siap: ${disc.code} v${disc.version} (item bank masih kosong)`);

  const belbin = await prisma.testDefinition.upsert({
    where: { code_version: { code: 'BELBIN', version: 1 } },
    update: {},
    create: {
      code: 'BELBIN',
      name: 'Tes Belbin Team Roles',
      type: TestType.BELBIN,
      version: 1,
      // TODO: konfirmasi durasi ke HRD. 15 menit untuk 7 soal.
      durationSeconds: 15 * 60,
      scoringMethod: ScoringMethod.BELBIN_POINT_ALLOCATION,
      formulaVersion: 'v1',
      instructions:
        'Setiap soal berisi 9 pernyataan. Bagikan 10 poin di antara pernyataan yang ' +
        'paling menggambarkan diri Anda. Anda boleh memberikan 10 poin pada satu ' +
        'pernyataan saja, atau memecahnya ke beberapa pernyataan — asalkan jumlahnya ' +
        'tepat 10 pada setiap soal. Tidak ada jawaban benar atau salah.',
      config: {
        // Urutan ini yang dipakai engine dan tampilan hasil.
        dimensions: ['IM', 'CO', 'SH', 'PL', 'RI', 'ME', 'TW', 'CF', 'SP'],
        scoreSets: ['MAIN'],
        pointsPerItem: 10,
        topRoles: 3,
      },
    },
  });
  console.log(`Definisi test siap: ${belbin.code} v${belbin.version} (item bank masih kosong)`);

  const papi = await prisma.testDefinition.upsert({
    where: { code_version: { code: 'PAPI', version: 1 } },
    update: {},
    create: {
      code: 'PAPI',
      name: 'Tes PAPI Kostick',
      type: TestType.PAPI_KOSTICK,
      version: 1,
      // TODO: konfirmasi durasi ke HRD. 25 menit untuk 90 soal pilihan pasangan.
      durationSeconds: 25 * 60,
      scoringMethod: ScoringMethod.PAPI_PAIRED_COMPARISON,
      formulaVersion: 'v1',
      instructions:
        'Setiap soal berisi dua pernyataan. Pilih SATU pernyataan yang paling ' +
        'menggambarkan diri Anda, meskipun keduanya terasa cocok atau keduanya terasa ' +
        'kurang cocok. Tidak ada jawaban benar atau salah — jawab spontan sesuai ' +
        'kondisi Anda sebenarnya.',
      config: {
        // Urutan ini yang dipakai engine dan tampilan hasil (dikelompokkan
        // Arah Kerja, Tipe Kerja, Aktivitas Kerja, Kepatuhan, Kepemimpinan,
        // Relasi Sosial, Temperamen).
        dimensions: [
          'A', 'N', 'G',
          'C', 'D', 'R',
          'T', 'V',
          'W', 'F',
          'L', 'P', 'I',
          'S', 'B', 'O', 'X',
          'E', 'K', 'Z',
        ],
        scoreSets: ['MAIN'],
        // Tiap faktor muncul tepat 9 kali di antara 180 pernyataan.
        maxPerDimension: 9,
        // Penjelasan kelompok diisi otomatis oleh `npm run import:papi`
        // dari prisma/data/papi-factors.txt.
        groups: [],
      },
    },
  });
  console.log(`Definisi test siap: ${papi.code} v${papi.version} (item bank masih kosong)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
