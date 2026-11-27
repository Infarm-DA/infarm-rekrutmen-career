/**
 * Tangkapan layar penilaian interview untuk HRD (27 November 2026) — STAGING
 * SAJA, surat DITAHAN (`pastikanStaging()` lewat `mulai()`).
 *
 *   UJI_BASE=http://127.0.0.1:3500 UJI_BASE_URL=http://127.0.0.1:3500 \
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/penilaian-foto/jalan.ts
 *
 * Satu lowongan + satu kandidat "UJI-PENILAIAN —" (@contoh.test), dua penilai.
 * Semuanya lewat route yang sama dengan layar; satu-satunya tulisan langsung ke
 * database: memundurkan `interviewAt` supaya form penilaian terbuka.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { request } from '@playwright/test';
import type { Page } from 'playwright-core';
import { buka, diam, masuk as masukPeramban, mulai, selesai, tamu, tunggu } from '../screenshot/_bersama';
import { aksiLowongan, kirim, lolosCv, masuk, prisma, sesiDari, tabDari } from '../bantu/uji';
import { rebuildResultLink } from '../../src/lib/hasil-token';

const AKAR = 'uji/hasil/penilaian-interview';
const AWALAN = 'UJI-PENILAIAN —';
mkdirSync(AKAR, { recursive: true });
const kode = Date.now().toString(36).slice(-5);

function jamWib(hariLagi: number, jam = '10:00') {
  const d = new Date(Date.now() + 7 * 3600_000 + hariLagi * 86_400_000);
  return `${d.toISOString().slice(0, 10)}T${jam}`;
}

async function foto(p: Page, berkas: string) {
  await diam(p, 800);
  await p.screenshot({ path: join(AKAR, berkas), fullPage: true });
  console.log(`  ✓ ${berkas}`);
}

async function bukaTabPenilaian(p: Page, link: string) {
  await buka(p, new URL(link).pathname);
  const tab = p.getByRole('button', { name: /Penilaian interview/ }).first();
  if (await tab.count()) await tab.click();
  await tunggu(400);
}

async function main() {
  await mulai();
  const base = process.env.UJI_BASE_URL!;
  const api = await request.newContext({ baseURL: base });
  const anon = await request.newContext({ baseURL: base });
  await masuk(api, 'uji.admin@contoh.test');
  const adminId = (await prisma.hrdUser.findUniqueOrThrow({ where: { email: 'uji.admin@contoh.test' }, select: { id: true } })).id;

  // Lowongan tanpa psikotes & tanpa prescreening → Lolos CV langsung ke Interview.
  const posisi = `${AWALAN} Admin Penjualan ${kode}`;
  const lw = await kirim<{ posisi: { id: string } }>(api, '/api/hrd/lowongan', { jabatan: 'Staff', posisi });
  const positionId = lw.posisi.id;
  const penilai = [
    { nama: `${AWALAN} Budi Santoso`, peran: 'Manajer Penjualan' },
    { nama: `${AWALAN} Sari Wulandari`, peran: 'HR Business Partner' },
  ];
  for (const u of penilai) {
    await aksiLowongan(api, positionId, {
      action: 'USER_TAMBAH',
      nama: u.nama,
      email: `penilaian.${u.nama.split(' ').pop()!.toLowerCase()}.${kode}@contoh.test`,
      peran: u.peran,
      ikutInterview: true,
      terimaPrescreening: false,
      terimaPsikotes: true,
      terimaUjian: true,
    });
  }
  const users = await prisma.positionUser.findMany({
    where: { positionId, isActive: true },
    orderBy: { createdAt: 'asc' },
    select: { id: true, nama: true, email: true },
  });

  const nama = `${AWALAN} Rina Lestari`;
  const email = `penilaian.rina.${kode}@contoh.test`;
  const lam = await kirim<{ id: string }>(api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: nama,
    applicantEmail: email,
    phone: '081234567890',
    positionId,
    tahap: 'BELUM_SCREENING',
    paksa: true,
  });
  const k = { id: lam.id, nama, email, positionId };
  await lolosCv({ api, page: null as never, id: adminId, email: 'uji.admin@contoh.test' }, k);
  console.log('tab sesudah Lolos CV:', (await tabDari(k.id)).tab);

  await kirim(api, `/api/hrd/lamaran/${k.id}`, {
    action: 'INTERVIEW_LANGSUNG',
    mulai: jamWib(1),
    menit: 60,
    jenis: 'OFFLINE',
    lokasi: 'Kantor Infarm, Ruang Rapat 2 (contoh)',
    userIds: users.map((u) => u.id),
    kabar: 'EMAIL',
  });
  const sessionId = await sesiDari(k.id);
  const tautan = await prisma.resultLink.findMany({
    where: { testSessionId: sessionId, revokedAt: null },
    select: { tokenId: true, positionUser: { select: { email: true, nama: true } } },
  });
  const link = new Map(tautan.map((t) => [t.positionUser.email, rebuildResultLink(t.tokenId)]));
  const [A, B] = users;
  console.log(`kandidat: ${nama} · sesi ${sessionId} · tautan penilai: ${link.size}`);

  const tm = await tamu(1280, 900);
  const pA = await tm.newPage();
  const pB = await tm.newPage();
  const admin = await masukPeramban('admin', 1440, 900);
  const pH = await admin.newPage();
  const cari = encodeURIComponent(`Rina Lestari`);
  const hrdBaris = async (berkas: string) => {
    await buka(pH, `/hrd/lamaran?tab=INTERVIEW&cari=${cari}`);
    await foto(pH, berkas);
  };
  const hrdTinjau = async (berkas: string) => {
    await buka(pH, `/hrd/lamaran?tab=INTERVIEW&cari=${cari}`);
    const tombol = pH.getByRole('button', { name: 'Tinjau hasil' }).first();
    if ((await tombol.count()) === 0) {
      const menu = pH.getByRole('button', { name: /⋯|Tindakan lain|Menu/ }).first();
      if (await menu.count()) await menu.click();
    }
    await pH.getByRole('button', { name: 'Tinjau hasil' }).first().click();
    await tunggu(2500);
    await diam(pH, 800);
    await pH.screenshot({ path: join(AKAR, berkas) });
    console.log(`  ✓ ${berkas}`);
    await pH.keyboard.press('Escape');
  };

  // 1. Sebelum jam interview — form penilaian belum terbuka.
  await bukaTabPenilaian(pA, link.get(A.email)!);
  await foto(pA, '01-penilai-belum-terbuka.png');
  await hrdBaris('06-hrd-baris-sebelum-interview.png');

  // 2. Jam interview lewat — form terbuka.
  await prisma.testSession.update({ where: { id: sessionId }, data: { interviewAt: new Date(Date.now() - 2 * 3600_000) } });
  await bukaTabPenilaian(pA, link.get(A.email)!);
  await foto(pA, '02-penilai-terbuka.png');

  // 3. Penilai A mengisi.
  const tokenA = new URL(link.get(A.email)!).pathname.split('/u/')[1];
  await kirim(anon, `/api/u/${tokenA}/penilaian`, {
    rekomendasi: 'PASSED',
    catatan: 'Komunikasi jelas, paham target penjualan, siap bekerja lapangan (contoh).',
  });
  await bukaTabPenilaian(pA, link.get(A.email)!);
  await foto(pA, '03-penilai-sudah-mengisi.png');

  // 4. Penilai B: belum mengisi (A sudah), lalu sesudah B mengisi.
  await bukaTabPenilaian(pB, link.get(B.email)!);
  await foto(pB, '04a-penilai-lain-belum-mengisi.png');
  await hrdBaris('07-hrd-baris-1-dari-2.png');
  await hrdTinjau('08-hrd-tinjau-1-dari-2.png');
  const tokenB = new URL(link.get(B.email)!).pathname.split('/u/')[1];
  await kirim(anon, `/api/u/${tokenB}/penilaian`, {
    rekomendasi: 'NEXT_ROUND',
    catatan: 'Perlu dicek lagi pengalaman memakai CRM (contoh).',
  });
  await bukaTabPenilaian(pB, link.get(B.email)!);
  await foto(pB, '04b-penilai-lain-sesudah-mengisi.png');
  await bukaTabPenilaian(pA, link.get(A.email)!);
  await foto(pA, '05-penilai-a-melihat-b-sudah-mengisi.png');

  // 5. HRD — semua penilai sudah mengisi.
  await hrdBaris('09-hrd-baris-2-dari-2.png');
  await hrdTinjau('10-hrd-tinjau-2-dari-2.png');

  console.log(`\nSelesai. Gambar di ${AKAR}/`);
  await api.dispose();
  await anon.dispose();
  await selesai();
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await selesai().catch(() => undefined);
  process.exit(1);
});
