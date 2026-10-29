/**
 * Reproduksi & pengunci race BUG-001 dan BUG-004 (BUG_AUDIT_REPORT.md) — STAGING SAJA.
 *
 *   npx tsx uji/audit/race-sesi.ts
 *   npx tsx uji/audit/bersihkan.ts --hapus      # buang semua yang dibuat skrip ini
 *
 * Memanggil fungsi aplikasi langsung, serentak, ke database staging — race
 * lewat tombol di layar tidak bisa diulang dengan pasti. Semua yang dibuat
 * berawalan "UJI-AUDIT —" / `uji-audit.*@contoh.test`, dan id-nya dicatat di
 * uji/hasil/audit-ids.json untuk pembersih.
 *
 * Keluar 1 kalau salah satu bug MASIH terjadi — jadi skrip ini juga pengunci
 * sesudah perbaikan.
 */
import { pastikanStaging } from './_pengaman';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { AttemptStatus } from '@prisma/client';
import { prisma } from '../../src/lib/prisma';
import { createManualApplication } from '../../src/lib/applications';
import { AksiLamaranError, terbitkanLinkTes } from '../../src/lib/lamaran-aksi';
import { createTestSession, grantExtraTime, SessionActionError } from '../../src/lib/sessions';
import { bolehBukaAttempt, closeAttempt, MulaiDitolakError, resolveCandidateSession, startAttempt } from '../../src/lib/candidate-session';
import { suratDitahan } from '../../src/lib/env';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
const AWALAN = 'UJI-AUDIT —';
const PERCOBAAN = Number(process.env.PERCOBAAN ?? 8);

type Id = { lamaran: string[]; sesi: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };
function simpanId() {
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
}

let masihBug = 0;
function hasil(nama: string, bug: boolean, rinci: string) {
  if (bug) masihBug++;
  console.log(`  ${bug ? 'BUG    ' : 'aman   '} ${nama} — ${rinci}`);
}
const tokenDari = (link: string) => link.slice(link.lastIndexOf('/t/') + 3);

