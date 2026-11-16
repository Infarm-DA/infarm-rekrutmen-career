/**
 * F2 T2.8 (kotak "Yang terjadi setelah disimpan") & K2 (surat ke luar daftar izin ditahan).
 *
 * PERHATIAN (T121, 16 November 2026): tes 10 HANYA berjalan kalau server uji DAN
 * proses uji dijalankan dengan `MAIL_UJI_KIRIM_LANGSUNG=true` (mode kirim
 * langsung). Dalam mode tahan — bawaan semua uji (`.env.staging.audit`) — tes 10
 * DILEWATI DENGAN SENGAJA; "skipped" di laporan bukan kegagalan.
 */
import { readFileSync, existsSync } from 'node:fs';
import { test, expect, prisma, periksaTidakLolos } from '../bantu/uji';
import { buatKandidat, buatLowongan, bukaLamaran, tindakanBaris } from './bantu';

async function kotakPindah(page: import('@playwright/test').Page, positionId: string, nama: string) {
  await bukaLamaran(page, 'BELUM_SCREENING', positionId);
  // Tombol baris Inbox sekarang "Pindahkan ke Lolos CV" (bukan butir ⋯ "Lolos CV").
  await tindakanBaris(page, nama, /^(Pindahkan ke )?Lolos CV$/);
  const dlg = page.getByRole('dialog', { name: 'Pindahkan ke Lolos CV' });
  const kotak = dlg.locator('div', { has: page.getByText('Yang terjadi setelah disimpan', { exact: true }) }).last();
  await expect(kotak).toBeVisible();
  const teks = ((await kotak.textContent()) ?? '').replace(/\s+/g, ' ');
  await dlg.getByRole('button', { name: 'Batal' }).click();
  return teks;
}

test('9. T2.8 — kotak Pindahkan ke Lolos CV menyebut mode WhatsApp, template, & tautan SoW', async ({ admin }) => {
  const I1 = await buatLowongan(admin, { nama: 'T28 Tanpa Template', tes: ['PAPI'], form: true });
  const I2 = await buatLowongan(admin, {
    nama: 'T28 Lengkap',
    tes: ['PAPI'],
    template: true,
    sowUrl: 'https://docs.google.com/document/d/uji-otomatis-sow',
  });
  const k1 = await buatKandidat(admin, I1.id, 'T28 A');
  const k2 = await buatKandidat(admin, I2.id, 'T28 B');

  const t1 = await kotakPindah(admin.page, I1.id, k1.nama);
  console.log('[9] tanpa template:', t1);
  expect(t1).toMatch(/lewat WhatsApp/);
  expect(t1).toMatch(/belum ada — belum bisa dikirim/);
  expect(t1).toMatch(/Link SoW \(Google Docs\): ?belum ada/);
  expect(t1).not.toMatch(/SoW\/prescreening yang belum terbit/);

  const t2 = await kotakPindah(admin.page, I2.id, k2.nama);
  console.log('[9] lengkap:', t2);
  expect(t2).toMatch(/lewat WhatsApp/);
  expect(t2).toMatch(/Template: ?ada/);
  expect(t2).toMatch(/Link SoW \(Google Docs\): ?ada/);
  expect((await prisma.application.findUniqueOrThrow({ where: { id: k1.id } })).status, 'Batal — tidak disimpan').toBe('NEW');
});

test('10. K2 — surat penolakan ke alamat di luar daftar izin DITAHAN dan tercatat', async ({ admin }) => {
  // Daftar izin tujuan hanya bekerja saat surat staging DIKIRIM LANGSUNG; server yang
  // menahan semua surat (.env.staging.audit, uji:alur) mencatatnya terkirim-ditahan.
  test.skip(
    process.env.MAIL_UJI_KIRIM_LANGSUNG !== 'true',
    'DILEWATI DENGAN SENGAJA: butuh mode KIRIM LANGSUNG (MAIL_UJI_KIRIM_LANGSUNG=true di server & proses uji). Mode tahan tidak menguji daftar izin tujuan.',
  );
  const J = await buatLowongan(admin, { nama: 'K2', tes: ['PAPI'] });
  const email = 'uji-otomatis.k2@example.invalid';
  const k = await buatKandidat(admin, J.id, 'K2', email);
  const mulai = new Date();

  await bukaLamaran(admin.page, 'BELUM_SCREENING', J.id);
  await tindakanBaris(admin.page, k.nama, /^Tidak lolos/);
  const tl = admin.page.getByRole('dialog', { name: 'Tidak lolos' });
  await tl.getByRole('group', { name: 'Kabari kandidat lewat' }).getByRole('button', { name: 'Email', exact: true }).click();
  await tl.getByLabel(/Alasan tidak lolos/).selectOption('TEKNIS_BELUM_SESUAI');
  const tombolAkhir = await periksaTidakLolos(admin.page, tl, 1);
  const r = admin.page.waitForResponse((x) => x.url().includes(`/api/hrd/lamaran/${k.id}`) && x.request().method() === 'POST');
  await tombolAkhir.click();
  const jawab = await r;
  console.log('[10] respons:', jawab.status(), (await jawab.text()).slice(0, 300));

  const surat = await prisma.mailDelivery.findMany({ where: { tujuan: email }, select: { status: true, alasan: true } });
  console.log('[10] mail_delivery:', JSON.stringify(surat));
  expect(surat.length).toBe(1);
  expect(surat[0].status).toBe('GAGAL');
  expect(surat[0].alasan ?? '').toMatch(/di luar daftar izin/);

  const berkas = process.env.SURAT_UJI_BERKAS ?? 'uji/hasil/surat-dev-staging.jsonl';
  const baris = existsSync(berkas)
    ? readFileSync(berkas, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((b) => JSON.parse(b) as { waktu: string; mode: string; tujuanAsli: string[]; ditahan?: string[] })
        .filter((b) => b.waktu >= mulai.toISOString() && b.tujuanAsli.includes(email))
    : [];
  console.log('[10] JSONL:', JSON.stringify(baris));
  expect(baris.map((b) => b.mode)).toEqual(['TAHAN_TUJUAN']);

  await admin.page.goto('/hrd/surat');
  await expect(admin.page.getByText(email).first(), 'muncul di Surat belum terkirim').toBeVisible();
  await expect(admin.page.getByText(/di luar daftar izin/).first()).toBeVisible();
});
