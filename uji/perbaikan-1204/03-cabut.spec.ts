/**
 * Uji tangan 5 (uji Preview 33): Cabut keputusan pada sesi LEPAS LAMARAN (bentuk yang sama
 * dengan "Preview Cek — Psikotes Keputusan"). Data "Perbaikan Uji — Keputusan" dibuat lewat
 * aplikasi, diputuskan Cadangan selagi di Psikotes, lalu sesinya dilepas dari lamarannya
 * (lamaran uji itu dihapus) — persis cara data pemilik disiapkan.
 */
import { join } from 'node:path';
import { appendFileSync } from 'node:fs';
import { test, expect, prisma, kirim, aksiLamaran, aksiSesi, kerjakanTes, sesiDari, nomorHpUji } from '../bantu/uji';
import { naskahBawaan } from '../../src/lib/template-kiriman';

const GAMBAR = join(__dirname, '..', '..', '..', 'perbaikan-uji-2026-12-04', 'gambar');
const CATAT = join(__dirname, '..', '..', '..', 'perbaikan-uji-2026-12-04', 'u3-u14.txt');
const AW = 'Perbaikan Uji —';

test('5. Cabut keputusan tanpa muat ulang', async ({ admin, anon }) => {
  test.setTimeout(15 * 60_000);
  const pos = await prisma.position.findFirstOrThrow({ where: { posisi: `${AW} Semua Tes` }, select: { id: true } });
  const email = `perbaikan.uji.keputusan.${Date.now()}@contoh.test`;
  const nama = `${AW} Keputusan`;
  const l = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI', applicantName: nama, applicantEmail: email, phone: nomorHpUji(), positionId: pos.id, tahap: 'BELUM_SCREENING', paksa: true,
  });
  await aksiLamaran(admin.api, l.id, { action: 'LOLOS_CV', positionId: pos.id });
  const n = naskahBawaan({ jenis: 'PSIKOTES', saluran: 'WHATSAPP' });
  const wa = await kirim<{ wa?: { kirimanId: string } }>(admin.api, '/api/hrd/kiriman', { action: 'KIRIM', jenis: 'PSIKOTES', lamaranId: l.id, saluran: 'WHATSAPP', isi: n.isi });
  const t = await kirim<{ teks: string }>(admin.api, '/api/hrd/kiriman', { action: 'TAUTAN_WA', kirimanId: wa.wa!.kirimanId });
  const link = /https?:\/\/[^\s)>"]+\/t\/[^\s)>"]+/.exec(t.teks)![0];
  await kerjakanTes(anon, link, { nama, email });
  const sesiId = await sesiDari(l.id);
  await aksiSesi(admin.api, sesiId, { action: 'DECIDE', decision: 'RESERVE', note: 'Uji perbaikan: untuk dicabut' });
  // Lepas lamaran (data uji sendiri) — sesi tanpa lamaran, seperti data pemilik.
  await prisma.application.update({ where: { id: l.id }, data: { testSessionId: null } });
  await prisma.testSession.update({ where: { id: sesiId }, data: { positionId: pos.id } }).catch(() => undefined);

  const a = admin.page;
  await a.setViewportSize({ width: 1440, height: 900 });
  await a.goto(`/hrd/sessions/${sesiId}`);
  await a.getByRole('button', { name: 'Cabut', exact: true }).click();
  await a.screenshot({ path: join(GAMBAR, 'sesudah-u5-cabut-tanya-1440.png'), fullPage: true });
  await a.getByLabel(/Saya paham keputusannya dihapus/).check();
  await a.getByRole('button', { name: 'Ya, cabut keputusan' }).click();
  // TANPA muat ulang: pemilih keputusan langsung muncul lagi.
  await expect(a.getByRole('radio').first()).toBeVisible({ timeout: 30_000 });
  const jumlah = await a.getByRole('radio').count();
  appendFileSync(CATAT, `sesudah · (5) sesi lepas lamaran, sesudah "Ya, cabut keputusan" tanpa muat ulang: ${jumlah} pilihan keputusan tampil\n`);
  await a.screenshot({ path: join(GAMBAR, 'sesudah-u5-cabut-tanpa-muat-ulang-1440.png'), fullPage: true });
  // Lamaran uji yang sudah dilepas dihapus seperti lamaran pendamping pemilik; sesinya dibersihkan bersihkan.ts.
  await prisma.application.delete({ where: { id: l.id } }).catch(() => undefined);
});
