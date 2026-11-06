/** Bagian C — Psikotes & Tes teknis. Surat DITAHAN; kandidat lewat API kandidat & peramban. */
import type { Browser } from '@playwright/test';
import { kosongkanJatahUji } from './_kasus';
import { test, expect, aksiLamaran, kerjakanTes, kirimPsikotesEmail, buatLinkTes, sesiDari, suratUntuk, tautanTerakhir, tokenDari, isiProfil, masuk, type Hrd, type KandidatUji } from '../bantu/uji';
import { request } from '@playwright/test';
import { bacaTabSatuLamaran } from '../bantu/db';
import { lencanaPsikotesLamaran, type LencanaPsikotes } from '../../src/lib/lencana-tes';
import { KALIMAT_ATURAN_WAKTU } from '../../src/lib/whatsapp';
import { cek, coba, foto, kandidatBaru, prisma, siapkanLowongan, simpanData, bacaData, type DataE2E, type LowonganE2E } from './_e2e';
import { isiDanKirim } from './_kandidat';

const B = 'C. Psikotes & Tes teknis';
let d: DataE2E;
const K: Record<string, KandidatUji> = {};
test.beforeEach(kosongkanJatahUji);

test.beforeAll(() => {
  d = bacaData();
  Object.assign(K, d.kandidat);
});

async function lencana(id: string): Promise<LencanaPsikotes | string> {
  const p = await bacaTabSatuLamaran(id);
  return p ? lencanaPsikotesLamaran(p.lamaran, p.keadaan) : 'tidak ada';
}

/** Kandidat langsung di tab Psikotes — L3 tanpa prescreening; L1/L2 lewat Pindahkan ke Psikotes. */
async function keTabPsikotes(admin: Hrd, L: LowonganE2E, lbl: string): Promise<KandidatUji> {
  const k = await kandidatBaru(admin, L, lbl);
  await aksiLamaran(admin.api, k.id, { action: 'LOLOS_CV', positionId: L.id });
  if ((await bacaTabSatuLamaran(k.id))?.tab === 'LOLOS_CV') {
    // L2 (prescreening WA): WA dibuka → Pindahkan. L1 (form): diputuskan langsung
    // lewat keputusan prescreening WA tidak berlaku — untuk L1 dipakai lowongan
    // gabung tanpa prescreening di kasus C1 (lihat di bawah).
    const { TEMPLATE } = await import('../f1f2/bantu');
    const r = await coba(admin.api, '/api/hrd/kiriman', { action: 'KIRIM', jenis: 'PRESCREENING_WA', lamaranId: k.id, saluran: 'WHATSAPP', isi: TEMPLATE('C') });
    const kid = (r.json.wa as { kirimanId: string }).kirimanId;
    await coba(admin.api, '/api/hrd/kiriman', { action: 'DIBUKA_WA', kirimanId: kid });
    await coba(admin.api, `/api/hrd/lamaran/${k.id}`, { action: 'PINDAH_PSIKOTES' });
  }
  return k;
}

async function tesTeknisLayar(browser: Browser, link: string) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const page = await ctx.newPage();
  await page.goto(`/t/${tokenDari(link)}/tes-teknis`);
  const teks = await page.locator('body').innerText();
  return { ctx, page, teks };
}

