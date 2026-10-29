/**
 * Reproduksi & pengunci BUG-006 (BUG_AUDIT_REPORT.md) — STAGING SAJA, lewat
 * route DECIDE sungguhan (server Next dalam proses, login akun uji).
 *
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/keputusan-tahap.ts
 *
 * Kandidat menyelesaikan psikotes (tab Psikotes) → DECIDE "lanjut interview"
 * HARUS diterima (kontrol). Sesudah pindah ke tab Interview, DECIDE "tidak
 * lolos" dan "cabut keputusan" HARUS ditolak (keputusan HRD 29 Oktober 2026),
 * dan tidak ada surat penolakan yang berangkat. Keluar 1 kalau menyimpang.
 */
import '../../scripts/_staging-env';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { prisma } from '../../src/lib/prisma';
import { createManualApplication } from '../../src/lib/applications';
import { terbitkanLinkTes } from '../../src/lib/lamaran-aksi';
import { closeAttempt, startAttempt } from '../../src/lib/candidate-session';
import { bacaTabSatuLamaran } from '../../src/lib/hitung-tab';
import { paketTahapLowongan } from '../../src/lib/screening-paket';
import { suratDitahan } from '../../src/lib/env';
import { hitungSurat, masukHrd, nyalakanServer } from './_server';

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
  // Lowongan berpsikotes TANPA tes teknis: "lanjut interview" memindahkan ke
  // tab Interview. Dipilih lewat aturan corong yang sama (paketTahapLowongan).
  let lowongan: { id: string } | null = null;
  for (const p of await prisma.position.findMany({ where: { tests: { some: {} }, isActive: true }, select: { id: true } })) {
    const paket = await paketTahapLowongan(p.id);
    if (paket && paket.tes && !paket.ujian) {
      lowongan = p;
      break;
    }
  }
  if (!lowongan) throw new Error('Tidak ada lowongan aktif berpsikotes tanpa tes teknis di staging.');
  const email = `uji-audit.${Date.now()}.keputusan@contoh.test`;
  const l = await createManualApplication(
    { source: 'REFERENSI', applicantEmail: email, applicantName: 'UJI-AUDIT — Keputusan tahap', positionId: lowongan.id },
    { olehId: admin.id },
  );
  id.lamaran.push(l.id);
  simpanId();
  await terbitkanLinkTes({ lamaranId: l.id, olehId: admin.id, validForDays: 7, kirimEmail: false, lewatiGerbang: true });
  const { testSessionId } = await prisma.application.findUniqueOrThrow({ where: { id: l.id }, select: { testSessionId: true } });
  const session = { id: testSessionId! };
  id.sesi.push(session.id);
  simpanId();
  for (const a of await prisma.testAttempt.findMany({ where: { testSessionId: session.id }, orderBy: { sequence: 'asc' } })) {
    await startAttempt(a.id);
    await closeAttempt(a.id, 'TIMEOUT');
  }
  const tab = async () => (await bacaTabSatuLamaran(l.id))?.tab;
  console.log(`\ntab sesudah psikotes selesai: ${await tab()}`);

  const lanjut = await hrd(`/api/hrd/sessions/${session.id}`, { action: 'DECIDE', decision: 'INTERVIEW' });
  hasil('kontrol: di tab Psikotes "lanjut interview" diterima', lanjut.status === 200, `status ${lanjut.status}; tab sekarang ${await tab()}`);

  const surat0 = hitungSurat(email);
  const tolak = await hrd(`/api/hrd/sessions/${session.id}`, { action: 'DECIDE', decision: 'REJECTED', alasanKode: 'TEKNIS_BELUM_SESUAI' });
  const tabSesudahTolak = await tab();
  hasil('di tab Interview "tidak lolos" lewat DECIDE ditolak', tolak.status === 409, `status ${tolak.status}; tab sekarang ${tabSesudahTolak}; pesan: ${String(tolak.json.message ?? '').slice(0, 90)}`);
  hasil('tidak ada surat penolakan yang berangkat', hitungSurat(email) === surat0, `surat penolakan baru: ${hitungSurat(email) - surat0}`);

  const cabut = await hrd(`/api/hrd/sessions/${session.id}`, { action: 'DECIDE', decision: null });
  hasil('di tab Interview "cabut keputusan" ditolak', cabut.status === 409, `status ${cabut.status}; tab sekarang ${await tab()}`);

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
