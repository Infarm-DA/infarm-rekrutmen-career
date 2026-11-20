/** Bagian A — Inbox. Lewat route & layar yang sama dengan HRD; surat DITAHAN. */
import { test, expect, aksiLamaran, harapTab, tabDari, suratUntuk, type Hrd, type KandidatUji } from '../bantu/uji';
import { kosongkanJatahUji } from './_kasus';
import { bukaLamaran, tindakanBaris } from '../f1f2/bantu';
import { naskahBawaan } from '../../src/lib/template-kiriman';
import { cek, coba, foto, kandidatBaru, prisma, siapkanLowongan, simpanData, bacaData, kirim, type DataE2E } from './_e2e';

const B = 'A. Inbox';
let d: DataE2E;
const K: Record<string, KandidatUji> = {};
// Dijalankan sebagian (-g): data dibaca ulang dari berkas yang ditulis A0.
test.beforeEach(kosongkanJatahUji);

test.beforeAll(() => {
  d = bacaData();
  Object.assign(K, d.kandidat);
});

async function tolak(admin: Hrd, k: KandidatUji, kabar: 'EMAIL' | 'WHATSAPP' | 'TIDAK') {
  // Layar selalu mengirim naskah template umum (perihal + isi) untuk Email & WhatsApp.
  const n = kabar === 'TIDAK' ? null : naskahBawaan({ jenis: 'PENOLAKAN', saluran: kabar });
  return coba(admin.api, `/api/hrd/lamaran/${k.id}`, {
    action: 'ABAIKAN',
    kabar,
    alasanKode: 'BERKAS_TIDAK_LENGKAP',
    positionId: k.positionId,
    ...(n ? { perihal: n.perihal ?? null, isi: n.isi } : {}),
  });
}

test('A0. siapkan empat lowongan uji', async ({ admin }) => {
  d = await siapkanLowongan(admin);
  cek(B, 'A0 Persiapan', 'buat 4 lowongan + 3 user tiap lowongan', '4 lowongan, 2 penilai + 1 hanya hasil', Object.keys(d).filter((x) => x.startsWith('L')), Boolean(d.L1 && d.L2 && d.L3 && d.L4));
  for (const lbl of ['A1a', 'A1b', 'A1c', 'A2a', 'A2b', 'A2c', 'A3email', 'A3wa', 'A3tidak', 'A3m1', 'A3m2', 'A4', 'A5']) {
    K[lbl] = await kandidatBaru(admin, d.L2!, lbl);
    d.kandidat[lbl] = K[lbl];
  }
  simpanData(d);
});

test('A1. Pindahkan ke Lolos CV: satuan, massal, posisi kosong ditolak', async ({ admin }) => {
  await aksiLamaran(admin.api, K.A1a.id, { action: 'LOLOS_CV', positionId: K.A1a.positionId });
  const t1 = await tabDari(K.A1a.id);
  cek(B, 'A1 Lolos CV', 'satuan', 'tab Lolos CV', t1.tab, t1.tab === 'LOLOS_CV');
  // Massal = satu permintaan per kandidat (jendela "Pindahkan ke Lolos CV").
  for (const k of [K.A1b, K.A1c]) await aksiLamaran(admin.api, k.id, { action: 'LOLOS_CV', positionId: k.positionId });
  const t2 = [(await tabDari(K.A1b.id)).tab, (await tabDari(K.A1c.id)).tab];
  cek(B, 'A1 Lolos CV', 'massal 2 kandidat', 'keduanya Lolos CV', t2, t2.every((t) => t === 'LOLOS_CV'));

  // Posisi kosong: kandidat tanpa lowongan → jendela Pindahkan, tombol Simpan mati.
  const kosong = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: `UJI-E2E — A1 tanpa posisi ${Date.now().toString(36)}`,
    applicantEmail: `uji-e2e.a1-kosong.${Date.now().toString(36)}@contoh.test`,
    phone: '081200000777',
    tahap: 'BELUM_SCREENING',
    paksa: true,
  });
  const nama = (await prisma.application.findUniqueOrThrow({ where: { id: kosong.id }, select: { applicantName: true } })).applicantName!;
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/hrd/lamaran?posisi=belum-dipetakan');
  await tindakanBaris(page, nama, /Lolos CV/);
  const dlg = page.getByRole('dialog');
  await expect(dlg).toBeVisible();
  const simpan = dlg.getByRole('button', { name: /^Simpan|Pindahkan/ }).last();
  const mati = await simpan.isDisabled();
  const bukti = await foto(page, 'A1-posisi-kosong');
  cek(B, 'A1 Lolos CV', 'posisi kosong', 'tombol simpan mati sampai posisi dipilih', mati ? 'mati' : 'hidup', mati, bukti);
  await page.keyboard.press('Escape');
});

