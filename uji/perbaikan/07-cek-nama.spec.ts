/**
 * Perbaikan 26 Oktober 2026 — butir 11: "cek nama".
 *
 * WAJIB ke dev:staging yang suratnya DITAHAN (`STAGING_ENV_BERKAS=.env.staging.tahan`).
 * Tidak ada surat yang dikirim di spek ini — jendela kirim hanya dibuka.
 *
 *   (a) tanda "cek nama" di kolom Pelamar, hilang setelah Ubah data;
 *   (b) peringatan di jendela kirim + tautan Ubah data, tidak menghalangi;
 *   (c) "Pakai nama dari formulir" membuka Ubah data dengan nama formulir.
 */
import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect, prisma, kirim, aksiLowongan, buatLinkTes, type KandidatUji } from '../bantu/uji';
import { AWALAN, buatLowongan, bukaLamaran, kode, lolosCv, tindakanBaris } from '../f1f2/bantu';

const KELUAR = process.env.UJI_TANGKAP ?? 'uji/hasil/tangkap-perbaikan';
mkdirSync(KELUAR, { recursive: true });

async function tangkap(page: Page, nama: string) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${KELUAR}/${nama}-1440.png` });
}

const tokenS = (link: string) => /\/s\/([^/?#\s]+)/.exec(link)![1];

let nomorUji = 0;
async function kandidat(api: Parameters<typeof kirim>[0], nama: string, positionId: string): Promise<KandidatUji> {
  const k = kode();
  const email = `uji-pb.${k}@contoh.test`;
  const r = await kirim<{ id: string }>(api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: nama,
    applicantEmail: email,
    phone: `081200000${String(880 + (nomorUji += 1)).slice(-3)}`,
    positionId,
    tahap: 'BELUM_SCREENING',
    paksa: true,
  });
  return { id: r.id, nama, email, positionId };
}

const ctx: { low?: { id: string; posisi: string }; akun?: KandidatUji; rapi?: KandidatUji; formId?: string } = {};
const NAMA_AKUN = `${AWALAN} dani.p99`;
const NAMA_RAPI = `${AWALAN} Dani Pranayudha`;
const NAMA_FORMULIR = `${AWALAN} Dani Pranayudha Putra`;

test.describe.serial('Cek nama', () => {
  test('1. siapkan: lowongan PAPI + formulir data diri, dua kandidat di Psikotes', async ({ admin }) => {
    const k = kode();
    const j = await kirim<{ id: string }>(admin.api, '/api/hrd/screening/jenis-form', { nama: `${AWALAN} Data diri ${k}`, keterangan: 'uji cek nama' });
    const f = await kirim<{ id: string }>(admin.api, '/api/hrd/screening/form', { action: 'BARU', judul: `${AWALAN} Data diri ${k}`, peran: 'FORM', jenisId: j.id });
    await kirim(admin.api, `/api/hrd/screening/form/${f.id}`, {
      action: 'SIMPAN',
      judul: `${AWALAN} Data diri ${k}`,
      jenisId: j.id,
      pertanyaan: [{ label: 'Tempat lahir', bentuk: 'TEKS_SINGKAT', pilihan: [], wajib: true }],
    });
    await kirim(admin.api, `/api/hrd/screening/form/${f.id}`, { action: 'TERBITKAN', berlakukan: true });
    ctx.formId = f.id;
    ctx.low = await buatLowongan(admin, { nama: 'Periksa nama', tes: ['PAPI'], mode: 'APLIKASI' });
    await aksiLowongan(admin.api, ctx.low.id, { action: 'SCREENING', naskahId: null, formIds: [f.id], ujianIds: [], prescreeningIds: [], modePrescreening: 'APLIKASI' });
    ctx.akun = await kandidat(admin.api, NAMA_AKUN, ctx.low.id);
    ctx.rapi = await kandidat(admin.api, NAMA_RAPI, ctx.low.id);
    await lolosCv(admin, ctx.akun);
    await lolosCv(admin, ctx.rapi);
  });

  test('2. kolom Pelamar: "cek nama" pada nama berbentuk akun, tidak pada nama rapi', async ({ admin }) => {
    const { page } = admin;
    await bukaLamaran(page, 'PSIKOTES', ctx.low!.id);
    await expect(page.getByRole('row').filter({ hasText: NAMA_AKUN }).getByText('Cek nama', { exact: true })).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: NAMA_RAPI }).getByText('Cek nama', { exact: true })).toHaveCount(0);
    await tangkap(page, 'cek-nama-pelamar');
  });

  test('3. jendela kirim: peringatan menyebut namanya + Ubah data, tombol kirim tetap hidup', async ({ admin }) => {
    const { page } = admin;
    await bukaLamaran(page, 'PSIKOTES', ctx.low!.id);
    await tindakanBaris(page, NAMA_AKUN, 'Kirim link psikotes');
    const dlg = page.getByRole('dialog', { name: 'Kirim link psikotes' });
    const kotak = dlg.getByText('Cek nama:').locator('..').locator('..');
    await expect(kotak).toContainText(NAMA_AKUN);
    await dlg.getByRole('group', { name: 'Saluran' }).getByRole('button', { name: 'Email', exact: true }).click();
    await expect(dlg.getByRole('button', { name: /^Kirim (1 email|email ke 1 kandidat)/ }), 'tidak menghalangi').toBeEnabled();
    await tangkap(page, 'cek-nama-jendela-kirim');

    // Ubah data dari peringatan → kirim ditutup, Ubah data terbuka.
    // Tombolnya "Edit data" sejak panel Detail kandidat (30 Oktober 2026).
    await kotak.getByRole('button', { name: 'Edit data' }).click();
    await expect(dlg).toHaveCount(0);
    const nama = page.getByRole('textbox', { name: 'Nama pelamar' });
    await expect(nama).toHaveValue(NAMA_AKUN);
    await nama.fill(`${AWALAN} Dani Prakoso`);
    const r = page.waitForResponse((x) => x.url().includes(`/api/hrd/lamaran/${ctx.akun!.id}`) && x.request().method() === 'POST');
    await page.getByRole('button', { name: 'Simpan perubahan' }).click();
    expect((await r).status()).toBe(200);
    const a = await prisma.application.findUniqueOrThrow({ where: { id: ctx.akun!.id }, select: { applicantName: true, namaDicekPada: true } });
    expect(a.applicantName).toBe(`${AWALAN} Dani Prakoso`);
    expect(a.namaDicekPada, 'nama_dicek_pada terisi').not.toBeNull();
    await bukaLamaran(page, 'PSIKOTES', ctx.low!.id);
    await expect(page.getByRole('row').filter({ hasText: `${AWALAN} Dani Prakoso` }).getByText('Cek nama', { exact: true })).toHaveCount(0);
  });

  test('4. formulir data diri beda nama → "Pakai nama dari formulir" mengisi Ubah data, tidak otomatis', async ({ admin, anon }) => {
    const k = ctx.rapi!;
    await buatLinkTes(admin, k);
    const t = await kirim<{ id: string; link: string }>(admin.api, '/api/hrd/screening/tautan', { applicationId: k.id, jenis: 'FORM' });
    const soal = await prisma.screeningQuestion.findFirstOrThrow({
      where: { form: { OR: [{ id: ctx.formId! }, { akarId: ctx.formId! }], publishedAt: { not: null } } },
    });
    const asal = await prisma.application.findUniqueOrThrow({ where: { id: k.id }, select: { phone: true } });
    await kirim(anon, `/api/screening/${tokenS(t.link)}`, {
      aksi: 'SETUJU',
      nama: NAMA_FORMULIR,
      email: k.email,
      jabatan: 'Staff',
      posisi: ctx.low!.posisi,
      telepon: asal.phone ?? '',
      jawaban: [{ questionId: soal.id, nilai: 'Malang' }],
    });
    expect((await prisma.application.findUniqueOrThrow({ where: { id: k.id } })).applicantName, 'tidak diganti otomatis').toBe(NAMA_RAPI);

    const { page } = admin;
    await bukaLamaran(page, 'PSIKOTES', ctx.low!.id);
    await tindakanBaris(page, NAMA_RAPI, 'Tinjau hasil');
    const dlg = page.getByRole('dialog', { name: 'Hasil psikotes' });
    await dlg.getByRole('tab', { name: /Hasil form/ }).click();
    const tombol = dlg.getByRole('button', { name: /Pakai nama dari formulir/ });
    await expect(tombol).toBeVisible();
    await expect(dlg.getByText(NAMA_FORMULIR).first()).toBeVisible();
    await tangkap(page, 'cek-nama-pakai-nama');
    await tombol.click();
    await expect(page.getByRole('textbox', { name: 'Nama pelamar' })).toHaveValue(NAMA_FORMULIR);
    await tangkap(page, 'cek-nama-ubah-data-terisi');
  });
});
