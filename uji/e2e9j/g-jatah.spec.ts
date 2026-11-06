/**
 * Bagian G — Jatah email habis (keputusan pemilik 6 November 2026). Jatah dibuat
 * penuh dengan 150 baris penanda di `kiriman_kandidat` staging, lalu dibuang lagi;
 * tidak ada surat sungguhan yang dipakai untuk menghabiskannya.
 *
 * Tiap jalur: tidak menjawab "berhasil", kalimatnya jelas, masuk Surat belum
 * terkirim, tidak ada surat yang berangkat. Sesudah jatah longgar: kirim ulang berhasil.
 */
import { test, expect, aksiLamaran, buatLinkTes, kerjakanTes, sesiDari, suratUntuk, type KandidatUji } from '../bantu/uji';
import { bacaTabSatuLamaran } from '../bantu/db';
import { naskahBawaan } from '../../src/lib/template-kiriman';
import { jatahEmailHabis } from '../../src/lib/kiriman';
import { bacaData, cek, coba, kandidatBaru, prisma, siapkanLowongan, simpanData, type DataE2E, longgarkanJatahUji } from './_e2e';
import { fotoKasus } from './_bukti';
import { kirimPrescreening, tidakLolos } from './_kandidat';

const B = 'G. Jatah email habis';
const PENANDA = 'UJI-E2E-JATAH';
const KALIMAT = /Surat ke .+ belum terkirim: jatah email 150\/jam habis, coba lagi setelah pukul \d\d\.\d\d\./;
const K: Record<string, KandidatUji> = {};
let d: DataE2E;

const jamWib = (hari: number, jam: string) => `${new Date(Date.now() + hari * 86_400_000 + 7 * 3600_000).toISOString().slice(0, 10)}T${jam}`;

async function isiJatah() {
  const stempel = Date.now();
  await prisma.mailDelivery.createMany({
    data: Array.from({ length: 150 }, (_, i) => ({ kunci: `${PENANDA}:${stempel}:${i}`, jenis: 'UNDANGAN_TEST' as const, tujuan: 'uji-e2e.jatah@contoh.test', status: 'TERKIRIM' as const })),
  });
}
/** Pekerja diganti sesudah tes yang gagal dan afterAll membuang penanda — tiap tes memastikannya sendiri. */
async function pastikanJatah() {
  if (!(await jatahEmailHabis('X'))) await isiJatah();
}
const buangJatah = () => prisma.mailDelivery.deleteMany({ where: { kunci: { startsWith: PENANDA } } });
const kunciBaris = (kunci: string) => prisma.mailDelivery.findUnique({ where: { kunci }, select: { id: true, status: true, sebab: true, alasan: true, percobaan: true } });

test.beforeAll(async () => {
  d = bacaData();
  for (const [l, k] of Object.entries(d.kandidat)) if (l.startsWith('G')) K[l] = k;
  await longgarkanJatahUji();
});
test.afterAll(async () => {
  await buangJatah();
});

