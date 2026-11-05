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

  /* ── Tahap 4 (papan 1): tab Interview berisi keempat keadaan ──
     Jadwal yang SUDAH LEWAT ditulis langsung (route jadwal menolak masa lalu —
     memang benar begitu); sisanya lewat route yang sama dengan layar. */
  const jadwalPada = async (sesiId: string, hariLalu: number, jam: string) => {
    const d = new Date(`${jamWib(-hariLalu, jam)}:00.000+07:00`);
    await prisma.testSession.update({ where: { id: sesiId }, data: { interviewAt: d } });
  };
  const harap409 = async (sesiId: string, badan: Record<string, unknown>, judul: string) => {
    const r = await api.post(`/api/hrd/sessions/${sesiId}`, { data: badan });
    const isi = (await r.json().catch(() => ({}))) as { message?: string };
    console.log(`  ${r.status() === 409 ? '✓' : '✗'} ${judul}: ${r.status()} ${isi.message ?? ''}`);
  };
  await kandidat('rina', 'Rina Lestari', async () => {});
  await kandidat('fajar', 'Fajar Nugroho', async (_k, sesiId) => {
    await jadwal(sesiId, 'Kantor Infarm Bogor, Ruang Rapat 2', 2);
    await prisma.testSession.update({ where: { id: sesiId }, data: { interviewJenis: 'OFFLINE' } });
    await harap409(sesiId, { action: 'TANDAI_TIDAK_HADIR' }, 'tandai tidak hadir sebelum jam mulai ditolak');
    await jadwalPada(sesiId, 2, '13:00');
    // Jalur HRD: tandai → (tandai lagi ditolak) → hapus. Lalu tanda dari PENILAI.
    await aksiSesi(api, sesiId, { action: 'TANDAI_TIDAK_HADIR' });
    await harap409(sesiId, { action: 'TANDAI_TIDAK_HADIR' }, 'tandai dua kali ditolak');
    await harap409(sesiId, { action: 'PINDAH_OFFERING' }, 'bertanda tidak hadir tidak bisa ke Offering');
    await aksiSesi(api, sesiId, { action: 'HAPUS_TIDAK_HADIR' });
    await nilai(sesiId, users[1].email, 'NO_SHOW', 'Kandidat tidak datang dan tidak memberi kabar (contoh).');
  });
  await kandidat('agus', 'Agus Firmansyah', async (_k, sesiId) => {
    await aksiSesi(api, sesiId, { action: 'SCHEDULE_INTERVIEW', mulai: jamWib(2, '10:00'), menit: 60, lokasi: 'https://meet.google.com/abc-defg-hij', pewawancara: USER[0].nama, catatan: '', tamu: users.slice(0, 2).map((x) => x.email), kabar: 'EMAIL' });
    await prisma.testSession.update({ where: { id: sesiId }, data: { interviewJenis: 'ONLINE' } });
    await harap409(sesiId, { action: 'PINDAH_OFFERING' }, 'ke Offering sebelum jam mulai ditolak');
  });
  await kandidat('maya', 'Maya Anggraini', async (_k, sesiId) => {
    await aksiSesi(api, sesiId, { action: 'SCHEDULE_INTERVIEW', mulai: jamWib(4, '10:00'), menit: 60, lokasi: 'Kantor Infarm Bogor, Ruang Rapat 2', pewawancara: USER[0].nama, catatan: '', tamu: users.slice(0, 2).map((x) => x.email), kabar: 'EMAIL' });
    // Saluran WhatsApp ditulis jendela jadwal baru (Tahap 5); di sini langsung.
    await prisma.testSession.update({ where: { id: sesiId }, data: { interviewJenis: 'OFFLINE', undanganSaluran: 'WHATSAPP' } });
  });
  await kandidat('lina', 'Lina Marlina', async (_k, sesiId) => {
    await jadwal(sesiId, 'Kantor Infarm Bogor, Ruang Rapat 2', 1);
    await jadwalPada(sesiId, 1, '09:00');
    // Jalur sukses: Pindahkan ke Offering lewat route — kandidat ini pindah ke tab Offering.
    await aksiSesi(api, sesiId, { action: 'PINDAH_OFFERING' });
  });
  // Maya "Formulir diisi" (papan 1) — keterangan yang dibandingkan dengan lencana
  // Terjadwal (jawaban Tahap 4 butir 2). Isi formulir data diri sungguhan panjang,
  // jadi status tautannya ditulis langsung ke staging; isinya tidak dibaca layar ini.
  {
    const lam = data.kandidat.maya?.lamaranId;
    if (lam) {
      await prisma.screeningSubmission.updateMany({
        where: { applicationId: lam, jenis: 'FORM', status: 'MENUNGGU' },
        data: { status: 'SETUJU', namaDiisi: `${AWALAN} Maya Anggraini` },
      });
    }
  }
  // Tahap 5–6: kandidat BELUM dijadwalkan untuk jendela massal (screenshot:
  // bayu, citra + rina) dan untuk uji kirim tertahan (eko, gita, hana, indra).
  for (const [k, n] of [
    ['bayu', 'Bayu Saputra'],
    ['citra', 'Citra Dewanti'],
    ['eko', 'Eko Prasetyo'],
    ['gita', 'Gita Permata'],
    ['hana', 'Hana Lestiani'],
    ['indra', 'Indra Kusuma'],
  ] as const) {
    await kandidat(k, n, async () => {});
  }
  // Hendra & Dewi: jadwalnya sudah lewat → "Perlu keputusan" (papan 1).
  for (const [kunci, jam] of [['hendra', '13:31'], ['dewi', '13:28']] as const) {
    const s = data.kandidat[kunci]?.sessionId;
    if (s) await jadwalPada(s, 2, jam);
  }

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
