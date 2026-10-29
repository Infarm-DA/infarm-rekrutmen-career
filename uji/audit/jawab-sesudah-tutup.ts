/**
 * Reproduksi & pengunci BUG-009 (BUG_AUDIT_REPORT.md) — STAGING SAJA, lewat
 * route `answer` sungguhan (server Next dalam proses).
 *
 *   npx tsx uji/audit/jawab-sesudah-tutup.ts
 *
 * Tiap percobaan: satu jawaban dikirim lewat HTTP, dan attempt-nya ditutup
 * (closeAttempt) hampir bersamaan dengan jeda acak. Tidak boleh ada jawaban
 * yang tersimpan SESUDAH attempt-nya tertutup — jawaban seperti itu tidak ikut
 * dinilai, dan audit "hitung ulang" membacanya sebagai TIDAK COCOK.
 * Keluar 1 kalau ada.
 */
import { pastikanStaging } from './_pengaman';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { prisma } from '../../src/lib/prisma';
import { createTestSession } from '../../src/lib/sessions';
import { closeAttempt, startAttempt } from '../../src/lib/candidate-session';
import { suratDitahan } from '../../src/lib/env';
import { BASE } from './_server';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
const PERCOBAAN = Number(process.env.PERCOBAAN ?? 12);
type Id = { lamaran: string[]; sesi: string[]; kandidat?: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };
id.kandidat ??= [];
const simpanId = () => {
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
};
const tunda = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

async function main() {
  await pastikanStaging({ server: BASE });
  if (!suratDitahan()) throw new Error('Surat staging TIDAK ditahan — berhenti sebelum menulis apa pun.');
  const admin = await prisma.hrdUser.findFirstOrThrow({ where: { email: 'uji.admin@contoh.test' } });
  let telat = 0;
  let pemanasan = true;

  for (let i = 0; i < PERCOBAAN; i++) {
    const email = `uji-audit.${Date.now()}.tutup${i}@contoh.test`;
    const { session, link } = await createTestSession({ testCodes: ['PAPI'], invitedEmail: email, validForDays: 1, createdById: admin.id });
    const kandidat = await prisma.candidate.create({ data: { fullName: `UJI-AUDIT — Tutup ${i + 1}`, email } });
    await prisma.testSession.update({ where: { id: session.id }, data: { candidateId: kandidat.id, status: 'PROFILE_COMPLETED' } });
    id.sesi.push(session.id);
    id.kandidat!.push(kandidat.id);
    simpanId();
    const attempt = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: session.id } });
    await startAttempt(attempt.id);
    const soal = await prisma.testItem.findFirstOrThrow({
      where: { testDefinitionId: attempt.testDefinitionId, isActive: true },
      orderBy: { itemNumber: 'asc' },
      include: { options: { select: { optionKey: true }, take: 1 } },
    });
    const token = new URL(link).pathname.split('/t/')[1];
    const jawab = () =>
      fetch(`${BASE}/api/candidate/${token}/attempt/${attempt.id}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ testItemId: soal.id, answer: { choice: soal.options[0].optionKey } }),
      });
    if (pemanasan) {
      // Mode dev mengompilasi route saat pertama dipanggil — jangan biarkan itu
      // menentukan siapa yang menang di percobaan pertama.
      await jawab();
      // milik skrip ini: jawaban pemanasan pada attempt yang baru dibuat di atas.
      await prisma.rawResponse.deleteMany({ where: { testAttemptId: attempt.id } });
      pemanasan = false;
    }
    const jeda = Math.floor(Math.random() * 400);
    const [res] = await Promise.all([jawab(), tunda(jeda).then(() => closeAttempt(attempt.id, 'MANUAL'))]);
    const a = await prisma.testAttempt.findUniqueOrThrow({ where: { id: attempt.id }, select: { submittedAt: true, status: true } });
    const r = await prisma.rawResponse.findFirst({ where: { testAttemptId: attempt.id }, select: { answeredAt: true } });
    const sesudah = Boolean(r && a.submittedAt && r.answeredAt > a.submittedAt);
    if (sesudah) telat++;
    console.log(
      `  percobaan ${String(i + 1).padStart(2)} (jeda ${String(jeda).padStart(3)} ms): jawaban ${res.status}, ` +
        `${r ? `tersimpan ${sesudah ? 'SESUDAH' : 'sebelum'} ditutup` : 'tidak tersimpan'}`,
    );
  }
  const bug = telat > 0;
  console.log(`\n  ${bug ? 'BUG    ' : 'sesuai '} jawaban sesudah attempt ditutup — ${telat}/${PERCOBAAN} percobaan`);
  await prisma.$disconnect();
  process.exit(bug ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  simpanId();
  await prisma.$disconnect();
  process.exit(2);
});
