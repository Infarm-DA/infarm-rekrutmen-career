/**
 * Reproduksi & pengunci BUG-014 — STAGING SAJA, surat DITAHAN.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/jatah-ujian.ts
 * Jatah email 150/jam dipenuhi dengan 150 baris kiriman tiruan milik satu
 * lamaran UJI-AUDIT (terhapus bersama lamarannya — relasinya cascade), lalu
 * "Kirim tautan … lewat email" diminta. Harus ditolak 409 SEBELUM tautan
 * terbit, dan tanpa surat. Keluar 1 kalau tetap terkirim.
 */
import { pastikanStaging } from './_pengaman';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { prisma } from '../../src/lib/prisma';
import { createManualApplication } from '../../src/lib/applications';
import { BATAS_EMAIL_SEKALI } from '../../src/lib/template-kiriman';
import { BASE, hitungSurat, masukHrd } from './_server';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
type Id = { lamaran: string[]; sesi: string[]; kandidat?: string[]; hrd?: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };
const simpanId = () => {
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
};

async function main() {
  await pastikanStaging({ server: BASE });
  const admin = await prisma.hrdUser.findFirstOrThrow({ where: { email: 'uji.admin@contoh.test' } });
  const stamp = Date.now();
  const penampung = await createManualApplication(
    { source: 'REFERENSI', applicantEmail: `uji-audit.${stamp}.jatah@contoh.test`, applicantName: 'UJI-AUDIT — Penampung jatah' },
    { olehId: admin.id },
  );
  const sasaran = await createManualApplication(
    { source: 'REFERENSI', applicantEmail: `uji-audit.${stamp}.tautan@contoh.test`, applicantName: 'UJI-AUDIT — Tautan' },
    { olehId: admin.id },
  );
  id.lamaran.push(penampung.id, sasaran.id);
  simpanId();
  const sejak = new Date(Date.now() - 3_600_000);
  const lain = await prisma.kirimanKandidat.count({ where: { saluran: 'EMAIL', status: { in: ['TERKIRIM', 'GAGAL'] }, pada: { gte: sejak } } });
  await prisma.kirimanKandidat.createMany({
    data: Array.from({ length: Math.max(0, BATAS_EMAIL_SEKALI - lain) }, () => ({
      applicationId: penampung.id, jenis: 'UJIAN' as const, saluran: 'EMAIL' as const, tujuan: penampung.applicantEmail, isi: 'UJI-AUDIT', status: 'TERKIRIM' as const,
    })),
  });
  const hrd = await masukHrd();
  const suratSebelum = hitungSurat(sasaran.applicantEmail);
  const tautanSebelum = await prisma.screeningSubmission.count({ where: { applicationId: sasaran.id } });
  const r = await hrd('/api/hrd/screening/tautan', { applicationId: sasaran.id, kirimEmail: true, jenis: 'FORM', validForDays: 7 });
  await new Promise((ok) => setTimeout(ok, 1_500));
  const terbit = (await prisma.screeningSubmission.count({ where: { applicationId: sasaran.id } })) - tautanSebelum;
  const surat = hitungSurat(sasaran.applicantEmail) - suratSebelum;
  const bug = r.status !== 409 || terbit > 0 || surat > 0;
  console.log(`  jatah terpakai ${BATAS_EMAIL_SEKALI}/${BATAS_EMAIL_SEKALI} → status ${r.status} "${String(r.json.message ?? '').slice(0, 70)}", tautan terbit ${terbit}, surat ${surat}`);
  console.log(`\n  ${bug ? 'BUG    ' : 'sesuai '} kirim tautan lewat email menghormati jatah 150/jam`);
  // milik skrip ini: kiriman tiruan penampung (juga ikut terhapus bersama lamarannya).
  await prisma.kirimanKandidat.deleteMany({ where: { applicationId: penampung.id } });
  await prisma.$disconnect();
  process.exit(bug ? 1 : 0);
}
main().catch(async (e) => {
  console.error(e);
  simpanId();
  await prisma.$disconnect();
  process.exit(2);
});
