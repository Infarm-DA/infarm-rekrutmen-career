import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient, ScoringMethod } from '@prisma/client';
import { JENIS_VIDEO_CFIT, namaVideoSah, videoCfitAda } from '../src/lib/cfit-video';
import { KODE_CONTOH } from '../src/lib/simulasi-soal';
import {
  durasiTesCfit,
  hurufOpsi,
  JUMLAH_SOAL_CFIT,
  MAX_OPSI_CFIT,
  MIN_OPSI_CFIT,
  type BagianCfitConfig,
} from '../src/lib/cfit';

/**
 * Import soal & kunci jawaban CFIT.
 *
 *   npm run import:cfit
 *
 * Sumber: prisma/data/cfit-kunci.csv
 *   nomor,bagian,jumlah_opsi,kunci
 *
 * Gambar soalnya TIDAK masuk database. Yang tersimpan hanya nama berkasnya
 * (`15.jpg`), dan berkasnya sendiri tetap di `prisma/data/cfit/` — dilayani
 * lewat route yang memeriksa token, bukan dari `public/`. Alasannya panjang dan
 * ada di `src/lib/cfit-gambar.ts`.
 *
 * Satu `TestItem` = satu soal; `TestItemOption` = satu huruf pilihan. Pilihannya
 * memang tidak punya pernyataan apa pun — yang menerangkannya gambarnya sendiri —
 * tapi barisnya tetap dibuat, karena di situlah KUNCINYA tersimpan: `weight = 1`
 * untuk pilihan yang benar, `0` untuk yang lain. Menyimpannya di situ membuat
 * route jawaban bisa memakai pemeriksaan yang sama seperti DISC dan PAPI, dan
 * membuat rincian hasil bisa menunjuk baris pilihan yang sungguhan.
 *
 * Kunci di sini SENGAJA disimpan, berbeda dari Kraepelin yang menghitungnya ulang
 * dari soalnya. Jawaban benar soal gambar tidak bisa diturunkan dari apa pun;
 * yang bisa dijaga hanyalah satu sumber tunggal — berkas CSV ini.
 */

const DATA_PATH = 'prisma/data/cfit-kunci.csv';
const BAGIAN_PATH = 'prisma/data/cfit-bagian.csv';
const DIR_GAMBAR = 'prisma/data/cfit';

type Soal = {
  line: number;
  nomor: number;
  bagian: number;
  jumlahOpsi: number;
  kunci: string[];
};

/**
 * Yang dibaca dari berkas: semua kecuali `jumlahJawaban`. Angka itu diturunkan
 * dari KUNCI soalnya, jadi ia baru bisa diisi setelah soalnya ikut terbaca.
 */
type BagianBerkas = Omit<BagianCfitConfig, 'jumlahJawaban'>;

/**
 * Membaca `cfit-bagian.csv`: label dan LAMANYA tiap bagian.
 *
 * Lamanya bagian dibaca dari berkas, bukan ditulis di kode, karena ia ikut
 * menentukan hasil: tabel konversi IQ diturunkan dari pengerjaan dengan waktu
 * itu. Menaruhnya di kode berarti mengubah hasil tes lewat commit, tanpa jejak
 * di tempat orang mencari angka psikometri.
 */
