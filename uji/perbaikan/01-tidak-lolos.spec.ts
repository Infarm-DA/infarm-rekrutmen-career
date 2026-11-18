/**
 * Perbaikan 26 Oktober 2026 — butir 2 & 3: Tidak lolos mewajibkan posisi di
 * Inbox dan alasan berupa dropdown di semua tab.
 *
 * Data berawalan "UJI-PB —", alamat `uji-pb.*@contoh.test`, kabar selalu
 * "Tidak dikabari" — tidak ada surat yang berangkat. Tangkapan layar di
 * uji/hasil/tangkap-perbaikan/.
 */
import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect, prisma, kirim, ditolak, aksiLamaran, buatLinkTes, periksaTidakLolos, type KandidatUji } from '../bantu/uji';
import { AWALAN, buatLowongan, kode, lolosCv } from '../f1f2/bantu';

const KELUAR = process.env.UJI_TANGKAP ?? 'uji/hasil/tangkap-perbaikan';
mkdirSync(KELUAR, { recursive: true });

async function tangkap(page: Page, nama: string, lebar = 1440) {
  await page.setViewportSize({ width: lebar, height: 900 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${KELUAR}/${nama}-${lebar}.png`, fullPage: false });
}

const ctx: {
  a?: { id: string; nama: string };
  b?: { id: string; nama: string };
  inbox: KandidatUji[];
  lolos?: KandidatUji;
  tes?: KandidatUji;
} = { inbox: [] };

let nomorUji = 0;
/** Kandidat Inbox TANPA posisi — lewat Input lamaran → Ketik manual. */
async function kandidatTanpaPosisi(api: Parameters<typeof kirim>[0], label: string): Promise<KandidatUji> {
  const k = kode();
  const nama = `${AWALAN} ${label} ${k}`;
  const email = `uji-pb.${k}@contoh.test`;
  const r = await kirim<{ id: string }>(api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: nama,
    applicantEmail: email,
    // Nomor fiktif pola uji lama (6281200000xxx) — WhatsApp sungguhan tidak pernah dibuka.
    phone: `081200000${String(900 + (nomorUji += 1)).slice(-3)}`,
    positionId: null,
    tahap: 'BELUM_SCREENING',
    paksa: true,
  });
  return { id: r.id, nama, email, positionId: '' };
}

test.describe.serial('Tidak lolos — posisi & alasan', () => {
  test('1. siapkan lowongan & kandidat', async ({ admin }) => {
    ctx.a = await buatLowongan(admin, { nama: 'Koordinator Gudang', mode: 'WHATSAPP', template: true });
    ctx.b = await buatLowongan(admin, { nama: 'Staf Admin', tes: ['PAPI'] });
    for (const label of ['Inbox Satu', 'Inbox Dua', 'Inbox Tiga']) ctx.inbox.push(await kandidatTanpaPosisi(admin.api, label));
    // Ketikan pelamar = nama lowongan A → usulan dari subjek terisi di pemilih.
    await prisma.application.update({ where: { id: ctx.inbox[0].id }, data: { positionApplied: ctx.a.nama } });

    const l = await kandidatTanpaPosisi(admin.api, 'Lolos CV');
    ctx.lolos = { ...l, positionId: ctx.a.id };
    await lolosCv(admin, ctx.lolos);

    const t = await kandidatTanpaPosisi(admin.api, 'Psikotes');
    ctx.tes = { ...t, positionId: ctx.b.id };
    await lolosCv(admin, ctx.tes);
    await buatLinkTes(admin, ctx.tes);
  });

  test('2. server menolak tanpa alasan, dan Inbox tanpa posisi', async ({ admin }) => {
    const k = ctx.inbox[2];
    const url = `/api/hrd/lamaran/${k.id}`;
    await ditolak(admin.api, url, { action: 'ABAIKAN', kabar: 'TIDAK', positionId: ctx.a!.id }, [400]);
    const r = await ditolak(admin.api, url, { action: 'ABAIKAN', kabar: 'TIDAK', alasanKode: 'BERKAS_TIDAK_LENGKAP' }, [400]);
    expect(r.teks).toContain('Posisi wajib dipilih');
    await ditolak(admin.api, url, { action: 'ABAIKAN', kabar: 'TIDAK', alasanKode: 'NGAWUR', positionId: ctx.a!.id }, [400]);
    // Sesi: DECIDE REJECTED tanpa kode ditolak sebelum apa pun berubah.
    const sesi = (await prisma.application.findUniqueOrThrow({ where: { id: ctx.tes!.id }, select: { testSessionId: true } })).testSessionId!;
    const d = await ditolak(admin.api, `/api/hrd/sessions/${sesi}`, { action: 'DECIDE', decision: 'REJECTED', note: 'x' }, [400]);
    expect(d.teks).toContain('Alasan tidak lolos wajib dipilih');
    // Jalur lama tanpa kode (Psikotes, link belum disentuh) juga ditolak.
    await ditolak(admin.api, `/api/hrd/lamaran/${ctx.tes!.id}`, { action: 'TOLAK_SEBELUM_TES', kabar: 'TIDAK', note: 'x' }, [400]);
    const tetap = await prisma.application.findUniqueOrThrow({ where: { id: k.id }, select: { status: true, alasanTidakLolos: true } });
    expect(tetap).toEqual({ status: 'NEW', alasanTidakLolos: null });
  });

  test('3. Inbox massal: posisi per kandidat + alasan wajib', async ({ admin }) => {
    const { page } = admin;
    const [k1, k2] = ctx.inbox;
    await page.goto('/hrd/lamaran?posisi=belum-dipetakan');
    await page.getByLabel(`Pilih ${k1.nama}`).check();
    await page.getByLabel(`Pilih ${k2.nama}`).check();
    await page.getByRole('button', { name: 'Tidak lolos…' }).click();
    const dlg = page.getByRole('dialog', { name: 'Tidak lolos' });
    await expect(dlg.getByText('usulan dari subjek — sudah dicek')).toBeVisible();
    await expect(dlg.getByText(`Posisi belum dipilih: ${k2.nama}`)).toBeVisible();
    await expect(dlg.getByText('opsional di tahap ini')).toHaveCount(0);
    await expect(dlg.locator('textarea')).toHaveCount(0);
    await dlg.getByRole('button', { name: 'Tidak dikabari' }).click();
    const tombol = dlg.getByRole('button', { name: 'Periksa sebelum menandai…' });
    await expect(tombol).toBeDisabled();
    await tangkap(page, 'tidak-lolos-inbox-massal-kosong');

    await dlg.getByLabel(`Posisi untuk ${k2.nama}`).selectOption(ctx.a!.id);
    await expect(dlg.getByText('Alasan belum dipilih')).toBeVisible();
    await expect(tombol).toBeDisabled();
    await dlg.getByLabel(/Alasan tidak lolos/).selectOption('BERKAS_TIDAK_LENGKAP');
    await expect(tombol).toBeEnabled();
    await tangkap(page, 'tidak-lolos-inbox-massal-terisi');
    await (await periksaTidakLolos(page, dlg, 2)).click();
    await expect(dlg).toHaveCount(0, { timeout: 60_000 });

    for (const k of [k1, k2]) {
      const a = await prisma.application.findUniqueOrThrow({
        where: { id: k.id },
        select: { status: true, positionId: true, alasanTidakLolos: true, tahapKeluar: true, keluarAlasan: true },
      });
      expect(a).toEqual({
        status: 'IGNORED',
        positionId: ctx.a!.id,
        alasanTidakLolos: 'BERKAS_TIDAK_LENGKAP',
        tahapKeluar: 'BELUM_SCREENING',
        keluarAlasan: 'Berkas tidak lengkap',
      });
    }
  });

  test('4. tab Lolos CV, satu kandidat: dropdown tanpa pemilih posisi', async ({ admin }) => {
    const { page } = admin;
    const k = ctx.lolos!;
    await page.goto(`/hrd/lamaran?tab=LOLOS_CV&posisi=${ctx.a!.id}`);
    await page.getByRole('button', { name: `Tindakan lain untuk ${k.nama}` }).click();
    await page.getByRole('menu').getByRole('button', { name: /^Tidak lolos/ }).click();
    const dlg = page.getByRole('dialog', { name: 'Tidak lolos' });
    await expect(dlg.getByText(/Posisi belum dipilih/)).toHaveCount(0);
    await expect(dlg.locator('textarea')).toHaveCount(0);
    await dlg.getByRole('button', { name: 'Tidak dikabari' }).click();
    await tangkap(page, 'tidak-lolos-lolos-cv-satu');
    await dlg.getByLabel(/Alasan tidak lolos/).selectOption('TEKNIS_BELUM_SESUAI');
    await (await periksaTidakLolos(page, dlg, 1)).click();
    await expect(dlg).toHaveCount(0, { timeout: 60_000 });
    const a = await prisma.application.findUniqueOrThrow({
      where: { id: k.id },
      select: { status: true, alasanTidakLolos: true, tahapKeluar: true },
    });
    expect(a).toEqual({ status: 'IGNORED', alasanTidakLolos: 'TEKNIS_BELUM_SESUAI', tahapKeluar: 'LOLOS_CV' });
  });

  test('5. Psikotes (link belum disentuh) lewat API dengan kode', async ({ admin }) => {
    await aksiLamaran(admin.api, ctx.tes!.id, { action: 'TOLAK_SEBELUM_TES', kabar: 'TIDAK', alasanKode: 'PERNAH_MENDAFTAR' });
    const a = await prisma.application.findUniqueOrThrow({ where: { id: ctx.tes!.id }, select: { alasanTidakLolos: true, tahapKeluar: true } });
    expect(a).toEqual({ alasanTidakLolos: 'PERNAH_MENDAFTAR', tahapKeluar: 'PSIKOTES' });
  });

  test('6. tab Tidak lolos: chip alasan & Rincian', async ({ admin }) => {
    const { page } = admin;
    await page.goto(`/hrd/lamaran?tab=TIDAK_LOLOS&posisi=${ctx.a!.id}`);
    // Saringan alasan kini dropdown (option), bukan chip-tombol.
    await expect(page.getByRole('option', { name: 'Berkas tidak lengkap 2' })).toBeAttached();
    await expect(page.getByRole('option', { name: 'Teknis/pengalaman 1' })).toBeAttached();
    await tangkap(page, 'tidak-lolos-tab-chip');
    await page.locator('select', { has: page.getByRole('option', { name: 'Berkas tidak lengkap 2' }) }).selectOption({ label: 'Berkas tidak lengkap 2' });
    await page.waitForURL(/alasan=BERKAS_TIDAK_LENGKAP/);
    await expect(page.getByLabel(`Pilih ${ctx.lolos!.nama}`)).toHaveCount(0);
    await expect(page.getByText(ctx.inbox[0].nama).first()).toBeVisible();
    await tangkap(page, 'tidak-lolos-tab-chip-tersaring');

    await page.getByRole('button', { name: `Tindakan lain untuk ${ctx.inbox[0].nama}` }).click();
    await page.getByRole('menu').getByRole('button', { name: 'Detail kandidat' }).click();
    const rinci = page.getByRole('dialog');
    await expect(rinci.getByText('Berkas tidak lengkap').first()).toBeVisible(); // juga di baris Catatan
    await expect(rinci.getByText('gugur di Inbox')).toBeVisible();
    await tangkap(page, 'tidak-lolos-rincian');
  });

  test('7. Kandidat → Keluar dari proses: data uji tidak ikut dihitung', async ({ admin }) => {
    // Rincian per alasan TIDAK bisa diperlihatkan dengan data uji: halaman
    // Kandidat membuang nama berawalan "Uji"/alamat @contoh.test (`dataUji()`,
    // K-F). Yang diuji: halamannya terbuka dan baris uji disebut tersaring.
    const { page } = admin;
    await page.goto(`/hrd?posisi=${ctx.a!.id}`);
    const sek = page.locator('section', { hasText: 'Keluar dari proses' });
    await expect(sek.getByText(/Data uji\/percobaan tidak ikut dihitung \(\d+\)/)).toBeVisible();
    await sek.scrollIntoViewIfNeeded();
    await tangkap(page, 'kandidat-keluar-alasan');
  });

  test('8. sesi: DECIDE REJECTED dengan kode lolos pemeriksaan alasan', async ({ admin }) => {
    // Sesinya sudah dibatalkan di langkah 5 — yang diuji cuma bahwa kodenya
    // diterima zod dan penolakan berikutnya datang dari aturan sesi, bukan dari alasan.
    const sesi = (await prisma.application.findUniqueOrThrow({ where: { id: ctx.tes!.id }, select: { testSessionId: true } })).testSessionId!;
    const r = await admin.api.post(`/api/hrd/sessions/${sesi}`, {
      data: { action: 'DECIDE', decision: 'REJECTED', alasanKode: 'TEKNIS_BELUM_SESUAI' },
    });
    expect(await r.text()).not.toContain('Alasan tidak lolos wajib dipilih');
  });
});
