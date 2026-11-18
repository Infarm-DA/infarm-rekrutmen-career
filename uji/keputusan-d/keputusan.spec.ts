/**
 * Uji keputusan D & kategori B (18 November 2026) — build produksi, surat DITAHAN.
 *
 * Satu kandidat per alur, lewat route & badan yang sama dengan layar. Keadaan
 * yang menunggu jam (jadwal interview sudah lewat) DIGESER LANGSUNG di database
 * staging untuk data uji ini saja — `geserInterviewKeLalu()`.
 */
import { mkdirSync } from 'node:fs';
import type { APIRequestContext, Page } from '@playwright/test';
import {
  test,
  expect,
  prisma,
  kirim,
  aksiSesi,
  aksiLamaran,
  aksiLowongan,
  buatLowonganUji,
  buatKandidat,
  lolosCv,
  buatLinkTes,
  kerjakanTes,
  isiProfil,
  tokenDari,
  tabDari,
  sesiDari,
  tautanTerakhir,
  pustakaContoh,
  type Hrd,
  type KandidatUji,
} from '../bantu/uji';
import { diLari } from '../bantu/keluaran';
import { rebuildScreeningLink } from '../../src/lib/screening-token';

const KELUAR = diLari('tangkap', 'uji/hasil/keputusan-d');
mkdirSync(KELUAR, { recursive: true });
const foto = (page: Page, nama: string) => page.screenshot({ path: `${KELUAR}/${nama}.png`, fullPage: false });
const kode = Date.now().toString(36);
const userEmail = `uji-kd.penilai.${kode}@contoh.test`;

/** "YYYY-MM-DD" menurut WIB, `hari` hari dari sekarang. */
function tanggalWib(hari: number) {
  return new Date(Date.now() + 7 * 3_600_000 + hari * 86_400_000).toISOString().slice(0, 10);
}

async function status(api: APIRequestContext, url: string, badan: unknown) {
  const r = await api.post(url, { data: badan });
  const json = (await r.json().catch(() => ({}))) as { message?: string };
  return { status: r.status(), message: json.message ?? '' };
}

let lowonganId = '';
async function lowongan(admin: Hrd) {
  if (lowonganId) return lowonganId;
  const l = await buatLowonganUji(admin, { nama: `KD ${kode}`, tes: ['PAPI'] });
  const p = await pustakaContoh();
  await aksiLowongan(admin.api, l.id, {
    action: 'SCREENING',
    naskahId: null,
    formIds: [p.form],
    ujianIds: [],
    prescreeningIds: [],
    modePrescreening: 'WHATSAPP',
  });
  await aksiLowongan(admin.api, l.id, {
    action: 'USER_TAMBAH',
    nama: 'Contoh Penilai KD',
    email: userEmail,
    ikutInterview: true,
    terimaPsikotes: true,
  });
  lowonganId = l.id;
  return l.id;
}

/** Kandidat sampai tes PAPI selesai (tab Psikotes, belum diputuskan). */
async function sampaiTesSelesai(admin: Hrd, anon: APIRequestContext, label: string) {
  const k = await buatKandidat(admin, await lowongan(admin), `KD ${label}`);
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  await kerjakanTes(anon, link!, { nama: k.nama, email: k.email });
  return { k, link: link!, sesi: await sesiDari(k.id) };
}

/**
 * Lanjut interview + jadwal BESOK 10.00 WIB, penilai diundang (surat internal).
 * Kandidat dikabari lewat WhatsApp: template EMAIL undangan interview di staging
 * memuat "[isi manual]" (dibuat 16 Nov oleh uji.admin), dan T031 menolak
 * mengirimnya — itu perilaku yang benar, bukan yang diuji di sini.
 */
async function sampaiInterview(admin: Hrd, sesi: string) {
  await aksiSesi(admin.api, sesi, { action: 'DECIDE', decision: 'INTERVIEW' });
  await aksiSesi(admin.api, sesi, {
    action: 'SCHEDULE_INTERVIEW',
    mulai: `${tanggalWib(1)}T10:00`,
    menit: 60,
    jenis: 'OFFLINE',
    lokasi: 'Kantor Infarm, ruang rapat 2',
    tamu: [userEmail],
    kabar: 'WHATSAPP',
  });
}