test('C0. siapkan kandidat di tab Psikotes', async ({ admin }) => {
  d = await siapkanLowongan(admin);
  // L1 (prescreening form) — kandidat B2e1 sudah di Psikotes dari bagian B; untuk C
  // dipakai kandidat L1 baru yang prescreening-nya dijawab di bagian B (B2wa).
  K.Cgab = d.kandidat.B2e1;
  K.Cgab2 = d.kandidat.B2wa;
  K.Cpsi = await keTabPsikotes(admin, d.L2!, 'Cpsi');
  K.Cpsi2 = await keTabPsikotes(admin, d.L2!, 'Cpsi2');
  K.Ctek = d.kandidat.B1l3;
  K.Cwaktu = await keTabPsikotes(admin, d.L2!, 'Cwaktu');
  K.Ckunci = await keTabPsikotes(admin, d.L2!, 'Ckunci');
  K.Cganti = await keTabPsikotes(admin, d.L2!, 'Cganti');
  K.Ccad = await keTabPsikotes(admin, d.L2!, 'Ccad');
  K.Cexp = await keTabPsikotes(admin, d.L2!, 'Cexp');
  Object.assign(d.kandidat, K);
  simpanData(d);
  const tab = await Promise.all(['Cgab', 'Cgab2', 'Cpsi', 'Cpsi2', 'Ctek', 'Cwaktu', 'Ckunci', 'Cganti', 'Ccad', 'Cexp'].map((x) => K[x]).map(async (k) => (await bacaTabSatuLamaran(k.id))?.tab));
  cek(B, 'C0 Persiapan', 'kandidat di tab Psikotes', 'semua di Psikotes & Tes teknis', tab, tab.every((t) => t === 'PSIKOTES'));
});

