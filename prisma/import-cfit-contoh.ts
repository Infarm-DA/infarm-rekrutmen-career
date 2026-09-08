import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient, ScoringMethod, TestType } from '@prisma/client';
import { bacaBagianCfit, durasiTesCfit, hurufOpsi, MAX_OPSI_CFIT, MIN_OPSI_CFIT } from '../src/lib/cfit';
import { KODE_CFIT_CONTOH, KODE_CONTOH } from '../src/lib/simulasi-soal';

/**
 * Import SOAL CONTOH CFIT — untuk simulasi HRD, bukan untuk kandidat.
 *
 *   npm run import:cfit-contoh
 *
 * Sumber: prisma/data/cfit-contoh.csv  (nomor,bagian,jumlah_opsi)
 *         prisma/data/cfit-contoh/NN.jpg
 *
 * ## Kenapa ada bank soal kedua
 *
 * HRD memperagakan cara mengerjakan CFIT — termasuk MEREKAM VIDEO INSTRUKSI
 * yang nanti ditonton setiap kandidat. Merekam layar berisi soal aslinya sama
 * dengan menerbitkan bank soalnya, dan IQ CFIT satu-satunya angka di aplikasi
 * ini yang memang dibuat untuk dibandingkan antar orang: bank soal yang terbuka
 * membuat seluruh angka itu tidak ada artinya.
 *
 * ## TIDAK ADA KUNCI JAWABAN, dan itu bukan kelalaian
 *
 * Seluruh `TestItemOption.weight` di sini **0**. Soal contoh tidak pernah
 * dinilai — sesi simulasi memang tidak dihitung sama sekali (lihat
 * `closeAttempt()` di `src/lib/candidate-session.ts`). Kunci yang ikut ditulis
 * cuma menambah satu tempat lagi yang bisa bocor, tanpa satu pun kegunaan.
 *
 * Ikutannya harus diingat: **jangan pernah menyalakan definisi ini**
 * (`isActive` dipaksa `false` di bawah). Kalau ia menyala, ia muncul di pemilih
 * tes Pemetaan lowongan, lalu kandidat bisa dikirimi tes yang setiap jawabannya
 * dihitung salah — tanpa satu pun error.
 *
 * ## Bagian, lamanya, dan videonya DISALIN dari CFIT yang asli
 *
 * Tidak dibaca ulang dari `cfit-bagian.csv`: pembaca kedua untuk berkas yang
 * sama pasti menyimpang suatu hari, dan yang menyimpang di sini muncul sebagai
 * HRD yang menerangkan tempo yang tidak pernah dialami kandidat. Yang disalin
 * label, lamanya, videonya, dan `jumlahJawaban` — termasuk "dua jawaban" pada
 * bagian klasifikasi, yang justru paling perlu diperagakan.
 *
 * Yang dihitung sendiri hanya `jumlahSoal` per bagian, karena memang itu yang
 * berbeda.
 */

const DATA_PATH = 'prisma/data/cfit-contoh.csv';
const DIR_GAMBAR = 'prisma/data/cfit-contoh';

type SoalContoh = {
  line: number;
  nomor: number;
  bagian: number;
  jumlahOpsi: number;
};

