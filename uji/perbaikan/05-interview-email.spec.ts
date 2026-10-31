/**
 * Perbaikan 26 Oktober 2026 — butir 8, 12, & 14: undangan interview.
 *
 *   - SATU jendela "Atur jadwal & kirim" untuk kandidat dengan/tanpa sesi;
 *   - saklar Email | WhatsApp | Tidak dikabari hanya untuk KANDIDAT, bawaan
 *     WhatsApp; user lowongan yang dicentang SELALU diundang lewat email;
 *   - Email kandidat nonaktif (layar) dan ditolak (server) selama template
 *     email interview belum disimpan;
 *   - surat kandidat = pembuka template + tabel rincian + penutup.
 *
 * WAJIB ke dev:staging yang suratnya DITAHAN (`STAGING_ENV_BERKAS=.env.staging.tahan`)
 * — spek ini memeriksa sendiri bahwa surat terakhir bermode tahan.
 *
 * Template email interview UMUM yang ada di staging disimpan dulu, dihapus
 * selama uji, lalu DIKEMBALIKAN apa adanya di langkah terakhir.
 */
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect, prisma, kirim, ditolak, suratTertahan, suratUntuk, type KandidatUji } from '../bantu/uji';
import { AWALAN, buatLowongan, kode, lolosCv, tambahUser } from '../f1f2/bantu';

const KELUAR = process.env.UJI_TANGKAP ?? 'uji/hasil/tangkap-perbaikan';
mkdirSync(KELUAR, { recursive: true });