async function geserInterviewKeLalu(sesi: string) {
  await prisma.testSession.update({ where: { id: sesi }, data: { interviewAt: new Date(Date.now() - 3 * 3_600_000) } });
}

const hasil: Record<string, string> = {};
test.afterAll(() => {
  console.log('\n[ringkasan keputusan-d]\n' + Object.entries(hasil).map(([k, v]) => `${k}: ${v}`).join('\n'));
});

test('T087 + T013 + T100 + T043 + T065: interview sebelum jam, Lembar Kandidat, formulir kedua, tolak tawaran', async ({ admin, anon }) => {
  const { k, sesi } = await sampaiTesSelesai(admin, anon, `Interview ${kode}`);
  await sampaiInterview(admin, sesi);
  expect((await tabDari(k.id)).tab).toBe('INTERVIEW');

  // T087: hasil interview sebelum jam mulai ditolak.
  const lolosDini = await status(admin.api, `/api/hrd/sessions/${sesi}`, { action: 'INTERVIEW_OUTCOME', hasil: 'PASSED' });
  console.log('[T087] PASSED sebelum jam:', lolosDini);
  expect([400, 409]).toContain(lolosDini.status);
  hasil.T087 = `sebelum jam ${lolosDini.status} "${lolosDini.message}"`;

  // T013 + T100: Lembar Kandidat penilai.
  const u = tautanTerakhir(userEmail, '/u/');
  const tokenU = u.split('/u/')[1].split(/[?#]/)[0];
  const nilaiDini = await status(anon, `/api/u/${tokenU}/penilaian`, { rekomendasi: 'PASSED', catatan: '' });
  console.log('[T013] penilaian sebelum jam:', nilaiDini);
  expect(nilaiDini.status).toBeGreaterThanOrEqual(400);
  expect(nilaiDini.message).toBe('Penilaian baru bisa diisi setelah jam interview.');
  const htmlU = await (await anon.get(`/u/${tokenU}`)).text();
  expect(htmlU, 'T013 kalimat terbuka mulai').toContain('Formulir penilaian terbuka mulai');
  expect(htmlU, 'T013 pil Rahasia').toContain('Rahasia');
  expect(htmlU.includes('<details'), 'T100 /u tanpa <details>').toBe(false);
  const halU = await anon.storageState().then(() => null);
  void halU;
  const pU = await admin.page.context().browser()!.newPage();
  await pU.goto(`/u/${tokenU}`);
  await foto(pU, 't013-lembar-sebelum-jam');
  await pU.close();
  hasil.T013 = `API ${nilaiDini.status} "${nilaiDini.message}"; layar memuat "Formulir penilaian terbuka mulai"`;
  hasil.T100 = 'HTML /u tanpa <details>';

  // T043: formulir data diri kedua tanpa isian nama/email/WA. Lewat WhatsApp,
  // linknya disusun dari token yang tersimpan (fungsi yang sama dengan aplikasi).
  const f = await prisma.screeningSubmission.findFirstOrThrow({
    where: { applicationId: k.id, jenis: 'FORM' },
    orderBy: { createdAt: 'desc' },
    select: { tokenId: true },
  });
  const s = rebuildScreeningLink(f.tokenId!);
  const htmlS = await (await anon.get(new URL(s).pathname)).text();
  expect(htmlS, 'T043 kalimat isian pertama').toContain('Nama, email, dan nomor WhatsApp sudah Anda isi sebelumnya.');
  const pS = await admin.page.context().browser()!.newPage();
  await pS.goto(new URL(s).pathname);
  await foto(pS, 't043-formulir-lengkap');
  await pS.close();
  hasil.T043 = 'formulir /s menulis "Nama, email, dan nomor WhatsApp sudah Anda isi sebelumnya."';

  // Jam interview lewat → T087 positif, lalu Offering.
  await geserInterviewKeLalu(sesi);
  const nilai = await status(anon, `/api/u/${tokenU}/penilaian`, { rekomendasi: 'PASSED', catatan: 'Uji KD.' });
  expect(nilai.status, 'T013 penilaian sesudah jam').toBe(200);
  await aksiSesi(admin.api, sesi, { action: 'INTERVIEW_OUTCOME', hasil: 'PASSED' });
  hasil.T087 += '; sesudah jam 200';

  // T065: tolak tawaran hanya untuk penawaran yang sudah dikirim.
  await aksiSesi(admin.api, sesi, { action: 'OFFER', status: 'PREPARED', posisi: 'Staff', gaji: 5_000_000 });
  expect((await tabDari(k.id)).tab).toBe('OFFERING');
  const tolakDini = await status(admin.api, `/api/hrd/sessions/${sesi}`, { action: 'TOLAK_TAWARAN', alasanTolak: 'SALARY' });
  expect(tolakDini.status).toBe(409);
  expect(tolakDini.message).toBe('Penawaran belum dikirim. Catat lewat Mengundurkan diri.');
  await aksiSesi(admin.api, sesi, { action: 'OFFER', status: 'SENT', posisi: 'Staff', gaji: 5_000_000 });
  const mundur = await status(admin.api, `/api/hrd/lamaran/${k.id}`, { action: 'MUNDUR', alasanKode: 'GAJI_BENEFIT', dariTab: 'OFFERING' });
  expect(mundur.status).toBe(409);
  expect(mundur.message).toBe('Kandidat di Offering dicatat lewat "Kandidat menolak tawaran".');
  await aksiSesi(admin.api, sesi, { action: 'TOLAK_TAWARAN', alasanTolak: 'SALARY', catatan: 'Uji KD.' });
  expect((await tabDari(k.id)).tab).toBe('MENGUNDURKAN_DIRI');
  const prog = await prisma.hiringProgress.findUniqueOrThrow({ where: { testSessionId: sesi }, select: { offerStatus: true, offerSalary: true } });
  expect(prog.offerStatus).toBe('DECLINED');
  expect(prog.offerSalary, 'gaji dipertahankan').toBe(5_000_000);
  hasil.T065 = `PREPARED→tolak 409, SENT→MUNDUR 409, SENT→TOLAK_TAWARAN 200 → tab Mengundurkan diri, gaji tetap`;
});

test('T082: tanggal masuk di masa depan ditolak untuk JOINED', async ({ admin, anon }) => {
  const { k, sesi } = await sampaiTesSelesai(admin, anon, `Masuk ${kode}`);
  await sampaiInterview(admin, sesi);
  await geserInterviewKeLalu(sesi);
  await aksiSesi(admin.api, sesi, { action: 'INTERVIEW_OUTCOME', hasil: 'PASSED' });
  await aksiSesi(admin.api, sesi, { action: 'OFFER', status: 'ACCEPTED', posisi: 'Staff', gaji: 5_000_000 });
  const dini = await status(admin.api, `/api/hrd/sessions/${sesi}`, { action: 'ONBOARDING', status: 'JOINED', tanggalMasuk: tanggalWib(10) });
  expect([400, 409]).toContain(dini.status);
  expect(dini.message).toBe('Tanggal masuk belum tiba. Pilih "Tanggal masuk disepakati" dulu.');
  await aksiSesi(admin.api, sesi, { action: 'ONBOARDING', status: 'SCHEDULED', rencanaMasuk: tanggalWib(10) });
  hasil.T082 = `JOINED masa depan ${dini.status} "${dini.message}"; SCHEDULED 200 (tab ${(await tabDari(k.id)).tab})`;
  await admin.page.goto(`/hrd/sessions/${sesi}?dari=lamaran`);
  await foto(admin.page, 't082-t084-t085-halaman-sesi');
});

test('T012: tambah tes ke sesi yang sudah selesai — link sama, tes lama tetap selesai, HRD biasa 403', async ({ admin, hrd1, anon }) => {
  const { k, sesi } = await sampaiTesSelesai(admin, anon, `Tambah ${kode}`);
  expect((await tabDari(k.id)).tab).toBe('PSIKOTES');
  const sebelum = await prisma.testSession.findUniqueOrThrow({ where: { id: sesi }, select: { tokenId: true, status: true } });
  const pr = await kirim<{ versi: string; selesai: boolean; kedaluwarsa: boolean }>(admin.api, `/api/hrd/sessions/${sesi}`, {
    action: 'PRATINJAU_SESUAIKAN',
    kode: ['PAPI', 'DISC'],
  });
  const badan = { action: 'SESUAIKAN_TES', versi: pr.versi, kode: ['PAPI', 'DISC'], alasan: 'Uji KD tambah tes DISC.', berlakuSampai: null };
  const biasa = await status(hrd1.api, `/api/hrd/sessions/${sesi}`, badan);
  expect(biasa.status, 'HRD biasa').toBe(403);
  const r = await status(admin.api, `/api/hrd/sessions/${sesi}`, badan);
  expect(r.status, `admin: ${r.message}`).toBe(200);
  const sesudah = await prisma.testSession.findUniqueOrThrow({
    where: { id: sesi },
    select: { tokenId: true, status: true, attempts: { select: { status: true, testDefinition: { select: { code: true } } } } },
  });
  const papi = sesudah.attempts.find((a) => a.testDefinition.code === 'PAPI')!;
  const disc = sesudah.attempts.find((a) => a.testDefinition.code === 'DISC')!;
  console.log('[T012]', { sebelum, sesudah: { tokenId: sesudah.tokenId, status: sesudah.status, attempts: sesudah.attempts } });
  expect(sesudah.tokenId, 'link sama').toBe(sebelum.tokenId);
  expect(papi.status, 'PAPI tetap selesai').toBe('SUBMITTED');
  expect(disc.status).toBe('NOT_STARTED');
  hasil.T012 = `sesi selesai: HRD biasa 403, admin 200, token sama, PAPI ${papi.status}, DISC ${disc.status}, status sesi ${sebelum.status}→${sesudah.status}`;
});

test('T048: koneksi Kraepelin terputus tercatat untuk HRD', async ({ admin, anon }) => {
  const l = await buatLowonganUji(admin, { nama: `KD Kraepelin ${kode}`, tes: ['KRAEPELIN_KOTAK'] });
  const k: KandidatUji = await buatKandidat(admin, l.id, `KD Putus ${kode}`);
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  await isiProfil(anon, link!, k.nama, k.email);
  const sesi = await sesiDari(k.id);
  const at = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: sesi }, select: { id: true } });
  const api = `/api/candidate/${tokenDari(link!)}/attempt/${at.id}`;
  await kirim(anon, `${api}/start`, {});
  await kirim(anon, `${api}/terputus`, { detik: 20 });
  await kirim(anon, `${api}/terputus`, { detik: 5 }); // di bawah ambang 15 detik: tidak dicatat
  const catatan = await prisma.catatanPengaturan.findMany({ where: { jenis: 'KONEKSI_TERPUTUS', sasaran: `attempt:${at.id}` } });
  expect(catatan.length).toBe(1);
  const r = await admin.api.get(`/api/hrd/sessions/${sesi}/hasil`);
  const teks = await r.text();
  console.log('[T048] potongan hasil:', /"terputus"[^\]]{0,200}/.exec(teks)?.[0]);
  expect(teks).toContain('Koneksi kandidat terputus 1 kali, total 20 detik. Skor tidak diubah.');
  hasil.T048 = '20 detik dicatat, 5 detik tidak; Tinjau hasil memuat kalimatnya';
});

