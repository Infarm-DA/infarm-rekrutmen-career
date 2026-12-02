/** Pil menu aktif (3 Desember 2026): halaman di luar deretan menu tidak menyalakan Kandidat. */
import { test, expect, prisma } from '../bantu/uji';

test('pil menu: Pengaturan/Pengguna/Akun tanpa pil aktif; Kandidat & sesi tetap Kandidat', async ({ admin }) => {
  const p = admin.page;
  const aktif = () => p.locator('header nav a[aria-current="page"]');
  for (const alamat of ['/hrd/pengaturan', '/hrd/pengguna', '/hrd/akun']) {
    await p.goto(alamat);
    await expect(aktif()).toHaveCount(0);
  }
  await p.goto('/hrd');
  await expect(aktif()).toHaveText(/Kandidat/);
  const sesi = await prisma.testSession.findFirst({ where: { simulasi: false }, select: { id: true } });
  if (sesi) {
    await p.goto(`/hrd/sessions/${sesi.id}`);
    await expect(aktif()).toHaveText(/Kandidat/);
  }
  await p.goto('/hrd/lamaran');
  await expect(aktif()).toHaveText(/Progress rekrutmen/);
  await p.goto('/hrd/pengaturan-lowongan');
  await expect(aktif()).toHaveText(/Pengaturan lowongan/);
});
