/**
 * Uji "Tim HRD otomatis jadi penilai" (27 November 2026) — STAGING SAJA, surat DITAHAN.
 *
 *   UJI_BASE=http://127.0.0.1:3500 UJI_BASE_URL=http://127.0.0.1:3500 \
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/penilaian-foto/hrd.ts
 *
 * 1. Lowongan BARU lewat route → baris "Tim HRD" (alamat pengirim) ikut dibuat.
 * 2. Undangan interview → kotak HRD menerima SATU surat internal berisi tautan
 *    Lembar Kandidat (/u/…), dan Tim HRD terhitung penilai.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { request } from '@playwright/test';
import { buka, diam, masuk as masukPeramban, mulai, selesai, tamu, tunggu } from '../screenshot/_bersama';
import { aksiLowongan, kirim, lolosCv, masuk, prisma, sesiDari } from '../bantu/uji';
import { NAMA_PENILAI_HRD, alamatPenilaiHrd } from '../../src/lib/hrd-penilai';
import { rebuildResultLink } from '../../src/lib/hasil-token';

const AKAR = 'uji/hasil/penilaian-interview';
const AWALAN = 'UJI-PENILAIAN —';
const kode = Date.now().toString(36).slice(-5);
let gagal = 0;
const cek = (nama: string, ok: boolean, rinci = '') => {
  console.log(`  ${ok ? '✓' : '✗'} ${nama}${rinci ? ` — ${rinci}` : ''}`);
  if (!ok) gagal++;
};
function jamWib(hariLagi: number, jam = '11:00') {
  const d = new Date(Date.now() + 7 * 3600_000 + hariLagi * 86_400_000);
  return `${d.toISOString().slice(0, 10)}T${jam}`;
}

async function main() {
  await mulai();
  const base = process.env.UJI_BASE_URL!;
  const api = await request.newContext({ baseURL: base });
  await masuk(api, 'uji.admin@contoh.test');
  const adminId = (await prisma.hrdUser.findUniqueOrThrow({ where: { email: 'uji.admin@contoh.test' }, select: { id: true } })).id;
  const kotakHrd = alamatPenilaiHrd()!;
  console.log(`alamat Tim HRD (staging): ${kotakHrd}`);

  // 1. Lowongan baru.
  const lw = await kirim<{ posisi: { id: string } }>(api, '/api/hrd/lowongan', { jabatan: 'Staff', posisi: `${AWALAN} Admin HRD ${kode}` });
  const positionId = lw.posisi.id;
  const hrdUser = await prisma.positionUser.findUnique({
    where: { positionId_email: { positionId, email: kotakHrd } },
    select: { nama: true, ikutInterview: true, isActive: true, terimaPsikotes: true, terimaPrescreening: true, terimaUjian: true },
  });
  cek('lowongan baru otomatis punya user Tim HRD', hrdUser?.nama === NAMA_PENILAI_HRD && hrdUser.isActive, JSON.stringify(hrdUser));
  cek('Tim HRD ikut interview, semua "terima hasil" mati',
    !!hrdUser && hrdUser.ikutInterview && !hrdUser.terimaPsikotes && !hrdUser.terimaPrescreening && !hrdUser.terimaUjian);

  await aksiLowongan(api, positionId, {
    action: 'USER_TAMBAH', nama: `${AWALAN} Budi Santoso`, email: `penilaian.budi2.${kode}@contoh.test`,
    peran: 'Manajer Penjualan', ikutInterview: true, terimaPrescreening: false, terimaPsikotes: true, terimaUjian: true,
  });
  const users = await prisma.positionUser.findMany({ where: { positionId, isActive: true, ikutInterview: true }, select: { id: true, email: true } });
  cek('dua penilai tercentang bawaan (Tim HRD + Budi)', users.length === 2);

  // 2. Kandidat → interview → undangan.
  const nama = `${AWALAN} Dimas Pratama`;
  const email = `penilaian.dimas.${kode}@contoh.test`;
  const lam = await kirim<{ id: string }>(api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI', applicantName: nama, applicantEmail: email, phone: '081234567891', positionId, tahap: 'BELUM_SCREENING', paksa: true,
  });
  await lolosCv({ api, page: null as never, id: adminId, email: 'uji.admin@contoh.test' }, { id: lam.id, nama, email, positionId });
  const sejak = new Date();
  await kirim(api, `/api/hrd/lamaran/${lam.id}`, {
    action: 'INTERVIEW_LANGSUNG', mulai: jamWib(1), menit: 60, jenis: 'OFFLINE', lokasi: 'Kantor Infarm (contoh)',
    userIds: users.map((u) => u.id), kabar: 'EMAIL',
  });
  const sessionId = await sesiDari(lam.id);
  const tautanHrd = await prisma.resultLink.findFirst({
    where: { testSessionId: sessionId, revokedAt: null, positionUser: { email: kotakHrd } },
    select: { tokenId: true },
  });
  cek('Tim HRD mendapat tautan Lembar Kandidat', !!tautanHrd);
  const linkHrd = tautanHrd ? rebuildResultLink(tautanHrd.tokenId) : '';

  await tunggu(1500);
  const surat = readFileSync('uji/hasil/surat-dev-staging.jsonl', 'utf8').trim().split('\n').map((b) => JSON.parse(b) as { waktu: string; tujuanAsli: string[]; perihal: string; teks: string })
    .filter((s) => new Date(s.waktu) >= sejak && s.perihal.includes('Dimas Pratama') && s.tujuanAsli.includes(kotakHrd));
  cek('kotak HRD menerima tepat SATU surat internal', surat.length === 1, `${surat.length} surat`);
  cek('surat ke kotak HRD berisi link Lembar Kandidat tanpa login',
    !!surat[0] && !!linkHrd && surat[0].teks.includes(new URL(linkHrd).pathname) && surat[0].teks.includes('tanpa login'));
  if (surat[0]) console.log('\n--- isi surat ke kotak HRD ---\n' + surat[0].teks.split('\n').slice(0, 16).join('\n') + '\n---\n');

  // 3. Tampilan: halaman Tim HRD (form terbuka) dan Tinjau hasil HRD (0 dari 2).
  await prisma.testSession.update({ where: { id: sessionId }, data: { interviewAt: new Date(Date.now() - 3600_000) } });
  if (linkHrd) {
    const p = await (await tamu(1280, 900)).newPage();
    await buka(p, new URL(linkHrd).pathname);
    await diam(p, 800);
    await p.screenshot({ path: join(AKAR, '12-tim-hrd-lembar-kandidat.png'), fullPage: true });
    console.log('  ✓ 12-tim-hrd-lembar-kandidat.png');
  }
  const pH = await (await masukPeramban('admin', 1440, 900)).newPage();
  await buka(pH, `/hrd/lamaran?tab=INTERVIEW&cari=${encodeURIComponent('Dimas Pratama')}`);
  await pH.getByRole('button', { name: 'Tinjau hasil' }).first().click();
  await tunggu(2500);
  await diam(pH, 800);
  const teks = await pH.locator('[role="dialog"]').last().innerText();
  cek('Tinjau hasil: "0 dari 2 penilai mengisi" (Tim HRD terhitung)', teks.includes('0 dari 2 penilai mengisi'));
  cek('Tinjau hasil menyebut Tim HRD', teks.includes(NAMA_PENILAI_HRD));
  await pH.screenshot({ path: join(AKAR, '13-hrd-tinjau-tim-hrd-terhitung.png') });
  console.log('  ✓ 13-hrd-tinjau-tim-hrd-terhitung.png');

  console.log(gagal === 0 ? '\nSEMUA LOLOS' : `\n${gagal} GAGAL`);
  await api.dispose();
  await selesai();
  await prisma.$disconnect();
  process.exit(gagal === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await selesai().catch(() => undefined);
  process.exit(1);
});
