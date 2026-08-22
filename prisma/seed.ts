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

  /**
   * Kraepelin bentuk KOTAK — inilah yang dipakai Infarm.
   *
   * Kodenya sendiri, bukan versi baru dari KRAEPELIN, karena `code` di
   * TestDefinition UNIK sendiri (bukan cuma pasangan code+version). Satu kode
   * hanya boleh punya satu baris, jadi dua bentuk = dua kode. Perhatikan bahwa
   * `@@unique([code, version])` yang juga ada di skema itu menyesatkan: ia
   * seolah mengizinkan beberapa versi per kode, padahal tidak.
   *
   * `name` sengaja sama-sama "Tes Kraepelin": itu yang dilihat HRD di daftar
   * pembuatan link, dan bagi mereka memang cuma ada satu Tes Kraepelin. Yang
   * membedakan kedua baris ini urusan dalam, bukan urusan HRD.
   *
   * Bentuk kolom (KRAEPELIN) sengaja ditinggalkan, tidak dihapus: hasil lama
   * tetap harus bisa dibuka. Ia dimatikan supaya tidak muncul berdampingan
   * dengan nama yang sama:
   *   npm run tes:aktif -- --kode KRAEPELIN --matikan
   */
  const kraepelinKotak = await prisma.testDefinition.upsert({
    where: { code_version: { code: 'KRAEPELIN_KOTAK', version: 1 } },
    update: {},
    create: {
      code: 'KRAEPELIN_KOTAK',
      name: 'Tes Kraepelin',
      type: TestType.KRAEPELIN,
      version: 1,
      /**
       * Belum aktif saat dibuat karena bank soalnya masih kosong — seed hanya
       * membuat definisinya, `npm run import:kraepelin-grid` yang mengisi
       * soalnya. Nyalakan setelah importer jalan:
       *   npm run tes:aktif -- --kode KRAEPELIN_KOTAK
       */
      isActive: false,
      /**
       * BATAS LUAR yang dipegang server, bukan lamanya test.
       *
       * Lamanya test 8 menit (`config.durasiTesDetik`) dan yang menghentikannya
       * adalah runner-nya sendiri. Batas server dibuat lebih longgar supaya
       * kandidat yang mulai terlambat beberapa detik, atau yang jaringannya
       * tersendat di ujung, tidak kehilangan kiriman terakhirnya — dan itu tidak
       * bisa diulang.
       */
      durationSeconds: 11 * 60,
      scoringMethod: ScoringMethod.KRAEPELIN_GRID_ACCURACY,
      formulaVersion: 'v1',
      instructions:
        'Pada setiap soal Anda akan melihat satu kotak berisi angka. Di dalamnya ada ' +
        'angka bergaris BAWAH, angka bergaris ATAS, dan angka tanpa garis.\n\n' +
        'Perhatikan dengan teliti: jumlahkan DUA angka yang bergaris BAWAH. Setiap soal ' +
        'selalu punya tepat dua angka bergaris bawah. Angka bergaris atas hanya pengecoh ' +
        'dan tidak ikut dijumlahkan.\n\n' +
        'Jawabannya adalah angka TERAKHIR dari hasil penjumlahan. Kalau hasilnya satu ' +
        'angka, itulah jawabannya — 3 + 4 = 7, jawab 7. Kalau hasilnya lebih dari satu ' +
        'angka, ambil angka terakhirnya — 9 + 5 = 14, jawab 4.\n\n' +
        'Kerjakan berurutan, secepat dan seteliti mungkin. Jawaban yang sudah dipilih ' +
        'tidak bisa diubah dan Anda tidak bisa kembali ke soal sebelumnya.\n\n' +
        'Setiap 15 detik akan muncul tulisan "PINDAH". Soal yang sedang terbuka saat itu ' +
        'dilewati dengan sendirinya dan Anda langsung dibawa ke soal berikutnya. Itu ' +
        'normal, bukan kesalahan Anda, dan soal yang dilewati tidak dihitung salah.\n\n' +
        'Tes berlangsung 8 menit dan berhenti sendiri. Soalnya memang lebih banyak daripada ' +
        'yang bisa diselesaikan siapa pun, jadi jangan cemas kalau belum sampai soal terakhir.',
      config: {
        scoreSets: ['MAIN'],
        /** Bentuknya, dibaca halaman kandidat & hasil untuk memilih tampilan. */
        bentuk: 'KOTAK',
        /**
         * Jarak antar perpindahan bagian, detik. Ditetapkan HRD, 18 Agustus 2026,
         * menyalin form yang selama ini dipakai.
         */
        tempoDetik: 15,
        /**
         * Lama tes menurut rancangannya. 8 menit / 15 detik = 32 bagian, 31 batas
         * — dan 31 itulah jumlah soal yang hangus jadi penanda. Bersama 130 soal,
         * angka itu menyisakan 99 jawaban, yang jadi puncak skala Kecepatan pada
         * tabel norma.
         *
         * Ketiga angka ini (durasi, tempo, jumlah soal) saling mengikat. Mengubah
         * satu tanpa memperbarui tabel normanya membuat skor Kecepatan salah tanpa
         * memunculkan error apa pun.
         */
        durasiTesDetik: 8 * 60,
        // jumlahSoal, barisKotak & kolomKotak diisi importer dari berkas datanya.
      },
    },
  });
  console.log(
    `Definisi test siap: ${kraepelinKotak.code} v${kraepelinKotak.version} bentuk kotak (soal masih kosong)`,
  );

  /**
   * CFIT — 50 soal gambar, keluarannya satu angka IQ.
   *
   * Soalnya berupa gambar dan gambarnya TIDAK di `public/`: ia dilayani lewat
   * route yang memeriksa token kandidat. Alasannya panjang dan ada di
   * `src/lib/cfit-gambar.ts`; ringkasnya, `public/` terbit ke internet tanpa
   * login, dan bank soal yang terbuka membuat seluruh hasil tesnya tidak ada
   * artinya.
   */
  const cfit = await prisma.testDefinition.upsert({
    where: { code_version: { code: 'CFIT', version: 1 } },
    update: {},
    create: {
      code: 'CFIT',
      name: 'Tes CFIT',
      type: TestType.CFIT,
      version: 1,
      /**
       * Belum aktif karena bank soalnya masih kosong — seed hanya membuat
       * definisinya, `npm run import:cfit` yang mengisi soal, kunci, dan lamanya
       * tiap bagian. Nyalakan setelah importer jalan:
       *   npm run tes:aktif -- --kode CFIT
       */
      isActive: false,
      /**
       * BATAS LUAR yang dipegang server, dan di CFIT ia JAUH lebih longgar
       * daripada lamanya mengerjakan.
       *
       * Waktu mengerjakan seluruhnya 12,5 menit — jumlah keempat bagiannya
       * (3 + 4 + 3 + 2,5). Angka itu ada di `prisma/data/cfit-bagian.csv`, bukan
       * di sini, karena lamanya bagian ikut menentukan hasil.
       *
       * Yang membuat batas luar ini perlu selonggar 45 menit: di antara bagian
       * ada layar instruksi berisi VIDEO, dan menontonnya tidak dihitung waktu.
       * Empat video beserta jeda menyiapkan diri bisa memakan belasan menit, dan
       * kandidat yang koneksinya lambat memerlukan lebih banyak lagi. Kalau batas
       * ini terlampaui, attempt-nya ditutup server di tengah tes — dan itu tidak
       * bisa diulang.
       *
       * Batas ini juga satu-satunya yang membatasi berapa lama kandidat boleh
       * berhenti di layar instruksi. Pada tes yang diawasi, yang mengaturnya
       * pengawas; di sini tidak ada pengawas, jadi 45 menit itulah pagarnya.
       * Kalau videonya nanti ternyata panjang, angka ini yang harus dinaikkan —
       * BUKAN lamanya bagian.
       *
       * Importer memperingatkan kalau angka ini sampai lebih kecil daripada
       * jumlah lamanya bagian.
       */
      durationSeconds: 45 * 60,
      scoringMethod: ScoringMethod.CFIT_IQ,
      formulaVersion: 'v1',
      instructions:
        'Tes ini berisi 50 soal GAMBAR, dibagi EMPAT BAGIAN. Tiap bagian berisi jenis soal ' +
        'yang berbeda.\n\n' +
        'SEBELUM SETIAP BAGIAN ada layar instruksi beserta videonya. Selama Anda di layar itu ' +
        'TIDAK ADA WAKTU YANG BERJALAN — tonton sampai selesai, tidak perlu tergesa. Waktu ' +
        'bagian baru mulai berjalan setelah Anda menekan tombol "Mulai bagian ini".\n\n' +
        'SETIAP BAGIAN PUNYA WAKTUNYA SENDIRI:\n' +
        '  Bagian 1 — 3 menit\n' +
        '  Bagian 2 — 4 menit\n' +
        '  Bagian 3 — 3 menit\n' +
        '  Bagian 4 — 2,5 menit\n\n' +
        'Begitu waktu satu bagian habis, bagian itu TIDAK BISA dibuka lagi, dan Anda dibawa ke ' +
        'layar instruksi bagian berikutnya. Karena itu jangan menyimpan soal untuk dikerjakan ' +
        'nanti — kerjakan selagi bagiannya masih berjalan.\n\n' +
        'Di dalam bagian yang sedang berjalan, Anda bebas maju, kembali, dan mengubah jawaban ' +
        'sebanyak yang Anda mau.\n\n' +
        'Setiap soal punya beberapa pilihan yang ditandai huruf a, b, c, dan seterusnya, ' +
        'sesuai yang tergambar. Pilih SATU dengan menekan hurufnya. Jumlah pilihannya tidak ' +
        'selalu sama — ikuti yang tergambar pada soal itu.\n\n' +
        'Perhatikan: gambar tiap bagian menomori soalnya sendiri dari 1, jadi angka pada ' +
        'gambar bisa berbeda dari nomor soal di layar. Itu normal — yang dipakai adalah nomor ' +
        'di layar.\n\n' +
        'Jawaban yang salah TIDAK mengurangi nilai. Jadi soal yang tidak Anda ketahui ' +
        'sebaiknya tetap dijawab daripada dibiarkan kosong.\n\n' +
        'Tidak ada tombol kirim: tes berhenti sendiri setelah bagian terakhir habis.',
      config: {
        scoreSets: ['MAIN'],
        // jumlahSoal, durasiTesDetik, dan daftar bagian (label + lamanya) diisi
        // importer dari prisma/data/cfit-kunci.csv & cfit-bagian.csv.
      },
    },
  });
  console.log(`Definisi test siap: ${cfit.code} v${cfit.version} (soal masih kosong)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