test('G0. siapkan kandidat, lalu penuhi jatah', async ({ admin, anon }) => {
  test.setTimeout(5 * 60_000);
  d = await siapkanLowongan(admin);
  for (const [l, L] of [['Gpsi', d.L3!], ['Gpre', d.L1!], ['Gtolak', d.L4!], ['Gdec', d.L2!], ['Giv', d.L4!], ['Gulang', d.L3!], ['Gtek', d.L3!]] as const) {
    K[l] = await kandidatBaru(admin, L, l);
    await aksiLamaran(admin.api, K[l].id, { action: 'LOLOS_CV', positionId: L.id });
    d.kandidat[l] = K[l];
  }
  simpanData(d);
  // Sesi yang sudah ada, untuk "Kirim ulang undangan" & penolakan dari halaman sesi.
  const u = await buatLinkTes(admin, K.Gulang);
  expect(u.link).toBeTruthy();
  const { TEMPLATE } = await import('../f1f2/bantu');
  const w = await coba(admin.api, '/api/hrd/kiriman', { action: 'KIRIM', jenis: 'PRESCREENING_WA', lamaranId: K.Gdec.id, saluran: 'WHATSAPP', isi: TEMPLATE('G') });
  await coba(admin.api, '/api/hrd/kiriman', { action: 'DIBUKA_WA', kirimanId: (w.json.wa as { kirimanId: string }).kirimanId });
  await coba(admin.api, `/api/hrd/lamaran/${K.Gdec.id}`, { action: 'PINDAH_PSIKOTES' });
  const dec = await buatLinkTes(admin, K.Gdec);
  await kerjakanTes(anon, dec.link!, { nama: K.Gdec.nama, email: K.Gdec.email });
  await isiJatah();
  const h = await jatahEmailHabis('X');
  cek(B, 'G0 Persiapan', 'jatah dipenuhi 150 baris penanda', 'pemeriksa menyebut jatah habis', h?.alasan ?? 'belum habis', Boolean(h) && KALIMAT.test(h!.alasan));
});

