/**
 * Uji kirim tertahan 9j Tahap 8 — pembatalan kalender penilai. STAGING SAJA,
 * surat DITAHAN. Lewat route yang sama dengan layar.
 *
 *   eko   Cadangkan (jadwal di masa depan, undangan penilai terkirim) → pembatalan
 *         ke tiap penilai, berkas CANCEL, revisi naik; Batalkan cadangan lalu
 *         Tidak lolos → TIDAK dikirim dua kali.
 *   gita  Mengundurkan diri dari Interview → pembatalan.
 *   agus  Tidak lolos, jadwal SUDAH lewat → tanpa pembatalan.
 *   Kirim ulang: satu baris pembatalan ditulis GAGAL langsung di staging (surat
 *   ditahan tidak pernah gagal sendiri), lalu dikirim ulang lewat route Surat.
 *
 *   UJI_BASE_URL=http://localhost:3500 SURAT_UJI_BERKAS=uji/hasil/surat-dev-staging.jsonl \
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/mockup-banding/uji-pembatalan-kalender.ts
 */
import { mulai, selesai } from '../screenshot/_bersama';
import { existsSync, readFileSync } from 'node:fs';
import { request } from '@playwright/test';
import { masuk, prisma } from '../bantu/uji';
import { bacaTabSatuLamaran } from '../../src/lib/hitung-tab';

const data = JSON.parse(readFileSync('uji/hasil/mockup-banding/_data.json', 'utf8')) as {
  kandidat: Record<string, { lamaranId: string; sessionId?: string }>;
};
const SURAT = 'uji/hasil/surat-dev-staging.jsonl';
let gagal = 0;
const cek = (judul: string, ok: boolean, rinci = '') => {
  if (!ok) gagal++;
  console.log(`  ${ok ? '✓' : '✗'} ${judul}${rinci ? ` — ${rinci}` : ''}`);
};
const baris = () => (existsSync(SURAT) ? readFileSync(SURAT, 'utf8').trim().split('\n').filter(Boolean) : []);