function bacaSoalContoh(): SoalContoh[] {
  const teks = readFileSync(resolve(DATA_PATH), 'utf8').replace(/^﻿/, '');
  const soal: SoalContoh[] = [];
  const masalah: string[] = [];

  teks.split(/\r?\n/).forEach((isiBaris, i) => {
    const nomorBaris = i + 1;
    const isi = isiBaris.trim();
    if (isi === '' || isi.startsWith('#') || isi.startsWith('nomor')) return;

    const kolom = isi.split(',').map((k) => k.trim());
    if (kolom.length !== 3) {
      masalah.push(
        `Baris ${nomorBaris}: harus 3 kolom (nomor,bagian,jumlah_opsi), ada ${kolom.length}. ` +
          'Berkas ini sengaja TIDAK punya kolom kunci — soal contoh tidak pernah dinilai.',
      );
      return;
    }

    const [nomorTeks, bagianTeks, opsiTeks] = kolom;
    const nomor = Number(nomorTeks);
    const bagian = Number(bagianTeks);
    const jumlahOpsi = Number(opsiTeks);
    if (![nomor, bagian, jumlahOpsi].every((n) => Number.isInteger(n))) {
      masalah.push(`Baris ${nomorBaris}: ketiga kolomnya harus bilangan bulat.`);
      return;
    }
    if (jumlahOpsi < MIN_OPSI_CFIT || jumlahOpsi > MAX_OPSI_CFIT) {
      masalah.push(
        `Baris ${nomorBaris}: jumlah_opsi ${jumlahOpsi} di luar ${MIN_OPSI_CFIT}..${MAX_OPSI_CFIT}.`,
      );
      return;
    }

    soal.push({ line: nomorBaris, nomor, bagian, jumlahOpsi });
  });

  if (soal.length === 0) {
    masalah.push(
      `${DATA_PATH}: belum ada satu soal contoh pun. Taruh gambarnya di ${DIR_GAMBAR}/ ` +
        '(01.jpg, 02.jpg, ...) lalu daftarkan nomornya di berkas itu.',
    );
  }

  /**
   * Nomor harus 1..N tanpa lubang dan tanpa kembar.
   *
   * Berbeda dari tes aslinya, lubang di sini TIDAK menggeser satu angka pun —
   * tidak ada yang dihitung. Yang rusak nomor urut di layar: soal contoh
   * ketiga akan bertuliskan "4", lalu yang menonton videonya mencari soal yang
   * tidak pernah ada.
   */
  const terpakai = new Set<number>();
  for (const s of soal) {
    if (terpakai.has(s.nomor)) {
      masalah.push(`Soal contoh ${s.nomor} ditulis dua kali (baris ${s.line}).`);
    }
    terpakai.add(s.nomor);
  }
  const hilang: number[] = [];
  for (let n = 1; n <= soal.length; n++) if (!terpakai.has(n)) hilang.push(n);
  if (hilang.length > 0) {
    masalah.push(`Nomor soal contoh berlubang: ${hilang.join(', ')} tidak ada.`);
  }

  // Setiap soal harus punya gambarnya. Soal tanpa gambar tampil sebagai kotak
  // kosong — dan di sini yang merekamnya video instruksi untuk semua kandidat.
  for (const s of soal) {
    const namaBerkas = `${String(s.nomor).padStart(2, '0')}.jpg`;
    if (!existsSync(resolve(DIR_GAMBAR, namaBerkas))) {
      masalah.push(
        `Soal contoh ${s.nomor}: berkas ${DIR_GAMBAR}/${namaBerkas} tidak ada. ` +
          'Namanya angka DUA digit, tanpa huruf apa pun.',
      );
    }
  }

  if (masalah.length > 0) {
    throw new Error(`Import dibatalkan, ${masalah.length} masalah:\n- ${masalah.join('\n- ')}`);
  }
  return soal.sort((a, b) => a.nomor - b.nomor);
}

