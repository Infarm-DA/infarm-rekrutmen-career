/**
 * Reproduksi & pengunci BUG-028 — STAGING SAJA, surat DITAHAN.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/peran-basi.ts
 * Akun HRD uji SENDIRI (ADMIN) login, lalu perannya diturunkan jadi HRD di
 * database TANPA login ulang. Bilah atas harus langsung mengikuti database:
 * tidak ada lagi menu admin (`adalahAdmin`) dan peran tertulis "HRD".
 * Keluar 1 kalau masih membaca JWT lama. Akun dibuang bersihkan.ts --hapus.
 */
import { pastikanStaging } from './_pengaman';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { hash } from 'bcryptjs';
import { prisma } from '../../src/lib/prisma';
import { roleLabel } from '../../src/lib/labels';
import { BASE, masukHrd } from './_server';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
type Id = { lamaran: string[]; sesi: string[]; kandidat?: string[]; hrd?: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };
id.hrd ??= [];

async function main() {
  await pastikanStaging({ server: BASE });
  const stamp = Date.now();
  const sandi = `Uji-Audit-${stamp}!`;
  const akun = await prisma.hrdUser.create({
    data: { email: `uji-audit.peran.${stamp}@contoh.test`, name: 'UJI-AUDIT — Peran', role: 'ADMIN', passwordHash: await hash(sandi, 12), isActive: true },
  });
  id.hrd!.push(akun.id);
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));

  const hrd = await masukHrd(akun.email, sandi);
  const baca = async () => {
    const html = (await hrd.buka('/hrd/akun')).html.replace(/\\"/g, '"');
    return { admin: html.includes('"adalahAdmin":true'), peran: html.match(/"peran":"([^"]+)"/)?.[1] ?? '?' };
  };
  const awal = await baca();
  console.log(`  sebagai ADMIN: adalahAdmin=${awal.admin} peran=${awal.peran}`);
  // milik skrip ini: akun uji yang barusan dibuat.
  await prisma.hrdUser.update({ where: { id: akun.id }, data: { role: 'HRD' } });
  const turun = await baca();
  const basi = turun.admin || turun.peran !== roleLabel.HRD;
  console.log(`  sesudah diturunkan (tanpa login ulang): adalahAdmin=${turun.admin} peran=${turun.peran}`);
  console.log(`\n  ${basi ? 'BUG    ' : 'sesuai '} bilah atas mengikuti peran di database`);
  await prisma.$disconnect();
  process.exit(!awal.admin ? 2 : basi ? 1 : 0);
}
main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(2);
});