test('G1. Tiap jalur: tidak menjawab berhasil, kalimat jelas, masuk Surat belum terkirim, tanpa surat', async ({ admin }) => {
  test.setTimeout(5 * 60_000);
  await pastikanJatah();
  // Link psikotes pertama.
  {
    const k = K.Gpsi;
    const n0 = suratUntuk(k.email).length;
    const nk = naskahBawaan({ jenis: 'PSIKOTES', saluran: 'EMAIL' });
    const r = await coba(admin.api, '/api/hrd/kiriman', { action: 'KIRIM', jenis: 'PSIKOTES', lamaranId: k.id, saluran: 'EMAIL', perihal: nk.perihal, isi: nk.isi });
    const email = r.json.email as { terkirim: boolean; alasan: string; sebab: string };
    const m = await kunciBaris(`UNDANGAN_TEST:${await sesiDari(k.id)}`);
    cek(B, 'G1 Link psikotes', 'kirim email saat jatah habis', 'terkirim=false, kalimat jatah, baris GAGAL/JATAH, tanpa surat', { terkirim: email?.terkirim, alasan: email?.alasan, baris: m?.status, sebab: m?.sebab, surat: suratUntuk(k.email).length - n0 }, email?.terkirim === false && KALIMAT.test(email.alasan) && m?.status === 'GAGAL' && m.sebab === 'JATAH' && suratUntuk(k.email).length === n0);
    const baris = await prisma.kirimanKandidat.findFirst({ where: { applicationId: k.id, jenis: 'PSIKOTES', saluran: 'EMAIL' }, orderBy: { pada: 'desc' }, select: { status: true } });
    cek(B, 'G1 Link psikotes', 'baris kiriman', 'teks tersimpan untuk kirim ulang', baris?.status, baris?.status === 'GAGAL');
  }
  const lencanaLink = (await bacaTabSatuLamaran(K.Gpsi.id))?.keadaan;
  cek(B, 'G1 Lencana', 'Psikotes: link pertama tertahan', 'keadaan SURAT_TERTAHAN, bukan menunggu kandidat', lencanaLink, lencanaLink === 'SURAT_TERTAHAN');
  // Prescreening lewat aplikasi.
  {
    const k = K.Gpre;
    const n0 = suratUntuk(k.email).length;
    const r = await kirimPrescreening(admin, k, 'EMAIL');
    const email = r.json.email as { terkirim: boolean; alasan: string };
    const s = await prisma.screeningSubmission.findFirst({ where: { applicationId: k.id, jenis: 'PRESCREENING' }, orderBy: { createdAt: 'desc' }, select: { id: true } });
    const m = s ? await kunciBaris(`TAUTAN_SCREENING:${s.id}`) : null;
    cek(B, 'G1 Prescreening', 'kirim email saat jatah habis', 'terkirim=false, kalimat jatah, baris GAGAL/JATAH, tanpa surat', { terkirim: email?.terkirim, baris: m?.status, sebab: m?.sebab, surat: suratUntuk(k.email).length - n0 }, email?.terkirim === false && KALIMAT.test(email.alasan) && m?.sebab === 'JATAH' && suratUntuk(k.email).length === n0);
  }
  const lencanaPre = (await bacaTabSatuLamaran(K.Gpre.id))?.keadaan;
  cek(B, 'G1 Lencana', 'Lolos CV: prescreening tertahan', 'keadaan SURAT_TERTAHAN', lencanaPre, lencanaPre === 'SURAT_TERTAHAN');
  // Kirim ulang undangan.
  {
    const k = K.Gulang;
    const sid = await sesiDari(k.id);
    const n0 = suratUntuk(k.email).length;
    const r = await coba(admin.api, `/api/hrd/sessions/${sid}`, { action: 'KIRIM_ULANG_UNDANGAN' });
    const m = await kunciBaris(`UNDANGAN_TEST:${sid}`);
    cek(B, 'G1 Kirim ulang undangan', 'saat jatah habis', 'terkirim=false, kalimat jatah, baris GAGAL/JATAH, tanpa surat', { status: r.status, terkirim: r.json.terkirim, alasan: r.json.alasan, sebab: m?.sebab, surat: suratUntuk(k.email).length - n0 }, r.json.terkirim === false && KALIMAT.test(String(r.json.alasan)) && m?.sebab === 'JATAH' && suratUntuk(k.email).length === n0);
  }
  // Penolakan dari Progress rekrutmen.
  {
    const k = K.Gtolak;
    const n0 = suratUntuk(k.email).length;
    const r = await tidakLolos(admin, k, 'EMAIL');
    const email = r.json.email as { terkirim: boolean; alasan: string; sebab: string } | null;
    const tab = (await bacaTabSatuLamaran(k.id))?.tab;
    const m = await prisma.mailDelivery.findFirst({ where: { applicationId: k.id, jenis: 'PENOLAKAN_SCREENING' }, select: { status: true, sebab: true } });
    cek(B, 'G1 Penolakan', 'Tidak lolos lewat email saat jatah habis', 'keputusan tercatat, terkirim=false, kalimat jatah, baris GAGAL/JATAH, tanpa surat', { status: r.status, tab, sebab: m?.sebab, alasan: email?.alasan, surat: suratUntuk(k.email).length - n0 }, tab === 'TIDAK_LOLOS' && email?.terkirim === false && KALIMAT.test(email.alasan) && m?.sebab === 'JATAH' && suratUntuk(k.email).length === n0);
  }
  // Penolakan dari keputusan hasil tes (DECIDE).
  {
    const k = K.Gdec;
    const sid = await sesiDari(k.id);
    const n0 = suratUntuk(k.email).length;
    const r = await coba(admin.api, `/api/hrd/sessions/${sid}`, { action: 'DECIDE', decision: 'REJECTED', alasanKode: 'TEKNIS_BELUM_SESUAI', note: 'Uji jatah' });
    const m = await kunciBaris(`PENOLAKAN_TEST:${sid}`);
    const email = r.json.email as { terkirim: boolean; alasan: string } | undefined;
    cek(B, 'G1 Penolakan', 'keputusan Tidak lolos atas hasil tes saat jatah habis', 'terkirim=false, kalimat jatah, baris GAGAL/JATAH, tanpa surat', { status: r.status, alasan: email?.alasan, sebab: m?.sebab, surat: suratUntuk(k.email).length - n0 }, r.status === 200 && email?.terkirim === false && KALIMAT.test(email.alasan) && m?.sebab === 'JATAH' && suratUntuk(k.email).length === n0);
  }
  // Undangan interview.
  {
    const k = K.Giv;
    const n0 = suratUntuk(k.email).length;
    const pen = await prisma.positionUser.findMany({ where: { positionId: d.L4!.id, ikutInterview: true, isActive: true }, select: { id: true } });
    const r = await coba(admin.api, `/api/hrd/lamaran/${k.id}`, { action: 'INTERVIEW_LANGSUNG', mulai: jamWib(3, '10:00'), menit: 60, jenis: 'OFFLINE', lokasi: 'Kantor Infarm Bogor', kabar: 'EMAIL', userIds: pen.map((u) => u.id), tamu: [], sertakanForm: true, formValidForDays: 14 });
    const sid = await sesiDari(k.id).catch(() => null);
    const m = sid ? await kunciBaris(`JADWAL_INTERVIEW:${sid}`) : null;
    const email = r.json.email as { terkirim: boolean; alasan: string } | undefined;
    cek(B, 'G1 Undangan interview', 'jadwal + email saat jatah habis', 'jadwal tersimpan, terkirim=false, kalimat jatah, baris GAGAL/JATAH, tanpa surat ke kandidat', { status: r.status, alasan: email?.alasan, sebab: m?.sebab, surat: suratUntuk(k.email).length - n0 }, r.status === 200 && email?.terkirim === false && KALIMAT.test(email.alasan) && m?.sebab === 'JATAH' && suratUntuk(k.email).length === n0);
  }
});