async function bacaBagian(): Promise<BagianBerkas[]> {
  const teks = readFileSync(resolve(BAGIAN_PATH), 'utf8').replace(/^﻿/, '');
  const bagian: Array<BagianBerkas & { line: number }> = [];
  const masalah: string[] = [];
  /** Nama video yang bentuknya sah; keberadaan berkasnya diperiksa sesudah ini. */
  const perluDiperiksa: Array<{ line: number; nama: string }> = [];

  teks.split(/\r?\n/).forEach((isiBaris, i) => {
    const nomorBaris = i + 1;
    const isi = isiBaris.trim();
    if (isi === '' || isi.startsWith('#') || isi.startsWith('bagian')) return;

    const kolom = isi.split(',').map((k) => k.trim());
    /**
     * Kolom `video` boleh kosong, tapi pemisahnya tetap harus ada — baris
     * "1,Seri gambar,180" tanpa koma terakhir berarti berkasnya ditulis dengan
     * bentuk lama, dan lebih baik ditolak daripada diterima setengah.
     */
    if (kolom.length !== 4) {
      masalah.push(
        `${BAGIAN_PATH} baris ${nomorBaris}: harus 4 kolom (bagian,label,detik,video), ` +
          `ada ${kolom.length}. Kolom video boleh kosong, tapi komanya harus ada.`,
      );
      return;
    }

    const [nomorTeks, label, detikTeks, videoTeks] = kolom;
    const nomor = Number(nomorTeks);
    const detik = Number(detikTeks);
    if (!Number.isInteger(nomor) || !Number.isInteger(detik)) {
      masalah.push(
        `${BAGIAN_PATH} baris ${nomorBaris}: bagian dan detik harus bilangan bulat. ` +
          'Lembar HRD boleh menulis "2,5 menit", tapi di sini tuliskan detiknya (150).',
      );
      return;
    }
    if (detik <= 0) {
      masalah.push(`${BAGIAN_PATH} baris ${nomorBaris}: detik harus lebih dari nol.`);
      return;
    }
    if (label === '') {
      masalah.push(`${BAGIAN_PATH} baris ${nomorBaris}: label bagian kosong.`);
      return;
    }
    /**
     * Video boleh belum ada — halaman instruksinya tetap muncul dan tetap
     * menunggu tombol Mulai ditekan. Yang TIDAK boleh: nama yang tertulis tapi
     * berkasnya tidak ada. Itu tampil sebagai pemutar video yang gagal memuat,
     * dan kandidat akan mengira kesalahannya di jaringan sendiri lalu menunggu.
     */
    let video: string | null = null;
    if (videoTeks !== '') {
      if (!namaVideoSah(videoTeks)) {
        masalah.push(
          `${BAGIAN_PATH} baris ${nomorBaris}: nama video "${videoTeks}" tidak sah. Pakai huruf, ` +
            `angka, titik, dan garis saja, berakhiran ${JENIS_VIDEO_CFIT.join(' / ')} — tanpa ` +
            'nama folder.',
        );
      } else {
        video = videoTeks;
        perluDiperiksa.push({ line: nomorBaris, nama: videoTeks });
      }
    }

    bagian.push({ line: nomorBaris, nomor, label, jumlahSoal: 0, detik, video });
  });

  if (bagian.length === 0) masalah.push(`${BAGIAN_PATH}: tidak ada satu bagian pun yang terbaca.`);

  /**
   * Nomor bagian harus 1..N berurutan.
   *
   * Bagian dikerjakan berurutan, dan route "mulai bagian" menolak yang melompat.
   * Nomor yang berlubang membuat aturan itu menutup bagian yang sesudahnya:
   * bagian 4 tidak akan pernah bisa dimulai kalau bagian 3 tidak ada.
   */
  const nomorAda = new Set(bagian.map((b) => b.nomor));
  for (let n = 1; n <= bagian.length; n++) {
    if (!nomorAda.has(n)) {
      masalah.push(
        `${BAGIAN_PATH}: bagian ${n} tidak ada. Nomor bagian harus 1..${bagian.length} berurutan.`,
      );
    }
  }
  if (nomorAda.size !== bagian.length) {
    masalah.push(`${BAGIAN_PATH}: ada nomor bagian yang ditulis dua kali.`);
  }

  // Keberadaan berkas video diperiksa PALING AKHIR: ia menyentuh disk, dan tidak
  // ada gunanya membaca disk kalau berkas CSV-nya sendiri sudah bermasalah.
  for (const v of perluDiperiksa) {
    if (!(await videoCfitAda(v.nama))) {
      masalah.push(
        `${BAGIAN_PATH} baris ${v.line}: berkas video prisma/data/cfit-video/${v.nama} tidak ada. ` +
          'Kosongkan kolomnya kalau videonya memang belum ada — nama yang tertulis tapi berkasnya ' +
          'hilang tampil sebagai pemutar video yang gagal memuat, dan kandidat akan mengira ' +
          'jaringannya sendiri yang bermasalah lalu menunggu.',
      );
    }
  }

  if (masalah.length > 0) {
    throw new Error(`Import dibatalkan, ${masalah.length} masalah:\n- ${masalah.join('\n- ')}`);
  }
  return bagian
    .sort((a, b) => a.nomor - b.nomor)
    .map(({ nomor, label, detik, video }) => ({ nomor, label, jumlahSoal: 0, detik, video }));
}

