/**
 * Uji kategori A (17 November 2026): T001, T002, T009, T010, T030.
 *
 * Butuh penampung SMTP 127.0.0.1:2525 (menolak alamat "tolak.*") dan server yang
 * mengirim ke sana (env sementara, kirim langsung). Surat yang diterima dibaca dari
 * berkas JSONL penampung: `UJI_PENAMPUNG`.
 */
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect, prisma, kirim, aksiLowongan, type Hrd } from '../bantu/uji';
import { diLari } from '../bantu/keluaran';
import { naskahBawaan } from '../../src/lib/template-kiriman';

const AWALAN = process.env.UJI_AWALAN ?? 'UJI-KA —';
const EMAIL = process.env.UJI_EMAIL ?? 'uji-ka.';
const PENAMPUNG = process.env.UJI_PENAMPUNG ?? '';
const KELUAR = diLari('tangkap', 'uji/hasil/kategori-a');
mkdirSync(KELUAR, { recursive: true });
const foto = (page: Page, nama: string) => page.screenshot({ path: `${KELUAR}/${nama}.png`, fullPage: false });
const kode = Date.now().toString(36);

type SuratPenampung = { waktu: string; ke: string[]; data: string };
function suratPenampung(alamat: string): SuratPenampung[] {
  if (!existsSync(PENAMPUNG)) return [];
  return readFileSync(PENAMPUNG, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((b) => JSON.parse(b) as SuratPenampung)
    .filter((s) => s.ke.includes(alamat.toLowerCase()));
}
/** Bagian text/plain dari surat mentah, quoted-printable dibuka. */
function bagianPolos(mentah: string): string {
  const m = /Content-Type: text\/plain[^\r\n]*\r\n(?:[^\r\n]+\r\n)*\r\n([\s\S]*?)\r\n--/i.exec(mentah);
  const isi = m?.[1] ?? '';
  return isi.replace(/=\r\n/g, '').replace(/=([0-9A-F]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)));
}
function tokenLink(teks: string): string | null {
  return /\/t\/([A-Za-z0-9._~-]+)/.exec(teks)?.[1] ?? null;
}

let posisiId = '';

async function lowongan(admin: Hrd) {
  if (posisiId) return posisiId;
  const r = await kirim<{ posisi: { id: string } }>(admin.api, '/api/hrd/lowongan', { jabatan: 'Staff', posisi: `${AWALAN} ${kode}` });
  posisiId = r.posisi.id;
  await aksiLowongan(admin.api, posisiId, { action: 'PAKET', testCodes: ['PAPI'] });
  return posisiId;
}

async function lamaran(admin: Hrd, nama: string, email: string, lolos = true) {
  const pos = await lowongan(admin);
  const l = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: nama,
    applicantEmail: email,
    phone: `0812${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`,
    positionId: pos,
    tahap: 'BELUM_SCREENING',
    paksa: true,
  });
  if (lolos) await kirim(admin.api, `/api/hrd/lamaran/${l.id}`, { action: 'LOLOS_CV', positionId: pos });
  return l.id;
}

async function kirimLinkEmail(admin: Hrd, lamaranId: string, harap = 200) {
  const n = naskahBawaan({ jenis: 'PSIKOTES', saluran: 'EMAIL' });
  return kirim<{ email?: { terkirim: boolean } }>(
    admin.api,
    '/api/hrd/kiriman',
    { action: 'KIRIM', jenis: 'PSIKOTES', lamaranId, saluran: 'EMAIL', perihal: n.perihal, isi: n.isi },
    harap,
  );
}

