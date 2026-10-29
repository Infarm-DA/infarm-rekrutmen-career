/**
 * Reproduksi & pengunci BUG-010 (BUG_AUDIT_REPORT.md) — STAGING SAJA, lewat
 * route EXTRA_TIME sungguhan (server Next dalam proses, login akun uji).
 *
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/tambah-waktu.ts
 *
 * Keputusan HRD 29 Oktober 2026: CFIT dan Kraepelin memakai waktu baku per
 * bagian, jadi "Tambah waktu" DITOLAK untuk keduanya — baik tesnya sedang
 * berjalan maupun sudah tertutup. PAPI jadi kontrol (tetap boleh).
 * Keluar 1 kalau menyimpang.
 */
import '../../scripts/_staging-env';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { prisma } from '../../src/lib/prisma';
import { createTestSession } from '../../src/lib/sessions';
import { closeAttempt, startAttempt } from '../../src/lib/candidate-session';
import { suratDitahan } from '../../src/lib/env';
import { masukHrd, nyalakanServer } from './_server';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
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

  for (const [kode, boleh] of [['CFIT', false], ['KRAEPELIN_KOTAK', false], ['PAPI', true]] as const) {
    for (const keadaan of ['berjalan', 'tertutup'] as const) {
      const { session } = await createTestSession({
        testCodes: [kode],
        invitedEmail: `uji-audit.${Date.now()}.waktu@contoh.test`,
        validForDays: 1,
        createdById: admin.id,
      });
      id.sesi.push(session.id);
      simpanId();
      const at = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: session.id } });
      await startAttempt(at.id);
      if (keadaan === 'tertutup') await closeAttempt(at.id, 'TIMEOUT');
      const r = await hrd(`/api/hrd/sessions/${session.id}`, {
        action: 'EXTRA_TIME',
        attemptId: at.id,
        minutes: 5,
        alasan: 'UJI-AUDIT — percobaan tambah waktu',
      });
      const diterima = r.status === 200;
      hasil(
        `${kode} ${keadaan}: tambah waktu ${boleh ? 'diterima' : 'ditolak'}`,
        diterima === boleh,
        `status ${r.status}${r.json.message ? ` — ${String(r.json.message).slice(0, 100)}` : ''}`,
      );
    }
  }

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
