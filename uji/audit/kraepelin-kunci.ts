/**
 * Reproduksi & pengunci BUG-022 — STAGING SAJA, surat DITAHAN, route `answer`
 * sungguhan di dev:staging.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/kraepelin-kunci.ts
 * Dua jawaban BERBEDA serentak untuk soal Kraepelin kotak yang sama
 * ({angka:4} dan {pindah:true}). Tepat satu boleh menang; yang lain harus
 * ditolak 409 JAWABAN_TERKUNCI, dan yang tersimpan = jawaban si pemenang.
 * Keluar 1 kalau keduanya dijawab 200.
 */
import { pastikanStaging } from './_pengaman';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { prisma } from '../../src/lib/prisma';
import { createTestSession } from '../../src/lib/sessions';
import { startAttempt } from '../../src/lib/candidate-session';
import { BASE } from './_server';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
const PERCOBAAN = Number(process.env.PERCOBAAN ?? 8);
type Id = { lamaran: string[]; sesi: string[]; kandidat?: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };
id.kandidat ??= [];
const simpanId = () => {
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
};

async function main() {
  await pastikanStaging({ server: BASE });
  const admin = await prisma.hrdUser.findFirstOrThrow({ where: { email: 'uji.admin@contoh.test' } });
  let duaMenang = 0;
  let tertukar = 0;
  let kodeLain = 0;
  for (let i = 0; i < PERCOBAAN * 2; i++) {
    // Separuh attempt BARU (urutan dijaga), separuh LAMA (urutan_dijaga = false,
    // dimulai sebelum BUG-023 terbit) — di sana penjaga urutan tidak berlaku.
    const lama = i % 2 === 1;
    const email = `uji-audit.${Date.now()}.kunci${i}@contoh.test`;
    const { session, link } = await createTestSession({ testCodes: ['KRAEPELIN_KOTAK'], invitedEmail: email, validForDays: 1, createdById: admin.id });
    const kandidat = await prisma.candidate.create({ data: { fullName: `UJI-AUDIT — Kunci ${i + 1}`, email } });
    await prisma.testSession.update({ where: { id: session.id }, data: { candidateId: kandidat.id, status: 'PROFILE_COMPLETED' } });
    id.sesi.push(session.id);
    id.kandidat!.push(kandidat.id);
    simpanId();
    const attempt = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: session.id } });
    await startAttempt(attempt.id);
    // milik skrip ini: attempt yang barusan dibuat.
    if (lama) await prisma.testAttempt.update({ where: { id: attempt.id }, data: { urutanDijaga: false } });
    const soal = await prisma.testItem.findFirstOrThrow({ where: { testDefinitionId: attempt.testDefinitionId, isActive: true, itemNumber: 1 } });
    const token = new URL(link).pathname.split('/t/')[1];
    const kirim = async (answer: unknown) => {
      const res = await fetch(`${BASE}/api/candidate/${token}/attempt/${attempt.id}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ testItemId: soal.id, answer }),
      });
      const j = (await res.json().catch(() => ({}))) as { code?: string };
      return { answer, status: res.status, code: j.code };
    };
    const r = await Promise.all([kirim({ angka: 4 }), kirim({ pindah: true })]);
    const menang = r.filter((x) => x.status === 200);
    const tersimpan = (await prisma.rawResponse.findFirst({ where: { testAttemptId: attempt.id, testItemId: soal.id } }))?.answer;
    if (menang.length > 1) duaMenang++;
    if (menang.length === 1 && JSON.stringify(tersimpan) !== JSON.stringify(menang[0].answer)) tertukar++;
    if (r.some((x) => x.status !== 200 && x.code !== 'JAWABAN_TERKUNCI')) kodeLain++;
    console.log(`  ${lama ? 'lama' : 'baru'} ${i + 1}: ${r.map((x) => `${JSON.stringify(x.answer)}→${x.status}${x.code ? ' ' + x.code : ''}`).join(' · ')} · tersimpan ${JSON.stringify(tersimpan)}`);
  }
  const bug = duaMenang > 0 || tertukar > 0 || kodeLain > 0;
  console.log(`\n  ${bug ? 'BUG    ' : 'sesuai '} satu soal hanya punya satu jawaban — ${duaMenang}/${PERCOBAAN * 2} keduanya diterima, ${tertukar} tersimpan bukan milik pemenang, ${kodeLain} yang kalah bukan JAWABAN_TERKUNCI`);
  await prisma.$disconnect();
  process.exit(bug ? 1 : 0);
}
main().catch(async (e) => {
  console.error(e);
  simpanId();
  await prisma.$disconnect();
  process.exit(2);
});
