/**
 * Membuang data uji tertentu dari STAGING (30 November 2026), dikenali dari NAMA.
 *
 *   STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/beres/hapus-data-uji.ts          uji kering
 *   STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/beres/hapus-data-uji.ts --hapus  hapus, satu transaksi
 *
 * Sasaran: lamaran bernama UJI-FDD…, UJI-GANDA…, UJI-OLEH…, "Samaran — Kandidat 38";
 * lowongan bernama "Staff UJI-FDD …" dan "Staff Samaran — Uji Putaran 8" beserta seluruh
 * lamarannya; sesi, kandidat, dan turunannya. Samaran lain, "Panduan —", UJI-PENILAIAN,
 * dan lowongan Contoh tidak disentuh.
 *
 * Impor pertama `../bantu/db` memuat `scripts/_staging-env` (menolak ref produksi);
 * penanda staging diperiksa sebelum apa pun. Skrip BERHENTI tanpa menghapus kalau ada
 * baris di luar sasaran yang ikut berubah (sesi dipakai lamaran lain, lamaran ganda
 * yang menunjuk sasaran, tautan hasil user lowongan sasaran di sesi lain).
 */
import { writeFileSync } from 'node:fs';
import { prisma } from '../bantu/db';
import { pastikanPenanda } from '../../scripts/_staging';

const HAPUS = process.argv.includes('--hapus');
const AWALAN_LAMARAN = ['UJI-FDD', 'UJI-GANDA', 'UJI-OLEH'];
const NAMA_LAMARAN = ['Samaran — Kandidat 38'];
const AWALAN_LOWONGAN = ['Staff UJI-FDD '];
const NAMA_LOWONGAN = ['Staff Samaran — Uji Putaran 8'];
const BERKAS = process.argv.find((a) => a.startsWith('--keluaran='))?.slice(11);

async function sasaran() {
  const lowongan = await prisma.position.findMany({
    where: { OR: [...AWALAN_LOWONGAN.map((a) => ({ name: { startsWith: a } })), { name: { in: NAMA_LOWONGAN } }] },
    select: { id: true, name: true },
  });
  const pos = lowongan.map((p) => p.id);
  const lamaran = await prisma.application.findMany({
    where: {
      OR: [
        ...AWALAN_LAMARAN.map((a) => ({ applicantName: { startsWith: a } })),
        { applicantName: { in: NAMA_LAMARAN } },
        { positionId: { in: pos } },
      ],
    },
    select: { id: true, applicantName: true, testSessionId: true, position: { select: { name: true } } },
  });
  const lam = lamaran.map((l) => l.id);
  const sesiRows = await prisma.testSession.findMany({
    where: { OR: [{ id: { in: lamaran.map((l) => l.testSessionId).filter((x): x is string => Boolean(x)) } }, { applicationId: { in: lam } }, { positionId: { in: pos } }] },
    select: { id: true, candidateId: true },
  });
  const sesi = sesiRows.map((s) => s.id);
  const kandidatCalon = [...new Set(sesiRows.map((s) => s.candidateId).filter((x): x is string => Boolean(x)))];
  // Kandidat dihapus hanya kalau SELURUH sesinya ikut terhapus.
  const kandidat: string[] = [];
  for (const k of kandidatCalon) {
    if ((await prisma.testSession.count({ where: { candidateId: k, id: { notIn: sesi } } })) === 0) kandidat.push(k);
  }
  const userPeminta = (await prisma.positionUser.findMany({ where: { positionId: { in: pos } }, select: { id: true } })).map((u) => u.id);
  return { lowongan, pos, lamaran, lam, sesi, kandidat, userPeminta };
}

type S = Awaited<ReturnType<typeof sasaran>>;

/** Baris di LUAR sasaran yang akan ikut berubah — harus semua nol. */
async function benturan(s: S) {
  return {
    sesiDipakaiLamaranLain: await prisma.application.count({ where: { testSessionId: { in: s.sesi }, id: { notIn: s.lam } } }),
    lamaranGandaMenunjukSasaran: await prisma.application.count({ where: { gandaDariId: { in: s.lam }, id: { notIn: s.lam } } }),
    tautanHasilUserSasaranDiSesiLain: await prisma.resultLink.count({ where: { positionUserId: { in: s.userPeminta }, testSessionId: { notIn: s.sesi } } }),
    screeningSesiSasaranMilikLamaranLain: await prisma.screeningSubmission.count({
      where: { testSessionId: { in: s.sesi }, applicationId: { notIn: s.lam }, NOT: { applicationId: null } },
    }),
  };
}

