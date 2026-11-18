/**
 * Surat — keputusan D & kategori B (18 November 2026).
 *
 * "tahan:" — mode TAHAN, teks dibaca dari surat tertahan (SURAT_UJI_BERKAS):
 *   T034 jadwal lama di surat perubahan jadwal, T094 riwayat tanpa titik ganda,
 *   T097 surat hasil ke penilai menyebut "selama proses kandidat berjalan".
 * "gagal:" — butuh penampung SMTP 127.0.0.1:2525 (menolak alamat "tolak.*") dan
 *   server berenv sementara (kirim langsung ke penampung):
 *   T004 sebab gagal dalam kalimat, T006 link baru tidak tampil di Surat belum terkirim.
 *
 *   npx playwright test -c uji/keputusan-d/playwright.config.ts surat -g "tahan:"
 *   npx playwright test -c uji/keputusan-d/playwright.config.ts surat -g "gagal:"
 */
import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import {
  test,
  expect,
  prisma,
  kirim,
  aksiSesi,
  aksiLowongan,
  buatLowonganUji,
  buatKandidat,
  lolosCv,
  buatLinkTes,
  kerjakanTes,
  sesiDari,
  suratUntuk,
  type Hrd,
} from '../bantu/uji';
import { diLari } from '../bantu/keluaran';
import { naskahBawaan } from '../../src/lib/template-kiriman';

const KELUAR = diLari('tangkap', 'uji/hasil/keputusan-d');
mkdirSync(KELUAR, { recursive: true });
const foto = (page: Page, nama: string) => page.screenshot({ path: `${KELUAR}/${nama}.png`, fullPage: false });
const kode = Date.now().toString(36);
const tanggalWib = (hari: number) => new Date(Date.now() + 7 * 3_600_000 + hari * 86_400_000).toISOString().slice(0, 10);

test('tahan: T034 + T094 + T097 — perubahan jadwal menyebut jadwal lama, surat hasil ke penilai', async ({ admin, anon }) => {
  const penilai = `uji-kd.penilai2.${kode}@contoh.test`;
  const l = await buatLowonganUji(admin, { nama: `KD Surat ${kode}`, tes: ['PAPI'] });
  await aksiLowongan(admin.api, l.id, { action: 'USER_TAMBAH', nama: 'Contoh Penilai Surat', email: penilai, ikutInterview: true, terimaPsikotes: true });
  const k = await buatKandidat(admin, l.id, `KD Surat ${kode}`);
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  await kerjakanTes(anon, link!, { nama: k.nama, email: k.email });
  const sesi = await sesiDari(k.id);
  await aksiSesi(admin.api, sesi, { action: 'DECIDE', decision: 'INTERVIEW' });
  const jadwal = (mulai: string, alasanUlang?: string) =>
    aksiSesi(admin.api, sesi, {
      action: 'SCHEDULE_INTERVIEW',
      mulai,
      menit: 60,
      jenis: 'OFFLINE',
      lokasi: 'Kantor Infarm',
      tamu: [penilai],
      // WhatsApp: template email interview staging memuat "[isi manual]" (T031 menolaknya).
      kabar: 'WHATSAPP',
      ...(alasanUlang ? { alasanUlang } : {}),
    });
  await jadwal(`${tanggalWib(2)}T10:00`);
  await jadwal(`${tanggalWib(3)}T14:00`, 'Bentrok jadwal.');

  // T034: surat perubahan jadwal ke penilai menyebut jadwal sebelumnya. (Surat ke
  // kandidat memakai penyusun yang sama, tapi kandidat dikabari lewat WhatsApp di sini.)
  const kePenilai = suratUntuk(penilai).filter((s) => !s.perihal.startsWith('Hasil')).at(-1)!;
  const barisLama = (t: string) => t.split('\n').find((b) => b.includes('Jadwal sebelumnya:')) ?? '';
  // Temuan 5.1 (diperbaiki 18 Nov): kabar WhatsApp tidak mengisi interviewSentAt, tapi
  // jadwal ulang tetap "perubahan" (jadwalPernahDikabarkan) — penilai membaca jadwal lama.
  console.log('[T034] penilai (jalur WA):', kePenilai.perihal, '| jadwal lama disebut:', barisLama(kePenilai.teks) !== '');
  expect(barisLama(kePenilai.teks), 'surat penilai menyebut jadwal sebelumnya').not.toBe('');
  const ubah = await prisma.reviewLog.findFirstOrThrow({
    where: { testSessionId: sesi, note: { contains: 'jadwal interview:' } },
    orderBy: { createdAt: 'desc' },
    select: { note: true },
  });
  expect(ubah.note).toMatch(/^Mengubah jadwal interview/);

  // T094: riwayat tanpa titik ganda.
  const log = await prisma.reviewLog.findFirstOrThrow({
    where: { testSessionId: sesi, note: { contains: 'Alasan jadwal ulang' } },
    orderBy: { createdAt: 'desc' },
    select: { note: true },
  });
  console.log('[T094]', log.note);
  expect(log.note).toContain('Alasan jadwal ulang: Bentrok jadwal.');
  expect(log.note).not.toContain('Bentrok jadwal..');

  // T097: surat hasil ke penilai (tautan ikut proses).
  const pu = await prisma.positionUser.findFirstOrThrow({ where: { positionId: l.id, email: penilai }, select: { id: true } });
  await kirim(admin.api, `/api/hrd/sessions/${sesi}/kirim-hasil`, { userIds: [pu.id], hari: 30, bagian: { [pu.id]: ['PSIKOTES'] } });
  const hasil = suratUntuk(penilai).filter((s) => s.perihal.startsWith('Hasil')).at(-1)!;
  const baris = hasil.teks.split('\n').find((b) => b.includes('berlaku')) ?? '';
  console.log('[T097]', baris);
  expect(hasil.teks).toContain('Link ini berlaku selama proses kandidat berjalan.');
  expect(hasil.teks).not.toMatch(/Berlaku sampai .* WIB/);

  // Panel Kirim hasil (layar): penegasan menyebut aturan penilai.
  await admin.page.goto(`/hrd/sessions/${sesi}?dari=lamaran`);
  await foto(admin.page, 't094-t097-halaman-sesi');
});

