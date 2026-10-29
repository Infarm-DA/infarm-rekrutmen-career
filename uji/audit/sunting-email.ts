/**
 * Reproduksi & pengunci "Ubah data" menimpa sumber EMAIL (29 Oktober 2026) —
 * STAGING SAJA, surat DITAHAN, route sungguhan di dev:staging.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/sunting-email.ts
 * A. Lamaran EMAIL disunting dengan kotak sumber "Referensi" → tetap EMAIL,
 *    dan lampirannya tidak ditolak sebagai "bukan dari email".
 * B. Lamaran yang SUDAH tertimpa (Referensi + UID mailbox, tanpa kembar):
 *    lampirannya bisa dibuka, dan disunting lagi → pulih jadi EMAIL.
 * C. Sama dengan B tapi kembarannya (EMAIL, Message-ID sama) sudah ada →
 *    disunting tidak galat, sumbernya dibiarkan (kunci unik).
 */
import { pastikanStaging } from './_pengaman';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { prisma } from '../../src/lib/prisma';
import { BASE, masukHrd } from './_server';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
type Id = { lamaran: string[]; sesi: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };
let tidak = 0;
const hasil = (n: string, ok: boolean, r: string) => {
  if (!ok) tidak++;
  console.log(`  ${ok ? 'sesuai ' : 'BUG    '} ${n} — ${r}`);
};

async function main() {
  await pastikanStaging({ server: BASE });
  const hrd = await masukHrd();
  const stamp = Date.now();
  const buat = (label: string, source: 'EMAIL' | 'REFERENSI', msgId = `<uji-audit.${stamp}.${label}@contoh.test>`) =>
    prisma.application.create({
      data: {
        source, externalId: msgId, applicantEmail: `uji-audit.${stamp}.${label}@contoh.test`, applicantName: `UJI-AUDIT — Sunting ${label}`,
        receivedAt: new Date(), imapUid: 999_999_000 + Math.floor(Math.random() * 999), uidValidity: '1', mailbox: 'INBOX',
        attachments: { create: [{ filename: 'CV.pdf', mimeType: 'application/pdf', sizeBytes: 100_000, imapPartId: '2' }] },
      },
      select: { id: true, applicantEmail: true, receivedAt: true, attachments: { select: { id: true } } },
    });
  const sunting = (l: { id: string; applicantEmail: string; receivedAt: Date }) =>
    hrd(`/api/hrd/lamaran/${l.id}`, {
      action: 'SUNTING', applicantName: 'UJI-AUDIT — Nama dibetulkan', applicantEmail: l.applicantEmail, phone: '', positionId: null,
      source: 'REFERENSI', sourceLain: '', sourceUrl: '', receivedAt: new Date(l.receivedAt.getTime() + 7 * 3_600_000).toISOString().slice(0, 10), note: '',
    });
  const lampiran = async (l: { id: string; attachments: { id: string }[] }) => {
    const r = await hrd.buka(`/api/hrd/lamaran/${l.id}/lampiran/${l.attachments[0].id}?tampil=1`);
    return { status: r.status, bukanEmail: /bukan dari email/.test(r.html), teks: r.html.slice(0, 80) };
  };
  const sumber = async (lid: string) => (await prisma.application.findUniqueOrThrow({ where: { id: lid }, select: { source: true } })).source;

  const A = await buat('a', 'EMAIL');
  const B = await buat('b', 'REFERENSI');
  const msgC = `<uji-audit.${stamp}.c@contoh.test>`;
  const C = await buat('c', 'REFERENSI', msgC);
  const Ckembar = await buat('ckembar', 'EMAIL', msgC);
  id.lamaran.push(A.id, B.id, C.id, Ckembar.id);
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));

  console.log('A. lamaran EMAIL disunting');
  const ra = await sunting(A);
  hasil('simpan berhasil', ra.status === 200, `${ra.status} ${String(ra.json.message ?? '')}`);
  hasil('sumber tetap EMAIL', (await sumber(A.id)) === 'EMAIL', await sumber(A.id));
  const la = await lampiran(A);
  hasil('CV tidak ditolak sebagai "bukan dari email"', !la.bukanEmail, `${la.status} ${la.teks}`);

  console.log('\nB. lamaran yang sumbernya sudah tertimpa (tanpa kembar)');
  const lb = await lampiran(B);
  hasil('CV tidak ditolak sebagai "bukan dari email"', !lb.bukanEmail, `${lb.status} ${lb.teks}`);
  const rb = await sunting(B);
  hasil('disunting lagi → pulih jadi EMAIL', rb.status === 200 && (await sumber(B.id)) === 'EMAIL', `${rb.status} ${await sumber(B.id)}`);

  console.log('\nC. sudah tertimpa DAN kembarannya ada');
  const rc = await sunting(C);
  hasil('simpan tidak galat, sumber dibiarkan', rc.status === 200 && (await sumber(C.id)) === 'REFERENSI', `${rc.status} ${await sumber(C.id)}`);

  const mb = readFileSync('src/lib/mailbox.ts', 'utf8');
  hasil('Tarik email mencari Message-ID apa pun sumbernya (tidak membuat kembar)', /externalId: messageId,\s*OR: \[\{ source: ApplicationSource\.EMAIL \}, \{ imapUid: \{ not: null \} \}\]/.test(mb), 'statis');
  await prisma.$disconnect();
  process.exit(tidak ? 1 : 0);
}
main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(2);
});