function bacaSoal(bagianSah: number[]): Soal[] {
  const teks = readFileSync(resolve(DATA_PATH), 'utf8').replace(/^﻿/, '');
  const soal: Soal[] = [];
  const masalah: string[] = [];

  teks.split(/\r?\n/).forEach((isiBaris, i) => {
    const nomorBaris = i + 1;
    const isi = isiBaris.trim();
    if (isi === '' || isi.startsWith('#')) return;
    if (isi.startsWith('nomor')) return;

    const kolom = isi.split(',').map((k) => k.trim());
    if (kolom.length !== 4) {
      masalah.push(
        `Baris ${nomorBaris}: harus 4 kolom (nomor,bagian,jumlah_opsi,kunci), ada ${kolom.length}.`,
      );
      return;
    }

    const [nomorTeks, bagianTeks, opsiTeks, kunciTeks] = kolom;
    const nomor = Number(nomorTeks);
    const bagian = Number(bagianTeks);
    const jumlahOpsi = Number(opsiTeks);
    if (![nomor, bagian, jumlahOpsi].every((n) => Number.isInteger(n))) {
      masalah.push(`Baris ${nomorBaris}: nomor, bagian, dan jumlah_opsi harus bilangan bulat.`);
      return;
    }
    if (jumlahOpsi < MIN_OPSI_CFIT || jumlahOpsi > MAX_OPSI_CFIT) {
      masalah.push(
        `Baris ${nomorBaris}: jumlah_opsi ${jumlahOpsi} di luar ${MIN_OPSI_CFIT}..${MAX_OPSI_CFIT}. ` +
          'Lembar CFIT memberi lima atau enam pilihan, jadi angka sejauh ini hampir pasti ' +
          'kolom yang tergeser.',
      );
      return;
    }

    /**
     * Kunci ganda dipisah "|". Ditulis dalam satu sel, bukan satu baris per
     * kunci: satu baris = satu soal, dan soal yang tersebar di beberapa baris
     * membuat kolom `jumlah_opsi`-nya bisa berbeda antar barisnya sendiri tanpa
     * ada yang menyadari.
     */
    const kunci = kunciTeks
      .split('|')
      .map((k) => k.trim().toUpperCase())
      .filter((k) => k !== '');
    if (kunci.length === 0) {
      masalah.push(
        `Baris ${nomorBaris} (soal ${nomor}): kunci kosong. Soal tanpa kunci tidak punya ` +
          'jawaban benar, jadi tidak seorang pun bisa menjawabnya dengan benar.',
      );
      return;
    }

    const opsiSah = Array.from({ length: jumlahOpsi }, (_, k) => hurufOpsi(k));
    for (const k of kunci) {
      if (!opsiSah.includes(k)) {
        masalah.push(
          `Baris ${nomorBaris} (soal ${nomor}): kunci "${k}" bukan salah satu dari ` +
            `${opsiSah.join('/')}. Soal itu hanya punya ${jumlahOpsi} pilihan.`,
        );
      }
    }
    if (new Set(kunci).size !== kunci.length) {
      masalah.push(`Baris ${nomorBaris} (soal ${nomor}): ada kunci yang ditulis dua kali.`);
    }
    /**
     * Bagian soal ini harus ada di `cfit-bagian.csv`. Kalau tidak, soalnya tidak
     * punya waktu — dan bagian tanpa waktu berarti soal yang tidak akan pernah
     * muncul di layar siapa pun.
     */
    if (!bagianSah.includes(bagian)) {
      masalah.push(
        `Baris ${nomorBaris} (soal ${nomor}): bagian ${bagian} tidak ada di ${BAGIAN_PATH}. ` +
          `Yang ada: ${bagianSah.join(', ')}.`,
      );
    }

    soal.push({ line: nomorBaris, nomor, bagian, jumlahOpsi, kunci });
  });

  /**
   * Nomor soal harus 1..N tanpa lubang dan tanpa kembar.
   *
   * Lubang di tengah bukan sekadar tidak rapi: jumlah benar tertinggi yang
   * mungkin ikut berkurang, dan tabel konversi IQ-nya disusun untuk 50 soal.
   * Satu soal yang hilang menggeser seluruh IQ ke bawah tanpa memunculkan error
   * apa pun.
   */
  const nomorTerpakai = new Set<number>();
  for (const s of soal) {
    if (nomorTerpakai.has(s.nomor)) {
      masalah.push(`Soal ${s.nomor} muncul lebih dari sekali (baris ${s.line}).`);
    }
    nomorTerpakai.add(s.nomor);
  }
  const hilang: number[] = [];
  for (let n = 1; n <= soal.length; n++) if (!nomorTerpakai.has(n)) hilang.push(n);
  if (hilang.length > 0) {
    masalah.push(
      `Nomor soal berlubang: ${hilang.join(', ')} tidak ada. Nomor harus 1..${soal.length} ` +
        'berurutan — lubangnya mengurangi jumlah benar tertinggi yang mungkin, dan tabel ' +
        'konversi IQ tidak tahu itu terjadi.',
    );
  }

  if (soal.length !== JUMLAH_SOAL_CFIT) {
    /**
     * Bukan aturan psikometri, melainkan penjaga salah berkas — tapi akibatnya
     * langsung kena ke angka: tabel IQ yang ada disusun untuk 50 soal.
     */
    masalah.push(
      `Ada ${soal.length} soal, seharusnya ${JUMLAH_SOAL_CFIT}. Kalau lembar CFIT-nya memang ` +
        'berganti jumlah, tabel konversi IQ-nya juga harus diganti — jumlah benar yang sama ' +
        'tidak berarti hal yang sama pada lembar yang jumlah soalnya berbeda.',
    );
  }

  // Setiap soal harus punya gambarnya. Soal tanpa gambar tampil sebagai kotak
  // kosong ke kandidat, dan kandidat tidak punya cara mengetahui itu bukan
  // bagian dari tesnya.
  for (const s of soal) {
    const namaBerkas = `${String(s.nomor).padStart(2, '0')}.jpg`;
    if (!existsSync(resolve(DIR_GAMBAR, namaBerkas))) {
      masalah.push(`Soal ${s.nomor}: berkas gambar ${DIR_GAMBAR}/${namaBerkas} tidak ada.`);
    }
  }

  if (masalah.length > 0) {
    throw new Error(`Import dibatalkan, ${masalah.length} masalah:\n- ${masalah.join('\n- ')}`);
  }
  return soal.sort((a, b) => a.nomor - b.nomor);
}