test('T015, T044/T045, T062: API tanpa login, link mati, link aktif ganda', async ({ admin, anon, page }) => {
  // T015: route /api/hrd tanpa cookie → 401 JSON.
  const r = await page.request.get('/api/hrd/lowongan', { headers: { cookie: '' } });
  const j = (await r.json().catch(() => null)) as { message?: string } | null;
  console.log('[T015]', r.status(), j);
  expect(r.status()).toBe(401);
  expect(j?.message ?? '').not.toBe('');
  hasil.T015 = `${r.status()} JSON "${j?.message}"`;

  // T044/T045: link lama sesudah RELINK (barisnya sudah tidak ada) — kalimat baru,
  // tanpa baris kontak (berkas kontak kosong).
  const km = await buatKandidat(admin, await lowongan(admin), `KD Mati ${kode}`);
  await lolosCv(admin, km);
  const { link: lama } = await buatLinkTes(admin, km);
  await aksiSesi(admin.api, await sesiDari(km.id), { action: 'RELINK', alasan: 'Uji KD link mati.' });
  const t = await (await anon.get(new URL(lama!).pathname)).text();
  expect(t).toContain('Link ini sudah tidak berlaku. Pakai link dari undangan terbaru.');
  expect(t.includes('mailto:'), 'tanpa kontak').toBe(false);
  const tAcak = await (await anon.get('/t/tidak-ada-token-ini')).text();
  expect(tAcak).toContain('Link tidak bisa dibuka.');
  const u = await (await anon.get('/u/tidak-ada-token-ini')).text();
  expect(u.includes('mailto:'), 'tanpa kontak di /u').toBe(false);
  hasil.T044 = '/t & /u link mati tanpa baris kontak (kontak-hrd.json kosong)';
  hasil.T045 = '/t link tak dikenal: "Link ini sudah tidak berlaku. Pakai link dari undangan terbaru."';

  // T062: "Buat lamaran baru terpisah" di tahap Psikotes untuk email yang link tesnya masih aktif.
  const k = await buatKandidat(admin, await lowongan(admin), `KD Ganda ${kode}`);
  await lolosCv(admin, k);
  await buatLinkTes(admin, k);
  const ganda = await status(admin.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: `${k.nama} B`,
    applicantEmail: k.email,
    phone: '081299990000',
    positionId: k.positionId,
    receivedAt: tanggalWib(0),
    tahap: 'PSIKOTES',
    kirimEmail: false,
    paksa: true,
  });
  console.log('[T062]', ganda);
  expect(ganda.status).toBe(409);
  expect(ganda.message).toBe('Kandidat ini sudah punya link tes aktif. Pakai lamaran yang sudah ada.');
  hasil.T062 = `409 "${ganda.message}"`;
});

