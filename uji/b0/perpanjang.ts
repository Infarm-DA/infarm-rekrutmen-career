/**
 * Bukti B0 (4 November 2026): "Perpanjang link" sesi psikotes tersimpan.
 * STAGING SAJA, surat DITAHAN — lewat route yang sama dengan jendela
 * Perpanjang link (POST /api/hrd/sessions/[id], action PERPANJANG).
 *
 *   UJI_BASE=http://localhost:3500 UJI_BASE_URL=http://localhost:3500 \
 *   SURAT_UJI_BERKAS=uji/hasil/surat-dev-staging.jsonl \
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/b0/perpanjang.ts
 *
 * Kandidat "UJI-B0 — …" di lowongan "UJI-MOCKUP — Admin Gudang": link psikotes
 * terkirim (email tertahan), lalu sesinya dibuat kedaluwarsa (satu-satunya
 * tulisan langsung ke database), lalu diperpanjang ke tanggal + jam WIB.
 * Data dibiarkan di staging.
 */
import { mulai, selesai } from '../screenshot/_bersama';
import { request } from '@playwright/test';
import { kirim, kirimPsikotesEmail, lolosCv, masuk, prisma, sesiDari, waDibuka, type Hrd, type KandidatUji } from '../bantu/uji';

async function main() {
  await mulai();
  const api = await request.newContext({ baseURL: process.env.UJI_BASE_URL });
  await masuk(api, 'uji.admin@contoh.test');
  const u = await prisma.hrdUser.findUniqueOrThrow({ where: { email: 'uji.admin@contoh.test' }, select: { id: true } });
  const admin: Hrd = { api, page: null as never, id: u.id, email: 'uji.admin@contoh.test' };
  const low = await prisma.position.findFirstOrThrow({ where: { posisi: 'UJI-MOCKUP — Admin Gudang' }, select: { id: true } });

  const kode = Date.now().toString(36).slice(-5);
  const nama = `UJI-B0 — Perpanjang ${kode}`;
  const email = `uji-b0.${kode}@contoh.test`;
  const r = await kirim<{ id: string }>(api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: nama,
    applicantEmail: email,
    phone: '081234567890',
    positionId: low.id,
    tahap: 'BELUM_SCREENING',
    paksa: true,
  });
  const k: KandidatUji = { id: r.id, nama, email, positionId: low.id };
  await lolosCv(admin, k);
  await waDibuka(admin, k);
  await kirim(api, `/api/hrd/lamaran/${k.id}`, { action: 'PINDAH_PSIKOTES' });
  await kirimPsikotesEmail(admin, k);
  const sesiId = await sesiDari(k.id);
  await prisma.testSession.update({ where: { id: sesiId }, data: { expiresAt: new Date(Date.now() - 86_400_000) } });
  console.log(`kandidat ${nama} · sesi ${sesiId} · dibuat kedaluwarsa`);

  const tgl = new Date(Date.now() + 7 * 3600_000 + 7 * 86_400_000).toISOString().slice(0, 10);
  const res = await api.post(`/api/hrd/sessions/${sesiId}`, { data: { action: 'PERPANJANG', tanggal: tgl, jam: '17:00', alasan: 'Bukti B0' } });
  const json = (await res.json()) as Record<string, unknown>;
  console.log(`PERPANJANG ${tgl} 17:00 → HTTP ${res.status()} ${res.ok() ? '' : JSON.stringify(json).slice(0, 300)}`);

  const s = await prisma.testSession.findUniqueOrThrow({ where: { id: sesiId }, select: { expiresAt: true, status: true } });
  const harap = new Date(`${tgl}T17:00:59.999+07:00`).toISOString();
  const tersimpan = s.expiresAt?.toISOString();
  console.log(`expiresAt tersimpan = ${tersimpan} (harapan ${harap}) · status ${s.status}`);
  const log = await prisma.reviewLog.findFirst({ where: { testSessionId: sesiId, note: { startsWith: 'Memperpanjang link' } }, select: { note: true } });
  console.log(`riwayat: ${log?.note ?? '(tidak ada)'}`);
  const ok = res.status() === 200 && tersimpan === harap && !!log;
  console.log(ok ? 'BUKTI B0: LOLOS' : 'BUKTI B0: GAGAL');
  await api.dispose();
  await selesai();
  await prisma.$disconnect();
  if (!ok) process.exitCode = 1;
}

main().catch(async (e) => {
  console.error(e);
  await selesai();
  process.exit(1);
});