async function main() {
  await pastikanStaging();
  if (!suratDitahan()) throw new Error('Surat staging TIDAK ditahan — berhenti sebelum menulis apa pun.');
  const hrd = await prisma.hrdUser.findFirstOrThrow({ where: { email: 'uji.admin@contoh.test' } });
  // Lowongan contoh berpaket tes apa pun; gerbang prescreening dilewati
  // (`lewatiGerbang`, jalur Input lamaran) karena yang diuji race-nya.
  const lowongan = await prisma.position.findFirstOrThrow({
    where: { name: { contains: 'Contoh' }, tests: { some: {} }, isActive: true },
    select: { id: true, name: true },
  });
  const stamp = Date.now();
  console.log(`staging: ${process.env.STAGING_PROJECT_REF} · lowongan "${lowongan.name}" · ${PERCOBAAN} percobaan per uji\n`);

  console.log('BUG-001 — dua "Kirim link psikotes" serentak untuk SATU lamaran');
  let sesiGanda = 0;
  let ditolak409 = 0;
  for (let i = 0; i < PERCOBAAN; i++) {
    const email = `uji-audit.${stamp}.${i}@contoh.test`;
    const lamaran = await createManualApplication(
      { source: 'REFERENSI', applicantEmail: email, applicantName: `${AWALAN} Kandidat ${i + 1}`, positionId: lowongan.id },
      { olehId: hrd.id },
    );
    id.lamaran.push(lamaran.id);
    simpanId();
    const kirim = () =>
      terbitkanLinkTes({ lamaranId: lamaran.id, olehId: hrd.id, validForDays: 7, kirimEmail: false, lewatiGerbang: true });
    const r = await Promise.allSettled([kirim(), kirim()]);
    const sesi = await prisma.testSession.findMany({ where: { invitedEmail: email }, select: { id: true } });
    id.sesi.push(...sesi.map((s) => s.id));
    simpanId();
    if (sesi.length > 1) sesiGanda++;
    ditolak409 += r.filter(
      (x) => x.status === 'rejected' && x.reason instanceof AksiLamaranError && x.reason.status === 409,
    ).length;
  }
  hasil('sesi tes per lamaran', sesiGanda > 0, `${sesiGanda}/${PERCOBAAN} lamaran mendapat >1 sesi; ${ditolak409} permintaan kedua ditolak 409`);

  // Pengaman DATABASE (migrasi 20261109100000): sesi mencatat lamarannya, dan
  // sesi KEDUA untuk lamaran yang sama ditolak indeks unik — walau kode yang
  // menulisnya melewati penulisan bersyarat di atas.
  {
    const lamaranUji = id.lamaran.slice(-PERCOBAAN);
    const tercatat = await prisma.testSession.count({ where: { applicationId: { in: lamaranUji } } });
    hasil('sesi baru mencatat application_id', tercatat !== PERCOBAAN, `${tercatat}/${PERCOBAAN} sesi menunjuk lamarannya`);
    const { session: liar } = await createTestSession({
      testCodes: ['PAPI'],
      invitedEmail: `uji-audit.${stamp}.liar@contoh.test`,
      validForDays: 1,
      createdById: hrd.id,
    });
    id.sesi.push(liar.id);
    simpanId();
    let kode = 'tidak ditolak';
    try {
      await prisma.testSession.update({ where: { id: liar.id }, data: { applicationId: lamaranUji[0] } });
    } catch (e) {
      kode = (e as { code?: string }).code ?? (e as Error).message;
    }
    hasil('database menolak sesi kedua untuk satu lamaran', kode !== 'P2002', kode);
  }

  console.log('\nBUG-004a — dua "Mulai" serentak untuk SATU attempt Kraepelin kotak');
  let benihBeda = 0;
  for (let i = 0; i < PERCOBAAN; i++) {
    const { session } = await createTestSession({
      testCodes: ['KRAEPELIN_KOTAK'],
      invitedEmail: `uji-audit.${stamp}.k${i}@contoh.test`,
      validForDays: 1,
      createdById: hrd.id,
    });
    id.sesi.push(session.id);
    simpanId();
    const at = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: session.id } });
    const r = await Promise.allSettled([startAttempt(at.id), startAttempt(at.id)]);
    const akhir = await prisma.testAttempt.findUniqueOrThrow({ where: { id: at.id }, select: { soalSeed: true } });
    const dilihat = r.flatMap((x) => (x.status === 'fulfilled' ? [x.value.soalSeed] : []));
    if (dilihat.some((b) => b !== akhir.soalSeed)) benihBeda++;
  }
  hasil('benih soal yang dilihat = yang dinilai', benihBeda > 0, `${benihBeda}/${PERCOBAAN} percobaan: satu "Mulai" menerima benih yang kemudian ditimpa`);

  console.log('\nBUG-004b — "Mulai" serentak untuk DUA attempt berbeda dalam satu sesi (meniru route start)');
  let duaBerjalan = 0;
  let galatMentah = 0;
  for (let i = 0; i < PERCOBAAN; i++) {
    const { session, link } = await createTestSession({
      testCodes: ['PAPI', 'DISC'],
      invitedEmail: `uji-audit.${stamp}.d${i}@contoh.test`,
      validForDays: 1,
      createdById: hrd.id,
    });
    id.sesi.push(session.id);
    simpanId();
    const attempts = await prisma.testAttempt.findMany({ where: { testSessionId: session.id }, select: { id: true } });
    const route = async (attemptId: string) => {
      const guard = await resolveCandidateSession(tokenDari(link));
      if (!guard.ok) return 'TOKEN';
      const izin = bolehBukaAttempt(guard.session, attemptId);
      if (!izin.boleh) return izin.sebab;
      try {
        await startAttempt(attemptId);
        return 'OK';
      } catch (e) {
        // Yang dijawab route sebagai 409 ADA_YANG_BERJALAN — penolakan rapi.
        if (e instanceof MulaiDitolakError) return e.sebab;
        return `GALAT:${(e as { code?: string }).code ?? (e as Error).message}`;
      }
    };
    const r = await Promise.all(attempts.map((a) => route(a.id)));
    const berjalan = await prisma.testAttempt.count({ where: { testSessionId: session.id, status: AttemptStatus.IN_PROGRESS } });
    if (berjalan > 1) duaBerjalan++;
    if (r.some((x) => x.startsWith('GALAT'))) galatMentah++;
  }
  hasil('paling banyak satu attempt berjalan', duaBerjalan > 0, `${duaBerjalan}/${PERCOBAAN} sesi punya 2 attempt IN_PROGRESS`);
  hasil('penolakan rapi, bukan galat 500', galatMentah > 0, `${galatMentah}/${PERCOBAAN} sesi: satu permintaan berakhir galat mentah (P2002 → 500)`);

  console.log('\nBUG-004c — "Tambah waktu" membuka kembali tes A selagi tes B di sesi yang sama berjalan');
  {
    const { session } = await createTestSession({
      testCodes: ['PAPI', 'DISC'],
      invitedEmail: `uji-audit.${stamp}.g@contoh.test`,
      validForDays: 1,
      createdById: hrd.id,
    });
    id.sesi.push(session.id);
    simpanId();
    const [a, b] = await prisma.testAttempt.findMany({ where: { testSessionId: session.id }, orderBy: { sequence: 'asc' } });
    await startAttempt(a.id);
    await closeAttempt(a.id, 'MANUAL');
    await startAttempt(b.id);
    let sebab = 'tidak ditolak';
    try {
      await grantExtraTime(a.id, 5, hrd.id);
    } catch (e) {
      sebab = e instanceof SessionActionError ? 'SessionActionError' : `GALAT:${(e as { code?: string }).code ?? (e as Error).message}`;
    }
    const berjalan = await prisma.testAttempt.count({ where: { testSessionId: session.id, status: AttemptStatus.IN_PROGRESS } });
    hasil('tambah waktu ditolak rapi', sebab !== 'SessionActionError', `${sebab}; attempt berjalan sesudahnya: ${berjalan}`);
  }

  console.log(`\nid dicatat di ${BERKAS_ID}: ${id.lamaran.length} lamaran, ${id.sesi.length} sesi`);
  console.log(masihBug ? `\n${masihBug} pemeriksaan MASIH BUG.` : '\nSemua aman.');
  await prisma.$disconnect();
  process.exit(masihBug ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  simpanId();
  await prisma.$disconnect();
  process.exit(2);
});
