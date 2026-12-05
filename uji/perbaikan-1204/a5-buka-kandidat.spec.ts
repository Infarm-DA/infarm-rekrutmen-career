/** A5: "Buka kandidat" di Jadwal interview mendarat & menyorot baris (baca saja). */
import { join } from 'node:path';
import { test, prisma } from '../bantu/uji';

const GAMBAR = join(__dirname, '..', '..', '..', 'perbaikan-uji-2026-12-04', 'gambar');
const AWALAN = process.env.POTRET_AWALAN ?? 'sesudah';

test('buka kandidat', async ({ admin }) => {
  const p = admin.page;
  await p.setViewportSize({ width: 1440, height: 900 });
  const lam = await prisma.application.findFirstOrThrow({ where: { applicantName: 'Preview Cek — Bentrok A' }, select: { id: true } });
  for (const [nama, pra] of [
    ['tanpa-cari', null],
    ['dengan-cari', '/hrd/lamaran?tab=INTERVIEW&cari=Preview%20Cek%20Jadwal'],
  ] as const) {
    if (pra) await p.goto(pra);
    await p.goto('/hrd/jadwal-interview?chip=semua');
    await p.getByRole('row').filter({ hasText: 'Preview Cek — Bentrok A' }).first().getByRole('link', { name: 'Buka kandidat' }).click();
    await p.waitForURL(/sorot=/, { timeout: 60_000 });
    await p.waitForTimeout(800);
    const baris = p.locator(`#lamaran-${lam.id}`);
    const ada = await baris.count();
    const info = ada
      ? await baris.evaluate((el) => {
          const b = el.getBoundingClientRect();
          return { atas: Math.round(b.top), tinggiLayar: innerHeight, kelas: el.className.slice(0, 200), cari: (document.querySelector('input[type=search], input[name=cari]') as HTMLInputElement | null)?.value ?? '(tidak ada kotak)' };
        })
      : null;
    console.log(nama, p.url().replace(/^https?:\/\/[^/]+/, ''), 'baris ada:', ada, JSON.stringify(info));
    await p.screenshot({ path: join(GAMBAR, `${AWALAN}-a5-buka-kandidat-${nama}-1440.png`) });
  }
});