async function main() {
  const bagian = await bacaBagian();
  const soal = bacaSoal(bagian.map((b) => b.nomor));

  /**
   * Bagian yang tidak punya satu soal pun ditolak.
   *
   * Diperiksa dari arah ini juga, bukan hanya dari arah soal ke bagian: bagian
   * kosong akan tampil sebagai layar yang menghabiskan waktunya tanpa ada yang
   * bisa dikerjakan, dan kandidat akan menghabiskan menit itu mencari soal yang
   * tidak ada.
   */
  const kosong = bagian.filter((b) => !soal.some((s) => s.bagian === b.nomor));
  if (kosong.length > 0) {
    throw new Error(
      `Import dibatalkan: bagian ${kosong.map((b) => b.nomor).join(', ')} tidak punya satu soal ` +
        `pun di ${DATA_PATH}, padahal punya waktu di ${BAGIAN_PATH}. Kandidat akan menunggu ` +
        'di layar kosong selama bagian itu berjalan.',
    );
  }

  /**
   * Dalam SATU bagian, jumlah kunci tiap soal harus sama.
   *
   * Sejak 2 September 2026 banyaknya kunci menentukan berapa huruf yang harus
   * dipilih kandidat, dan angka itu diberitahukan per BAGIAN — layar tidak boleh
   * tahu kunci soal per soal, karena itu berarti mengirim kuncinya ke browser.
   * Kalau di dalam satu bagian ada soal berkunci satu dan berkunci dua, tidak ada
   * satu angka pun yang benar untuk keduanya: yang satu jadi tidak bisa dijawab
   * penuh, yang lain tidak bisa dijawab benar sama sekali.
   */
  const campur = bagian
    .map((b) => ({
      nomor: b.nomor,
      ragam: [...new Set(soal.filter((s) => s.bagian === b.nomor).map((s) => s.kunci.length))].sort(
        (x, y) => x - y,
      ),
    }))
    .filter((b) => b.ragam.length > 1);
  if (campur.length > 0) {
    throw new Error(
      `Import dibatalkan: bagian ${campur
        .map((b) => `${b.nomor} (kunci ${b.ragam.join(' dan ')})`)
        .join(', ')} punya soal dengan jumlah kunci berbeda-beda. Dalam satu bagian, semua soal ` +
        `harus berkunci sama banyak — itulah angka yang diberitahukan ke layar sebagai "pilih N ` +
        'huruf". Perbaiki kolom kunci di ' +
        `${DATA_PATH}.`,
    );
  }

  const prisma = new PrismaClient();
  try {
    /**
     * Dicari lewat METODE SCORING, sama seperti kedua importer Kraepelin.
     * Alasannya sama: metode scoring yang menentukan engine mana yang
     * menghitungnya, jadi salah sasaran di sini berarti bank soal tes lain
     * tertimpa — tanpa error, hanya kandidat yang menemukan soal yang salah.
     *
     * Bank soal CONTOH dikeluarkan (`KODE_CONTOH`). Ia memakai `CFIT_IQ` yang
     * sama karena memang dijalankan runner yang sama, jadi tanpa saringan ini
     * satu kali import bisa menimpa soal contoh dengan 50 soal sungguhan
     * beserta kuncinya — dan sesudah itu HRD merekam video instruksi memakai
     * soal aslinya tanpa ada yang menyadarinya.
     */
    const def = await prisma.testDefinition.findFirst({
      where: { scoringMethod: ScoringMethod.CFIT_IQ, code: { notIn: KODE_CONTOH } },
      orderBy: { version: 'desc' },
    });
    if (!def) {
      throw new Error(
        'Definisi test CFIT belum ada. Jalankan npm run db:seed dulu ' +
          '(dan pastikan migrasi terbaru sudah diterapkan).',
      );
    }

    const terpakai = await prisma.rawResponse.count({
      where: { testItem: { testDefinitionId: def.id } },
    });
    if (terpakai > 0) {
      throw new Error(
        `Soal ${def.code} v${def.version} sudah dipakai ${terpakai} jawaban kandidat. ` +
          'Jangan menimpanya — buat TestDefinition versi baru supaya hasil lama tetap bisa ' +
          'diaudit. Mengganti kuncinya berarti jawaban lama dinilai dengan kunci yang berbeda.',
      );
    }

    /**
     * Daftar bagian beserta jumlah soalnya — inilah yang masuk ke config.
     *
     * `jumlahJawaban` DITURUNKAN dari banyaknya kunci soal-soal bagian itu,
     * bukan dari kolom tersendiri. Sejak 2 September 2026 kandidat harus
     * memilih sebanyak kuncinya (bagian klasifikasi: dua), dan menjawab kurang
     * dari itu dihitung salah — jadi angka yang dipakai layar wajib berasal dari
     * kunci yang sama dengan yang dipakai menilai. Kolom sendiri di berkas data
     * bisa berselisih dengan kuncinya, dan selisihnya tidak memunculkan error:
     * yang muncul cuma soal yang tidak mungkin dijawab benar oleh siapa pun.
     */
    const isiBagian: BagianCfitConfig[] = bagian.map((b) => {
      const soalBagian = soal.filter((s) => s.bagian === b.nomor);
      const jumlahKunci = [...new Set(soalBagian.map((s) => s.kunci.length))];
      return {
        ...b,
        jumlahSoal: soalBagian.length,
        jumlahJawaban: jumlahKunci[0] ?? 1,
      };
    });

    const config = { ...((def.config as Record<string, unknown> | null) ?? {}) };

    await prisma.$transaction(
      async (tx) => {
        // Pilihan ikut terhapus lewat onDelete pada relasinya.
        await tx.testItem.deleteMany({ where: { testDefinitionId: def.id } });

        /** Nomor soal di dalam bagiannya — inilah angka yang tercetak pada gambarnya. */
        const urutBagian = new Map<number, number>();

        for (const s of soal) {
          const nomorDiBagian = (urutBagian.get(s.bagian) ?? 0) + 1;
          urutBagian.set(s.bagian, nomorDiBagian);

          await tx.testItem.create({
            data: {
              testDefinitionId: def.id,
              itemNumber: s.nomor,
              payload: {
                bagian: s.bagian,
                nomorDiBagian,
                gambar: `${String(s.nomor).padStart(2, '0')}.jpg`,
              },
              options: {
                create: Array.from({ length: s.jumlahOpsi }, (_, k) => {
                  const huruf = hurufOpsi(k);
                  return {
                    optionKey: huruf,
                    // Satu dimensi saja: tes ini menghasilkan satu angka.
                    dimension: 'IQ',
                    // Pernyataannya ada di gambar, bukan di teks. Yang ditulis di
                    // sini hanya penanda supaya rincian hasil tetap terbaca.
                    statement: `Pilihan ${huruf}`,
                    // DI SINILAH KUNCINYA. 1 = benar, 0 = bukan.
                    weight: s.kunci.includes(huruf) ? 1 : 0,
                    displayOrder: k,
                  };
                }),
              },
            },
          });
        }

        await tx.testDefinition.update({
          where: { id: def.id },
          data: {
            config: {
              ...config,
              jumlahSoal: soal.length,
              /**
               * Lamanya seluruh tes = jumlah lamanya tiap bagian. Diturunkan,
               * tidak ditulis terpisah: angka yang ditulis dua kali akan
               * berselisih suatu saat, dan yang salah tidak memunculkan error.
               *
               * Perhatikan bahwa ini BUKAN `durationSeconds` pada attempt-nya.
               * Yang itu batas luar milik server dan sengaja lebih longgar —
               * lihat catatannya di prisma/seed.ts.
               */
              durasiTesDetik: durasiTesCfit(isiBagian),
              bagian: isiBagian,
            },
          },
        });
      },
      { timeout: 120_000, maxWait: 30_000 },
    );

    const ganda = soal.filter((s) => s.kunci.length > 1);
    const total = durasiTesCfit(isiBagian);
    console.log(`Berhasil import ${soal.length} soal ke ${def.code} v${def.version}.`);
    for (const b of isiBagian) {
      const milik = soal.filter((s) => s.bagian === b.nomor);
      const opsi = [...new Set(milik.map((s) => s.jumlahOpsi))].sort().join('/');
      const menit = Math.round((b.detik / 60) * 10) / 10;
      console.log(
        `  Bagian ${b.nomor} ${b.label.padEnd(14)} ${String(b.jumlahSoal).padStart(2)} soal, ` +
          `${opsi} pilihan, ${b.detik} detik (${menit} menit), ` +
          `video: ${b.video ?? 'belum ada'}`,
      );
    }
    console.log(
      `  Lama MENGERJAKAN seluruhnya: ${total} detik ` +
        `(${Math.round((total / 60) * 10) / 10} menit), belum termasuk menonton videonya`,
    );
    console.log(
      `Soal berkunci ganda: ${ganda.length}` +
        (ganda.length > 0 ? ` (nomor ${ganda.map((s) => s.nomor).join(', ')})` : ''),
    );

    /**
     * Batas luar server harus melebihi lamanya mengerjakan — dan di CFIT harus
     * melebihinya JAUH.
     *
     * Di antara bagian ada layar instruksi berisi video, dan menontonnya tidak
     * dihitung waktu bagian tapi tetap memakan umur attempt. Kalau batas luarnya
     * dipas-paskan, attempt ditutup server di tengah tes — dan itu tidak bisa
     * diulang.
     *
     * Ambangnya dua kali lamanya mengerjakan: bukan aturan psikometri, hanya
     * angka yang cukup untuk empat video beserta jeda menyiapkan diri.
     */
    const video = isiBagian.filter((b) => b.video).length;
    if (def.durationSeconds <= total) {
      console.log(
        `\nPERHATIAN: batas luar server (${def.durationSeconds} detik) TIDAK lebih besar ` +
          `daripada lama mengerjakan (${total} detik).\n` +
          'Attempt akan ditutup server sebelum bagian terakhir habis. Perbaiki\n' +
          'durationSeconds pada definisi test ini sebelum dipakai kandidat.',
      );
    } else if (def.durationSeconds < total * 2) {
      console.log(
        `\nPerhatikan: batas luar server ${def.durationSeconds} detik, lama mengerjakan ${total} ` +
          `detik.\nSisanya ${def.durationSeconds - total} detik untuk MENONTON ${isiBagian.length} ` +
          'video instruksi\nbeserta jeda menyiapkan diri — waktu itu tidak dihitung waktu bagian,\n' +
          'tapi tetap memakan umur attempt. Kalau videonya panjang, naikkan\n' +
          'durationSeconds — jangan mengurangi lamanya bagian.',
      );
    }

    console.log(
      video === 0
        ? '\nBelum ada satu pun video instruksi yang terpasang (kolom `video` di ' +
            `${BAGIAN_PATH} masih kosong).\nLayar instruksi tiap bagian tetap muncul dan tetap ` +
            'menunggu tombol Mulai ditekan —\nhanya tanpa videonya.'
        : `\nVideo instruksi terpasang untuk ${video} dari ${isiBagian.length} bagian.`,
    );

    if (!def.isActive) {
      console.log(
        '\nCatatan: definisi ini masih BELUM AKTIF, jadi belum muncul di pembuatan link.\n' +
          `Nyalakan dengan: npm run tes:aktif -- --kode ${def.code}`,
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
