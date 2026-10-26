/**
 * Perbaikan 26 Oktober 2026 — butir 8: undangan interview lewat EMAIL
 * bertemplate, saklar Email | WhatsApp | Tidak dikabari.
 *
 * WAJIB dijalankan ke dev:staging yang suratnya DITAHAN
 * (`STAGING_ENV_BERKAS=.env.staging.tahan`, MAIL_UJI_KIRIM_LANGSUNG=false) —
 * spek ini memeriksa sendiri bahwa surat terakhir bermode tahan.
 *
 * Template WhatsApp uji dibuat lalu DIHAPUS di akhir; template email TIDAK
 * disimpan (sumbernya dibuktikan dari template WA).
 */
import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect, prisma, kirim, aksiLamaran, suratTertahan, type KandidatUji } from '../bantu/uji';
import { AWALAN, buatLowongan, kode, lolosCv } from '../f1f2/bantu';

const KELUAR = process.env.UJI_TANGKAP ?? 'uji/hasil/tangkap-perbaikan';
mkdirSync(KELUAR, { recursive: true });

async function tangkap(page: Page, nama: string) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${KELUAR}/${nama}-1440.png` });
}

const JUDUL_WA = `${AWALAN} WA interview`;
const ISI_WA = 'Halo {{nama}}, *undangan interview* posisi {{posisi}} pada {{tanggal}} pukul {{jam}} di {{lokasi}}. _Mohon hadir tepat waktu._';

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

const ctx: { polos?: { id: string; nama: string }; email?: KandidatUji; wa?: KandidatUji; waId?: string } = {};

test.describe.serial('Undangan interview lewat email', () => {
  test('1. siapkan: lowongan tanpa tahap lain, dua kandidat di Interview, template WA default', async ({ admin }) => {
    ctx.polos = await buatLowongan(admin, { nama: 'Kurir' });
    ctx.email = await kandidat(admin.api, 'Interview Email', ctx.polos.id);
    ctx.wa = await kandidat(admin.api, 'Interview WA', ctx.polos.id);
    await lolosCv(admin, ctx.email);
    await lolosCv(admin, ctx.wa);
    await kirim(admin.api, '/api/hrd/template-wa', { jenis: 'UNDANGAN_INTERVIEW', judul: JUDUL_WA, isi: ISI_WA });
    ctx.waId = (await prisma.templateWa.findFirstOrThrow({ where: { judul: JUDUL_WA }, select: { id: true } })).id;
  });

  test('2. Template pesan → Undangan interview → Email: teks awal dari template WA', async ({ admin }) => {
    const { page } = admin;
    await page.goto('/hrd/template-pesan?tab=interview&kanal=email');
    await expect(page.getByText('teks template WhatsApp interview yang default')).toBeVisible();
    const kotak = page.getByRole('textbox', { name: 'Isi template' });
    await expect(kotak.locator('b', { hasText: 'undangan interview' })).toBeVisible();
    await expect(kotak.locator('[data-penanda="tanggal"]')).toHaveCount(1);
    await tangkap(page, 'template-interview-email');
  });

  test('3. Jadwalkan interview → Email: surat kandidat bertemplate (ditahan), tercatat', async ({ admin }) => {
    const { page } = admin;
    const k = ctx.email!;
    await page.goto(`/hrd/lamaran?tab=INTERVIEW&posisi=${ctx.polos!.id}`);
    const baris = page.locator('tr', { hasText: k.nama });
    await baris.getByRole('button', { name: 'Atur jadwal & kirim' }).click();
    const dlg = page.getByRole('dialog', { name: 'Jadwalkan interview' });
    const besok = new Date(Date.now() + 7 * 3600_000 + 24 * 3600_000).toISOString().slice(0, 10);
    await dlg.getByRole('textbox', { name: /^Tanggal/ }).fill(besok);
    await dlg.getByRole('textbox', { name: /^Tempat/ }).fill('Kantor Infarm Bandung');
    await expect(dlg.getByRole('group', { name: 'Kabari kandidat lewat' })).toBeVisible();
    await dlg.getByRole('button', { name: 'Email', exact: true }).click();
    await tangkap(page, 'jadwal-interview-saklar');
    const sebelum = suratTertahan().length;
    await dlg.getByRole('button', { name: 'Lanjut' }).click();
    await dlg.getByRole('button', { name: 'Ya, simpan & kirim' }).click();
    await expect(dlg.getByText('Jadwal tersimpan')).toBeVisible({ timeout: 90_000 });
    await expect.poll(() => suratTertahan().length, { timeout: 60_000 }).toBeGreaterThan(sebelum);

    const surat = suratTertahan().filter((s) => s.tujuanAsli.includes(k.email));
    const akhir = surat[surat.length - 1];
    expect(akhir.mode, 'surat staging harus DITAHAN').not.toBe('LANGSUNG');
    expect(akhir.perihal).toContain('Undangan Interview');
    expect(akhir.teks).toContain('*undangan interview*');
    expect(akhir.teks).toContain('Kantor Infarm Bandung');
    expect(akhir.teks).toContain(ctx.polos!.nama.replace(/^Staff /, ''));
    const kk = await prisma.kirimanKandidat.findFirst({
      where: { applicationId: k.id, jenis: 'UNDANGAN_INTERVIEW', saluran: 'EMAIL' },
      select: { status: true, perihal: true },
    });
    expect(kk, 'kiriman_kandidat tercatat (ikut jatah email per jam)').not.toBeNull();
  });

  test('4. Ubah jadwal (sesi sudah ada) → Email: "Perubahan Jadwal —" dari template yang sama', async ({ admin }) => {
    const { page } = admin;
    const k = ctx.email!;
    await page.goto(`/hrd/lamaran?tab=INTERVIEW&posisi=${ctx.polos!.id}`);
    await page.locator('tr', { hasText: k.nama }).getByRole('button', { name: 'Ubah jadwal' }).click();
    const dlg = page.getByRole('dialog');
    await expect(dlg.getByRole('group', { name: 'Kabari kandidat lewat' })).toBeVisible({ timeout: 60_000 });
    await dlg.getByRole('textbox', { name: /^Tempat/ }).fill('Kantor Infarm Jakarta');
    await tangkap(page, 'jadwal-interview-ubah-saklar');
    const sebelum = suratTertahan().length;
    await dlg.getByRole('button', { name: /^Simpan & kirim ulang undangan/ }).click();
    await page.getByRole('button', { name: /^Ya/ }).last().click();
    await expect.poll(() => suratTertahan().length, { timeout: 90_000 }).toBeGreaterThan(sebelum);
    const surat = suratTertahan().filter((s) => s.tujuanAsli.includes(k.email));
    const akhir = surat[surat.length - 1];
    expect(akhir.perihal).toMatch(/^Perubahan Jadwal — /);
    expect(akhir.teks).toContain('Kantor Infarm Jakarta');
    expect(akhir.teks).toContain('*undangan interview*');
  });

  test('5. Jadwalkan interview → WhatsApp: tanpa email kandidat, panel WA terbuka', async ({ admin }) => {
    const { page } = admin;
    const k = ctx.wa!;
    await page.goto(`/hrd/lamaran?tab=INTERVIEW&posisi=${ctx.polos!.id}`);
    await page.locator('tr', { hasText: k.nama }).getByRole('button', { name: 'Atur jadwal & kirim' }).click();
    const dlg = page.getByRole('dialog', { name: 'Jadwalkan interview' });
    const besok = new Date(Date.now() + 7 * 3600_000 + 48 * 3600_000).toISOString().slice(0, 10);
    await dlg.getByRole('textbox', { name: /^Tanggal/ }).fill(besok);
    await expect(dlg.getByRole('button', { name: 'WhatsApp', exact: true })).toHaveAttribute('aria-pressed', 'true');
    const sebelum = suratTertahan().filter((s) => s.tujuanAsli.includes(k.email)).length;
    await dlg.getByRole('button', { name: 'Simpan jadwal' }).click();
    await expect(dlg.getByText('Jadwal tersimpan')).toBeVisible({ timeout: 90_000 });
    // Panel WA interview yang sudah ada — pemilih template-nya terlihat.
    await expect(dlg.getByRole('combobox').first()).toBeVisible();
    await tangkap(page, 'jadwal-interview-wa-panel');
    expect(suratTertahan().filter((s) => s.tujuanAsli.includes(k.email)).length, 'tidak ada email ke kandidat').toBe(sebelum);
  });

  test('6. bersihkan template WA uji (termasuk sisa putaran sebelumnya)', async ({ admin }) => {
    const sisa = await prisma.templateWa.findMany({ where: { judul: JUDUL_WA }, select: { id: true } });
    for (const t of sisa) {
      const r = await admin.api.delete(`/api/hrd/template-wa/${t.id}`);
      expect(r.status()).toBe(200);
    }
    expect(await prisma.templateWa.count({ where: { judul: JUDUL_WA } })).toBe(0);
  });
});
