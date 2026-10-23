import { pastikanSasaran } from './_sasaran';
// Pengaman produksi (23 Oktober 2026) — sebelum kueri pertama. Lihat scripts/_sasaran.ts.
pastikanSasaran({ menulis: process.argv.includes('--tulis') });
/**
 * Mengisi `config.bagian[].jumlahJawaban` pada TestDefinition CFIT yang sudah ada.
 *
 *   npm run cfit:jumlah-jawaban            lihat rencananya, TANPA menyimpan
 *   npm run cfit:jumlah-jawaban -- --tulis benar-benar menyimpan
 *
 * Kenapa skrip tersendiri, bukan `npm run import:cfit` saja: importer menolak
 * menimpa bank soal yang sudah dipakai kandidat — dan penolakan itu benar, tidak
 * boleh dilonggarkan. Yang perlu diperbarui di sini bukan soalnya melainkan satu
 * angka di config, yaitu berapa huruf yang harus dipilih kandidat pada tiap
 * bagian (ditetapkan HRD 2 September 2026: bagian klasifikasi minta dua).
 *
 * ANGKANYA TIDAK DIKETIK DI SINI. Ia dihitung dari kunci yang SUDAH tersimpan —
 * `TestItemOption.weight > 0` — jadi ia mustahil berselisih dengan kunci yang
 * dipakai engine menilai. Kalau diketik, satu salah ketik menghasilkan soal yang
 * tidak mungkin dijawab benar oleh siapa pun, tanpa memunculkan error.
 *
 * Aman diulang: hasilnya sama setiap kali, dan soalnya tidak disentuh sama
 * sekali.
 */

import { PrismaClient, ScoringMethod } from '@prisma/client';
import { bacaBagianCfit } from '../src/lib/cfit';

const TULIS = process.argv.includes('--tulis');

async function main() {
  const prisma = new PrismaClient();
  try {
    const daftar = await prisma.testDefinition.findMany({
      where: { scoringMethod: ScoringMethod.CFIT_IQ },
      orderBy: { version: 'asc' },
      select: { id: true, code: true, version: true, config: true },
    });

    if (daftar.length === 0) {
      console.log('Tidak ada TestDefinition dengan metode scoring CFIT_IQ.');
      return;
    }

    for (const def of daftar) {
      const bagian = bacaBagianCfit(def.config);
      if (bagian.length === 0) {
        console.log(`${def.code} v${def.version}: config tidak punya daftar bagian — dilewati.`);
        continue;
      }

      /**
       * Berapa kunci tiap soal, dikelompokkan per bagian. Bagiannya dibaca dari
       * `payload`, sama seperti engine dan route jawaban membacanya.
       */
      const items = await prisma.testItem.findMany({
        where: { testDefinitionId: def.id },
        select: {
          itemNumber: true,
          payload: true,
          options: { select: { weight: true } },
        },
      });

      const kunciPerBagian = new Map<number, Set<number>>();
      for (const item of items) {
        const nomor = (item.payload as { bagian?: number } | null)?.bagian;
        if (typeof nomor !== 'number') continue;
        const banyak = item.options.filter((o) => o.weight > 0).length;
        if (banyak === 0) continue; // soal tanpa kunci: cacat data, bukan bagian dari hitungan
        const kumpulan = kunciPerBagian.get(nomor) ?? new Set<number>();
        kumpulan.add(banyak);
        kunciPerBagian.set(nomor, kumpulan);
      }

      /**
       * Dalam satu bagian, jumlah kunci tiap soal harus sama — angka yang
       * dikirim ke layar berlaku sebagian, dan tidak ada satu angka pun yang
       * benar untuk bagian yang isinya campur.
       */
      const campur = [...kunciPerBagian.entries()].filter(([, r]) => r.size > 1);
      if (campur.length > 0) {
        console.error(
          `${def.code} v${def.version}: bagian ${campur
            .map(([n, r]) => `${n} (kunci ${[...r].sort((a, b) => a - b).join(' dan ')})`)
            .join(', ')} punya soal dengan jumlah kunci berbeda-beda. Tidak diubah — perbaiki ` +
            'bank soalnya dulu.',
        );
        continue;
      }

      const baru = bagian.map((b) => ({
        ...b,
        jumlahJawaban: [...(kunciPerBagian.get(b.nomor) ?? new Set<number>([1]))][0] ?? 1,
      }));

      const berubah = baru.filter(
        (b, i) => b.jumlahJawaban !== (bagian[i]?.jumlahJawaban ?? 1),
      );

      console.log(`\n${def.code} v${def.version}`);
      for (const b of baru) {
        const lama = bagian.find((x) => x.nomor === b.nomor)?.jumlahJawaban ?? 1;
        console.log(
          `  bagian ${b.nomor} ${b.label}: pilih ${b.jumlahJawaban} huruf` +
            (lama === b.jumlahJawaban ? '' : `  (sebelumnya ${lama})`),
        );
      }

      if (berubah.length === 0) {
        console.log('  → sudah sesuai, tidak ada yang diubah.');
        continue;
      }

      if (!TULIS) {
        console.log('  → BELUM disimpan. Ulangi dengan -- --tulis.');
        continue;
      }

      const config = { ...((def.config as Record<string, unknown> | null) ?? {}), bagian: baru };
      await prisma.testDefinition.update({ where: { id: def.id }, data: { config } });
      console.log('  → tersimpan.');
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
