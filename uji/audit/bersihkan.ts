/**
 * Pembersih data uji audit — STAGING SAJA.
 *
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/bersihkan.ts          # lihat saja
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/bersihkan.ts --hapus  # hapus
 *
 * Yang dihapus HANYA yang id-nya tercatat di uji/hasil/audit-ids.json DAN masih
 * bertanda uji-audit (nama "UJI-AUDIT —" atau alamat `uji-audit.*@contoh.test`)
 * — dua syarat, supaya id yang salah catat tidak menghapus data lain.
 * Turunannya ikut lewat cascade (attempt, jawaban, review_logs, riwayat, kiriman).
 */
import '../../scripts/_staging-env';
import { existsSync, readFileSync, unlinkSync } from 'node:fs';
import { prisma } from '../../src/lib/prisma';

const BERKAS_ID = 'uji/hasil/audit-ids.json';

async function main() {
  const hapus = process.argv.includes('--hapus');
  if (!existsSync(BERKAS_ID)) {
    console.log('Tidak ada uji/hasil/audit-ids.json — tidak ada yang dibersihkan.');
    return;
  }
  const id = JSON.parse(readFileSync(BERKAS_ID, 'utf8')) as { lamaran: string[]; sesi: string[]; kandidat?: string[] };
  const kandidat = await prisma.candidate.findMany({
    where: { id: { in: id.kandidat ?? [] }, email: { startsWith: 'uji-audit.' } },
    select: { id: true },
  });
  const lamaran = await prisma.application.findMany({
    where: {
      id: { in: id.lamaran },
      OR: [{ applicantName: { startsWith: 'UJI-AUDIT —' } }, { applicantEmail: { startsWith: 'uji-audit.' } }],
    },
    select: { id: true, testSessionId: true },
  });
  const sesi = await prisma.testSession.findMany({
    where: { id: { in: id.sesi }, invitedEmail: { startsWith: 'uji-audit.' } },
    select: { id: true },
  });
  const idSesi = sesi.map((s) => s.id);
  const attempt = await prisma.testAttempt.count({ where: { testSessionId: { in: idSesi } } });
  const riwayatSesi = await prisma.riwayatTahap.count({ where: { testSessionId: { in: idSesi } } });
  console.log(`staging ${process.env.STAGING_PROJECT_REF}: ${lamaran.length} lamaran, ${sesi.length} sesi (${attempt} attempt), ${kandidat.length} kandidat, ${riwayatSesi} baris riwayat bersesi`);
  console.log(`  tercatat tapi tidak bertanda uji (dilewati): ${id.lamaran.length - lamaran.length} lamaran, ${id.sesi.length - sesi.length} sesi`);
  if (!hapus) {
    console.log('Lihat saja. Tambahkan --hapus untuk menghapus.');
    return;
  }
  await prisma.$transaction(async (tx) => {
    // Tautan prescreening/ujian lamaran uji: relasinya ke lamaran SetNull, jadi
    // tanpa ini barisnya tertinggal yatim. Turunannya (form) ikut cascade.
    await tx.screeningSubmission.deleteMany({ where: { applicationId: { in: lamaran.map((l) => l.id) } } });
    await tx.riwayatTahap.deleteMany({ where: { testSessionId: { in: idSesi } } });
    await tx.application.deleteMany({ where: { id: { in: lamaran.map((l) => l.id) } } });
    await tx.testSession.deleteMany({ where: { id: { in: idSesi } } });
    await tx.candidate.deleteMany({ where: { id: { in: kandidat.map((k) => k.id) } } });
  });
  const sisa =
    (await prisma.application.count({ where: { applicantEmail: { startsWith: 'uji-audit.' } } })) +
    (await prisma.testSession.count({ where: { invitedEmail: { startsWith: 'uji-audit.' } } })) +
    (await prisma.candidate.count({ where: { email: { startsWith: 'uji-audit.' } } }));
  console.log(
    `Dihapus: ${lamaran.length} lamaran, ${sesi.length} sesi, ${attempt} attempt, ${kandidat.length} kandidat. ` +
      `Sisa bertanda uji-audit di staging: ${sisa}.`,
  );
  unlinkSync(BERKAS_ID);
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