async function main() {
  const soal = bacaSoalContoh();

  const prisma = new PrismaClient();
  try {
    /**
     * CFIT yang ASLI — sumber label, lamanya, video, dan `jumlahJawaban`.
     *
     * Dicari lewat metode scoring seperti importer lainnya, TAPI dengan kode
     * contoh dikeluarkan: keduanya memakai `CFIT_IQ`, jadi tanpa saringan ini
     * pencarian bisa mengenai bank soal contoh itu sendiri.
     */
    const asli = await prisma.testDefinition.findFirst({
      where: { scoringMethod: ScoringMethod.CFIT_IQ, code: { notIn: KODE_CONTOH } },
      orderBy: { version: 'desc' },
    });
    if (!asli) {
      throw new Error(
        'Definisi test CFIT yang asli belum ada. Jalankan npm run db:seed lalu ' +
          'npm run import:cfit dulu — label, lamanya bagian, dan "berapa huruf yang diminta" ' +
          'disalin dari sana, bukan disusun ulang di sini.',
      );
    }

    const bagianAsli = bacaBagianCfit(asli.config);
    if (bagianAsli.length === 0) {
      throw new Error(
        `Definisi ${asli.code} belum punya daftar bagian di config-nya. Jalankan ` +
          'npm run import:cfit dulu.',
      );
    }

    const masalah: string[] = [];
    const nomorBagianAsli = bagianAsli.map((b) => b.nomor);
    for (const s of soal) {
      if (!nomorBagianAsli.includes(s.bagian)) {
        masalah.push(
          `Soal contoh ${s.nomor}: bagian ${s.bagian} tidak ada pada CFIT. ` +
            `Yang ada: ${nomorBagianAsli.join(', ')}.`,
        );
      }
    }
    /**
     * Setiap bagian WAJIB punya minimal satu contoh.
     *
     * Bagian yang kosong tampil sebagai layar yang waktunya berjalan tanpa ada
     * yang bisa dikerjakan — dan yang menemukannya orang yang sedang merekam
     * video instruksinya.
     */
    for (const b of bagianAsli) {
      if (!soal.some((s) => s.bagian === b.nomor)) {
        masalah.push(
          `Bagian ${b.nomor} (${b.label}) tidak punya satu soal contoh pun. Tambahkan ` +
            `minimal satu baris berbagian ${b.nomor} di ${DATA_PATH}.`,
        );
      }
    }
    /**
     * Jumlah pilihan harus sama dengan lembar aslinya.
     *
     * Peragaan yang pilihannya A-E sementara tes sungguhannya A-F mengajarkan
     * layar yang tidak akan ditemui kandidat. Diperiksa terhadap soal pertama
     * bagian itu pada bank soal asli.
     */
    const opsiAsli = new Map<number, number>();
    for (const b of bagianAsli) {
      const contoh = await prisma.testItem.findFirst({
        where: { testDefinitionId: asli.id, payload: { path: ['bagian'], equals: b.nomor } },
        select: { _count: { select: { options: true } } },
      });
      if (contoh) opsiAsli.set(b.nomor, contoh._count.options);
    }
    for (const s of soal) {
      const seharusnya = opsiAsli.get(s.bagian);
      if (seharusnya !== undefined && seharusnya !== s.jumlahOpsi) {
        masalah.push(
          `Soal contoh ${s.nomor}: jumlah_opsi ${s.jumlahOpsi}, tapi bagian ${s.bagian} pada ` +
            `lembar aslinya punya ${seharusnya} pilihan. Samakan — peragaan yang pilihannya ` +
            'berbeda mengajarkan layar yang tidak akan ditemui kandidat.',
        );
      }
    }

    if (masalah.length > 0) {
      throw new Error(`Import dibatalkan, ${masalah.length} masalah:\n- ${masalah.join('\n- ')}`);
    }

    /** Bagian contoh: seluruhnya disalin, hanya `jumlahSoal` yang dihitung ulang. */
    const isiBagian = bagianAsli.map((b) => ({
      ...b,
      jumlahSoal: soal.filter((s) => s.bagian === b.nomor).length,
    }));

    await prisma.$transaction(
      async (tx) => {
        const def = await tx.testDefinition.upsert({
          where: { code: KODE_CFIT_CONTOH },
          create: {
            code: KODE_CFIT_CONTOH,
            name: 'Tes CFIT — soal contoh (simulasi)',
            type: TestType.CFIT,
            scoringMethod: ScoringMethod.CFIT_IQ,
            durationSeconds: asli.durationSeconds,
            instructions: asli.instructions,
            /**
             * TIDAK PERNAH aktif. Definisi ini tidak punya kunci jawaban, jadi
             * kandidat yang menerimanya akan dihitung salah pada setiap soal —
             * tanpa satu pun error. Halaman Simulasi psikotes memanggilnya lewat
             * jalur tersendiri yang memang mengizinkan definisi non-aktif.
             */
            isActive: false,
          },
          update: {
            name: 'Tes CFIT — soal contoh (simulasi)',
            durationSeconds: asli.durationSeconds,
            instructions: asli.instructions,
            isActive: false,
          },
        });

        await tx.testItem.deleteMany({ where: { testDefinitionId: def.id } });

        /** Nomor di dalam bagiannya — angka yang tercetak pada gambarnya. */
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
                create: Array.from({ length: s.jumlahOpsi }, (_, k) => ({
                  optionKey: hurufOpsi(k),
                  dimension: 'IQ',
                  statement: `Pilihan ${hurufOpsi(k)}`,
                  // TANPA KUNCI. Semuanya 0 — lihat catatan di kepala berkas.
                  weight: 0,
                  displayOrder: k,
                })),
              },
            },
          });
        }

        await tx.testDefinition.update({
          where: { id: def.id },
          data: {
            config: {
              jumlahSoal: soal.length,
              durasiTesDetik: durasiTesCfit(isiBagian),
              bagian: isiBagian,
              /** Penanda supaya siapa pun yang membaca config tahu ini bukan bank soal. */
              contoh: true,
            },
          },
        });
      },
      { timeout: 120_000, maxWait: 30_000 },
    );

    console.log(`Berhasil import ${soal.length} soal contoh ke ${KODE_CFIT_CONTOH}.`);
    for (const b of isiBagian) {
      const milik = soal.filter((s) => s.bagian === b.nomor);
      const menit = Math.round((b.detik / 60) * 10) / 10;
      const opsi = [...new Set(milik.map((s) => s.jumlahOpsi))].sort().join('/');
      console.log(
        `  Bagian ${b.nomor} ${b.label.padEnd(14)} ${String(b.jumlahSoal).padStart(2)} contoh ` +
          `(soal ${milik.map((s) => s.nomor).join(', ')}), ${opsi} pilihan, ` +
          `pilih ${b.jumlahJawaban} huruf, ${b.detik} detik (${menit} menit)`,
      );
    }
    console.log(
      '\nTanpa kunci jawaban — sesi simulasi memang tidak dinilai sama sekali.\n' +
        'Definisi ini sengaja TIDAK aktif: ia hanya bisa dipakai dari halaman\n' +
        'Simulasi psikotes, dan tidak akan pernah muncul di pemetaan lowongan.',
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