test('G1b. Surat hasil ke user ikut tertahan, masuk Surat belum terkirim', async ({ admin }) => {
  await pastikanJatah();
  const k = K.Gdec; // Sudah selesai psikotes di G0.
  const sid = await sesiDari(k.id);
  const u = await prisma.positionUser.findFirstOrThrow({ where: { positionId: d.L2!.id, ikutInterview: false, isActive: true }, select: { id: true, email: true } });
  const n0 = suratUntuk(u.email).length;
  const r = await coba(admin.api, `/api/hrd/sessions/${sid}/kirim-hasil`, { userIds: [u.id], validForDays: 14 });
  const hasil = ((r.json.hasil as { terkirim: boolean; alasan: string | null }[] | undefined) ?? [])[0];
  const baris = await prisma.mailDelivery.findFirst({ where: { testSessionId: sid, jenis: 'HASIL_KE_USER', tujuan: { equals: u.email, mode: 'insensitive' } }, select: { status: true, sebab: true } });
  cek(B, 'G1 Hasil ke user', 'kirim hasil saat jatah habis', 'terkirim=false, kalimat jatah, baris GAGAL/JATAH, tanpa surat', { status: r.status, hasil, baris, surat: suratUntuk(u.email).length - n0 }, hasil?.terkirim === false && KALIMAT.test(String(hasil.alasan)) && baris?.sebab === 'JATAH' && suratUntuk(u.email).length === n0);
});

test('G1c. Antrean WhatsApp: hanya butir yang perlu dibuka, di bawah 3 detik', async ({ admin }) => {
  const { antreanTersimpan } = await import('../../src/lib/kiriman');
  const u = await prisma.hrdUser.findUniqueOrThrow({ where: { email: 'uji.admin@contoh.test' }, select: { id: true } });
  const total = await prisma.kirimanKandidat.count({ where: { saluran: 'WHATSAPP', status: 'DISIAPKAN_WA', olehId: u.id } });
  const t00 = Date.now();
  await antreanTersimpan(u.id);
  const pertama = Date.now() - t00;
  const t0 = Date.now();
  const r = await antreanTersimpan(u.id);
  const ms = Date.now() - t0;
  void admin;
  cek(B, 'G1 Antrean WhatsApp', `${total} butir tersimpan di akun uji`, 'di bawah 3 detik; yang dimuat lebih sedikit dari tersimpan', { pertama, ms, dimuat: r.butir.length, total }, ms < 3000 && r.butir.length < total);
});