test('T055/T056: tangkapan layar 1366 px', async ({ admin }) => {
  await admin.page.setViewportSize({ width: 1366, height: 768 });
  for (const tab of ['PSIKOTES', 'INTERVIEW', 'OFFERING']) {
    // Tanpa saringan lowongan: tabel berisi baris staging, supaya lebar kolom terlihat.
    await admin.page.goto(`/hrd/lamaran?tab=${tab}`);
    await admin.page.waitForLoadState('networkidle');
    await foto(admin.page, `t055-1366-${tab.toLowerCase()}`);
    const lebar = await admin.page.evaluate(() => document.documentElement.scrollWidth);
    console.log(`[T055] ${tab}: scrollWidth ${lebar}`);
    expect(lebar, 'tanpa gulir mendatar halaman').toBeLessThanOrEqual(1366);
  }
  const jam = await admin.page.locator('header').getByText('WIB').first().isVisible().catch(() => false);
  const menu = await admin.page.evaluate(() => {
    const n = document.querySelector('header nav');
    return n ? { scrollWidth: n.scrollWidth, clientWidth: n.clientWidth } : null;
  });
  console.log('[T056] jam terlihat:', jam, '| menu:', menu);
  hasil.T055 = 'tangkapan 1366 px tiga tab, halaman tanpa gulir mendatar';
  hasil.T056 = `bilah atas 1366 px: jam ${jam ? 'terlihat' : 'tersembunyi'}; menu ${JSON.stringify(menu)}`;
  void aksiLamaran;
});