async function sunting(admin: Hrd, lamaranId: string, emailBaru: string) {
  const l = await prisma.application.findUniqueOrThrow({ where: { id: lamaranId } });
  const tgl = new Date(l.receivedAt.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
  await kirim(admin.api, `/api/hrd/lamaran/${lamaranId}`, {
    action: 'SUNTING',
    applicantName: l.applicantName ?? '',
    applicantEmail: emailBaru,
    phone: l.phone ?? '',
    positionId: l.positionId,
    source: 'REFERENSI',
    sourceLain: '',
    sourceUrl: '',
    receivedAt: tgl,
    note: l.note ?? '',
  });
}

const sesiDari = async (id: string) =>
  (await prisma.application.findUniqueOrThrow({ where: { id }, select: { testSessionId: true } })).testSessionId!;

test.beforeAll(() => {
  expect(PENAMPUNG, 'UJI_PENAMPUNG (berkas JSONL penampung SMTP)').not.toBe('');
});

test('T001 + T030: Kirim ulang di Surat belum terkirim ke alamat terkini, teks polos tanpa bintang', async ({ admin }) => {
  const salah = `tolak.${EMAIL}${kode}.a@contoh.test`;
  const benar = `${EMAIL}${kode}.a@contoh.test`;
  const id = await lamaran(admin, `${AWALAN} Andi ${kode}`, salah);
  const r = await kirimLinkEmail(admin, id);
  expect(r.email?.terkirim, 'pengiriman pertama ditolak penampung').toBe(false);
  const sesi = await sesiDari(id);
  const gagal = await prisma.mailDelivery.findFirstOrThrow({ where: { testSessionId: sesi, jenis: 'UNDANGAN_TEST' } });
  expect(gagal.status).toBe('GAGAL');
  expect(gagal.tujuan).toBe(salah);

  await sunting(admin, id, benar);
  await admin.page.goto('/hrd/surat');
  await foto(admin.page, 't001-surat-sesudah-edit');
  await expect(admin.page.getByText(`Sebelumnya gagal ke ${salah}.`)).toBeVisible();

  await kirim(admin.api, `/api/hrd/surat/${gagal.id}`, {});
  const surat = suratPenampung(benar);
  expect(surat.length, 'penampung menerima surat di alamat terkini').toBe(1);
  const polos = bagianPolos(surat[0].data);
  console.log('[T030] teks polos:\n' + polos);
  expect(polos.length, 'bagian teks polos terbaca').toBeGreaterThan(50);
  expect(polos.includes('*'), 'T030: tidak ada tanda bintang di teks polos').toBe(false);
  expect(tokenLink(polos), 'link tetap utuh di teks polos').toBeTruthy();
  expect(/<strong>/.test(surat[0].data.replace(/=\r\n/g, '')), 'HTML tetap menebalkan').toBe(true);

  // Kontrol T002: surat pertama GAGAL (link tidak pernah keluar) → tidak ada peringatan.
  const ulang = await kirim<{ terkirim: boolean }>(admin.api, `/api/hrd/sessions/${sesi}`, { action: 'KIRIM_ULANG_UNDANGAN' });
  expect(ulang.terkirim, 'kirim ulang undangan tanpa peringatan (yang dulu gagal tidak dihitung)').toBe(true);
});

test('T002: link yang sama pernah terkirim ke alamat lain → ditolak, lalu ditegaskan', async ({ admin, hrd1 }) => {
  const lama = `${EMAIL}${kode}.b1@contoh.test`;
  const baru = `${EMAIL}${kode}.b2@contoh.test`;
  const nama = `${AWALAN} Budi ${kode}`;
  const id = await lamaran(admin, nama, lama);
  const r = await kirimLinkEmail(admin, id);
  expect(r.email?.terkirim).toBe(true);
  const tokenLama = tokenLink(bagianPolos(suratPenampung(lama)[0].data));
  expect(tokenLama).toBeTruthy();
  await sunting(admin, id, baru);
  const sesi = await sesiDari(id);

  const tolak = await admin.api.post(`/api/hrd/sessions/${sesi}`, { data: { action: 'KIRIM_ULANG_UNDANGAN' } });
  expect(tolak.status()).toBe(409);
  const j = (await tolak.json()) as { code?: string; alamat?: string[]; message?: string };
  expect(j.code).toBe('LINK_PERNAH_KE_ALAMAT_LAIN');
  expect(j.alamat).toEqual([lama]);
  expect(suratPenampung(baru).length, 'belum ada yang dikirim ke alamat baru').toBe(0);

  // Layar: HRD biasa (tanpa tombol Ganti link) dan admin.
  for (const [hrd, label] of [[hrd1, 'hrd'], [admin, 'admin']] as const) {
    const page = hrd.page;
    await page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${posisiId}`);
    const baris = page.getByRole('row').filter({ hasText: nama });
    await baris.getByRole('button', { name: `Tindakan lain untuk ${nama}` }).click();
    await page.getByRole('button', { name: 'Kirim ulang undangan' }).click();
    await page.getByRole('dialog').last().getByRole('button', { name: /^(Ya, kirim sekarang|Kirim( \d+)? email|Kirim email ke \d+ kandidat)$/ }).click();
    await expect(page.getByText(`Link ini pernah terkirim ke`)).toBeVisible();
    await expect(page.getByText(lama, { exact: true })).toBeVisible();
    await expect(page.getByText('Ganti link khusus admin.')).toHaveCount(label === 'hrd' ? 1 : 0);
    await expect(page.getByRole('button', { name: 'Ganti link', exact: true })).toHaveCount(label === 'admin' ? 1 : 0);
    await foto(page, `t002-peringatan-${label}`);
    if (label === 'hrd') await page.getByRole('button', { name: 'Batal' }).click();
    else await page.getByRole('button', { name: 'Tetap kirim link yang sama' }).click();
  }
  await expect.poll(() => suratPenampung(baru).length, { timeout: 60_000 }).toBe(1);
  expect(tokenLink(bagianPolos(suratPenampung(baru)[0].data)), 'link yang sama').toBe(tokenLama);

  // Kalimat di Edit data: "Ganti link khusus admin." hanya untuk HRD biasa.
  await hrd1.page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${posisiId}`);
  const b = hrd1.page.getByRole('row').filter({ hasText: nama });
  await b.getByRole('button', { name: `Tindakan lain untuk ${nama}` }).click();
  await hrd1.page.getByRole('button', { name: /Detail kandidat|Rincian lamaran/ }).first().click();
  await hrd1.page.getByRole('button', { name: 'Edit', exact: true }).click();
  const kotak = hrd1.page.locator('input[type="email"]').first();
  await kotak.fill(`${EMAIL}${kode}.b3@contoh.test`);
  await expect(hrd1.page.getByText('Undangan ke alamat lama tidak bisa ditarik.')).toBeVisible();
  await expect(hrd1.page.getByText('Ganti link khusus admin.')).toBeVisible();
  await foto(hrd1.page, 't002-edit-hrd');
});

test('T009: kandidat Tidak lolos tidak bisa dikirimi link psikotes lewat API', async ({ admin }) => {
  const id = await lamaran(admin, `${AWALAN} Citra ${kode}`, `${EMAIL}${kode}.c@contoh.test`, false);
  await kirim(admin.api, `/api/hrd/lamaran/${id}`, {
    action: 'ABAIKAN',
    dariTab: 'BELUM_SCREENING',
    positionId: posisiId,
    kabar: 'TIDAK',
    alasanKode: 'BERKAS_TIDAK_LENGKAP',
  });
  const r = await kirimLinkEmail(admin, id, 409);
  expect((r as { message?: string }).message).toBe('Kandidat ini tidak di tab Psikotes. Muat ulang halaman.');
  const l = await prisma.application.findUniqueOrThrow({ where: { id }, select: { testSessionId: true, status: true } });
  expect(l.testSessionId, 'tidak ada sesi tes').toBeNull();
  expect(l.status).toBe('IGNORED');
});

test('T010: Buat link baru (RELINK) khusus admin, alasan wajib', async ({ admin, hrd1 }) => {
  const id = await lamaran(admin, `${AWALAN} Dewi ${kode}`, `${EMAIL}${kode}.d@contoh.test`);
  await kirimLinkEmail(admin, id);
  const sesi = await sesiDari(id);
  const tok0 = (await prisma.testSession.findUniqueOrThrow({ where: { id: sesi }, select: { tokenId: true } })).tokenId;

  const a = await hrd1.api.post(`/api/hrd/sessions/${sesi}`, { data: { action: 'RELINK', alasan: 'Uji T010 HRD biasa' } });
  expect(a.status(), 'HRD biasa ditolak').toBe(403);
  const b = await admin.api.post(`/api/hrd/sessions/${sesi}`, { data: { action: 'RELINK' } });
  expect(b.status(), 'admin tanpa alasan ditolak').toBe(400);
  const tok1 = (await prisma.testSession.findUniqueOrThrow({ where: { id: sesi }, select: { tokenId: true } })).tokenId;
  expect(tok1, 'link tidak berubah sesudah dua penolakan').toBe(tok0);
  await kirim(admin.api, `/api/hrd/sessions/${sesi}`, { action: 'RELINK', alasan: 'Uji T010 admin dengan alasan' });
  const tok2 = (await prisma.testSession.findUniqueOrThrow({ where: { id: sesi }, select: { tokenId: true } })).tokenId;
  expect(tok2, 'admin dengan alasan: link berganti').not.toBe(tok0);
  const log = await prisma.reviewLog.findFirst({ where: { testSessionId: sesi }, orderBy: { createdAt: 'desc' } });
  expect(log?.note ?? '').toContain('Alasan: Uji T010 admin dengan alasan');

  await hrd1.page.goto(`/hrd/sessions/${sesi}`);
  await expect(hrd1.page.getByRole('heading', { name: 'Kelola sesi' })).toBeVisible();
  await expect(hrd1.page.getByRole('button', { name: 'Buat link baru' })).toHaveCount(0);
  await foto(hrd1.page, 't010-sesi-hrd');
  await admin.page.goto(`/hrd/sessions/${sesi}`);
  await admin.page.getByRole('button', { name: 'Buat link baru' }).click();
  await expect(admin.page.getByRole('button', { name: 'Ya, buat link baru' })).toBeDisabled();
  await foto(admin.page, 't010-sesi-admin');
});

test.afterAll(async () => {
  await prisma.$disconnect();
});
