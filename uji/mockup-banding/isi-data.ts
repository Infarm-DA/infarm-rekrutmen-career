/**
 * Data screenshot pembanding 9j (mockup vs hasil) — STAGING SAJA, surat DITAHAN.
 *
 *   UJI_BASE=http://localhost:3500 UJI_BASE_URL=http://localhost:3500 \
 *   SURAT_UJI_BERKAS=uji/hasil/surat-dev-staging.jsonl \
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/mockup-banding/isi-data.ts
 *
 * Lowongan "UJI-AUDIT-9J — Admin Gudang" (PAPI + prescreening WhatsApp +
 * formulir data diri), tiga penilai, dan kandidat yang meniru papan mockup:
 *  - hendra: Offline, 2 penilai, Budi sudah menilai — `/u` Sari = formulir kosong (papan 5);
 *  - dewi:   Online (tautan meet), 3 penilai, ketiganya menilai — `/u` Budi = sesudah mengisi (papan 6).
 * Lewat route yang sama dengan layar. Dua tulisan langsung ke database (staging):
 * `interview_jenis` (jendela jadwal Online/Offline baru dibangun di Tahap 5).
 * Bisa diulang; data dibiarkan di staging.
 */
import { mulai, selesai } from '../screenshot/_bersama';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { request } from '@playwright/test';
import { aksiLowongan, aksiSesi, kerjakanTes, kirim, kirimPsikotesEmail, lolosCv, masuk, prisma, sesiDari, TEMPLATE_WA_UJI, waDibuka, type Hrd, type KandidatUji } from '../bantu/uji';
import { rebuildResultLink } from '../../src/lib/hasil-token';

const AKAR = 'uji/hasil/mockup-banding';
const BERKAS = `${AKAR}/_data.json`;
const AWALAN = 'UJI-AUDIT-9J —';
type Data = {
  lowongan?: { id: string; posisi: string };
  users?: { id: string; nama: string; email: string }[];
  kandidat: Record<string, { lamaranId: string; sessionId?: string; uLink?: Record<string, string>; galat?: string }>;
};
mkdirSync(AKAR, { recursive: true });
const data: Data = existsSync(BERKAS) ? JSON.parse(readFileSync(BERKAS, 'utf8')) : { kandidat: {} };
const simpan = () => writeFileSync(BERKAS, JSON.stringify(data, null, 2));
const kode = () => Date.now().toString(36).slice(-5);
const USER = [
  { nama: `${AWALAN} Budi Santoso`, peran: 'Manajer Gudang' },
  { nama: `${AWALAN} Sari Wulandari`, peran: 'Supervisor Operasional' },
  { nama: `${AWALAN} Dimas Pratama`, peran: 'Kepala Logistik' },
];

function jamWib(hariLagi: number, jam: string) {
  const d = new Date(Date.now() + 7 * 3600_000 + hariLagi * 86_400_000);
  return `${d.toISOString().slice(0, 10)}T${jam}`;
}

