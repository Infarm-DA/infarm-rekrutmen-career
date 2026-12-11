/**
 * Pembersih data uji audit — STAGING SAJA.
 *
 *   npx tsx uji/audit/bersihkan.ts          # lihat saja
 *   npx tsx uji/audit/bersihkan.ts --hapus  # hapus
 *
 * Yang dihapus HANYA yang id-nya tercatat di uji/hasil/audit-ids.json DAN masih
 * bertanda uji-audit (nama "UJI-AUDIT —" atau alamat `uji-audit.*@contoh.test`)
 * — dua syarat, supaya id yang salah catat tidak menghapus data lain.
 * Turunannya ikut lewat cascade (attempt, jawaban, review_logs, riwayat, kiriman).
 */
import { pastikanStaging } from './_pengaman';
import { existsSync, readFileSync, unlinkSync } from 'node:fs';
import { prisma } from '../../src/lib/prisma';

// E2E memakai berkasnya sendiri (UJI_BERKAS_ID=uji/hasil/e2e-ids.json).
const BERKAS_ID = process.argv.includes('--e2e') ? 'uji/hasil/e2e-ids.json' : (process.env.UJI_BERKAS_ID ?? 'uji/hasil/audit-ids.json');

async function main() {
  await pastikanStaging();
  const hapus = process.argv.includes('--hapus');
  if (!existsSync(BERKAS_ID)) {
    console.log('Tidak ada uji/hasil/audit-ids.json — tidak ada yang dibersihkan.');
    return;
  }
  const id = JSON.parse(readFileSync(BERKAS_ID, 'utf8')) as { lamaran: string[]; sesi: string[]; kandidat?: string[]; hrd?: string[]; penilai?: string[]; lowongan?: string[]; tautan?: string[] };
  // Lowongan uji E2E — posisinya berawalan UJI-AUDIT.
  const lowongan = await prisma.position.findMany({
    where: { id: { in: id.lowongan ?? [] }, posisi: { startsWith: 'UJI-AUDIT —' } },
    select: { id: true },
  });
  // User peminta uji (BUG-020) — penilai interview pada lowongan Contoh.
  const penilai = await prisma.positionUser.findMany({
    where: { id: { in: id.penilai ?? [] }, email: { startsWith: 'uji-audit.' } },
    select: { id: true },
  });
  // Tautan /s/ tanpa lamaran (audit tampilan ponsel) — alamat tujuannya uji-audit.
  const tautan = await prisma.screeningSubmission.findMany({
    where: { id: { in: id.tautan ?? [] }, applicationId: null, emailTujuan: { startsWith: 'uji-audit.' } },
    select: { id: true },
  });
  // Akun HRD uji (BUG-007) — dibuat login-batas.ts, tidak pernah dipakai apa pun.
  const akun = await prisma.hrdUser.findMany({
    where: { id: { in: id.hrd ?? [] }, email: { startsWith: 'uji-audit.' } },
    select: { id: true },
  });
  const percobaan = await prisma.percobaanLogin.count({ where: { email: { startsWith: 'uji-audit.' } } });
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
  console.log(`staging ${process.env.STAGING_PROJECT_REF}: ${akun.length} akun HRD uji, ${lowongan.length} lowongan uji, ${penilai.length} penilai uji, ${percobaan} catatan percobaan login uji, ${lamaran.length} lamaran, ${sesi.length} sesi (${attempt} attempt), ${kandidat.length} kandidat, ${riwayatSesi} baris riwayat bersesi, ${tautan.length} tautan /s/ tanpa lamaran`);
  console.log(`  tercatat tapi tidak bertanda uji (dilewati): ${id.lamaran.length - lamaran.length} lamaran, ${id.sesi.length - sesi.length} sesi`);
  if (!hapus) {
    console.log('Lihat saja. Tambahkan --hapus untuk menghapus.');
    return;
  }
  await prisma.$transaction(async (tx) => {
    // Tautan prescreening/ujian lamaran uji: relasinya ke lamaran SetNull, jadi
    // tanpa ini barisnya tertinggal yatim. Turunannya (form) ikut cascade.
    await tx.screeningSubmission.deleteMany({ where: { applicationId: { in: lamaran.map((l) => l.id) } } });
    await tx.screeningSubmission.deleteMany({ where: { id: { in: tautan.map((t) => t.id) } } });
    await tx.riwayatTahap.deleteMany({ where: { testSessionId: { in: idSesi } } });
    // Catatan "Perpanjang link" sesi uji (review-hrd-10des.ts) — tidak ikut cascade.
    await tx.catatanPengaturan.deleteMany({ where: { jenis: 'PERPANJANG_LINK', sasaran: { in: idSesi.map((s) => `sesi:${s}`) } } });
    await tx.application.deleteMany({ where: { id: { in: lamaran.map((l) => l.id) } } });
    await tx.testSession.deleteMany({ where: { id: { in: idSesi } } });
    // Sesudah sesinya: tautan hasil (cascade dari sesi) menahan penilai (Restrict).
    await tx.positionUser.deleteMany({ where: { id: { in: penilai.map((p) => p.id) } } });
    // Terakhir: lowongan uji (user, paket, template ikut cascade).
    await tx.position.deleteMany({ where: { id: { in: lowongan.map((l) => l.id) } } });
    await tx.candidate.deleteMany({ where: { id: { in: kandidat.map((k) => k.id) } } });
    await tx.percobaanLogin.deleteMany({ where: { email: { startsWith: 'uji-audit.' } } });
    await tx.hrdUser.deleteMany({ where: { id: { in: akun.map((a) => a.id) } } });
  });
  const sisa =
    (await prisma.application.count({ where: { applicantEmail: { startsWith: 'uji-audit.' } } })) +
    (await prisma.testSession.count({ where: { invitedEmail: { startsWith: 'uji-audit.' } } })) +
    (await prisma.candidate.count({ where: { email: { startsWith: 'uji-audit.' } } })) +
    (await prisma.hrdUser.count({ where: { email: { startsWith: 'uji-audit.' } } })) +
    (await prisma.positionUser.count({ where: { email: { startsWith: 'uji-audit.' } } })) +
    (await prisma.position.count({ where: { posisi: { startsWith: 'UJI-AUDIT —' } } })) +
    (await prisma.screeningSubmission.count({ where: { emailTujuan: { startsWith: 'uji-audit.' } } })) +
    (await prisma.percobaanLogin.count({ where: { email: { startsWith: 'uji-audit.' } } }));
  console.log(
    `Dihapus: ${akun.length} akun HRD uji, ${lowongan.length} lowongan uji, ${penilai.length} penilai uji, ${percobaan} catatan percobaan login, ${lamaran.length} lamaran, ${sesi.length} sesi, ${attempt} attempt, ${kandidat.length} kandidat. ` +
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