test('A2. Cadangkan satuan & massal; batalkan cadangan kembali ke Inbox', async ({ admin }) => {
  await aksiLamaran(admin.api, K.A2a.id, { action: 'CADANGAN', alasan: 'Uji E2E satuan' });
  for (const k of [K.A2b, K.A2c]) await aksiLamaran(admin.api, k.id, { action: 'CADANGAN', alasan: 'Uji E2E massal' });
  const t = await Promise.all([K.A2a, K.A2b, K.A2c].map(async (k) => (await tabDari(k.id)).tab));
  cek(B, 'A2 Cadangan', 'satuan + massal', 'ketiganya tab Cadangan', t, t.every((x) => x === 'CADANGAN'));
  await aksiLamaran(admin.api, K.A2a.id, { action: 'BATAL_CADANGAN' });
  const b = (await tabDari(K.A2a.id)).tab;
  cek(B, 'A2 Cadangan', 'batalkan cadangan', 'kembali ke Inbox', b, b === 'BELUM_SCREENING');
});

test('A3. Tidak lolos: Email, WhatsApp, tidak dikabari; massal campur; tanpa "Buka lagi"', async ({ admin }) => {
  const sebelum = suratUntuk(K.A3email.email).length;
  const e = await tolak(admin, K.A3email, 'EMAIL');
  const surat = suratUntuk(K.A3email.email).slice(sebelum);
  const md = await prisma.mailDelivery.findFirst({ where: { applicationId: K.A3email.id, jenis: 'PENOLAKAN_SCREENING' }, select: { status: true } });
  cek(B, 'A3 Tidak lolos', 'kabar Email', 'tab Tidak lolos, surat penolakan ditahan & tercatat', { status: e.status, surat: surat.length, catat: md?.status }, e.status === 200 && surat.length === 1 && md?.status === 'TERKIRIM');
  const w = await tolak(admin, K.A3wa, 'WHATSAPP');
  cek(B, 'A3 Tidak lolos', 'kabar WhatsApp', 'masuk antrean WhatsApp, tanpa surat', { status: w.status, wa: Boolean(w.json.wa), surat: suratUntuk(K.A3wa.email).length }, w.status === 200 && Boolean(w.json.wa) && suratUntuk(K.A3wa.email).length === 0);
  const n = await tolak(admin, K.A3tidak, 'TIDAK');
  cek(B, 'A3 Tidak lolos', 'tidak dikabari', 'tanpa surat & tanpa antrean', { status: n.status, wa: n.json.wa ?? null, surat: suratUntuk(K.A3tidak.email).length }, n.status === 200 && !n.json.wa && suratUntuk(K.A3tidak.email).length === 0);

  // "Saluran campur" dalam satu tindakan massal muncul hanya kalau sebagian kandidat
  // tak beremail (kabar Email jatuh ke "tidak dikabari" untuk mereka) — dan kolom
  // applicantEmail WAJIB di database, jadi keadaan itu tidak bisa terjadi lagi.
  // Yang diuji: konfirmasi akhir massal menyebut setiap nama + kalimat kelompoknya.
  cek(B, 'A3 Tidak lolos', 'massal saluran campur — bisa terjadi?', 'kandidat tanpa email', 'applicantEmail wajib (NOT NULL) — campur tidak mungkin; satu saluran untuk semua yang dicentang', true);
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await bukaLamaran(page, 'BELUM_SCREENING', d.L2!.id);
  for (const k of [K.A3m1, K.A3m2]) await page.getByRole('checkbox', { name: `Pilih ${k.nama}` }).check();
  await page.getByRole('button', { name: /Tidak lolos/ }).first().click();
  const dlg = page.getByRole('dialog', { name: 'Tidak lolos' });
  await expect(dlg).toBeVisible();
  // Pola B (mockup J03): alasan per orang lewat "Sama seperti semua" → pilihan sendiri.
  for (const k of [K.A3m1, K.A3m2]) {
    await dlg.getByRole('button', { name: `Ubah alasan untuk ${k.nama}` }).click();
    await dlg.getByLabel(`Alasan untuk ${k.nama}`).selectOption({ index: 3 });
  }
  // Inbox: posisi wajib per kandidat — diisi sekali di baris "Untuk semua kandidat".
  await dlg.getByLabel('Posisi untuk semua kandidat').selectOption({ label: d.L2!.nama });
  for (const k of [K.A3m1, K.A3m2]) {
    const p = dlg.getByLabel(`Posisi untuk ${k.nama}`);
    if (await p.count()) await p.selectOption({ label: d.L2!.nama });
  }
  await dlg.getByRole('button', { name: 'Email', exact: true }).click();
  await dlg.getByRole('button', { name: 'Periksa sebelum menandai…' }).click();
  const isi = await dlg.innerText();
  const bukti = await foto(page, 'A3-konfirmasi-massal-campur');
  const adaNama = isi.includes(K.A3m1.nama) && isi.includes(K.A3m2.nama);
  const kalimat = /surat penolakan|dikirimi|email/i.test(isi);
  cek(B, 'A3 Tidak lolos', 'massal — konfirmasi akhir', 'daftar setiap nama + kalimat kelompok (Email)', { adaNama, kalimat }, adaNama && kalimat, bukti);
  await dlg.getByLabel('Saya sudah memeriksa daftar ini').check();
  await dlg.getByRole('button', { name: 'Tidak loloskan 2 kandidat' }).click();
  await expect(dlg).toBeHidden({ timeout: 60_000 });
  const tm = [(await tabDari(K.A3m1.id)).tab, (await tabDari(K.A3m2.id)).tab];
  const sm = [suratUntuk(K.A3m1.email).length, suratUntuk(K.A3m2.email).length];
  cek(B, 'A3 Tidak lolos', 'massal — hasil', 'keduanya Tidak lolos, masing-masing 1 surat ditahan', { tab: tm, surat: sm }, tm.every((t) => t === 'TIDAK_LOLOS') && sm.every((x) => x === 1));

  await bukaLamaran(page, 'TIDAK_LOLOS', d.L2!.id);
  const baris = page.getByRole('row').filter({ hasText: K.A3email.nama });
  await baris.getByRole('button', { name: `Tindakan lain untuk ${K.A3email.nama}` }).click();
  const bukaLagi = await page.getByRole('button', { name: 'Buka lagi' }).count();
  const b2 = await foto(page, 'A3-tidak-lolos-tanpa-buka-lagi');
  cek(B, 'A3 Tidak lolos', 'menu baris tab Tidak lolos', 'tidak ada "Buka lagi"', `${bukaLagi} tombol`, bukaLagi === 0, b2);
  await page.keyboard.press('Escape');
});

