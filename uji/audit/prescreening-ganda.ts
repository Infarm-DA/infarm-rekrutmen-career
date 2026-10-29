/**
 * Reproduksi & pengunci BUG-011 (BUG_AUDIT_REPORT.md) — STAGING SAJA, lewat
 * route kiriman sungguhan (server Next dalam proses, login akun uji).
 *
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/prescreening-ganda.ts
 *
 * Lowongan prescreening mode APLIKASI. "Kirim prescreening" lewat email
 * dikirim DUA KALI SERENTAK untuk satu kandidat. Harus: satu surat, satu
 * tautan prescreening hidup, dan tautan di surat itu tidak dimatikan oleh
 * permintaan kedua. Keluar 1 kalau menyimpang.
 */
import '../../scripts/_staging-env';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { JenisTautan } from '@prisma/client';
import { prisma } from '../../src/lib/prisma';
import { createManualApplication } from '../../src/lib/applications';
import { tandaiLolosCv } from '../../src/lib/lamaran-aksi';
import { suratDitahan } from '../../src/lib/env';
import { hitungSurat, masukHrd, nyalakanServer } from './_server';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
const PERCOBAAN = Number(process.env.PERCOBAAN ?? 4);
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
    where: { isActive: true, modePrescreening: 'APLIKASI', name: { contains: 'Contoh' } },
    select: { id: true, name: true },
  });
  console.log(`lowongan "${lowongan.name}" (prescreening lewat aplikasi)`);

  let suratGanda = 0;
  let tautanGanda = 0;
  for (let i = 0; i < PERCOBAAN; i++) {
    const email = `uji-audit.${Date.now()}.pre${i}@contoh.test`;
    const l = await createManualApplication(
      { source: 'REFERENSI', applicantEmail: email, applicantName: `UJI-AUDIT — Prescreening ${i + 1}`, positionId: lowongan.id },
      { olehId: admin.id },
    );
    id.lamaran.push(l.id);
    simpanId();
    await tandaiLolosCv({ lamaranId: l.id, olehId: admin.id, positionId: lowongan.id });
    const badan = {
      action: 'KIRIM',
      jenis: 'PRESCREENING',
      lamaranId: l.id,
      saluran: 'EMAIL',
      validForDays: 7,
      perihal: 'Prescreening {{posisi}}',
      isi: 'Halo {{nama}}, silakan isi prescreening untuk posisi {{posisi}} di tautan berikut: {{link}}',
    };
    const r = await Promise.all([hrd('/api/hrd/kiriman', badan), hrd('/api/hrd/kiriman', badan)]);
    const surat = hitungSurat(email);
    const tautan = await prisma.screeningSubmission.findMany({
      where: { applicationId: l.id, jenis: JenisTautan.PRESCREENING },
      select: { expiresAt: true },
    });
    const hidup = tautan.filter((t) => t.expiresAt > new Date()).length;
    if (surat > 1) suratGanda++;
    if (tautan.length > 1) tautanGanda++;
    console.log(
      `  percobaan ${i + 1}: status ${r.map((x) => x.status).join(' & ')}, surat ${surat}, ` +
        `tautan diterbitkan ${tautan.length} (hidup ${hidup})`,
    );
  }
  // Kontrol: "Kirim ulang" yang DISENGAJA tetap bisa sesudah jedanya. Tautan
  // uji terakhir dimundurkan 2 menit (baris uji sendiri), lalu dikirim ulang.
  {
    const l = id.lamaran[id.lamaran.length - 1];
    await prisma.screeningSubmission.updateMany({
      where: { applicationId: l, jenis: JenisTautan.PRESCREENING },
      data: { createdAt: new Date(Date.now() - 120_000) },
    });
    const r = await hrd('/api/hrd/kiriman', {
      action: 'KIRIM',
      jenis: 'PRESCREENING',
      lamaranId: l,
      saluran: 'EMAIL',
      validForDays: 7,
      perihal: 'Prescreening {{posisi}}',
      isi: 'Halo {{nama}}, silakan isi prescreening untuk posisi {{posisi}} di tautan berikut: {{link}}',
    });
    const t = await prisma.screeningSubmission.findMany({ where: { applicationId: l, jenis: JenisTautan.PRESCREENING }, select: { expiresAt: true } });
    const hidup = t.filter((x) => x.expiresAt > new Date()).length;
    hasil('kontrol: kirim ulang sesudah jeda tetap boleh', r.status === 200 && t.length === 2 && hidup === 1, `status ${r.status}, tautan ${t.length} (hidup ${hidup})`);
  }
  hasil('satu surat prescreening per kandidat', suratGanda === 0, `${suratGanda}/${PERCOBAAN} kandidat menerima >1 surat`);
  hasil(
    'tautan di surat tidak dimatikan permintaan kedua',
    tautanGanda === 0,
    `${tautanGanda}/${PERCOBAAN} kandidat: tautan pertama diterbitkan lalu dimatikan`,
  );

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
