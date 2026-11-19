/**
 * Uji ulang 19 November 2026 — D3 bagian kirim ulang: surat penolakan (PENOLAKAN_TEST)
 * yang gagal lalu dikirim ulang dari "Surat belum terkirim" ikut tercatat di
 * `kiriman_kandidat` (`catatPenolakanBawaan()`, src/lib/pengiriman.ts).
 *
 * Butuh PENAMPUNG SMTP 127.0.0.1:2525 (menolak "tolak.*") dan server env penampung:
 *   UJI_PENAMPUNG=<jsonl penampung> npx playwright test -c uji/keputusan-d/playwright.config.ts ulang-d3
 */
import { readFileSync, existsSync } from 'node:fs';
import { test, expect, prisma, kirim, buatLowonganUji, lolosCv, buatLinkTes, kerjakanTes, sesiDari } from '../bantu/uji';

const kode = Date.now().toString(36);
const PENAMPUNG = process.env.UJI_PENAMPUNG ?? '';
const diterima = (ke: string) =>
  existsSync(PENAMPUNG)
    ? readFileSync(PENAMPUNG, 'utf8').split('\n').filter(Boolean).map((b) => JSON.parse(b) as { ke: string[] }).filter((s) => s.ke.includes(ke)).length
    : 0;

test('D3: penolakan gagal → alamat dibetulkan → kirim ulang tercatat di kiriman (TEMUAN 19/11: PENOLAKAN_TEST tanpa applicationId)', async ({ admin, anon }) => {
  expect(PENAMPUNG, 'UJI_PENAMPUNG').not.toBe('');
  const l = await buatLowonganUji(admin, { nama: `UL D3K ${kode}`, tes: ['PAPI'] });
  const salah = `tolak.ul-d3k.${kode}@contoh.test`;
  const benar = `ul-d3k.${kode}@contoh.test`;
  const nama = `Contoh UL D3K ${kode}`;
  const r = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI', applicantName: nama, applicantEmail: salah, phone: '081200009933', positionId: l.id, tahap: 'BELUM_SCREENING', paksa: true,
  });
  const k = { id: r.id, nama, email: salah, positionId: l.id };
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  await kerjakanTes(anon, link!, { nama, email: salah });
  const sesi = await sesiDari(k.id);

  // 1. Penolakan dari halaman sesi → penampung menolak 550.
  await kirim(admin.api, `/api/hrd/sessions/${sesi}`, { action: 'DECIDE', decision: 'REJECTED', alasanKode: 'TEKNIS_BELUM_SESUAI' });
  const gagal = await prisma.mailDelivery.findFirstOrThrow({ where: { testSessionId: sesi, jenis: 'PENOLAKAN_TEST' }, select: { id: true, status: true, alasan: true } });
  console.log('[D3K] surat pertama:', gagal);
  expect(gagal.status).toBe('GAGAL');
  const sebelum = await prisma.kirimanKandidat.count({ where: { applicationId: k.id, jenis: 'PENOLAKAN' } });

  // 2. Alamat dibetulkan (lamaran + alamat surat).
  const lamaran = await prisma.application.findUniqueOrThrow({ where: { id: k.id } });
  await kirim(admin.api, `/api/hrd/lamaran/${k.id}`, {
    action: 'SUNTING',
    applicantName: nama,
    applicantEmail: benar,
    phone: lamaran.phone ?? '',
    positionId: l.id,
    source: 'REFERENSI',
    sourceLain: '',
    sourceUrl: '',
    receivedAt: new Date(lamaran.receivedAt.getTime() + 7 * 3_600_000).toISOString().slice(0, 10),
    note: lamaran.note ?? '',
    pakaiUntukSurat: true,
  });

  // 3. Kirim ulang dari Surat belum terkirim (route yang sama dengan tombolnya).
  const ulang = await kirim<{ terkirim?: boolean }>(admin.api, `/api/hrd/surat/${gagal.id}`, {});
  console.log('[D3K] kirim ulang:', JSON.stringify(ulang).slice(0, 200));
  expect(diterima(benar), 'penampung menerima surat ulang di alamat terkini').toBe(1);

  // 4. Teks yang berangkat tercatat di kiriman_kandidat.
  const sesudah = await prisma.kirimanKandidat.findMany({
    where: { applicationId: k.id, jenis: 'PENOLAKAN' },
    orderBy: { pada: 'asc' },
    select: { tujuan: true, status: true, perihal: true, testSessionId: true },
  });
  console.log('[D3K] kiriman PENOLAKAN:', JSON.stringify(sesudah));
  expect(sesudah.length).toBe(sebelum + 1);
  expect(sesudah.at(-1)).toMatchObject({ tujuan: benar, status: 'TERKIRIM', testSessionId: sesi });
});