async function main() {
  await mulai();
  const api = await request.newContext({ baseURL: process.env.UJI_BASE_URL });
  await masuk(api, 'uji.admin@contoh.test');
  const post = async (url: string, body: unknown) => {
    const r = await api.post(url, { data: body as Record<string, unknown> });
    return { status: r.status(), json: (await r.json().catch(() => ({}))) as Record<string, unknown> };
  };
  const k = (n: string) => data.kandidat[n];
  const pembatalan = (sid: string) =>
    prisma.mailDelivery.findMany({ where: { testSessionId: sid, jenis: 'PEMBATALAN_INTERVIEW' }, select: { id: true, tujuan: true, status: true } });

  // eko — Cadangkan dari Interview.
  {
    const sid = k('eko').sessionId!;
    const tab = (await bacaTabSatuLamaran(k('eko').lamaranId, new Date()))?.tab;
    const sebelum = await prisma.testSession.findUniqueOrThrow({ where: { id: sid }, select: { interviewRevision: true, interviewAt: true } });
    cek('eko di tab Interview, jadwal di masa depan', tab === 'INTERVIEW' && Boolean(sebelum.interviewAt && sebelum.interviewAt > new Date()), String(tab));
    const awal = baris().length;
    const r = await post(`/api/hrd/lamaran/${k('eko').lamaranId}`, { action: 'CADANGAN', alasan: 'Uji pembatalan kalender.' });
    const rows = await pembatalan(sid);
    const sesudah = await prisma.testSession.findUniqueOrThrow({ where: { id: sid }, select: { interviewRevision: true } });
    cek('Cadangkan: pembatalan dicatat per penilai, terkirim', r.status === 200 && rows.length > 0 && rows.every((x) => x.status === 'TERKIRIM'), `${rows.length} penerima · ${JSON.stringify(r.json.pembatalan)}`);
    cek('Cadangkan: revisi kalender naik', sesudah.interviewRevision === sebelum.interviewRevision + 1, `${sebelum.interviewRevision} → ${sesudah.interviewRevision}`);
    const baru = baris().slice(awal);
    cek('surat tertahan: "Interview dibatalkan" + berkas kalender terlampir (isi CANCEL dikunci cek:jadwal)', baru.length === rows.length && baru.every((b) => b.includes('Interview dibatalkan') && b.includes('"ics":true')), `${baru.length} surat`);
    cek('kandidat TIDAK dikirimi pembatalan', !rows.some((x) => x.tujuan.includes('audit9j.eko')));
    // Kembali ke Interview, lalu Tidak lolos → jangan dua kali.
    const b = await post(`/api/hrd/lamaran/${k('eko').lamaranId}`, { action: 'BATAL_CADANGAN' });
    const t = await post(`/api/hrd/lamaran/${k('eko').lamaranId}`, { action: 'ABAIKAN', kabar: 'TIDAK', alasanKode: 'TEKNIS_BELUM_SESUAI' });
    const rows2 = await pembatalan(sid);
    cek(
      'Batalkan cadangan → Tidak lolos: TIDAK dikirim dua kali',
      b.status === 200 && t.status === 200 && rows2.length === rows.length && (t.json.pembatalan as { dilewati?: string } | null)?.dilewati === 'pembatalan sudah dikirim sebelumnya',
      `${t.status} ${JSON.stringify(t.json.pembatalan ?? t.json.message)}`,
    );
  }

  // gita — Mengundurkan diri dari Interview.
  {
    const sid = k('gita').sessionId!;
    const r = await post(`/api/hrd/lamaran/${k('gita').lamaranId}`, { action: 'MUNDUR', alasanKode: 'TAWARAN_LAIN' });
    const rows = await pembatalan(sid);
    cek('Mengundurkan diri: pembatalan ke penilai', r.status === 200 && rows.length > 0 && rows.every((x) => x.status === 'TERKIRIM'), `${rows.length} · ${JSON.stringify(r.json.pembatalan ?? r.json.message)}`);
  }

  // agus — Tidak lolos, interview SUDAH lewat.
  {
    const sid = k('agus').sessionId!;
    const r = await post(`/api/hrd/lamaran/${k('agus').lamaranId}`, { action: 'ABAIKAN', kabar: 'TIDAK', alasanKode: 'TEKNIS_BELUM_SESUAI' });
    const rows = await pembatalan(sid);
    cek(
      'Tidak lolos sesudah interview berlangsung: tanpa pembatalan',
      r.status === 200 && rows.length === 0 && (r.json.pembatalan as { dilewati?: string } | null)?.dilewati === 'interviewnya sudah berlangsung',
      `${r.status} ${JSON.stringify(r.json.pembatalan ?? r.json.message)}`,
    );
  }

  // Kirim ulang dari Surat belum terkirim.
  {
    const satu = (await pembatalan(k('gita').sessionId!))[0];
    if (satu) {
      await prisma.mailDelivery.update({ where: { id: satu.id }, data: { status: 'GAGAL', alasan: 'Uji: dibuat gagal di staging.', sebab: 'GAGAL_KIRIM' } });
      const daftar = await api.get('/hrd/surat');
      cek('gagal batal tampil di Surat belum terkirim', (await daftar.text()).includes('Pembatalan interview untuk penilai'));
      const r = await post(`/api/hrd/surat/${satu.id}`, {});
      const sesudah = await prisma.mailDelivery.findUniqueOrThrow({ where: { id: satu.id }, select: { status: true } });
      cek('kirim ulang pembatalan → terkirim', r.status === 200 && sesudah.status === 'TERKIRIM', `${r.status} ${String(r.json.catatan ?? r.json.message ?? '')}`);
    } else cek('kirim ulang (tidak ada baris pembatalan gita)', false);
  }

  console.log(gagal ? `\n${gagal} GAGAL` : '\nSemua lolos.');
  await api.dispose();
  await selesai();
  await prisma.$disconnect();
  if (gagal) process.exit(1);
}

main().catch(async (e) => {
  console.error(e);
  await selesai();
  process.exit(1);
});
