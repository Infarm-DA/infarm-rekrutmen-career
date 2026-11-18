/**
 * Perbaikan 26 Oktober 2026 — keputusan HRD atas catatan titik berhenti 2:
 *  1. Interview tidak lolos: alasan (dropdown) DAN catatan pewawancara wajib.
 *  2. "Batalkan sesi" bergolongan sendiri: chip & Rincian "Sesi dibatalkan".
 * (3. subjek kosong → "(tanpa subjek)" diuji murni di `cek:subjek`.)
 *
 * Data "UJI-PB —", alamat `uji-pb.*@contoh.test`.
 */
import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect, prisma, kirim, ditolak, aksiLamaran, aksiSesi, buatLinkTes, type KandidatUji } from '../bantu/uji';
import { AWALAN, buatLowongan, kode, lolosCv } from '../f1f2/bantu';

const KELUAR = process.env.UJI_TANGKAP ?? 'uji/hasil/tangkap-perbaikan';
mkdirSync(KELUAR, { recursive: true });

async function tangkap(page: Page, nama: string) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${KELUAR}/${nama}-1440.png` });
}

let nomorUji = 0;
async function kandidat(api: Parameters<typeof kirim>[0], label: string, positionId: string): Promise<KandidatUji> {
  const k = kode();
  const nama = `${AWALAN} ${label} ${k}`;
  const email = `uji-pb.${k}@contoh.test`;
  const r = await kirim<{ id: string }>(api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: nama,
    applicantEmail: email,
    phone: `081200000${String(950 + (nomorUji += 1)).slice(-3)}`,
    positionId,
    tahap: 'BELUM_SCREENING',
    paksa: true,
  });
  return { id: r.id, nama, email, positionId };
}

/** Besok pukul 10.00 WIB, `YYYY-MM-DDTHH:mm`. */
function besok(): string {
  const d = new Date(Date.now() + 7 * 3600_000 + 24 * 3600_000);
  return `${d.toISOString().slice(0, 10)}T10:00`;
}

const ctx: { polos?: { id: string }; tes?: { id: string }; iv?: KandidatUji; batal?: KandidatUji } = {};

test.describe.serial('Keputusan HRD — interview & sesi dibatalkan', () => {
  test('1. siapkan', async ({ admin }) => {
    // Lowongan tanpa prescreening & tanpa psikotes → Lolos CV langsung ke Interview.
    ctx.polos = await buatLowongan(admin, { nama: 'Supir' });
    ctx.tes = await buatLowongan(admin, { nama: 'Staf Admin', tes: ['PAPI'] });
    ctx.iv = await kandidat(admin.api, 'Interview', ctx.polos.id);
    await lolosCv(admin, ctx.iv);
    await aksiLamaran(admin.api, ctx.iv.id, { action: 'INTERVIEW_LANGSUNG', mulai: besok(), menit: 30, userIds: [] });
    ctx.batal = await kandidat(admin.api, 'Batal', ctx.tes.id);
    await lolosCv(admin, ctx.batal);
    await buatLinkTes(admin, ctx.batal);
  });

  test('2. interview tidak lolos: alasan DAN catatan wajib (server)', async ({ admin }) => {
    const sesi = (await prisma.application.findUniqueOrThrow({ where: { id: ctx.iv!.id }, select: { testSessionId: true } }))
      .testSessionId!;
    const url = `/api/hrd/sessions/${sesi}`;
    const a = await ditolak(admin.api, url, { action: 'INTERVIEW_OUTCOME', hasil: 'FAILED', alasanKode: 'TEKNIS_BELUM_SESUAI' }, [400, 409]);
    expect(a.teks).toContain('Catatan pewawancara wajib');
    const b = await ditolak(admin.api, url, { action: 'INTERVIEW_OUTCOME', hasil: 'FAILED', catatan: 'kurang pengalaman' }, [400, 409]);
    expect(b.teks).toContain('Alasan tidak lolos wajib');
    await aksiSesi(admin.api, sesi, {
      action: 'INTERVIEW_OUTCOME',
      hasil: 'FAILED',
      catatan: 'Belum pernah memegang armada sendiri.',
      alasanKode: 'TEKNIS_BELUM_SESUAI',
    });
    const l = await prisma.application.findUniqueOrThrow({
      where: { id: ctx.iv!.id },
      select: { alasanTidakLolos: true, keluarAlasan: true },
    });
    expect(l.alasanTidakLolos).toBe('TEKNIS_BELUM_SESUAI');
    expect(l.keluarAlasan).toBe('Teknis atau pengalaman belum sesuai kebutuhan — Catatan: Belum pernah memegang armada sendiri.');
  });

  test('3. halaman sesi kandidat Interview: tanpa isian hasil wawancara & tanpa Batalkan sesi (9j Tahap 9)', async ({ admin }) => {
    const { page } = admin;
    // 9j: jalan "Hasil: Tidak lolos" di halaman sesi DIBUANG — keputusan lewat
    // Progress rekrutmen → Interview → Tinjau hasil. Aksi route INTERVIEW_OUTCOME
    // (tes 2) masih ada untuk pemanggil lama sampai dibuang.
    const k = await kandidat(admin.api, 'Interview Layar', ctx.polos!.id);
    await lolosCv(admin, k);
    await aksiLamaran(admin.api, k.id, { action: 'INTERVIEW_LANGSUNG', mulai: besok(), menit: 30, userIds: [] });
    const sesi = (await prisma.application.findUniqueOrThrow({ where: { id: k.id }, select: { testSessionId: true } })).testSessionId!;
    await page.goto(`/hrd/sessions/${sesi}`);
    await expect(page.getByText('Kandidat ini di tahap')).toBeVisible();
    await expect(page.getByRole('radio', { name: /Tidak lolos/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Batalkan sesi' })).toHaveCount(0);
    await tangkap(page, 'sesi-interview-tanpa-hasil');
  });

  test('4. batalkan sesi → golongan "Sesi dibatalkan" di chip & Rincian', async ({ admin }) => {
    const { page } = admin;
    const sesi = (await prisma.application.findUniqueOrThrow({ where: { id: ctx.batal!.id }, select: { testSessionId: true } }))
      .testSessionId!;
    await aksiSesi(admin.api, sesi, { action: 'CANCEL', note: 'Kandidat minta dibatalkan.' });
    await page.goto(`/hrd/lamaran?tab=TIDAK_LOLOS&posisi=${ctx.tes!.id}`);
    // Saringan alasan kini dropdown (option), bukan chip-tombol.
    await expect(page.getByRole('option', { name: 'Sesi dibatalkan 1' })).toBeAttached();
    await expect(page.getByRole('option', { name: /Alasan tidak tercatat/ })).toHaveCount(0);
    await page.locator('select', { has: page.getByRole('option', { name: 'Sesi dibatalkan 1' }) }).selectOption({ label: 'Sesi dibatalkan 1' });
    await page.waitForURL(/alasan=SESI_DIBATALKAN/);
    await expect(page.getByLabel(`Pilih ${ctx.batal!.nama}`).or(page.getByText(ctx.batal!.nama).first()).first()).toBeVisible();
    await tangkap(page, 'tidak-lolos-chip-sesi-dibatalkan');
    await page.getByRole('button', { name: `Tindakan lain untuk ${ctx.batal!.nama}` }).click();
    await page.getByRole('menu').getByRole('button', { name: 'Detail kandidat' }).click();
    const rinci = page.getByRole('dialog');
    await expect(rinci.getByText('Sesi dibatalkan', { exact: false })).toBeVisible();
    await expect(rinci.getByText('alasan tidak tercatat')).toHaveCount(0);
    await tangkap(page, 'tidak-lolos-rincian-sesi-dibatalkan');
  });
});
