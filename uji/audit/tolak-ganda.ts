/**
 * Reproduksi & pengunci BUG-005 (BUG_AUDIT_REPORT.md) — STAGING SAJA, lewat
 * route HRD sungguhan (server Next dalam proses, login akun uji).
 *
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/tolak-ganda.ts
 *
 *   A. "Tidak lolos" di Progress rekrutmen dikirim DUA KALI SERENTAK.
 *   B. "Tidak lolos" di halaman sesi (DECIDE REJECTED) ditekan DUA KALI berturut.
 * Yang dihitung: surat penolakan tertahan per kandidat (JSONL) dan baris riwayat
 * `tidak_lolos`. Keduanya harus tepat SATU. Keluar 1 kalau menyimpang.
 */
import '../../scripts/_staging-env';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { prisma } from '../../src/lib/prisma';
import { createManualApplication } from '../../src/lib/applications';
import { createTestSession } from '../../src/lib/sessions';
import { closeAttempt, startAttempt } from '../../src/lib/candidate-session';
import { suratDitahan } from '../../src/lib/env';
import { hitungSurat, masukHrd, nyalakanServer } from './_server';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
const PERCOBAAN = Number(process.env.PERCOBAAN ?? 5);
type Id = { lamaran: string[]; sesi: string[]; kandidat?: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };
const simpanId = () => {
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
};

let menyimpang = 0;
function hasil(nama: string, ok: boolean, rinci: string) {
  if (!ok) menyimpang++;
  console.log(`  ${ok ? 'sesuai ' : 'BUG    '} ${nama} — ${rinci}`);
}

async function main() {
  if (!suratDitahan()) throw new Error('Surat staging TIDAK ditahan — berhenti sebelum menulis apa pun.');
  const server = await nyalakanServer();
  const hrd = await masukHrd();
  const admin = await prisma.hrdUser.findFirstOrThrow({ where: { email: 'uji.admin@contoh.test' } });
  const lowongan = await prisma.position.findFirstOrThrow({
    where: { name: { contains: 'Contoh' }, tests: { some: {} }, isActive: true },
    select: { id: true },
  });
  const stamp = Date.now();

  console.log('\nA. "Tidak lolos" dari Progress rekrutmen, dua permintaan serentak');
  let suratGanda = 0;
  let riwayatGanda = 0;
  for (let i = 0; i < PERCOBAAN; i++) {
    const email = `uji-audit.${stamp}.t${i}@contoh.test`;
    const l = await createManualApplication(
      { source: 'REFERENSI', applicantEmail: email, applicantName: `UJI-AUDIT — Tolak ${i + 1}`, positionId: lowongan.id },
      { olehId: admin.id },
    );
    id.lamaran.push(l.id);
    simpanId();
    const badan = { action: 'ABAIKAN', kabar: 'EMAIL', alasanKode: 'BERKAS_TIDAK_LENGKAP', positionId: lowongan.id };
    const r = await Promise.all([hrd(`/api/hrd/lamaran/${l.id}`, badan), hrd(`/api/hrd/lamaran/${l.id}`, badan)]);
    const surat = hitungSurat(email);
    const riwayat = await prisma.riwayatTahap.count({ where: { applicationId: l.id, keadaan: 'tidak_lolos' } });
    if (surat > 1) suratGanda++;
    if (riwayat > 1) riwayatGanda++;
    if (i === 0) console.log(`    contoh: status ${r.map((x) => x.status).join(' & ')}, surat ${surat}, riwayat ${riwayat}`);
  }
  hasil('surat penolakan tepat satu', suratGanda === 0, `${suratGanda}/${PERCOBAAN} kandidat menerima >1 surat`);
  hasil('riwayat tidak_lolos tepat satu', riwayatGanda === 0, `${riwayatGanda}/${PERCOBAAN} lamaran punya >1 baris`);

  console.log('\nB. "Tidak lolos" di halaman sesi (DECIDE REJECTED), ditekan dua kali berturut');
  let decideGanda = 0;
  for (let i = 0; i < PERCOBAAN; i++) {
    const email = `uji-audit.${stamp}.d${i}@contoh.test`;
    const { session } = await createTestSession({ testCodes: ['PAPI'], invitedEmail: email, validForDays: 1, createdById: admin.id });
    id.sesi.push(session.id);
    simpanId();
    const at = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: session.id } });
    await startAttempt(at.id);
    await closeAttempt(at.id, 'TIMEOUT');
    const badan = { action: 'DECIDE', decision: 'REJECTED', alasanKode: 'TEKNIS_BELUM_SESUAI' };
    const r1 = await hrd(`/api/hrd/sessions/${session.id}`, badan);
    const r2 = await hrd(`/api/hrd/sessions/${session.id}`, badan);
    const surat = hitungSurat(email);
    if (surat > 1) decideGanda++;
    if (i === 0) console.log(`    contoh: status ${r1.status} lalu ${r2.status}, surat ${surat}`);
  }
  hasil('DECIDE berulang tidak mengirim surat kedua', decideGanda === 0, `${decideGanda}/${PERCOBAAN} kandidat menerima >1 surat`);

  server?.close();
  console.log(menyimpang ? `\n${menyimpang} pemeriksaan MENYIMPANG.` : '\nSemua sesuai.');
  await prisma.$disconnect();
  process.exit(menyimpang ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  simpanId();
  await prisma.$disconnect();
  process.exit(2);
});