test('gagal: T004 + T006 — sebab dalam kalimat, link baru tidak tampil di Surat belum terkirim', async ({ admin }) => {
  const salah = `tolak.uji-kd.${kode}@contoh.test`;
  const l = await buatLowonganUji(admin, { nama: `KD Gagal ${kode}`, tes: ['PAPI'] });
  const k = await buatKandidat(admin, l.id, `KD Gagal ${kode}`);
  await prisma.application.update({ where: { id: k.id }, data: { applicantEmail: salah } });
  await lolosCv(admin, { ...k, email: salah });
  const n = naskahBawaan({ jenis: 'PSIKOTES', saluran: 'EMAIL' });
  const r = await kirim<{ email?: { terkirim: boolean } }>(admin.api, '/api/hrd/kiriman', {
    action: 'KIRIM',
    jenis: 'PSIKOTES',
    lamaranId: k.id,
    saluran: 'EMAIL',
    perihal: n.perihal,
    isi: n.isi,
  });
  expect(r.email?.terkirim, 'penampung menolak').toBe(false);
  const sesi = await sesiDari(k.id);
  const baris = await prisma.mailDelivery.findFirstOrThrow({ where: { testSessionId: sesi, jenis: 'UNDANGAN_TEST' } });

  // T004: sebab dalam kalimat, galat asli di "Rincian teknis".
  await admin.page.goto('/hrd/surat');
  await expect(admin.page.getByText('Alamat email tidak ditemukan.').first()).toBeVisible();
  await foto(admin.page, 't004-surat-sebab');

  // T006: kirim ulang (link baru terbit, surat tetap gagal) — linknya tidak dikirim ke layar.
  const res = await admin.api.post(`/api/hrd/surat/${baris.id}`, { data: {} });
  const json = (await res.json()) as Record<string, unknown>;
  console.log('[T006]', res.status(), json);
  expect(json.terkirim).toBe(false);
  expect(json.linkBaruGagal).toBe(true);
  expect(JSON.stringify(json)).not.toContain('/t/');
});