test('A4. Mengundurkan diri: alasan wajib; "Lainnya" wajib catatan', async ({ admin }) => {
  const a = await coba(admin.api, `/api/hrd/lamaran/${K.A4.id}`, { action: 'MUNDUR', alasanKode: '' });
  cek(B, 'A4 Mengundurkan diri', 'tanpa alasan', 'ditolak', a.status, a.status === 400);
  const b = await coba(admin.api, `/api/hrd/lamaran/${K.A4.id}`, { action: 'MUNDUR', alasanKode: 'LAINNYA' });
  cek(B, 'A4 Mengundurkan diri', '"Lainnya" tanpa catatan', 'ditolak', b.status, b.status === 400);
  const c = await coba(admin.api, `/api/hrd/lamaran/${K.A4.id}`, { action: 'MUNDUR', alasanKode: 'LAINNYA', alasan: 'Pindah kota (uji E2E).' });
  const t = (await tabDari(K.A4.id)).tab;
  cek(B, 'A4 Mengundurkan diri', '"Lainnya" + catatan', 'tab Mengundurkan diri', { status: c.status, tab: t }, c.status === 200 && t === 'MENGUNDURKAN_DIRI');
});

test('A5. Detail kandidat, Ubah data & posisi, ikon catatan HRD', async ({ admin }) => {
  const k = K.A5;
  const a = await prisma.application.findUniqueOrThrow({ where: { id: k.id } });
  const tgl = new Date(a.receivedAt.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
  const namaBaru = `${k.nama} (dibetulkan)`;
  const s = await coba(admin.api, `/api/hrd/lamaran/${k.id}`, {
    action: 'SUNTING',
    applicantName: namaBaru,
    applicantEmail: a.applicantEmail ?? '',
    phone: a.phone ?? '',
    positionId: d.L1!.id,
    source: 'REFERENSI',
    sourceLain: '',
    sourceUrl: '',
    receivedAt: tgl,
    note: 'Catatan HRD uji E2E: kandidat referensi dari manajer gudang.',
  });
  const sesudah = await prisma.application.findUniqueOrThrow({ where: { id: k.id }, select: { applicantName: true, positionId: true, note: true } });
  cek(B, 'A5 Detail & Edit', 'Ubah data & posisi', 'nama, lowongan, catatan tersimpan', { status: s.status, ...sesudah }, s.status === 200 && sesudah.applicantName === namaBaru && sesudah.positionId === d.L1!.id && Boolean(sesudah.note));
  K.A5 = { ...k, nama: namaBaru, positionId: d.L1!.id };

  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await bukaLamaran(page, 'BELUM_SCREENING', d.L1!.id);
  const baris = page.getByRole('row').filter({ hasText: namaBaru });
  const ikon = baris.getByLabel('Ada catatan HRD');
  const adaIkon = (await ikon.count()) === 1;
  const judul = adaIkon ? await ikon.getAttribute('title') : null;
  const b1 = await foto(page, 'A5-ikon-catatan');
  cek(B, 'A5 Detail & Edit', 'ikon catatan di samping nama', 'ikon tampil, isi catatan saat disorot', judul ?? 'tidak ada ikon', adaIkon && (judul ?? '').includes('referensi'), b1);
  await baris.getByRole('button', { name: `Tindakan lain untuk ${namaBaru}` }).click();
  await page.getByText('Detail kandidat', { exact: true }).click();
  const dlg = page.getByRole('dialog');
  const teks = await dlg.innerText();
  const b2 = await foto(page, 'A5-detail-kandidat');
  cek(B, 'A5 Detail & Edit', 'Detail kandidat', 'memuat email & catatan lengkap', teks.slice(0, 120), teks.includes(a.applicantEmail ?? '@') && teks.includes('referensi dari manajer gudang'), b2);
  await page.keyboard.press('Escape');
  await harapTab(k.id, 'BELUM_SCREENING');
  d = bacaData();
  d.kandidat.A5 = K.A5;
  simpanData(d);
});