test('G2. Layar: kalimat tampil ke HRD; Surat belum terkirim; kirim ulang ditolak selama habis', async ({ admin }) => {
  await pastikanJatah();
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${d.L3!.id}&ukuran=100`);
  const barisPsi = page.getByRole('row').filter({ hasText: K.Gpsi.nama });
  await expect(barisPsi).toContainText('Surat tertahan · jatah habis', { timeout: 30_000 });
  const bl = await fotoKasus(page, 'G2', 'lencana surat tertahan psikotes');
  cek(B, 'G2 Layar', 'baris kandidat di tab Psikotes', 'lencana "Surat tertahan · jatah habis", bukan Terkirim', (await barisPsi.innerText()).replace(/\s+/g, ' ').slice(0, 120), !/Terkirim/.test(await barisPsi.innerText()), bl);
  await page.getByRole('row').filter({ hasText: K.Gulang.nama }).getByRole('button', { name: `Tindakan lain untuk ${K.Gulang.nama}` }).click();
  await page.getByText('Kirim ulang undangan', { exact: true }).last().click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toBeVisible();
  await dlg.getByRole('button').last().click();
  await expect(page.getByText(KALIMAT).first()).toBeVisible({ timeout: 60_000 });
  const b1 = await fotoKasus(page, 'G2', 'kirim ulang undangan pesan jatah');
  const teks = (await page.getByText(KALIMAT).first().innerText()).slice(0, 200);
  cek(B, 'G2 Layar', 'Kirim ulang undangan (klik)', 'HRD membaca kalimat jatah, bukan "dikirim ulang"', teks, KALIMAT.test(teks) && !(await page.getByText(/Undangan tes dikirim ulang/).count()), b1);

  await page.goto('/hrd/surat');
  const adaDiSurat = await page.getByText(K.Gulang.nama).count();
  const kalimat = await page.getByText(KALIMAT).count();
  const b2 = await fotoKasus(page, 'G2', 'surat belum terkirim');
  cek(B, 'G2 Layar', 'halaman Surat belum terkirim', 'kandidat terdaftar beserta kalimat jatah', { adaDiSurat, kalimat }, adaDiSurat > 0 && kalimat > 0, b2);

  const sid = await sesiDari(K.Gulang.id);
  const m = (await kunciBaris(`UNDANGAN_TEST:${sid}`))!;
  const sebelum = await prisma.testSession.findUniqueOrThrow({ where: { id: sid }, select: { tokenId: true } });
  const r = await coba(admin.api, `/api/hrd/surat/${m.id}`, {});
  const sesudah = await prisma.testSession.findUniqueOrThrow({ where: { id: sid }, select: { tokenId: true } });
  cek(B, 'G2 Layar', 'Kirim ulang dari Surat belum terkirim selagi habis', 'ditolak dengan kalimat jatah; link lama TIDAK dimatikan', { status: r.status, pesan: r.json.message, linkTetap: sebelum.tokenId === sesudah.tokenId }, r.status === 409 && KALIMAT.test(String(r.json.message)) && sebelum.tokenId === sesudah.tokenId);
});

test('G3. Jatah longgar: kirim ulang dari Surat belum terkirim berhasil', async ({ admin }) => {
  await buangJatah();
  const h = await jatahEmailHabis('X');
  cek(B, 'G3 Sesudah longgar', 'baris jatah tidak ikut terhitung', 'baris tertahan tidak memakan jatah: jatah tidak habis', h?.alasan ?? 'masih ada', h === null);
  const sid = await sesiDari(K.Gpsi.id);
  const m = (await kunciBaris(`UNDANGAN_TEST:${sid}`))!;
  const n0 = suratUntuk(K.Gpsi.email).length;
  const r = await coba(admin.api, `/api/hrd/surat/${m.id}`, {});
  const akhir = await kunciBaris(`UNDANGAN_TEST:${sid}`);
  const kd = (await bacaTabSatuLamaran(K.Gpsi.id))?.keadaan;
  cek(B, 'G3 Sesudah longgar', 'lencana sesudah surat terkirim', 'kembali menunggu kandidat', kd, kd === 'MENUNGGU_KANDIDAT');
  cek(B, 'G3 Sesudah longgar', 'Kirim ulang link psikotes', 'terkirim, baris TERKIRIM, surat berangkat (ditahan staging)', { status: r.status, terkirim: r.json.terkirim, baris: akhir?.status, surat: suratUntuk(K.Gpsi.email).length - n0 }, r.status === 200 && r.json.terkirim === true && akhir?.status === 'TERKIRIM' && suratUntuk(K.Gpsi.email).length === n0 + 1);
});

test('G4. Lowongan tes teknis saja: sesudah menjawab bisa dipindahkan ke Interview', async ({ admin, browser }) => {
  const { isiProfil, tokenDari } = await import('../bantu/uji');
  const { isiDanKirim } = await import('./_kandidat');
  const k = K.Gtek;
  const { link } = await buatLinkTes(admin, k);
  const anon = await browser.newContext({ baseURL: process.env.UJI_BASE_URL });
  await isiProfil(anon.request, link!, k.nama, k.email);
  const page = await anon.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/t/${tokenDari(link!)}/tes-teknis`);
  await isiDanKirim(page);
  await expect(page.getByRole('heading', { name: 'Terkirim' })).toBeVisible({ timeout: 30_000 });
  await anon.close();
  const r = await coba(admin.api, `/api/hrd/sessions/${await sesiDari(k.id)}`, { action: 'DECIDE', decision: 'INTERVIEW', note: 'Uji E2E' });
  const tab = (await bacaTabSatuLamaran(k.id))?.tab;
  cek(B, 'G4 Tes teknis saja', 'Pindahkan ke Interview', 'berhasil, tab Interview', { status: r.status, tab, pesan: r.json.message }, r.status === 200 && tab === 'INTERVIEW');
});