async function main() {
  await mulai();
  const anon = await request.newContext({ baseURL: process.env.UJI_BASE_URL });
  const api = await request.newContext({ baseURL: process.env.UJI_BASE_URL });
  await masuk(api, 'uji.admin@contoh.test');
  const u = await prisma.hrdUser.findUniqueOrThrow({ where: { email: 'uji.admin@contoh.test' }, select: { id: true } });
  const admin: Hrd = { api, page: null as never, id: u.id, email: 'uji.admin@contoh.test' };

  if (!data.lowongan) {
    const posisi = `${AWALAN} Admin Gudang`;
    const r = await kirim<{ posisi: { id: string } }>(api, '/api/hrd/lowongan', { jabatan: 'Staff', posisi });
    const id = r.posisi.id;
    await aksiLowongan(api, id, { action: 'PAKET', testCodes: ['PAPI'] });
    const form = (peran: 'FORM' | 'PRESCREENING') => prisma.screeningForm.findFirstOrThrow({ where: { peran, akarId: null, arsipPada: null }, select: { id: true } });
    await aksiLowongan(api, id, { action: 'SCREENING', naskahId: null, formIds: [(await form('FORM')).id], ujianIds: [], prescreeningIds: [(await form('PRESCREENING')).id], modePrescreening: 'WHATSAPP' });
    await kirim(api, '/api/hrd/kiriman', { action: 'TEMPLATE', jenis: 'PRESCREENING_WA', saluran: 'WHATSAPP', positionId: id, isi: TEMPLATE_WA_UJI });
    for (const x of USER) {
      await aksiLowongan(api, id, { action: 'USER_TAMBAH', nama: x.nama, email: `audit9j.${x.nama.split(' ').pop()!.toLowerCase()}.${kode()}@contoh.test`, peran: x.peran, ikutInterview: true, terimaPrescreening: true, terimaPsikotes: true, terimaUjian: true });
    }
    data.lowongan = { id, posisi };
    data.users = await prisma.positionUser.findMany({ where: { positionId: id, isActive: true }, select: { id: true, nama: true, email: true }, orderBy: { createdAt: 'asc' } });
    simpan();
  }
  const L = data.lowongan;
  const users = data.users!;

  const kandidat = async (
    kunci: string,
    nama: string,
    jalan: (k: KandidatUji, sesiId: string) => Promise<void>,
  ) => {
    if (data.kandidat[kunci] && !data.kandidat[kunci].galat) return;
    const email = `audit9j.${nama.split(' ')[0].toLowerCase()}.${kode()}@contoh.test`;
    const r = await kirim<{ id: string }>(api, '/api/hrd/lamaran/manual', { source: 'REFERENSI', applicantName: `${AWALAN} ${nama}`, applicantEmail: email, phone: '081234567890', positionId: L.id, tahap: 'BELUM_SCREENING', paksa: true });
    const k: KandidatUji = { id: r.id, nama: `${AWALAN} ${nama}`, email, positionId: L.id };
    data.kandidat[kunci] = { lamaranId: k.id };
    simpan();
    try {
      await lolosCv(admin, k);
      await waDibuka(admin, k);
      await kirim(api, `/api/hrd/lamaran/${k.id}`, { action: 'PINDAH_PSIKOTES' });
      const link = await kirimPsikotesEmail(admin, k);
      await kerjakanTes(anon, link, { nama: k.nama, email: k.email });
      const sesiId = await sesiDari(k.id);
      data.kandidat[kunci].sessionId = sesiId;
      await aksiSesi(api, sesiId, { action: 'DECIDE', decision: 'INTERVIEW', note: 'Contoh: lanjut interview.' });
      await jalan(k, sesiId);
      const baris = await prisma.resultLink.findMany({ where: { testSessionId: sesiId, revokedAt: null }, select: { tokenId: true, positionUser: { select: { email: true } } } });
      data.kandidat[kunci].uLink = Object.fromEntries(baris.map((b) => [b.positionUser.email, rebuildResultLink(b.tokenId)]));
    } catch (e) {
      data.kandidat[kunci].galat = String(e instanceof Error ? e.message : e).slice(0, 600);
      console.log(`  ✗ ${kunci}: ${data.kandidat[kunci].galat}`);
    }
    simpan();
    console.log(`kandidat ${kunci} siap`);
  };
  const nilai = async (sesiId: string, email: string, rekomendasi: string, catatan: string) => {
    const t = await prisma.resultLink.findFirstOrThrow({ where: { testSessionId: sesiId, positionUser: { email } }, select: { tokenId: true } });
    await kirim(anon, `/api/u/${rebuildResultLink(t.tokenId).split('/u/')[1]}/penilaian`, { rekomendasi, catatan });
  };
  const jadwal = (sesiId: string, lokasi: string, n: number) =>
    aksiSesi(api, sesiId, { action: 'SCHEDULE_INTERVIEW', mulai: jamWib(2, '13:30'), menit: 60, lokasi, pewawancara: USER[0].nama, catatan: 'Mohon membawa KTP (contoh).', tamu: users.slice(0, n).map((x) => x.email), kabar: 'EMAIL' });

  await kandidat('hendra', 'Hendra Wijaya', async (_k, sesiId) => {
    await jadwal(sesiId, 'Kantor Infarm Bogor, Ruang Rapat 2', 2);
    await prisma.testSession.update({ where: { id: sesiId }, data: { interviewJenis: 'OFFLINE' } });
    await nilai(sesiId, users[0].email, 'PASSED', 'Komunikasi jelas, paham alur keluar-masuk barang (contoh).');
  });
  await kandidat('dewi', 'Dewi Kartika', async (_k, sesiId) => {
    await jadwal(sesiId, 'https://meet.google.com/abc-defg-hij', 3);
    await prisma.testSession.update({ where: { id: sesiId }, data: { interviewJenis: 'ONLINE' } });
    await nilai(sesiId, users[0].email, 'PASSED', 'Teliti saat menghitung stok, pengalaman 2 tahun di gudang distribusi (contoh).');
    await nilai(sesiId, users[1].email, 'NEXT_ROUND', 'Perlu diuji lagi soal Excel dan pelaporan harian (contoh).');
    await nilai(sesiId, users[2].email, 'FAILED', 'Belum bersedia shift malam, padahal lowongan ini bergiliran (contoh).');
  });

  await anon.dispose();
  await api.dispose();
  await selesai();
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  simpan();
  await selesai();
  process.exit(1);
});