test('C1. Tiga kombinasi: template {{isi_tes}} / {{aturan_waktu}} & panel halaman kandidat', async ({ admin, anon }) => {
  const kasus = [
    { k: K.Cgab, nama: 'L1 psikotes + tes teknis', isi: 'tes psikotes dan tes teknis', aturan: true, judul: 'Informasi penting pelaksanaan tes', psikotes: true },
    { k: K.Cpsi, nama: 'L2 psikotes saja', isi: 'tes psikotes', aturan: true, judul: 'Informasi Penting Pelaksanaan Psikotes', psikotes: true },
    { k: K.Ctek, nama: 'L3 tes teknis saja', isi: 'tes teknis', aturan: false, judul: 'Informasi penting pelaksanaan tes teknis', psikotes: false },
  ];
  for (const c of kasus) {
    const link = await kirimPsikotesEmail(admin, c.k);
    const surat = suratUntuk(c.k.email).at(-1)!;
    const isiOk = surat.teks.includes(`lolos ke tahap ${c.isi}.`);
    const aturanOk = surat.teks.includes(KALIMAT_ATURAN_WAKTU) === c.aturan;
    const mentah = /\{\{/.test(surat.teks);
    cek(B, 'C1 Kombinasi', `${c.nama}: surat`, `{{isi_tes}}="${c.isi}", {{aturan_waktu}} ${c.aturan ? 'ada' : 'tidak ada'}, tanpa penanda mentah`, { isiOk, aturanOk, mentah }, isiOk && aturanOk && !mentah);
    const html = await (await anon.get(`/t/${tokenDari(link)}`)).text();
    const panelOk = html.includes(c.judul) && html.includes('Mulai tes sekarang') === c.psikotes;
    cek(B, 'C1 Kombinasi', `${c.nama}: panel /t`, `judul "${c.judul}", tombol Mulai ${c.psikotes ? 'ada' : 'tidak ada'}`, panelOk ? 'sesuai' : html.slice(0, 120), panelOk);
  }
});

test('C2. Kirim link massal lewat Email dan antrean WhatsApp', async ({ admin }) => {
  // Email ke dua kandidat (satu permintaan per kandidat, seperti jendela kirim).
  for (const k of [K.Cwaktu, K.Ckunci]) {
    const sebelum = suratUntuk(k.email).length;
    await kirimPsikotesEmail(admin, k);
    cek(B, 'C2 Kirim massal', `Email ke ${k.nama.split(' ').slice(2, 3)}`, 'surat ditahan berisi link /t/', suratUntuk(k.email).length - sebelum, suratUntuk(k.email).length - sebelum === 1);
  }
  // WhatsApp: masuk antrean, "Siapkan pesan" memuat link.
  for (const k of [K.Cpsi2, K.Cganti, K.Ccad, K.Cexp]) {
    const r = await buatLinkTes(admin, k);
    cek(B, 'C2 Kirim massal', `WhatsApp ke ${k.nama.split(' ').slice(2, 3)}`, 'antrean; pesan memuat link /t/', Boolean(r.link), Boolean(r.link));
    (K as Record<string, unknown>)[`link_${k.id}`] = r.link;
  }
  const antrean = await coba(admin.api, '/api/hrd/kiriman', { action: 'ANTREAN', kenal: [] });
  cek(B, 'C2 Kirim massal', 'antrean WhatsApp', 'butir psikotes tersimpan di antrean server', ((antrean.json.butir as unknown[]) ?? []).length, ((antrean.json.butir as unknown[]) ?? []).length > 0);
});

test('C3/C4. Kandidat: data diri → psikotes → tes teknis terkunci → terbuka; lencana berpindah', async ({ admin, anon, browser }) => {
  const k = K.Cgab;
  const link = tautanTerakhir(k.email, '/t/');
  cek(B, 'C4 Lencana', 'sesudah link dikirim', 'Terkirim', await lencana(k.id), (await lencana(k.id)) === 'TERKIRIM');
  await isiProfil(anon, link, k.nama, k.email);
  cek(B, 'C4 Lencana', 'sesudah data diri', 'Dibuka', await lencana(k.id), (await lencana(k.id)) === 'DIBUKA');
  // Tes teknis TERKUNCI sebelum psikotes selesai.
  const a = await tesTeknisLayar(browser, link);
  const terkunci = !(await a.page.getByRole('button', { name: 'Kirim jawaban' }).isVisible().catch(() => false));
  const b1 = await foto(a.page, 'C3-tes-teknis-terkunci');
  cek(B, 'C3 Kandidat', 'tes teknis sebelum psikotes selesai', 'terkunci (tanpa tombol Kirim)', a.teks.slice(0, 120), terkunci, b1);
  await a.ctx.close();
  await kerjakanTes(anon, link, { nama: k.nama, email: k.email, isiProfil: false, berhentiSetelahMulai: true });
  cek(B, 'C4 Lencana', 'psikotes dimulai', 'Mengerjakan psikotes', await lencana(k.id), (await lencana(k.id)) === 'MENGERJAKAN');
  await kerjakanTes(anon, link, { nama: k.nama, email: k.email, isiProfil: false });
  cek(B, 'C4 Lencana', 'psikotes selesai, tes teknis belum', 'Psikotes selesai, tes teknis belum', await lencana(k.id), (await lencana(k.id)) === 'PSIKOTES_SELESAI');
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${d.L1!.id}&lencana=PSIKOTES_SELESAI`);
  const adaDiChip = (await page.getByRole('row').filter({ hasText: k.nama }).count()) === 1;
  const b2 = await foto(page, 'C4-chip-psikotes-selesai');
  cek(B, 'C4 Lencana', 'chip saringan "Psikotes selesai, tes teknis belum"', 'kandidat muncul di chip itu', adaDiChip, adaDiChip, b2);
  // Sekarang terbuka; dikirim sekali.
  const t = await tesTeknisLayar(browser, link);
  await isiDanKirim(t.page);
  await expect(t.page.getByRole('heading', { name: 'Terkirim' })).toBeVisible();
  await t.page.goto(`/t/${tokenDari(link)}/tes-teknis`);
  const lagi = await t.page.getByRole('button', { name: 'Kirim jawaban' }).isVisible().catch(() => false);
  const b3 = await foto(t.page, 'C3-tes-teknis-sesudah-dikirim');
  cek(B, 'C3 Kandidat', 'tes teknis dibuka lagi sesudah dikirim', 'tidak bisa dikirim dua kali', lagi ? 'formulir masih terbuka' : 'terkunci/terkirim', !lagi, b3);
  await t.ctx.close();
  cek(B, 'C4 Lencana', 'psikotes & tes teknis selesai', 'Selesai', await lencana(k.id), (await lencana(k.id)) === 'SELESAI');
});

test('C3b. Tes yang waktunya habis dihitung selesai', async ({ anon }) => {
  const k = K.Cwaktu;
  const link = tautanTerakhir(k.email, '/t/');
  await kerjakanTes(anon, link, { nama: k.nama, email: k.email, berhentiSetelahMulai: true });
  const a = await prisma.testAttempt.findFirstOrThrow({ where: { testSession: { applications: { some: { id: k.id } } } }, select: { id: true } });
  // Batas waktu dimundurkan langsung di staging (menunggu 25 menit tidak mungkin).
  await prisma.testAttempt.update({ where: { id: a.id }, data: { deadlineAt: new Date(Date.now() - 60_000) } });
  await anon.get(`/api/candidate/${tokenDari(link)}/attempt/${a.id}/time`);
  const s = await prisma.testAttempt.findUniqueOrThrow({ where: { id: a.id }, select: { status: true } });
  cek(B, 'C3 Kandidat', 'waktu tes habis', 'attempt ditutup server (EXPIRED/AUTO_SUBMITTED), lencana Selesai', { status: s.status, lencana: await lencana(k.id) }, ['EXPIRED', 'AUTO_SUBMITTED'].includes(s.status) && (await lencana(k.id)) === 'SELESAI');
});

test('C5. Keputusan: sedang mengerjakan dikunci; ke Interview hanya sesudah keduanya; link kedaluwarsa', async ({ admin, anon }) => {
  // Sedang mengerjakan (Cpsi2): Tidak lolos & keputusan ditolak.
  const link = (K as Record<string, unknown>)[`link_${K.Cpsi2.id}`] as string;
  await kerjakanTes(anon, link, { nama: K.Cpsi2.nama, email: K.Cpsi2.email, berhentiSetelahMulai: true });
  const sid = await sesiDari(K.Cpsi2.id);
  const dec = await coba(admin.api, `/api/hrd/sessions/${sid}`, { action: 'DECIDE', decision: 'INTERVIEW' });
  const tolak = await coba(admin.api, `/api/hrd/lamaran/${K.Cpsi2.id}`, { action: 'TOLAK_HASIL_TES', kabar: 'TIDAK', alasanKode: 'TEKNIS_BELUM_SESUAI' });
  cek(B, 'C5 Keputusan', 'sedang mengerjakan', 'Pindahkan & Tidak lolos ditolak', { decide: dec.status, tolak: tolak.status }, dec.status >= 400 && tolak.status >= 400);
  // Gabung: psikotes selesai, tes teknis belum → belum boleh ke Interview (pakai Cgab2).
  const k2 = K.Cgab2;
  const r2 = await buatLinkTes(admin, k2);
  await kerjakanTes(anon, r2.link!, { nama: k2.nama, email: k2.email });
  const sid2 = await sesiDari(k2.id);
  const d1 = await coba(admin.api, `/api/hrd/sessions/${sid2}`, { action: 'DECIDE', decision: 'INTERVIEW' });
  cek(B, 'C5 Keputusan', 'gabung: psikotes selesai, tes teknis belum', 'Pindahkan ke Interview ditolak', { status: d1.status, pesan: d1.json.message }, d1.status >= 400);
  // Sesudah keduanya (Cgab dari C3): boleh.
  const sid3 = await sesiDari(K.Cgab.id);
  const d2 = await coba(admin.api, `/api/hrd/sessions/${sid3}`, { action: 'DECIDE', decision: 'INTERVIEW', note: 'Uji E2E: lolos' });
  const tab3 = (await bacaTabSatuLamaran(K.Cgab.id))?.tab;
  cek(B, 'C5 Keputusan', 'gabung: keduanya selesai', 'Pindahkan ke Interview berhasil', { status: d2.status, tab: tab3 }, d2.status === 200 && tab3 === 'INTERVIEW');
  // Link kedaluwarsa (Cexp): Perpanjang link, Cadangkan, Tidak lolos tersedia.
  const sidE = await sesiDari(K.Cexp.id);
  await prisma.testSession.update({ where: { id: sidE }, data: { expiresAt: new Date(Date.now() - 3600_000) } });
  const kd = await bacaTabSatuLamaran(K.Cexp.id);
  cek(B, 'C5 Keputusan', 'link kedaluwarsa', 'keadaan Kedaluwarsa di tab Psikotes', { tab: kd?.tab, keadaan: kd?.keadaan }, kd?.tab === 'PSIKOTES' && String(kd?.keadaan) === 'KEDALUWARSA');
  const besok = new Date(Date.now() + 7 * 3600_000 + 2 * 86_400_000).toISOString().slice(0, 10);
  const pj = await coba(admin.api, `/api/hrd/sessions/${sidE}`, { action: 'PERPANJANG', tanggal: besok, jam: '17:00', alasan: 'Uji E2E' });
  cek(B, 'C5 Keputusan', 'kedaluwarsa → Perpanjang link', 'berhasil, kembali menunggu kandidat', { status: pj.status, keadaan: (await bacaTabSatuLamaran(K.Cexp.id))?.keadaan }, pj.status === 200 && String((await bacaTabSatuLamaran(K.Cexp.id))?.keadaan) !== 'KEDALUWARSA');
  await prisma.testSession.update({ where: { id: sidE }, data: { expiresAt: new Date(Date.now() - 3600_000) } });
  const cd = await coba(admin.api, `/api/hrd/lamaran/${K.Cexp.id}`, { action: 'CADANGAN', alasan: 'Uji E2E kedaluwarsa' });
  cek(B, 'C5 Keputusan', 'kedaluwarsa → Cadangkan', 'tab Cadangan', { status: cd.status, tab: (await bacaTabSatuLamaran(K.Cexp.id))?.tab }, cd.status === 200 && (await bacaTabSatuLamaran(K.Cexp.id))?.tab === 'CADANGAN');
  await coba(admin.api, `/api/hrd/lamaran/${K.Cexp.id}`, { action: 'BATAL_CADANGAN' });
  const tl = await coba(admin.api, `/api/hrd/lamaran/${K.Cexp.id}`, { action: 'TOLAK_SEBELUM_TES', kabar: 'TIDAK', alasanKode: 'TEKNIS_BELUM_SESUAI', note: 'Uji E2E' });
  cek(B, 'C5 Keputusan', 'kedaluwarsa → Tidak lolos', 'tab Tidak lolos', { status: tl.status, pesan: tl.json.message, tab: (await bacaTabSatuLamaran(K.Cexp.id))?.tab }, tl.status === 200 && (await bacaTabSatuLamaran(K.Cexp.id))?.tab === 'TIDAK_LOLOS');
});

test('C6. Paket terkunci sesudah link pertama; Buka kunci darurat (admin) satu kali; HRD biasa ditolak', async ({ admin }) => {
  const L = d.L2!;
  const ubah = await coba(admin.api, `/api/hrd/lowongan/${L.id}`, { action: 'PAKET', testCodes: ['PAPI', 'DISC'], diubahPada: (await prisma.position.findUniqueOrThrow({ where: { id: L.id } })).updatedAt.toISOString() });
  cek(B, 'C6 Kunci paket', 'ubah paket sesudah link terbit', 'ditolak 409 beserta jumlah penerima', { status: ubah.status, penerima: ubah.json.jumlahPenerima }, ubah.status === 409);
  const hrd = await request.newContext({ baseURL: process.env.UJI_BASE_URL });
  await masuk(hrd, 'uji.hrd1@contoh.test');
  const biasa = await hrd.post(`/api/hrd/lowongan/${L.id}`, { data: { action: 'PAKET', testCodes: ['PAPI', 'DISC'], darurat: { alasan: 'Uji E2E HRD biasa' }, diubahPada: (await prisma.position.findUniqueOrThrow({ where: { id: L.id } })).updatedAt.toISOString() } });
  cek(B, 'C6 Kunci paket', 'Buka kunci darurat oleh HRD biasa', 'ditolak', biasa.status(), biasa.status() >= 400);
  await hrd.dispose();
  const darurat = await coba(admin.api, `/api/hrd/lowongan/${L.id}`, { action: 'PAKET', testCodes: ['PAPI', 'DISC'], darurat: { alasan: 'Uji E2E admin darurat' }, diubahPada: (await prisma.position.findUniqueOrThrow({ where: { id: L.id } })).updatedAt.toISOString() });
  const catat = await prisma.catatanPengaturan.findFirst({ where: { jenis: 'BUKA_KUNCI_PAKET', sasaran: `lowongan:${L.id}` }, orderBy: { createdAt: 'desc' } });
  cek(B, 'C6 Kunci paket', 'Buka kunci darurat oleh admin', 'tersimpan & tercatat (siapa, sebelum → sesudah, alasan)', { status: darurat.status, tercatat: Boolean(catat) }, darurat.status === 200 && Boolean(catat));
  const lagi = await coba(admin.api, `/api/hrd/lowongan/${L.id}`, { action: 'PAKET', testCodes: ['PAPI'], diubahPada: (await prisma.position.findUniqueOrThrow({ where: { id: L.id } })).updatedAt.toISOString() });
  cek(B, 'C6 Kunci paket', 'simpan berikutnya tanpa darurat', 'terkunci lagi (409) — darurat hanya satu kali simpan', lagi.status, lagi.status === 409);
  // Kembalikan paket semula lewat jalan darurat (supaya L2 tetap PAPI saja untuk bagian lain).
  await coba(admin.api, `/api/hrd/lowongan/${L.id}`, { action: 'PAKET', testCodes: ['PAPI'], darurat: { alasan: 'Uji E2E: kembalikan paket' }, diubahPada: (await prisma.position.findUniqueOrThrow({ where: { id: L.id } })).updatedAt.toISOString() });
});

test('C7. Ganti link (admin): link lama mati, link baru bisa dikirim ulang', async ({ admin, anon }) => {
  const k = K.Cganti;
  const lama = (K as Record<string, unknown>)[`link_${k.id}`] as string;
  const sid = await sesiDari(k.id);
  const g = await coba(admin.api, `/api/hrd/sessions/${sid}`, { action: 'GANTI_LINK', alasan: 'Uji E2E: link bocor' });
  const lamaHtml = await (await anon.get(new URL(lama).pathname)).text();
  const mati = !lamaHtml.includes('Mulai tes sekarang') && /tidak berlaku|tidak ditemukan|tidak valid|sudah diganti/i.test(lamaHtml);
  cek(B, 'C7 Ganti link', 'ganti link', 'link lama tidak bisa dibuka lagi', { status: g.status, mati }, g.status === 200 && mati);
  const sebelum = suratUntuk(k.email).length;
  await kirimPsikotesEmail(admin, k, { ulang: true });
  const baru = tautanTerakhir(k.email, '/t/');
  const bisa = (await (await anon.get(new URL(baru).pathname)).text()).includes('Informasi Penting');
  cek(B, 'C7 Ganti link', 'kirim ulang link baru', 'surat baru, link berbeda & bisa dibuka', { surat: suratUntuk(k.email).length - sebelum, beda: baru !== lama, bisa }, suratUntuk(k.email).length - sebelum === 1 && baru !== lama && bisa);
});

test('C8. Batalkan cadangan dari tahap tes: sesi lama dilanjutkan, psikotes tidak diulang', async ({ admin, anon }) => {
  const k = K.Ccad;
  const link = (K as Record<string, unknown>)[`link_${k.id}`] as string;
  await kerjakanTes(anon, link, { nama: k.nama, email: k.email, berhentiSetelahMulai: true });
  const sid = await sesiDari(k.id);
  const sebelum = await prisma.testAttempt.findMany({ where: { testSessionId: sid }, select: { id: true, status: true }, orderBy: { sequence: 'asc' } });
  await aksiLamaran(admin.api, k.id, { action: 'CADANGAN', alasan: 'Uji E2E' });
  await aksiLamaran(admin.api, k.id, { action: 'BATAL_CADANGAN' });
  const sesudah = await prisma.testAttempt.findMany({ where: { testSessionId: sid }, select: { id: true, status: true }, orderBy: { sequence: 'asc' } });
  const sesiSama = (await sesiDari(k.id)) === sid;
  cek(B, 'C8 Batal cadangan', 'cadangkan lalu batalkan saat mengerjakan', 'tab Psikotes, sesi & attempt yang sama, status tidak di-reset', { sesiSama, sebelum: sebelum.map((a) => a.status), sesudah: sesudah.map((a) => a.status), tab: (await bacaTabSatuLamaran(k.id))?.tab }, sesiSama && JSON.stringify(sebelum) === JSON.stringify(sesudah) && (await bacaTabSatuLamaran(k.id))?.tab === 'PSIKOTES');
});

test('C9. Kirim hasil ke user: izin "Hasil tes", /u psikotes + tes teknis, beku per kiriman, cabut izin menyempitkan', async ({ admin, anon }) => {
  const L = d.L1!;
  const sid = await sesiDari(K.Cgab.id);
  const u = await prisma.positionUser.findFirstOrThrow({ where: { positionId: L.id, email: L.penilai[0] }, select: { id: true, email: true } });
  const r = await coba(admin.api, `/api/hrd/sessions/${sid}/kirim-hasil`, { userIds: [u.id] });
  const t = await prisma.resultLink.findFirstOrThrow({ where: { testSessionId: sid, positionUserId: u.id }, select: { id: true, bagian: true, revokedAt: true } });
  // PRESCREENING ikut kalau user bercentang 'terima prescreening' (penilai uji ya).
  const izin = [...t.bagian].filter((b) => b !== 'INTERVIEW' && b !== 'PRESCREENING').sort();
  cek(B, 'C9 Hasil ke user', 'kirim hasil', 'satu izin gabungan: PSIKOTES + UJIAN', { status: r.status, izin }, r.status === 200 && JSON.stringify(izin) === JSON.stringify(['PSIKOTES', 'UJIAN']));
  const tautan = tautanTerakhir(u.email, '/u/');
  const html = await (await anon.get(new URL(tautan).pathname)).text();
  cek(B, 'C9 Hasil ke user', '/u', 'memuat psikotes & jawaban tes teknis', { psikotes: html.includes('PAPI'), teknis: html.includes('Jawaban ujian tulis') }, html.includes('PAPI') && html.includes('Jawaban ujian tulis'));
  const beku = await prisma.hasilTerkirim.count({ where: { resultLinkId: t.id } });
  cek(B, 'C9 Hasil ke user', 'pembekuan', 'hasil psikotes dibekukan per kiriman', beku, beku > 0);
  await coba(admin.api, `/api/hrd/lowongan/${L.id}`, { action: 'USER_ATUR', userId: u.id, terimaPsikotes: false, terimaUjian: false });
  const sesudah = await prisma.resultLink.findUniqueOrThrow({ where: { id: t.id }, select: { bagian: true, revokedAt: true } });
  const sisa = [...sesudah.bagian].filter((b) => b === 'PSIKOTES' || b === 'UJIAN');
  cek(B, 'C9 Hasil ke user', 'cabut izin "Hasil tes"', 'tautan menyempit (tanpa psikotes/tes teknis) atau dicabut', { sisa, dicabut: Boolean(sesudah.revokedAt) }, sisa.length === 0);
  // Kembalikan izin untuk bagian D.
  await coba(admin.api, `/api/hrd/lowongan/${L.id}`, { action: 'USER_ATUR', userId: u.id, terimaPsikotes: true, terimaUjian: true });
});
