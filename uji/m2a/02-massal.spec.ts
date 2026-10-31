/**
 * M2a syarat A — ≥300 lamaran: Lolos CV massal (3 serentak, seperti
 * `massal()` di layar), ubah paket lowongan (satu permintaan, 300 kandidat
 * pindah tab), Tidak lolos massal (berurutan, seperti `JendelaKeluar`).
 * Durasi tiap permintaan diukur; batasnya 60 detik route Vercel.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { test, expect, prisma, kirim, aksiLamaran, aksiLowongan } from '../bantu/uji';
import { buatLowongan, kode } from '../f1f2/bantu';

const N = 300;
const EMAIL = process.env.UJI_EMAIL ?? 'uji-m2a.';
const AWALAN = process.env.UJI_AWALAN ?? 'UJI-M2A —';

type Ukur = { nama: string; n: number; totalDetik: number; maksDetik: number; medianDetik: number };
const hasil: Ukur[] = [];

async function serentak<T>(daftar: T[], lebar: number, fn: (x: T) => Promise<void>) {
  const lama: number[] = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: lebar }, async () => {
      while (i < daftar.length) {
        const x = daftar[i++];
        const t0 = Date.now();
        await fn(x);
        lama.push((Date.now() - t0) / 1000);
      }
    }),
  );
  return lama;
}
function catat(nama: string, lama: number[], total: number) {
  const urut = [...lama].sort((a, b) => a - b);
  const u: Ukur = {
    nama,
    n: lama.length,
    totalDetik: Math.round(total) ,
    maksDetik: Math.round(urut.at(-1)! * 10) / 10,
    medianDetik: Math.round(urut[Math.floor(urut.length / 2)] * 10) / 10,
  };
  hasil.push(u);
  console.log(`[ukur] ${nama}: ${u.n} permintaan · total ${u.totalDetik} dtk · median ${u.medianDetik} dtk · maks ${u.maksDetik} dtk`);
}

test('≥300 lamaran: Lolos CV massal, ubah paket, Tidak lolos massal — tiap permintaan < 60 detik, riwayat lengkap', async ({ admin }) => {
  test.setTimeout(90 * 60_000);
  const L = await buatLowongan(admin, { nama: 'Massal', tes: ['PAPI'] });

  // Siapkan 300 lamaran lewat route yang sama dengan Input lamaran (3 serentak).
  const ids: string[] = [];
  let t0 = Date.now();
  const lamaBuat = await serentak(Array.from({ length: N }, (_, i) => i), 3, async (i) => {
    const r = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
      source: 'REFERENSI',
      applicantName: `${AWALAN} Massal ${i} ${kode()}`,
      applicantEmail: `${EMAIL}massal.${i}.${kode()}@contoh.test`,
      positionId: L.id,
      tahap: 'BELUM_SCREENING',
      paksa: true,
    });
    ids.push(r.id);
  });
  catat('Input lamaran (persiapan)', lamaBuat, (Date.now() - t0) / 1000);

  // 1. Lolos CV massal — satu transaksi per lamaran, 3 serentak.
  t0 = Date.now();
  const lamaLolos = await serentak(ids, 3, (id) => aksiLamaran(admin.api, id, { action: 'LOLOS_CV', positionId: L.id }).then(() => undefined));
  catat('Lolos CV massal (×3 serentak)', lamaLolos, (Date.now() - t0) / 1000);
  expect(await prisma.riwayatTahap.count({ where: { applicationId: { in: ids }, keadaan: 'lolos_cv' } })).toBe(N);

  // 2. Ubah paket lowongan — SATU permintaan memindahkan 300 kandidat.
  for (const [nama, kodeTes, asal, tujuan] of [
    ['Ubah paket: kosongkan (PSIKOTES → INTERVIEW)', [] as string[], 'PSIKOTES', 'INTERVIEW'],
    ['Ubah paket: isi lagi (INTERVIEW → PSIKOTES)', ['PAPI'], 'INTERVIEW', 'PSIKOTES'],
  ] as const) {
    t0 = Date.now();
    await aksiLowongan(admin.api, L.id, { action: 'PAKET', testCodes: [...kodeTes] });
    const d = (Date.now() - t0) / 1000;
    catat(nama, [d], d);
    expect(d, 'satu permintaan ubah paket < 60 detik').toBeLessThan(60);
    expect(
      await prisma.riwayatTahap.count({
        where: { applicationId: { in: ids }, keadaan: 'pemetaan_berubah', tahapAsal: asal, tahapTujuan: tujuan },
      }),
    ).toBe(N);
  }

  // 3. Tidak lolos massal — berurutan, seperti JendelaKeluar. Kode alasan wajib sejak 26 Oktober 2026.
  t0 = Date.now();
  const lamaTolak = await serentak(ids, 1, (id) =>
    aksiLamaran(admin.api, id, { action: 'ABAIKAN', note: '', kabar: 'TIDAK', alasanKode: 'TEKNIS_BELUM_SESUAI' }).then(() => undefined),
  );
  catat('Tidak lolos massal (berurutan)', lamaTolak, (Date.now() - t0) / 1000);
  expect(await prisma.riwayatTahap.count({ where: { applicationId: { in: ids }, keadaan: 'tidak_lolos', tahapTujuan: 'TIDAK_LOLOS' } })).toBe(N);

  for (const u of hasil) expect(u.maksDetik, `${u.nama}: permintaan terlama < 60 detik`).toBeLessThan(60);
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync('uji/hasil/m2a-massal.json', JSON.stringify({ n: N, hasil }, null, 2));
});
