/**
 * Antrean WhatsApp: target median di bawah 3 detik untuk 200 butir yang masih perlu dibuka.
 * Butir uji lama milik akun uji (bukan akun lain) dibersihkan lebih dulu, lalu 200 butir
 * prescreening WA dibuat langsung di staging; diukur 5 kali, dilaporkan median.
 */
import { test, type Hrd } from '../bantu/uji';
import { antreanTersimpan } from '../../src/lib/kiriman';
import { cek, coba, prisma } from './_e2e';
import { kosongkanJatahUji, lowonganKasus } from './_kasus';

const B = 'G. Jatah email habis';
const JUMLAH = 200;
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

test.beforeEach(kosongkanJatahUji);

async function ukur(admin: Hrd, adminId: string) {
  const fungsi: number[] = [];
  const route: number[] = [];
  let dimuat = 0;
  for (let i = 0; i < 5; i++) {
    const t0 = Date.now();
    dimuat = (await antreanTersimpan(adminId)).butir.length;
    fungsi.push(Date.now() - t0);
    const t1 = Date.now();
    await coba(admin.api, '/api/hrd/kiriman', { action: 'ANTREAN' });
    route.push(Date.now() - t1);
  }
  return { fungsi, route, dimuat };
}

test('W1. Antrean WhatsApp: median di bawah 3 detik untuk 200 butir yang masih perlu dibuka', async ({ admin }) => {
  test.setTimeout(10 * 60_000);
  const u = await prisma.hrdUser.findUniqueOrThrow({ where: { email: 'uji.admin@contoh.test' }, select: { id: true } });
  const dibuang = await prisma.kirimanKandidat.deleteMany({ where: { olehId: u.id, saluran: 'WHATSAPP', status: 'DISIAPKAN_WA' } });

  const L = await lowonganKasus(admin, 'W1', 'L2');
  const stempel = Date.now();
  const ids = Array.from({ length: JUMLAH }, (_, i) => `uji-e2e-w1-${stempel}-${i}`);
  await prisma.application.createMany({
    data: ids.map((id, i) => ({
      id,
      source: 'REFERENSI' as const,
      externalId: id,
      applicantEmail: `uji-e2e.w1.${stempel}.${i}@contoh.test`,
      applicantName: `UJI-E2E — W1 Kandidat ${i}`,
      phone: '081200000100',
      positionId: L.id,
      receivedAt: new Date(),
      status: 'LOLOS_CV' as const,
    })),
  });
  await prisma.kirimanKandidat.createMany({
    data: ids.map((id) => ({ applicationId: id, jenis: 'PRESCREENING_WA' as const, saluran: 'WHATSAPP' as const, tujuan: '6281200000100', isi: '', status: 'DISIAPKAN_WA' as const, olehId: u.id })),
  });
  try {
    const { fungsi, route, dimuat } = await ukur(admin, u.id);
    cek(B, 'W1 Antrean WhatsApp', `${JUMLAH} butir perlu dibuka, ${dibuang.count} butir uji lama dibersihkan`, 'semua dimuat, median di bawah 3 detik', { dimuat, median: median(fungsi), fungsi, medianLewatServer: median(route), lewatServer: route }, dimuat === JUMLAH && median(fungsi) < 3000);
  } finally {
    await prisma.kirimanKandidat.deleteMany({ where: { applicationId: { in: ids } } });
    await prisma.riwayatTahap.deleteMany({ where: { applicationId: { in: ids } } });
    await prisma.application.deleteMany({ where: { id: { in: ids } } });
  }
});
