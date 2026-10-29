/**
 * Reproduksi & pengunci BUG-032 (CFIT `tutup`) — STAGING SAJA, surat DITAHAN,
 * route & peramban ke dev:staging.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/cfit-tutup.ts
 *
 * A. Lewat API: bagian 1 ditutup kandidat sendiri (Lanjut, `tutup: true`),
 *    lalu jawaban bagian 1 dikirim lagi → harus ditolak BAGIAN_LEWAT, bukan
 *    diterima selama 10 detik kelonggaran.
 * B. Kandidat jujur di peramban: menjawab soal terakhir bagian 1 lalu LANGSUNG
 *    Lanjut, sementara /answer tertunda 1,5 dtk → jawabannya tetap tersimpan.
 * Keluar 1 kalau salah satu tidak sesuai.
 */
import { pastikanStaging } from './_pengaman';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { prisma } from '../../src/lib/prisma';
import { createTestSession } from '../../src/lib/sessions';
import { startAttempt } from '../../src/lib/candidate-session';
import { BASE } from './_server';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
type Id = { lamaran: string[]; sesi: string[]; kandidat?: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };
id.kandidat ??= [];
let tidakSesuai = 0;
const hasil = (nama: string, ok: boolean, rinci: string) => {
  if (!ok) tidakSesuai++;
  console.log(`  ${ok ? 'sesuai ' : 'BUG    '} ${nama} — ${rinci}`);
};

async function sesiCfit(adminId: string, label: string) {
  const email = `uji-audit.${Date.now()}.cfit${label}@contoh.test`;
  const { session, link } = await createTestSession({ testCodes: ['CFIT'], invitedEmail: email, validForDays: 1, createdById: adminId });
  const kandidat = await prisma.candidate.create({ data: { fullName: `UJI-AUDIT — CFIT ${label}`, email } });
  await prisma.testSession.update({ where: { id: session.id }, data: { candidateId: kandidat.id, status: 'PROFILE_COMPLETED' } });
  id.sesi.push(session.id);
  id.kandidat!.push(kandidat.id);
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
  const attempt = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: session.id } });
  const token = new URL(link).pathname.split('/t/')[1];
  return { attempt, link, token };
}

async function main() {
  await pastikanStaging({ server: BASE });
  const admin = await prisma.hrdUser.findFirstOrThrow({ where: { email: 'uji.admin@contoh.test' } });

  console.log('A. jawaban sesudah bagian ditutup kandidat sendiri');
  {
    const s = await sesiCfit(admin.id, 'api');
    await startAttempt(s.attempt.id);
    const api = (jalur: string, badan: unknown) =>
      fetch(`${BASE}/api/candidate/${s.token}/attempt/${s.attempt.id}/${jalur}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(badan),
      }).then(async (r) => `${r.status} ${((await r.json().catch(() => ({}))) as { code?: string }).code ?? ''}`.trim());
    const mulai = await api('bagian/1', {});
    const soal = await prisma.testItem.findFirstOrThrow({ where: { testDefinitionId: s.attempt.testDefinitionId, isActive: true, itemNumber: 1 } });
    const satu = await api('answer', { testItemId: soal.id, answer: { pilihan: 'A' } });
    const tutup = await api('bagian/1', { tutup: true });
    const sesudah = await api('answer', { testItemId: soal.id, answer: { pilihan: 'B' } });
    console.log(`  mulai ${mulai} · jawab ${satu} · tutup ${tutup} · jawab lagi ${sesudah}`);
    hasil('jawaban sesudah Lanjut ditolak', sesudah.startsWith('409') && sesudah.includes('BAGIAN_LEWAT'), sesudah);
  }

  console.log('\nB. jawab soal terakhir bagian 1 lalu langsung Lanjut, /answer tertunda');
  {
    const s = await sesiCfit(admin.id, 'peramban');
    const peramban = await chromium.launch();
    const page = await peramban.newPage();
    await page.route('**/api/candidate/**/answer', async (r) => {
      await new Promise((ok) => setTimeout(ok, 1_500));
      await r.continue();
    });
    await page.goto(`${BASE}${new URL(s.link).pathname}/test/${s.attempt.id}`, { waitUntil: 'networkidle', timeout: 180_000 });
    await page.getByRole('button', { name: /Mulai test sekarang/ }).click({ timeout: 120_000 });
    await page.getByRole('button', { name: /^Mulai bagian 1$/ }).click({ timeout: 120_000 });
    const nav = page.getByRole('navigation', { name: 'Soal bagian 1' }).getByRole('button');
    await nav.last().click({ timeout: 60_000 });
    await page.getByRole('button', { name: /^a$/ }).first().click();
    await page.getByRole('button', { name: /^Lanjut ke bagian 2$/ }).click();
    await page.getByRole('button', { name: /^Ya, lanjut ke bagian 2$/ }).click();
    await page.getByRole('button', { name: /^Mulai bagian 2$/ }).waitFor({ timeout: 60_000 });
    await page.waitForTimeout(2_000);
    await peramban.close();
    const n = await prisma.rawResponse.count({ where: { testAttemptId: s.attempt.id } });
    hasil('jawaban terakhir sebelum Lanjut tersimpan', n === 1, `${n} jawaban tersimpan`);
  }

  await prisma.$disconnect();
  process.exit(tidakSesuai ? 1 : 0);
}
main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(2);
});
