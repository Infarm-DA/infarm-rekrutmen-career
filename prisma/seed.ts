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

  /**
   * PETUNJUK KETIGA TEST DI BAWAH IKUT DIPERBARUI, tidak cuma dibuat.
   *
   * `update: {}` yang dipakai sebelumnya berarti berkas ini hanya mengisi baris
   * yang belum ada: petunjuk yang disunting di sini tidak akan pernah sampai ke
   * database yang definisinya sudah terbentuk, dan **tidak ada error apa pun**
   * yang muncul — seed berjalan mulus, lalu kandidat tetap membaca teks lama.
   *
   * Aman ditimpa karena petunjuk tidak bisa disunting HRD di layar mana pun;
   * berkas ini satu-satunya sumbernya. Alasan yang sama sudah dipakai
   * KRAEPELIN_KOTAK di bawah. Yang TETAP tidak ikut ditimpa: `isActive`,
   * `durationSeconds`, dan `config` — ketiganya bisa diubah lewat perkakas lain
   * (`npm run tes:aktif`, importer), dan seed yang mengembalikannya diam-diam
   * akan mematikan test yang sedang dipakai.
   */

  /**
   * Ditetapkan HRD 7 September 2026. `**` menebalkan — dibaca
   * `src/lib/instruksi-format.ts`, bukan HTML.
   *
   * PALING & KURANG ditebalkan karena keduanyalah satu-satunya hal yang bisa
   * tertukar di layar ini: dua kolom bersebelahan, dan yang salah kolom
   * menghasilkan profil yang terbalik seluruhnya tanpa satu pun tanda.
   */
  const petunjukDisc =
    'Pada setiap blok terdapat 4 pernyataan. Pilih satu pernyataan yang **PALING** ' +
    'menggambarkan diri Anda dan satu yang **KURANG** menggambarkan diri Anda. ' +
    'Tidak ada jawaban benar atau salah — jawab sesuai kondisi Anda sebenarnya.';

  const disc = await prisma.testDefinition.upsert({
    where: { code_version: { code: 'DISC', version: 1 } },
    update: { instructions: petunjukDisc },
    create: {
      code: 'DISC',
      name: 'Tes DISC',
      type: TestType.DISC,
      version: 1,
      // TODO: sesuaikan setelah jumlah blok dikonfirmasi.
      durationSeconds: 15 * 60,
      scoringMethod: ScoringMethod.DISC_FORCED_CHOICE,
      formulaVersion: 'v1',
      instructions: petunjukDisc,
      config: {
        dimensions: ['D', 'I', 'S', 'C'],
        scoreSets: ['GRAPH_I', 'GRAPH_II', 'GRAPH_III'],
        requireMostAndLeast: true,
      },
    },
  });
  console.log(`Definisi test siap: ${disc.code} v${disc.version} (item bank masih kosong)`);

  /**
   * Ditetapkan HRD 7 September 2026, menyalin lembar yang selama ini dipakai.
   *
   * Sapaannya "kamu", berbeda dari test lain yang memakai "Anda" — itu memang
   * bunyi lembar HRD-nya, bukan kelalaian penyalinan. Kalau suatu saat
   * diseragamkan, yang menyeragamkan HRD.
   *
   * Kalimat terakhirnya diulang dari kalimat pertama dengan sengaja: batas 10
   * poin adalah satu-satunya aturan yang membuat jawaban dua kandidat bisa
   * disandingkan, dan yang melanggarnya baru ketahuan setelah tesnya selesai.
   */
  const petunjukBelbin =
    'Baca kalimat-kalimat di bawah ini. **Kamu hanya punya 10 poin** untuk dibagi ke ' +
    'kalimat yang paling menggambarkan dirimu. Boleh pilih 1, 2, atau 3 kalimat saja.\n\n' +
    '1. Pilih **1 kalimat → beri 10 poin penuh**\n' +
    '2. Pilih **2–3 kalimat → bagi 10 poin sesuai seberapa cocok tiap kalimat dengan dirimu**\n\n' +
    'Contoh:\n' +
    '1. Kalimat A sangat menggambarkanmu, kalimat B kadang-kadang saja → A = 7 poin, ' +
    'B = 3 poin. Kalau dua kalimat sama-sama cocok, bisa dibagi 5–5.\n' +
    '2. Semakin besar poin yang kamu beri, semakin kalimat itu menggambarkan dirimu.\n\n' +
    '**Jangan lupa bahwa total poin dalam satu pertanyaan hanya 10 poin maksimal**';

  const belbin = await prisma.testDefinition.upsert({
    where: { code_version: { code: 'BELBIN', version: 1 } },
    update: { instructions: petunjukBelbin },
    create: {
      code: 'BELBIN',
      name: 'Tes Belbin Team Roles',
      type: TestType.BELBIN,
      version: 1,
      // TODO: konfirmasi durasi ke HRD. 15 menit untuk 7 soal.
      durationSeconds: 15 * 60,
      scoringMethod: ScoringMethod.BELBIN_POINT_ALLOCATION,
      formulaVersion: 'v1',
      instructions: petunjukBelbin,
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

  /**
   * Ditetapkan HRD 7 September 2026, menyalin lembar yang selama ini dipakai.
   *
   * ANGKA 90 DITULIS DI DALAM TEKSNYA, dan itu menuntut kehati-hatian: jumlah
   * soal yang sebenarnya datang dari `prisma/data/papi-items.csv` (180
   * pernyataan = 90 soal), bukan dari kalimat ini. Kalau bank soalnya suatu
   * hari berubah, kalimat ini ikut diperbarui — angka yang berselisih dengan
   * layarnya tidak memunculkan error, cuma kandidat yang menghitung mundur ke
   * nomor yang tidak pernah datang.
   */
  const petunjukPapi =
    'Pada tes ini, anda akan dihadapkan dengan 90 soal, dimana tiap soalnya terdiri ' +
    'dari 2 pernyataan. Tugas anda adalah untuk **memilih 1 pernyataan yang paling ' +
    'mencerminkan diri anda**.\n\n' +
    'Tidak ada jawaban benar dan salah pada tes ini. Jawaban harus terisi lengkap ' +
    'mulai dari nomor 1 sampai 90.';

  const papi = await prisma.testDefinition.upsert({
    where: { code_version: { code: 'PAPI', version: 1 } },
    update: { instructions: petunjukPapi },
    create: {
      code: 'PAPI',
      name: 'Tes PAPI Kostick',
      type: TestType.PAPI_KOSTICK,
      version: 1,
      // TODO: konfirmasi durasi ke HRD. 25 menit untuk 90 soal pilihan pasangan.
      durationSeconds: 25 * 60,
      scoringMethod: ScoringMethod.PAPI_PAIRED_COMPARISON,
      formulaVersion: 'v1',
      instructions: petunjukPapi,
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
   * Kraepelin bentuk KOLOM (kode `KRAEPELIN`) DIHAPUS 24 Agustus 2026.
   *
   * Ia sudah lama dimatikan — yang dipakai Infarm bentuk KOTAK di bawah ini.
   * Alasan lama untuk menyimpannya adalah "hasil lama harus tetap bisa
   * dibuka"; alasan itu habis begitu database dikosongkan dan pengerjaannya
   * nol. Menyimpan definisi yang tidak pernah dipakai berarti daftar test
   * selalu memuat satu baris bernama "Tes Kraepelin" yang bukan Tes Kraepelin
   * yang dimaksud siapa pun.
   *
   * Yang MASIH ADA di repo dan sengaja tidak ikut dihapus: engine
   * `KRAEPELIN_SPEED_ACCURACY`, `npm run import:kraepelin`, berkas deret
   * angkanya, dan `npm run verify:kraepelin`. Kalau bentuk kolom suatu saat
   * dibutuhkan lagi, yang perlu dikembalikan hanya blok upsert ini.
   */

  /**
   * Kraepelin bentuk KOTAK — inilah yang dipakai Infarm.
   *
   * Kodenya sendiri, bukan versi baru dari KRAEPELIN, karena `code` di
   * TestDefinition UNIK sendiri (bukan cuma pasangan code+version). Satu kode
   * hanya boleh punya satu baris, jadi dua bentuk = dua kode. Perhatikan bahwa
   * `@@unique([code, version])` yang juga ada di skema itu menyesatkan: ia
   * seolah mengizinkan beberapa versi per kode, padahal tidak.
   *
   * `name` "Tes Kraepelin": itu yang dilihat HRD di daftar pembuatan link, dan
   * bagi mereka memang cuma ada satu Tes Kraepelin.
   *
   * Sejak bentuk kolom dihapus (24 Agustus 2026) nama itu tidak lagi dipakai
   * dua baris, jadi aturan "hanya satu boleh aktif" tidak punya lawan lagi.
   * Aturannya sendiri TETAP berlaku di `npm run tes:aktif` — kalau bentuk
   * kolom suatu saat dikembalikan, ia langsung berlaku lagi tanpa perlu
   * diingat siapa pun.
   */
  /**
   * Petunjuk & versi formula ikut DIPERBARUI, tidak cuma dibuat.
   *
   * Menyimpang dari `update: {}` yang dipakai definisi test lain di berkas ini,
   * dan menyimpangnya beralasan: perpindahan jadi manual pada 28 Agustus 2026,
   * jadi petunjuk lama ("soal akan dilewati dengan sendirinya") sekarang
   * BERBOHONG kepada kandidat — ia menunggu perpindahan yang tidak akan pernah
   * datang, lalu kehilangan nilai karena tidak menekan apa pun.
   *
   * Aman ditimpa karena keduanya tidak bisa disunting HRD di layar mana pun;
   * berkas ini satu-satunya sumbernya. Yang TIDAK ikut ditimpa: `isActive`,
   * `durationSeconds`, dan `config` — ketiganya bisa diubah lewat perkakas lain
   * (`npm run tes:aktif`, importer), dan seed yang mengembalikannya diam-diam
   * akan mematikan test yang sedang dipakai.
   */
  const petunjukKraepelinKotak =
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
    'PENTING — TOMBOL PINDAH. Setiap 15 detik Anda akan MENDENGAR kata "pindah". ' +
    'Begitu mendengarnya, tekan tombol PINDAH yang ada di sebelah kanan angka 9. Soal ' +
    'yang sedang terbuka akan dilewati — itu memang seharusnya, bukan kesalahan Anda.\n\n' +
    'PINDAH hanya bisa lewat tombolnya; tidak ada tombol papan ketik untuk itu.\n\n' +
    'Pastikan suara perangkat Anda menyala sebelum memulai. Aba-abanya hanya terdengar, ' +
    'tidak ada tanda apa pun di layar. Kalau tombol "Aktifkan suara aba-aba" muncul, ' +
    'tekan tombol itu lebih dulu.\n\n' +
    'Menekan TERLALU SEDIKIT maupun TERLALU BANYAK sama-sama mengurangi nilai. Ikuti ' +
    'aba-abanya saja: jangan menekan sebelum terdengar, dan jangan melewatkannya.\n\n' +
    'Tes berlangsung 8 menit dan berhenti sendiri. Soalnya memang lebih banyak daripada ' +
    'yang bisa diselesaikan siapa pun, jadi jangan cemas kalau belum sampai soal terakhir.';

  const kraepelinKotak = await prisma.testDefinition.upsert({
    where: { code_version: { code: 'KRAEPELIN_KOTAK', version: 1 } },
    update: { formulaVersion: 'v3', instructions: petunjukKraepelinKotak },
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
      // v3 = seperti v2 (perpindahan MANUAL beserta koreksi selisih pindah,
      // keputusan HRD 28 Agustus 2026), TAPI angka pembandingnya mengikuti
      // LAMANYA PENGERJAAN alih-alih 8 menit penuh — keputusan HRD 8 September
      // 2026. Untuk kandidat yang waktunya habis keduanya sama persis; yang
      // berbeda hanya yang menghabiskan seluruh soal lebih cepat.
      //
      // v1 dan v2 ditinggalkan di registry, tidak dihapus, supaya hasil yang
      // pernah dihitung dengannya tetap bisa dihitung ulang persis sama.
      formulaVersion: 'v3',
      instructions: petunjukKraepelinKotak,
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
  /**
   * Petunjuk CFIT — naskah HRD, diperbarui 11 September 2026.
   *
   * Dipisah jadi konstanta supaya bisa dipakai `update` DAN `create`, sama
   * seperti DISC/Belbin/PAPI. Sebelumnya `update: {}`, jadi menjalankan seed
   * lagi TIDAK memperbarui petunjuknya — naskah baru cuma sampai ke pemasangan
   * yang databasenya masih kosong, dan tidak ada error yang muncul saat itu
   * terjadi.
   *
   * Yang berubah dari naskah lama, dan ketiganya diminta HRD:
   *
   *   - Lamanya tiap bagian TIDAK lagi disebut satu per satu. Sejalan dengan
   *     keputusan 4 September 2026 ("lamanya tes hanya muncul di layar
   *     pengerjaan"): angka yang disebut di layar sebelum tesnya dimulai
   *     membuat kandidat mengatur tempo untuk waktu yang belum tentu dilihatnya.
   *   - Bagian 2 minta DUA jawaban — sebelumnya naskahnya menulis "pilih SATU"
   *     untuk semua bagian, padahal seluruh 14 soal bagian 2 berkunci ganda
   *     sejak 2 September 2026. Kandidat yang menurut naskah lama menjawab satu
   *     huruf dihitung SALAH di seluruh bagian itu.
   *   - Sisa waktu boleh dipakai memeriksa jawaban, atau maju lebih awal.
   *
   * Kalimat "jawaban salah tidak mengurangi nilai" DIBUANG mengikuti naskah
   * HRD. Pernyataannya sendiri masih benar — tidak ada denda di
   * `hitungCfit()` — jadi kalau suatu hari mau dikembalikan, ia tidak perlu
   * diperiksa ulang.
   */
  const petunjukCfit =
    'Tes ini berisi soal gambar, dibagi menjadi empat bagian. Tiap bagian berisi jenis soal ' +
    'yang berbeda.\n\n' +
    'Sebelum setiap bagian, akan ada layar instruksi beserta videonya. Selama berada di layar ' +
    'itu, waktu pengerjaan belum berjalan — tonton sampai selesai, tidak perlu tergesa. Waktu ' +
    'pengerjaan bagian baru mulai berjalan setelah Anda menekan tombol "Mulai bagian ini".\n\n' +
    'Setiap bagian memiliki waktu pengerjaan yang berbeda-beda.\n\n' +
    'Begitu waktu satu bagian habis, bagian itu tidak bisa dibuka lagi, dan Anda akan dibawa ' +
    'ke layar instruksi bagian berikutnya. Karena itu, jangan menyimpan soal untuk dikerjakan ' +
    'nanti — kerjakan selagi bagiannya masih berjalan.\n\n' +
    'Di dalam bagian yang sedang berjalan, Anda bebas maju, kembali, dan mengubah jawaban ' +
    'sebanyak yang Anda mau.\n\n' +
    'Setiap soal punya beberapa pilihan jawaban yang ditandai huruf a, b, c, dan seterusnya, ' +
    'sesuai yang tergambar. Jumlah pilihannya tidak selalu sama — ikuti yang tergambar pada ' +
    'soal itu. Pada umumnya Anda memilih satu jawaban dengan menekan hurufnya, **kecuali pada ' +
    'Bagian 2** — pada bagian ini Anda diminta memilih **dua** jawaban.\n\n' +
    'Perhatikan: gambar tiap bagian menomori soalnya sendiri mulai dari 1, sehingga angka pada ' +
    'gambar bisa berbeda dari nomor soal di layar. Ini normal — nomor yang berlaku adalah ' +
    'nomor di layar.\n\n' +
    'Jika waktu pada suatu bagian masih tersisa, Anda dapat memeriksa kembali jawaban Anda ' +
    'pada bagian tersebut, atau memilih untuk langsung melanjutkan ke bagian berikutnya. ' +
    'Sebaliknya, begitu waktu suatu bagian habis — baik soal sudah maupun belum selesai ' +
    'dikerjakan — Anda akan otomatis diarahkan ke bagian berikutnya.\n\n' +
    '**Ringkasan:**\n\n' +
    '1. Setiap bagian punya waktunya sendiri, dan waktu baru berjalan setelah Anda menekan ' +
    '"Mulai bagian ini" pada layar instruksi bagian itu.\n' +
    '2. Menonton instruksi tidak dihitung waktu — tidak perlu tergesa.\n' +
    '3. Bagian yang waktunya sudah habis tidak bisa dibuka lagi.\n' +
    '4. Menutup atau merefresh halaman tidak mereset waktu.';

  const cfit = await prisma.testDefinition.upsert({
    where: { code_version: { code: 'CFIT', version: 1 } },
    update: { instructions: petunjukCfit },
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
      instructions: petunjukCfit,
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
