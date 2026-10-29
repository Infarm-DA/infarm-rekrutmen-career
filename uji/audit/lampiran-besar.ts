/**
 * Pengunci BUG-019 — STAGING SAJA, surat DITAHAN, route lampiran sungguhan.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/lampiran-besar.ts
 * Lamaran EMAIL UJI-AUDIT dengan lampiran tercatat 8 MB (tersandi) harus
 * dijawab 413 + kalimat polos "terlalu besar — buka lewat webmail" SEBELUM
 * mailbox dibuka. (Batas respons 4,5 MB sendiri hanya ada di Vercel — `next
 * dev` tidak membatasinya — jadi kegagalan platformnya tidak bisa diulang di
 * laptop.) Dibuang bersihkan.ts --hapus.
 */
import { pastikanStaging } from './_pengaman';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { prisma } from '../../src/lib/prisma';
import { BASE, masukHrd } from './_server';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
type Id = { lamaran: string[]; sesi: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };

async function main() {
  await pastikanStaging({ server: BASE });
  const stamp = Date.now();
  const lamaran = await prisma.application.create({
    data: {
      source: 'EMAIL', externalId: `<uji-audit.${stamp}.besar@contoh.test>`, applicantEmail: `uji-audit.${stamp}.besar@contoh.test`,
      applicantName: 'UJI-AUDIT — Lampiran besar', receivedAt: new Date(), imapUid: 999_999_999, uidValidity: '1', mailbox: 'INBOX',
      attachments: { create: [{ filename: 'CV-besar.pdf', mimeType: 'application/pdf', sizeBytes: 8_000_000, imapPartId: '2' }] },
    },
    select: { id: true, attachments: { select: { id: true } } },
  });
  id.lamaran.push(lamaran.id);
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
  const hrd = await masukHrd();
  const r = await hrd.buka(`/api/hrd/lamaran/${lamaran.id}/lampiran/${lamaran.attachments[0].id}?tampil=1`);
  console.log(`  lampiran 8 MB → ${r.status} "${r.html.slice(0, 110)}"`);
  const ok = r.status === 413 && /terlalu besar/.test(r.html) && !r.html.trim().startsWith('{');
  console.log(`\n  ${ok ? 'sesuai ' : 'BUG    '} lampiran besar dijawab kalimat yang bisa dibaca, sebelum mailbox dibuka`);
  await prisma.$disconnect();
  process.exit(ok ? 0 : 1);
}
main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(2);
});
