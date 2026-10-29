/**
 * Reproduksi & pengunci BUG-023 (BUG_AUDIT_REPORT.md) — STAGING SAJA, surat
 * DITAHAN, lewat route `answer` sungguhan di `npm run dev:staging`.
 *
 *   STAGING_ENV_BERKAS=.env.staging.audit npm run dev:staging      # terminal lain
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/kraepelin-urutan.ts
 *
 * A. Attempt Kraepelin kotak yang DIMULAI sekarang (urutan_dijaga = true):
 *    soal yang melompat ditolak 409 URUTAN_SOAL, soal berikutnya diterima,
 *    kiriman ulang yang sama diterima, kirim lebih awal tidak bisa.
 * B. Attempt LAMA (urutan_dijaga = false — dimulai sebelum deploy): tetap
 *    menerima soal mana pun, seperti dulu.
 * C. Kandidat JUJUR di peramban, koneksi putus beberapa kali di tengah dan
 *    sebagian permintaan tertunda: setiap jawaban tetap tersimpan, berurutan,
 *    tanpa celah.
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
const simpanId = () => {
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
};

let tidakSesuai = 0;
function hasil(nama: string, ok: boolean, rinci: string) {
  if (!ok) tidakSesuai++;
  console.log(`  ${ok ? 'sesuai ' : 'TIDAK  '} ${nama} — ${rinci}`);
}

async function sesiKraepelin(adminId: string, label: string) {
  const email = `uji-audit.${Date.now()}.${label}@contoh.test`;
  const { session, link } = await createTestSession({ testCodes: ['KRAEPELIN_KOTAK'], invitedEmail: email, validForDays: 1, createdById: adminId });
  const kandidat = await prisma.candidate.create({ data: { fullName: `UJI-AUDIT — Kraepelin ${label}`, email } });
  await prisma.testSession.update({ where: { id: session.id }, data: { candidateId: kandidat.id, status: 'PROFILE_COMPLETED' } });
  id.sesi.push(session.id);
  id.kandidat!.push(kandidat.id);
  simpanId();
  const attempt = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: session.id } });
  const soal = await prisma.testItem.findMany({
    where: { testDefinitionId: attempt.testDefinitionId, isActive: true },
    orderBy: { itemNumber: 'asc' },
    select: { id: true, itemNumber: true },
  });
  const token = new URL(link).pathname.split('/t/')[1];
  const jawab = async (nomor: number, answer: unknown = { angka: 3 }) => {
    const res = await fetch(`${BASE}/api/candidate/${token}/attempt/${attempt.id}/answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ testItemId: soal[nomor - 1].id, answer }),
    });
    const j = (await res.json().catch(() => ({}))) as { code?: string };
    return `${res.status}${j.code ? ` ${j.code}` : ''}`;
  };
  const kirim = async () => (await fetch(`${BASE}/api/candidate/${token}/attempt/${attempt.id}/submit`, { method: 'POST' })).status;
  return { attempt, link, soal, jawab, kirim };
}

async function main() {
  await pastikanStaging({ server: BASE });
  const admin = await prisma.hrdUser.findFirstOrThrow({ where: { email: 'uji.admin@contoh.test' } });

  console.log('A. attempt baru (dimulai sesudah fitur terbit)');
  {
    const s = await sesiKraepelin(admin.id, 'baru');
    await startAttempt(s.attempt.id);
    const dijaga = (await prisma.testAttempt.findUniqueOrThrow({ where: { id: s.attempt.id }, select: { urutanDijaga: true } })).urutanDijaga;
    hasil('startAttempt menandai urutan_dijaga', dijaga, String(dijaga));
    const lompat = await s.jawab(2);
    hasil('soal 2 sebelum soal 1 ditolak', lompat === '409 URUTAN_SOAL', lompat);
    const satu = await s.jawab(1);
    hasil('soal 1 diterima', satu === '200', satu);
    const ulang = await s.jawab(1);
    hasil('kiriman ulang soal 1 (isi sama) diterima', ulang === '200', ulang);
    const akhir = await s.jawab(130);
    hasil('soal 130 lebih dulu ditolak', akhir === '409 URUTAN_SOAL', akhir);
    const dua = await s.jawab(2, { pindah: true });
    hasil('soal 2 (PINDAH) diterima', dua === '200', dua);
    const k = await s.kirim();
    hasil('kirim lebih awal tidak bisa (soal terakhir belum terjawab)', k === 403, String(k));
    const n = await prisma.rawResponse.count({ where: { testAttemptId: s.attempt.id } });
    hasil('yang tersimpan hanya soal 1–2', n === 2, `${n} baris`);
  }

  console.log('\nB. attempt lama (dimulai sebelum fitur terbit: urutan_dijaga = false)');
  {
    const s = await sesiKraepelin(admin.id, 'lama');
    await startAttempt(s.attempt.id);
    // milik skrip ini: meniru attempt yang dimulai di deployment lama.
    await prisma.testAttempt.update({ where: { id: s.attempt.id }, data: { urutanDijaga: false } });
    const akhir = await s.jawab(130);
    hasil('soal 130 lebih dulu tetap diterima (perilaku lama)', akhir === '200', akhir);
  }

  console.log('\nC. kandidat jujur di peramban, koneksi putus di tengah');
  {
    const s = await sesiKraepelin(admin.id, 'peramban');
    const peramban = await chromium.launch();
    const page = await peramban.newPage();
    const galatKonsol: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') galatKonsol.push(m.text());
    });
    let ke = 0;
    let gagalDibuat = 0;
    await page.route('**/api/candidate/**/answer', async (r) => {
      ke++;
      // Permintaan ke-4 dan ke-5 putus total (dua kali berturut, soal yang
      // sama diulang antrean); ke-8 tertunda 2 detik; sisanya diacak 0–300 ms.
      if (ke === 4 || ke === 5) {
        gagalDibuat++;
        return r.abort('internetdisconnected');
      }
      await new Promise((ok) => setTimeout(ok, ke === 8 ? 2_000 : Math.random() * 300));
      await r.continue();
    });
    await page.goto(`${BASE}${new URL(s.link).pathname}/test/${s.attempt.id}`, { waitUntil: 'networkidle', timeout: 180_000 });
    const tombol = page.getByRole('button', { name: /Mulai test sekarang/ });
    for (let j = 0; ; j++) {
      const mulai = page.waitForResponse((r) => r.url().endsWith('/start'), { timeout: 10_000 });
      await tombol.click({ timeout: 120_000 }).catch(() => undefined);
      if (await mulai.then(() => true, () => false)) break;
      if (j >= 5) throw new Error('"Mulai" tidak pernah sampai ke server.');
    }
    await page.getByRole('button', { name: /^PINDAH$/i }).waitFor({ timeout: 60_000 });
    const JUMLAH = 20;
    for (let i = 0; i < JUMLAH; i++) {
      if (i === 9) await page.getByRole('button', { name: /^PINDAH$/i }).click();
      else await page.keyboard.press(String(i % 10));
      await page.waitForTimeout(450); // di atas jeda klik runner
    }
    // Tunggu antrean habis (pengulangan berjeda 2 lalu 5 detik).
    for (let t = 0; t < 60; t++) {
      const n = await prisma.rawResponse.count({ where: { testAttemptId: s.attempt.id } });
      if (n >= JUMLAH) break;
      await page.waitForTimeout(1_000);
    }
    await page.close();
    await peramban.close();
    const baris = await prisma.rawResponse.findMany({ where: { testAttemptId: s.attempt.id }, select: { itemNumber: true }, orderBy: { itemNumber: 'asc' } });
    const nomor = baris.map((b) => b.itemNumber);
    const utuh = nomor.length === JUMLAH && nomor.every((n, i) => n === i + 1);
    hasil('semua jawaban tersimpan berurutan tanpa celah', utuh, `${nomor.length}/${JUMLAH} (${ke} permintaan, ${gagalDibuat} sengaja diputus)`);
    hasil('tanpa galat konsol', galatKonsol.filter((g) => !/internetdisconnected|Failed to fetch|ERR_INTERNET/i.test(g)).length === 0, `${galatKonsol.length} pesan (putus yang disengaja dikecualikan)`);
  }

  console.log(`\nid dicatat di ${BERKAS_ID}`);
  console.log(tidakSesuai ? `\n${tidakSesuai} pemeriksaan TIDAK SESUAI.` : '\nSemua sesuai.');
  await prisma.$disconnect();
  process.exit(tidakSesuai ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  simpanId();
  await prisma.$disconnect();
  process.exit(2);
});
