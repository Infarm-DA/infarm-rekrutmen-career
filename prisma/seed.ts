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

  /**
   * Kraepelin berbeda sendiri dari tiga di atas.
   *
   * `durationSeconds` di sini adalah **batas luar** yang dipegang server, bukan
   * lamanya test. Lamanya test ditentukan tempo per kolom dikali jumlah kolom
   * (50 x 15 detik = 12,5 menit), dan yang menghentikannya adalah runner-nya
   * sendiri. Batas server hanya menutup attempt yang ditinggalkan — kalau
   * disamakan persis, kandidat yang mulai terlambat beberapa detik akan
   * kehilangan kolom terakhirnya tanpa sebab yang bisa dijelaskan.
   *
   * `config` di sini sengaja minimal: jumlah kolom dan panjangnya diisi oleh
   * `npm run import:kraepelin` dari berkas datanya. Kalau dua-duanya ditulis di
   * dua tempat, suatu saat keduanya akan berbeda — dan yang lebih berbahaya,
   * tidak ada yang error, cuma skornya salah.
   */
  const kraepelin = await prisma.testDefinition.upsert({
    where: { code_version: { code: 'KRAEPELIN', version: 1 } },
    update: {},
    create: {
      code: 'KRAEPELIN',
      name: 'Tes Kraepelin',
      type: TestType.KRAEPELIN,
      version: 1,
      /**
       * BELUM AKTIF saat dibuat, walau halaman pengerjaannya sudah ada.
       *
       * Bukan karena modulnya belum siap, melainkan karena deret angkanya belum
       * masuk: seed hanya membuat definisinya, dan `npm run import:kraepelin`
       * yang mengisi kolomnya. Definisi aktif dengan bank soal kosong berarti
       * kandidat bisa dikirimi test yang tidak punya satu soal pun.
       *
       * `isActive: false` menutup dua pintu sekaligus, bukan cuma
       * menyembunyikan tombolnya: daftar pembuatan link menyaringnya, DAN
       * createTestSession() menolak kode test yang tidak aktif — jadi lewat API
       * langsung pun tidak bisa.
       *
       * Nyalakan setelah importer dijalankan:
       *   npm run tes:aktif -- --kode KRAEPELIN
       * Perintah itu menolak menyalakan test yang bank soalnya masih kosong.
       */
      isActive: false,
      durationSeconds: 18 * 60,
      scoringMethod: ScoringMethod.KRAEPELIN_SPEED_ACCURACY,
      formulaVersion: 'v1',
      instructions:
        'Anda akan melihat satu kolom angka. Jumlahkan setiap dua angka yang ' +
        'bersebelahan, lalu ketik SATUAN dari hasilnya — kalau hasilnya 12, ketik 2. ' +
        'Kerjakan secepat dan seteliti mungkin.\n\n' +
        'Setiap 15 detik kolom akan berpindah sendiri, di mana pun Anda berada. ' +
        'Anda tidak bisa kembali ke kolom sebelumnya dan tidak bisa memperbaiki ' +
        'jawaban yang sudah diketik. Kolom tidak perlu diselesaikan — memang ' +
        'dibuat lebih panjang daripada yang bisa dikerjakan siapa pun.\n\n' +
        'Test ini memakai tombol angka di keyboard, jadi kerjakan dari komputer ' +
        'atau laptop.',
      config: {
        /** Tempo perpindahan kolom, detik. Ditetapkan HRD, 14 Agustus 2026. */
        tempoDetik: 15,
        /**
         * Arah pengerjaan di dalam kolom, untuk TAMPILAN saja.
         * Deret angka di berkas data sudah tersimpan menurut urutan kerja, jadi
         * engine tidak perlu tahu arahnya.
         *
         * BELUM DIKONFIRMASI HRD — versi Indonesia umumnya dari bawah ke atas,
         * tapi harus disamakan dengan buku yang dipakai Infarm.
         */
        arah: 'BAWAH_KE_ATAS',
        /** Satu kolom latihan sebelum yang dinilai, seperti administrasi aslinya. */
        kolomLatihan: 1,
        scoreSets: ['MAIN'],
        // jumlahKolom & panjangKolom diisi importer dari berkas datanya.
      },
    },
  });
  console.log(
    `Definisi test siap: ${kraepelin.code} v${kraepelin.version} (deret angka masih kosong)`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