async function hitung(s: S) {
  const lamOrSesi = { OR: [{ applicationId: { in: s.lam } }, { testSessionId: { in: s.sesi } }] };
  return {
    lowongan: s.pos.length,
    lamaran: s.lam.length,
    sesiTes: s.sesi.length,
    kandidat: s.kandidat.length,
    attempt: await prisma.testAttempt.count({ where: { testSessionId: { in: s.sesi } } }),
    jawaban: await prisma.rawResponse.count({ where: { testAttempt: { testSessionId: { in: s.sesi } } } }),
    hasilTes: await prisma.testResult.count({ where: { testAttempt: { testSessionId: { in: s.sesi } } } }),
    reviewLogs: await prisma.reviewLog.count({ where: { testSessionId: { in: s.sesi } } }),
    hiringProgress: await prisma.hiringProgress.count({ where: { testSessionId: { in: s.sesi } } }),
    tautanHasil: await prisma.resultLink.count({ where: { OR: [{ testSessionId: { in: s.sesi } }, { positionUserId: { in: s.userPeminta } }] } }),
    penilaianInterview: await prisma.penilaianInterview.count({ where: { testSessionId: { in: s.sesi } } }),
    riwayatTahap: await prisma.riwayatTahap.count({ where: { applicationId: { in: s.lam } } }),
    kirimanKandidat: await prisma.kirimanKandidat.count({ where: { applicationId: { in: s.lam } } }),
    jendelaDibuka: await prisma.jendelaDibuka.count({ where: { applicationId: { in: s.lam } } }),
    lamaranDibuka: await prisma.lamaranDibuka.count({ where: { applicationId: { in: s.lam } } }),
    lampiran: await prisma.applicationAttachment.count({ where: { applicationId: { in: s.lam } } }),
    suratTercatat: await prisma.mailDelivery.count({ where: lamOrSesi }),
    screeningSubmission: await prisma.screeningSubmission.count({
      where: { OR: [{ applicationId: { in: s.lam } }, { positionId: { in: s.pos } }, { testSessionId: { in: s.sesi } }] },
    }),
    userPeminta: s.userPeminta.length,
    paketTesLowongan: await prisma.positionTest.count({ where: { positionId: { in: s.pos } } }),
    templateLowongan: await prisma.templateKiriman.count({ where: { positionId: { in: s.pos } } }),
    pemetaanForm: await prisma.positionScreeningForm.count({ where: { positionId: { in: s.pos } } }),
  };
}

/** Pembanding data yang TIDAK boleh berubah: Samaran lain, Panduan, total di luar sasaran. */
async function pembanding(s: S) {
  return {
    lamaranSamaranLain: await prisma.application.count({ where: { applicantName: { startsWith: 'Samaran' }, id: { notIn: s.lam } } }),
    lamaranPanduan: await prisma.application.count({ where: { applicantName: { startsWith: 'Panduan' } } }),
    lamaranLain: await prisma.application.count({ where: { id: { notIn: s.lam } } }),
    sesiLain: await prisma.testSession.count({ where: { id: { notIn: s.sesi } } }),
    lowonganLain: await prisma.position.count({ where: { id: { notIn: s.pos } } }),
  };
}

async function main() {
  await pastikanPenanda(prisma);
  const ref = /postgres\.([a-z0-9]+)/.exec(process.env.DATABASE_URL ?? '')?.[1];
  console.log(`\nData uji STAGING — database ${ref} (${HAPUS ? 'HAPUS' : 'uji kering'})\n`);
  const s = await sasaran();
  const daftar: Record<string, number> = {};
  for (const l of s.lamaran) {
    const k = `${l.applicantName} @ ${l.position?.name ?? '(tanpa lowongan)'}`;
    daftar[k] = (daftar[k] ?? 0) + 1;
  }
  const sebelum = await hitung(s);
  const bentur = await benturan(s);
  const banding = await pembanding(s);
  console.log('Lowongan:', s.lowongan.map((p) => p.name));
  console.log('Lamaran:', daftar);
  console.log('Jumlah baris:', sebelum);
  console.log('Benturan (harus 0):', bentur);
  console.log('Pembanding (tidak boleh berubah):', banding);
  const keluaran: Record<string, unknown> = { ref, lowongan: s.lowongan.map((p) => p.name), lamaran: daftar, sebelum, bentur, banding };

  if (Object.values(bentur).some((n) => n !== 0)) {
    console.log('\nBERHENTI: ada baris di luar sasaran yang akan ikut berubah.');
    process.exitCode = 1;
  } else if (!HAPUS) {
    console.log('\nBELUM ADA YANG DIHAPUS. Ulangi dengan --hapus.\n');
  } else {
    await prisma.$transaction(
      async (tx) => {
        await tx.resultLink.deleteMany({ where: { OR: [{ testSessionId: { in: s.sesi } }, { positionUserId: { in: s.userPeminta } }] } });
        await tx.mailDelivery.deleteMany({ where: { OR: [{ applicationId: { in: s.lam } }, { testSessionId: { in: s.sesi } }] } });
        await tx.screeningSubmission.deleteMany({
          where: { OR: [{ applicationId: { in: s.lam } }, { positionId: { in: s.pos } }, { testSessionId: { in: s.sesi } }] },
        });
        // Lamaran ganda di dalam sasaran saling menunjuk — lepas dulu supaya urutan hapus aman.
        await tx.application.updateMany({ where: { id: { in: s.lam } }, data: { gandaDariId: null } });
        await tx.application.deleteMany({ where: { id: { in: s.lam } } }); // riwayat, kiriman, jendela/lamaran_dibuka, lampiran ikut (Cascade)
        await tx.testSession.deleteMany({ where: { id: { in: s.sesi } } }); // attempt, jawaban, hasil, review_logs, hiring, penilaian ikut (Cascade)
        await tx.position.deleteMany({ where: { id: { in: s.pos } } }); // paket tes, template, user peminta, pemetaan form ikut (Cascade)
        await tx.candidate.deleteMany({ where: { id: { in: s.kandidat } } });
      },
      { timeout: 120_000, maxWait: 30_000 },
    );
    const s2 = await sasaran();
    const sesudah = await hitung(s2);
    const banding2 = await pembanding(s2);
    console.log('\nSesudah:', sesudah);
    console.log('Pembanding sesudah:', banding2);
    keluaran.sesudah = sesudah;
    keluaran.bandingSesudah = banding2;
    const pembandingSama = JSON.stringify(banding) === JSON.stringify(banding2);
    console.log(`Pembanding ${pembandingSama ? 'TETAP' : 'BERUBAH ✗'}`);
    if (!pembandingSama || Object.values(sesudah).some((n) => n !== 0)) process.exitCode = 1;
  }
  if (BERKAS) writeFileSync(BERKAS, JSON.stringify(keluaran, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
