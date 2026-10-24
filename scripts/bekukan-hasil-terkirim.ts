/**
 * Membekukan hasil psikotes pada tautan hasil-ke-user yang terbit SEBELUM
 * pembekuan ada (keputusan HRD 21 Oktober 2026).
 *
 *   npm run bekukan:hasil-terkirim            lihat rencananya, TANPA menyimpan
 *   npm run bekukan:hasil-terkirim -- --tulis benar-benar menyimpan
 *
 * ## Kenapa perlu
 *
 * Sebelum 21 Oktober 2026 halaman user membaca hasil TERKINI setiap kali
 * dibuka. Sejak norma bisa diganti dan hasil lama dihitung ulang, itu berarti
 * angka yang sudah dibacakan ke user bisa berubah diam-diam. Tautan baru
 * dibekukan saat dikirim; tautan lama baru dibekukan oleh skrip ini. Sampai
 * skrip ini dijalankan, tautan lama tetap dibaca seperti dulu (`dibekukan_pada`
 * kosong = hasil terkini) — tidak ada halaman user yang kosong di jeda deploy.
 *
 * ## Nasib hasil yang sudah dikirim
 *
 * Yang dibekukan adalah NILAI SEKARANG dari setiap hasil yang sudah punya angka,
 * untuk setiap tautan yang mengizinkan psikotes — karena itulah yang sudah bisa
 * dibaca user secara langsung sampai hari ini. Skrip memisahkan dua kelompok:
 *
 *   - dihitung SEBELUM surat terakhir → persis yang dikirim;
 *   - dihitung SESUDAH surat terakhir (tes yang selesai belakangan, atau hasil
 *     yang dihitung ulang) → yang terakhir terlihat user, dibekukan saat
 *     pemindahan, bukan saat dikirim. Angka saat surat berangkat tidak bisa
 *     disusun ulang dengan pasti, dan menebaknya berarti mengarang hasil.
 *
 * Tautan tanpa `last_sent_at` (suratnya dulu gagal) ikut dibekukan dengan cara
 * yang sama: kiriman ulang dari "Surat belum terkirim" dulu tidak mengisi
 * kolom itu, jadi user-nya bisa saja sudah membaca hasilnya.
 *
 * Aman diulang: tautan yang `dibekukan_pada`-nya terisi dilewati.
 */

// Pengaman produksi (putaran 8, 24 Oktober 2026): skrip ini MENULIS ke database.
import { pastikanSasaran } from './_sasaran';
pastikanSasaran({ menulis: process.argv.includes('--tulis') });
import { PrismaClient, ResultStatus } from '@prisma/client';

const TULIS = process.argv.includes('--tulis');
const STATUS_BISA_BEKU: ResultStatus[] = [
  ResultStatus.CALCULATED,
  ResultStatus.CONFIRMED,
  ResultStatus.FLAGGED_FOR_PSYCHOLOGIST,
];

/** Sama dengan `bagianIzin()`: daftar kosong = tautan lama = psikotes + ujian. */
const izinPsikotes = (bagian: string[]) => bagian.length === 0 || bagian.includes('PSIKOTES');

async function main() {
  const prisma = new PrismaClient();
  try {
    const tautan = await prisma.resultLink.findMany({
      where: { dibekukanPada: null },
      select: {
        id: true,
        nama: true,
        lastSentAt: true,
        bagian: true,
        testSessionId: true,
        testSession: {
          select: {
            candidate: { select: { fullName: true } },
            invitedEmail: true,
            attempts: {
              select: {
                result: {
                  select: {
                    id: true,
                    status: true,
                    summary: true,
                    warnings: true,
                    normTableId: true,
                    formulaVersion: true,
                    calculationRun: true,
                    calculatedAt: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    let sebelum = 0;
    let sesudah = 0;
    let tanpaIzin = 0;
    console.log(`${tautan.length} tautan hasil belum dibekukan.\n`);

    for (const t of tautan) {
      const hasil = t.testSession.attempts
        .map((a) => a.result)
        .filter((r): r is NonNullable<typeof r> => !!r && STATUS_BISA_BEKU.includes(r.status));
      const kandidat = t.testSession.candidate?.fullName ?? t.testSession.invitedEmail ?? '(tanpa nama)';
      if (!izinPsikotes(t.bagian)) {
        tanpaIzin += 1;
        console.log(`  - ${kandidat} → ${t.nama}: psikotes tidak diizinkan, hanya ditandai beku`);
      } else {
        const batas = t.lastSentAt?.getTime() ?? null;
        const s1 = hasil.filter((r) => batas !== null && r.calculatedAt && r.calculatedAt.getTime() <= batas).length;
        sebelum += s1;
        sesudah += hasil.length - s1;
        console.log(
          `  - ${kandidat} → ${t.nama}: ${hasil.length} hasil (${s1} persis yang dikirim, ` +
            `${hasil.length - s1} dihitung sesudah surat terakhir${t.lastSentAt ? '' : ' / surat tercatat gagal'})`,
        );
      }

      if (!TULIS) continue;
      await prisma.$transaction(async (tx) => {
        if (izinPsikotes(t.bagian) && hasil.length > 0) {
          await tx.hasilTerkirim.createMany({
            data: hasil.map((r) => ({
              resultLinkId: t.id,
              testResultId: r.id,
              summary: r.summary ?? undefined,
              warnings: r.warnings ?? undefined,
              normTableId: r.normTableId,
              formulaVersion: r.formulaVersion,
              calculationRun: r.calculationRun,
              calculatedAt: r.calculatedAt,
              sumber: 'PINDAHAN',
            })),
            skipDuplicates: true,
          });
        }
        await tx.resultLink.update({ where: { id: t.id }, data: { dibekukanPada: new Date() } });
      });
    }

    console.log(
      `\nRingkasan: ${sebelum} hasil persis yang dikirim, ${sesudah} hasil dihitung sesudah surat terakhir ` +
        `(dibekukan dengan nilai sekarang), ${tanpaIzin} tautan tanpa izin psikotes.`,
    );
    console.log(TULIS ? 'Tersimpan.' : 'Belum disimpan — jalankan dengan -- --tulis.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