async function tangkap(page: Page, nama: string) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${KELUAR}/${nama}-1440.png` });
}

const PEMBUKA = 'Yth. {{nama}},\n\n*Selamat*, Bapak/Ibu kami undang interview untuk posisi {{posisi}}. Berikut rinciannya:';

let nomorUji = 0;
async function kandidat(api: Parameters<typeof kirim>[0], label: string, positionId: string): Promise<KandidatUji> {
  const k = kode();
  const nama = `${AWALAN} ${label} ${k}`;
  const email = `uji-pb.${k}@contoh.test`;
  const r = await kirim<{ id: string }>(api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: nama,
    applicantEmail: email,
    phone: `081200000${String(970 + (nomorUji += 1)).slice(-3)}`,
    positionId,
    tahap: 'BELUM_SCREENING',
    paksa: true,
  });
  return { id: r.id, nama, email, positionId };
}

type TemplateAsli = { perihal: string | null; isi: string; sasaran: string; diubahOlehId: string | null } | null;
const ctx: {
  low?: { id: string; nama: string };
  user?: string;
  diam?: KandidatUji;
  email?: KandidatUji;
  wa?: KandidatUji;
  asli?: TemplateAsli;
} = {};
const kunciEmail = { jenis: 'UNDANGAN_INTERVIEW' as const, saluran: 'EMAIL' as const, positionId: null };

async function bukaJadwal(page: Page, nama: string, tombol: string | RegExp) {
  await page.goto(`/hrd/lamaran?tab=INTERVIEW&posisi=${ctx.low!.id}`);
  await page.locator('tr', { hasText: nama }).getByRole('button', { name: tombol }).click();
  const dlg = page.getByRole('dialog', { name: 'Jadwal interview' });
  await expect(dlg.getByRole('group', { name: 'Kabari kandidat lewat' })).toBeVisible({ timeout: 60_000 });
  return dlg;
}

function besok(jam = 24) {
  return new Date(Date.now() + 7 * 3600_000 + jam * 3600_000).toISOString().slice(0, 10);
}

/**
 * Salinan template email umum yang ASLI disimpan di BERKAS, bukan hanya di memori
 * (31 Oktober 2026): putaran yang terputus sebelum pengembalian dulu menghapus
 * template staging untuk selamanya, dan putaran berikutnya mencatat "tidak ada"
 * sebagai keadaan asli. Berkas ini dipakai lebih dulu kalau masih ada.
 */
const BERKAS_ASLI = 'uji/hasil/perbaikan-template-interview-asli.json';
function bacaAsliBerkas(): TemplateAsli | undefined {
  return existsSync(BERKAS_ASLI) ? (JSON.parse(readFileSync(BERKAS_ASLI, 'utf8')) as { asli: TemplateAsli }).asli : undefined;
}
async function kembalikanAsli() {
  const asli = ctx.asli !== undefined ? ctx.asli : bacaAsliBerkas();
  if (asli === undefined) return;
  await prisma.templateKiriman.deleteMany({ where: kunciEmail });
  if (asli) {
    await prisma.templateKiriman.create({
      data: { ...kunciEmail, tahap: null, perihal: asli.perihal, isi: asli.isi, sasaran: asli.sasaran, diubahOlehId: asli.diubahOlehId },
    });
  }
  if (existsSync(BERKAS_ASLI)) unlinkSync(BERKAS_ASLI);
}

test.describe.serial('Undangan interview — satu jendela', () => {
  // Selalu jalan, juga kalau ada uji yang gagal di tengah.
  test.afterAll(async () => {
    await kembalikanAsli();
  });

  test('1. siapkan: lowongan tanpa tahap lain + user "ikut interview", tiga kandidat di Interview', async ({ admin }) => {
    // Template email umum yang ada disimpan (berkas + memori) untuk dikembalikan di akhir.
    const dariBerkas = bacaAsliBerkas();
    const ada =
      dariBerkas !== undefined
        ? dariBerkas
        : await prisma.templateKiriman.findFirst({
            where: kunciEmail,
            select: { perihal: true, isi: true, sasaran: true, diubahOlehId: true },
          });
    if (dariBerkas === undefined) writeFileSync(BERKAS_ASLI, JSON.stringify({ asli: ada }));
    ctx.asli = ada;
    await prisma.templateKiriman.deleteMany({ where: kunciEmail });

    ctx.low = await buatLowongan(admin, { nama: 'Kurir' });
    ctx.user = `uji-pb.user.${kode()}@contoh.test`;
    await tambahUser(admin, ctx.low.id, 'Pewawancara', ctx.user, { ikutInterview: true });
    ctx.diam = await kandidat(admin.api, 'Interview Diam', ctx.low.id);
    ctx.email = await kandidat(admin.api, 'Interview Email', ctx.low.id);
    ctx.wa = await kandidat(admin.api, 'Interview WA', ctx.low.id);
    for (const k of [ctx.diam, ctx.email, ctx.wa]) await lolosCv(admin, k);
  });

  test('2. tanpa template email: Email NONAKTIF; "Tidak dikabari" tetap mengundang user lewat email', async ({ admin }) => {
    const { page } = admin;
    const k = ctx.diam!;
    const dlg = await bukaJadwal(page, k.nama, 'Atur jadwal & kirim');
    const saklar = dlg.getByRole('group', { name: 'Kabari kandidat lewat' });
    await expect(saklar.getByRole('button', { name: 'WhatsApp', exact: true }), 'bawaan WhatsApp').toHaveAttribute('aria-pressed', 'true');
    await expect(saklar.getByRole('button', { name: 'Email', exact: true })).toBeDisabled();
    await expect(dlg.getByText('Template email interview belum dibuat')).toBeVisible();
    await expect(dlg.getByRole('link', { name: /Template pesan → Undangan interview/ })).toHaveAttribute('href', '/hrd/template-pesan?tab=interview');
    await expect(dlg.getByRole('checkbox', { name: /Pewawancara/ }), 'user "ikut interview" tercentang').toBeChecked();
    await dlg.getByLabel('Tanggal interview').fill(besok());
    await saklar.scrollIntoViewIfNeeded();
    await tangkap(page, 'atur-jadwal-email-nonaktif');

    // Sejak 28 Oktober 2026 (Lembar Kandidat) "Tidak dikabari" diganti "Sudah dikabari di luar
    // aplikasi"; formulir lewat WhatsApp supaya kandidat tetap TIDAK menerima email.
    await saklar.getByRole('button', { name: 'Sudah dikabari di luar aplikasi' }).click();
    await dlg.getByPlaceholder('mis. ditelepon 27/10 pukul 10.15').fill('ditelepon HRD (uji)');
    await dlg.getByRole('group', { name: 'Kirim tautan formulir lewat' }).getByRole('button', { name: 'WhatsApp', exact: true }).click();
    const sebelum = suratTertahan().length;
    await dlg.getByRole('button', { name: /^Simpan & / }).click();
    const tanya = page.getByRole('dialog', { name: /kirim undangan/ });
    await expect(tanya).toContainText(ctx.user!);
    await expect(tanya).not.toContainText(k.email);
    await tanya.getByRole('button', { name: 'Ya, simpan & kirim' }).click();
    await expect.poll(() => suratTertahan().length, { timeout: 90_000 }).toBeGreaterThan(sebelum);
    const keUser = suratUntuk(ctx.user!);
    expect(keUser.length, 'user diundang').toBeGreaterThan(0);
    expect(keUser[keUser.length - 1].mode, 'surat staging DITAHAN').not.toBe('LANGSUNG');
    expect(suratUntuk(k.email).length, 'kandidat TIDAK menerima email').toBe(0);
  });

  test('3. server menolak email kandidat tanpa template (INTERVIEW_LANGSUNG & SCHEDULE_INTERVIEW)', async ({ admin }) => {
    const r = await ditolak(
      admin.api,
      `/api/hrd/lamaran/${ctx.email!.id}`,
      { action: 'INTERVIEW_LANGSUNG', mulai: `${besok(48)}T10:00`, kabar: 'EMAIL', userIds: [] },
      [409],
    );
    expect(r.teks).toContain('Template email interview belum dibuat');
    expect((await prisma.application.findUniqueOrThrow({ where: { id: ctx.email!.id } })).testSessionId, 'tidak ada sesi terbentuk').toBeNull();
    const sesi = (await prisma.application.findUniqueOrThrow({ where: { id: ctx.diam!.id } })).testSessionId!;
    await ditolak(admin.api, `/api/hrd/sessions/${sesi}`, { action: 'SCHEDULE_INTERVIEW', mulai: `${besok(48)}T10:00`, kabar: 'EMAIL' }, [409]);
  });

  test('4. template email disimpan → Email AKTIF; surat = pembuka + tabel rincian + penutup', async ({ admin }) => {
    await kirim(admin.api, '/api/hrd/kiriman', {
      action: 'TEMPLATE',
      jenis: 'UNDANGAN_INTERVIEW',
      saluran: 'EMAIL',
      positionId: null,
      perihal: 'Undangan Interview — Infarm',
      // {{rincian}} WAJIB sejak 27 Oktober 2026; penutup ditulis HRD sesudahnya.
      isi: `${PEMBUKA}\n\n{{rincian}}\n\nHormat kami,\nTim Rekrutmen Infarm`,
    });
    const { page } = admin;
    const k = ctx.email!;
    const dlg = await bukaJadwal(page, k.nama, 'Atur jadwal & kirim');
    const saklar = dlg.getByRole('group', { name: 'Kabari kandidat lewat' });
    await expect(saklar.getByRole('button', { name: 'Email', exact: true })).toBeEnabled();
    await expect(dlg.getByText('Template email interview belum dibuat')).toHaveCount(0);
    await saklar.getByRole('button', { name: 'Email', exact: true }).click();
    await dlg.getByLabel('Tanggal interview').fill(besok());
    await dlg.getByRole('textbox', { name: /^Tempat/ }).fill('Kantor Infarm Bandung');
    await saklar.scrollIntoViewIfNeeded();
    await tangkap(page, 'atur-jadwal-email-aktif');
    const sebelum = suratTertahan().length;
    await dlg.getByRole('button', { name: /^Simpan & kirim undangan/ }).click();
    const tanya = page.getByRole('dialog', { name: /kirim undangan/ });
    await expect(tanya).toContainText(k.email);
    await expect(tanya).toContainText(ctx.user!);
    await tanya.getByRole('button', { name: 'Ya, simpan & kirim' }).click();
    await expect.poll(() => suratTertahan().length, { timeout: 90_000 }).toBeGreaterThan(sebelum);
    await expect.poll(() => suratUntuk(k.email).length, { timeout: 60_000 }).toBeGreaterThan(0);

    const akhir = suratUntuk(k.email).at(-1)!;
    expect(akhir.mode).not.toBe('LANGSUNG');
    expect(akhir.perihal).toBe('Undangan Interview — Infarm');
    expect(akhir.teks).toContain('*Selamat*, Bapak/Ibu kami undang interview');
    expect(akhir.teks).toMatch(/Hari & waktu: .+ - Selesai\nTempat: Kantor Infarm Bandung/);
    expect(akhir.teks.trimEnd()).toMatch(/Hormat kami,\nTim Rekrutmen Infarm$/);
    expect(suratUntuk(ctx.user!).length, 'user ikut diundang').toBeGreaterThan(1);
  });

  test('5. Ubah jadwal (sesi sudah ada) → Email: "Perubahan Jadwal —", tanpa Tempat tetap berrincian', async ({ admin }) => {
    const { page } = admin;
    const k = ctx.email!;
    const dlg = await bukaJadwal(page, k.nama, 'Ubah jadwal');
    await dlg.getByRole('group', { name: 'Kabari kandidat lewat' }).getByRole('button', { name: 'Email', exact: true }).click();
    await dlg.getByRole('textbox', { name: /^Tempat/ }).fill('');
    const sebelum = suratUntuk(k.email).length;
    await dlg.getByRole('button', { name: /^Simpan & kirim undangan/ }).click();
    await page.getByRole('dialog', { name: /kirim undangan/ }).getByRole('button', { name: 'Ya, simpan & kirim' }).click();
    await expect.poll(() => suratUntuk(k.email).length, { timeout: 90_000 }).toBeGreaterThan(sebelum);
    const akhir = suratUntuk(k.email).at(-1)!;
    expect(akhir.perihal).toMatch(/^Perubahan Jadwal — /);
    expect(akhir.teks).toContain('Hari & waktu:');
    expect(akhir.teks).not.toContain('Tempat:');
  });

  test('6. WhatsApp (bawaan): panel WA terbuka di jendela yang SAMA, kandidat tanpa email', async ({ admin }) => {
    const { page } = admin;
    const k = ctx.wa!;
    const dlg = await bukaJadwal(page, k.nama, 'Atur jadwal & kirim');
    await dlg.getByLabel('Tanggal interview').fill(besok(48));
    await dlg.getByRole('button', { name: 'Simpan & buka WhatsApp' }).click();
    await page.getByRole('dialog', { name: /kirim undangan/ }).getByRole('button', { name: 'Ya, simpan & kirim' }).click();
    await expect(dlg.getByRole('heading', { name: 'Kirim undangan ke kandidat lewat WhatsApp' })).toBeVisible({ timeout: 90_000 });
    await expect(dlg.getByText('Jadwal tersimpan')).toBeVisible();
    await expect(dlg.getByText('Memuat…')).toHaveCount(0, { timeout: 60_000 });
    await tangkap(page, 'atur-jadwal-wa-panel');
    expect(suratUntuk(k.email).length, 'tidak ada email ke kandidat').toBe(0);
  });

  test('7. kembalikan template email interview staging seperti semula', async () => {
    await prisma.templateKiriman.deleteMany({ where: kunciEmail });
    if (ctx.asli) {
      await prisma.templateKiriman.create({
        data: { ...kunciEmail, tahap: null, perihal: ctx.asli.perihal, isi: ctx.asli.isi, sasaran: ctx.asli.sasaran, diubahOlehId: ctx.asli.diubahOlehId },
      });
    }
    expect(await prisma.templateKiriman.count({ where: kunciEmail })).toBe(ctx.asli ? 1 : 0);
  });
});
