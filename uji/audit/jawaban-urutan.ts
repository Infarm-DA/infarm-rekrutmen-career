/**
 * Reproduksi & pengunci BUG-008 (BUG_AUDIT_REPORT.md) — STAGING SAJA, lewat
 * peramban sungguhan ke server Next dalam proses.
 *
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/jawaban-urutan.ts
 *
 * DISC: pilih "paling" lalu "kurang" pada blok pertama, sementara permintaan
 * `/answer` PERTAMA ditahan jaringan 2,5 detik (meniru dua lambda yang selesai
 * tidak berurutan). Jawaban yang tersimpan harus yang TERAKHIR dipilih —
 * paling DAN kurang terisi. Keluar 1 kalau tidak.
 */
import '../../scripts/_staging-env';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { prisma } from '../../src/lib/prisma';
import { createTestSession } from '../../src/lib/sessions';
import { suratDitahan } from '../../src/lib/env';
import { BASE, nyalakanServer } from './_server';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
const PERCOBAAN = Number(process.env.PERCOBAAN ?? 3);
type Id = { lamaran: string[]; sesi: string[]; kandidat?: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };
id.kandidat ??= [];
const simpanId = () => {
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
};

async function main() {
  if (!suratDitahan()) throw new Error('Surat staging TIDAK ditahan — berhenti sebelum menulis apa pun.');
  const server = await nyalakanServer();
  const peramban = await chromium.launch();
  const admin = await prisma.hrdUser.findFirstOrThrow({ where: { email: 'uji.admin@contoh.test' } });
  let tertimpa = 0;

  for (let i = 0; i < PERCOBAAN; i++) {
    const email = `uji-audit.${Date.now()}.urut${i}@contoh.test`;
    const { session, link } = await createTestSession({ testCodes: ['DISC'], invitedEmail: email, validForDays: 1, createdById: admin.id });
    const kandidat = await prisma.candidate.create({ data: { fullName: `UJI-AUDIT — Urutan ${i + 1}`, email } });
    await prisma.testSession.update({ where: { id: session.id }, data: { candidateId: kandidat.id, status: 'PROFILE_COMPLETED' } });
    id.sesi.push(session.id);
    id.kandidat!.push(kandidat.id);
    simpanId();
    const attempt = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: session.id } });

    const page = await peramban.newPage();
    let ke = 0;
    let selesai = 0;
    page.on('requestfinished', (q) => {
      if (q.url().endsWith('/answer')) selesai++;
    });
    page.on('requestfailed', (q) => {
      if (q.url().endsWith('/answer')) selesai++;
    });
    await page.route('**/api/candidate/**/answer', async (r) => {
      ke++;
      if (ke === 1) await new Promise((ok) => setTimeout(ok, 2_500));
      await r.continue();
    });
    await page.goto(`${BASE}${new URL(link).pathname}/test/${attempt.id}`, { waitUntil: 'networkidle', timeout: 180_000 });
    const tombol = page.getByRole('button', { name: /Mulai test sekarang/ });
    for (let j = 0; ; j++) {
      const mulai = page.waitForResponse((r) => r.url().endsWith('/start'), { timeout: 10_000 });
      await tombol.click({ timeout: 120_000 }).catch(() => undefined);
      if (await mulai.then(() => true, () => false)) break;
      if (j >= 5) throw new Error('"Mulai" tidak pernah sampai ke server.');
    }
    await page.getByRole('radio', { name: /^Paling sesuai/ }).first().check({ timeout: 60_000 });
    await page.getByRole('radio', { name: /^Kurang sesuai/ }).nth(1).check();
    // Tunggu sampai SEMUA permintaan /answer selesai (bukan jeda tetap): mode
    // dev mengompilasi route-nya saat pertama dipanggil, dan antrean berurut
    // baru mengirim yang kedua sesudah yang pertama kembali.
    await page.waitForTimeout(1_000);
    for (let t = 0; t < 60 && selesai < ke; t++) await page.waitForTimeout(500);
    await page.close();

    const baris = await prisma.rawResponse.findMany({ where: { testAttemptId: attempt.id }, select: { answer: true } });
    const j = baris[0]?.answer as { most?: string | null; least?: string | null } | undefined;
    const lengkap = Boolean(j?.most && j?.least);
    if (!lengkap) tertimpa++;
    console.log(`  percobaan ${i + 1}: /answer dikirim ${ke}×, tersimpan ${JSON.stringify(j)} ${lengkap ? '' : '← tertimpa yang lama'}`);
  }

  await peramban.close();
  server?.close();
  const bug = tertimpa > 0;
  console.log(`\n  ${bug ? 'BUG    ' : 'sesuai '} jawaban terakhir yang tersimpan — ${tertimpa}/${PERCOBAAN} tertimpa jawaban yang lebih lama`);
  await prisma.$disconnect();
  process.exit(bug ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  simpanId();
  await prisma.$disconnect();
  process.exit(2);
});