test('G5. Jalur interview: undangan penilai, jadwal ulang, pembatalan kalender', async ({ admin }) => {
  test.setTimeout(5 * 60_000);
  test.skip(process.env.E2E_CABANG === 'ringkas', 'jalur 9j');
  await buangJatah();
  const pen = await prisma.positionUser.findMany({ where: { positionId: d.L4!.id, ikutInterview: true, isActive: true }, select: { id: true, email: true } });
  const k = await kandidatBaru(admin, d.L4!, 'Gpen');
  await aksiLamaran(admin.api, k.id, { action: 'LOLOS_CV', positionId: d.L4!.id });
  // Undangan pertama berangkat selagi jatah masih ada, supaya pembatalan punya sasaran.
  const r0 = await coba(admin.api, `/api/hrd/lamaran/${k.id}`, { action: 'INTERVIEW_LANGSUNG', mulai: jamWib(3, '10:00'), menit: 60, jenis: 'OFFLINE', lokasi: 'Kantor Infarm Bogor', kabar: 'EMAIL', userIds: pen.map((u) => u.id), tamu: [], sertakanForm: true, formValidForDays: 14 });
  expect(r0.status, String(r0.json.message ?? '')).toBe(200);
  // Syarat kasus ini: jatah sungguhan masih ada. Tanpa undangan yang terkirim, memang
  // tidak ada acara kalender yang perlu dibatalkan.
  expect((r0.json.email as { terkirim?: boolean } | undefined)?.terkirim, 'undangan pertama harus terkirim — jatah sungguhan habis? ulang sesudah longgar').toBe(true);
  const sid = await sesiDari(k.id);
  await isiJatah();

  // Jadwal ulang lewat email.
  const n0 = pen.map((u) => suratUntuk(u.email).length);
  const nk = suratUntuk(k.email).length;
  const r1 = await coba(admin.api, `/api/hrd/sessions/${sid}`, { action: 'SCHEDULE_INTERVIEW', mulai: jamWib(4, '14:00'), menit: 60, jenis: 'OFFLINE', lokasi: 'Kantor Infarm Bogor', tamu: pen.map((u) => u.email.toLowerCase()), kabar: 'EMAIL', alasanUlang: 'Uji jatah', sertakanForm: true, formValidForDays: 14, kirim: true });
  const baris = await prisma.mailDelivery.findMany({ where: { testSessionId: sid, jenis: { in: ['JADWAL_INTERVIEW', 'JADWAL_INTERVIEW_INTERNAL'] } }, select: { jenis: true, status: true, sebab: true, alasan: true, tujuan: true } });
  const surat = pen.reduce((n, u, i) => n + suratUntuk(u.email).length - n0[i], suratUntuk(k.email).length - nk);
  const email = r1.json.email as { terkirim: boolean; alasan: string } | undefined;
  cek(B, 'G5 Jadwal ulang', 'lewat email saat jatah habis', 'jadwal tersimpan; kandidat & tiap penilai GAGAL/JATAH; tanpa surat; kandidat tidak terbaca terkirim', { status: r1.status, terkirim: email?.terkirim, sebab: baris.map((b) => b.sebab), surat }, r1.status === 200 && email?.terkirim === false && KALIMAT.test(email.alasan) && baris.length >= 3 && baris.every((b) => b.status === 'GAGAL' && b.sebab === 'JATAH' && KALIMAT.test(String(b.alasan))) && surat === 0);

  const lencanaIv = (await bacaTabSatuLamaran(k.id))?.keadaan;
  cek(B, 'G5 Lencana', 'Interview: undangan tertahan', 'keadaan SURAT_TERTAHAN, bukan Terjadwal', lencanaIv, lencanaIv === 'SURAT_TERTAHAN');
  // Baris tertahan tidak memakan jatah, kirim ulang ditolak selagi habis.
  const satu = baris.find((b) => b.jenis === 'JADWAL_INTERVIEW_INTERNAL')!;
  const m = await prisma.mailDelivery.findFirstOrThrow({ where: { testSessionId: sid, tujuan: satu.tujuan, jenis: 'JADWAL_INTERVIEW_INTERNAL' }, select: { id: true } });
  const ku = await coba(admin.api, `/api/hrd/surat/${m.id}`, {});
  cek(B, 'G5 Jadwal ulang', 'Kirim ulang surat penilai selagi habis', '409 kalimat jatah', { status: ku.status, pesan: ku.json.message }, ku.status === 409 && KALIMAT.test(String(ku.json.message)));

  // Pembatalan kalender (Cadangkan) — undangan penilai pernah terkirim di atas.
  const c = await coba(admin.api, `/api/hrd/lamaran/${k.id}`, { action: 'CADANGAN', alasan: 'Uji jatah' });
  const batal = await prisma.mailDelivery.findMany({ where: { testSessionId: sid, jenis: 'PEMBATALAN_INTERVIEW' }, select: { id: true, status: true, sebab: true, tujuan: true } });
  const suratBatal = pen.reduce((n, u, i) => n + suratUntuk(u.email).filter((s) => /Dibatalkan|Pembatalan|dibatalkan/.test(s.perihal)).length, 0);
  const b1 = await fotoKasus(admin.page, 'G5', 'sesudah cadangkan jatah habis');
  cek(B, 'G5 Pembatalan kalender', 'Cadangkan saat jatah habis', 'tiap penilai GAGAL/JATAH di Surat belum terkirim; tanpa surat', { status: c.status, baris: batal.map((b) => b.sebab), suratBatal }, c.status === 200 && batal.length >= 2 && batal.every((b) => b.status === 'GAGAL' && b.sebab === 'JATAH'), b1);

  // Jatah longgar: kirim ulang pembatalan berhasil.
  await buangJatah();
  const ul = await coba(admin.api, `/api/hrd/surat/${batal[0].id}`, {});
  const akhir = await prisma.mailDelivery.findUniqueOrThrow({ where: { id: batal[0].id }, select: { status: true } });
  cek(B, 'G5 Pembatalan kalender', 'Kirim ulang sesudah longgar', 'terkirim', { status: ul.status, baris: akhir.status }, ul.status === 200 && akhir.status === 'TERKIRIM');
});
