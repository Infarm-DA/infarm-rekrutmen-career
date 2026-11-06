/**
 * Bagian D — Interview (9j). Surat DITAHAN. Setiap kasus membuat lowongannya sendiri (tanpa tes:
 * Lolos CV langsung ke Interview) dan kandidatnya sendiri, "UJI-E2E — <kode kasus> …".
 * Bukti: uji/hasil/e2e/<cabang>/D-interview/<kasus>-<nn>-<langkah>.png|.txt
 */
import { request } from '@playwright/test';
import { test, expect, aksiLamaran, sesiDari, suratUntuk, type Hrd, type KandidatUji } from '../bantu/uji';
import { bacaTabSatuLamaran } from '../bantu/db';
import { rebuildResultLink } from '../../src/lib/hasil-token';
import { ringkasJatah } from '../../src/lib/jadwal-massal';
import { cek, coba, kandidatBaru, prisma, type LowonganE2E } from './_e2e';
import { kosongkanJatahUji, lowonganKasus } from './_kasus';
import { fotoKasus, simpanSurat } from './_bukti';
import { tidakLolos } from './_kandidat';

const B = 'D. Interview';
test.beforeEach(kosongkanJatahUji);

/** Lowongan + kandidat milik satu kasus, sudah Lolos CV (tab Interview). */
async function siapkan(admin: Hrd, kode: string, label: string[]) {
  const L = await lowonganKasus(admin, kode, 'L4');
  const K: Record<string, KandidatUji> = {};
  for (const l of label) {
    K[l] = await kandidatBaru(admin, L, `${kode} ${l}`);
    await aksiLamaran(admin.api, K[l].id, { action: 'LOLOS_CV', positionId: L.id });
  }
  return { L, K };
}

const jamWib = (hari: number, jam: string) => `${new Date(Date.now() + 7 * 3600_000 + hari * 86_400_000).toISOString().slice(0, 10)}T${jam}`;
const keadaan = async (id: string) => String((await bacaTabSatuLamaran(id))?.keadaan);
const tab = async (id: string) => (await bacaTabSatuLamaran(id))?.tab;
async function penilaiL4(L: LowonganE2E) {
  return prisma.positionUser.findMany({ where: { positionId: L.id, ikutInterview: true, isActive: true }, select: { id: true, email: true, nama: true } });
}
/** Jadwal lewat route lamaran (kandidat L4 belum punya sesi) — badan yang SAMA dengan jendela jadwal. */
async function jadwal(admin: Hrd, L: LowonganE2E, k: KandidatUji, o: { hari?: number; jam?: string; jenis?: 'ONLINE' | 'OFFLINE'; lokasi?: string; kabar?: string; penilai?: boolean; keteranganLuar?: string }) {
  const p = o.penilai === false ? [] : (await penilaiL4(L)).map((u) => u.id);
  return coba(admin.api, `/api/hrd/lamaran/${k.id}`, {
    action: 'INTERVIEW_LANGSUNG',
    mulai: jamWib(o.hari ?? 3, o.jam ?? '10:00'),
    menit: 60,
    jenis: o.jenis ?? 'OFFLINE',
    lokasi: o.lokasi ?? 'Kantor Infarm Bogor, Ruang Rapat 2',
    kabar: o.kabar ?? 'EMAIL',
    ...(o.kabar === 'LUAR' ? { keteranganLuar: o.keteranganLuar ?? 'ditelepon (uji E2E)', formLewat: 'WHATSAPP' } : {}),
    userIds: p,
    tamu: [],
    sertakanForm: true,
    formValidForDays: 14,
  });
}
async function mundurkanJadwal(k: KandidatUji) {
  await prisma.testSession.update({ where: { id: await sesiDari(k.id) }, data: { interviewAt: new Date(Date.now() - 2 * 3600_000) } });
}
async function tautanPenilai(k: KandidatUji, email: string) {
  const t = await prisma.resultLink.findFirstOrThrow({ where: { testSessionId: await sesiDari(k.id), positionUser: { email } }, select: { tokenId: true } });
  return new URL(rebuildResultLink(t.tokenId)).pathname;
}

/** Penilai mengirim penilaian lewat tautan /u-nya. */
async function nilai(k: KandidatUji, email: string, rekomendasi: string, catatan: string) {
  const anon = await request.newContext({ baseURL: process.env.UJI_BASE_URL });
  const r = await anon.post(`/api/u/${(await tautanPenilai(k, email)).split('/u/')[1]}/penilaian`, { data: { rekomendasi, catatan } });
  await anon.dispose();
  return r.status();
}

test('D9. Lowongan tanpa tes: Lolos CV langsung ke Interview', async ({ admin }) => {
  const lbl = ['Dm1', 'Dm2'];
  const { K } = await siapkan(admin, 'D9', lbl);
  const t = await Promise.all(lbl.map((l) => tab(K[l].id)));
  cek(B, 'D9 Tanpa tes', `${lbl.length} kandidat sesudah Lolos CV`, 'langsung tab Interview (Belum dijadwalkan)', [...new Set(t)], t.every((x) => x === 'INTERVIEW'));
});

test('D1. Atur jadwal massal (layar): Online + link per kandidat, isi otomatis, konfirmasi jatah', async ({ admin }) => {
  const { L, K } = await siapkan(admin, 'D1', ["Dm1","Dm2","Dm3","Doff"]);
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/hrd/lamaran?tab=INTERVIEW&posisi=${L.id}&ukuran=100`);
  for (const k of [K.Dm1, K.Dm2, K.Dm3]) await page.getByRole('checkbox', { name: `Pilih ${k.nama}` }).check();
  await page.getByRole('button', { name: 'Atur jadwal & kirim undangan…' }).click();
  const dlg = page.getByRole('dialog');
  await dlg.getByText('Berlaku untuk semua kandidat').waitFor();
  await dlg.getByRole('button', { name: 'Online', exact: true }).click();
  await dlg.getByPlaceholder('https://meet.google.com/…').first().fill('https://meet.google.com/e2e-umum');
  await dlg.getByLabel('Tanggal mulai').fill(jamWib(4, '09:00').slice(0, 10));
  await dlg.getByRole('button', { name: 'Terapkan' }).click();
  await dlg.getByLabel(`Link meeting ${K.Dm2.nama}`).fill('https://meet.google.com/e2e-khusus');
  const b1 = await fotoKasus(page, 'D1', 'jendela massal online isi otomatis');
  cek(B, 'D1 Atur jadwal', 'jendela massal 3 kandidat', 'Online, jam berurutan, link khusus Dm2', 'terisi', true, b1);
  await dlg.getByRole('button', { name: /^Simpan & kirim/ }).click();
  const status = dlg.getByRole('status');
  await expect(status).toContainText('Akan mengirim');
  const teksJatah = await status.innerText();
  const b2 = await fotoKasus(page, 'D1', 'konfirmasi jatah surat');
  cek(B, 'D1 Atur jadwal', 'konfirmasi jatah', '"Akan mengirim N surat, sisa jatah M per jam"', teksJatah, /Akan mengirim \d+ surat, sisa jatah \d+ per jam/.test(teksJatah), b2);
  await dlg.getByRole('button', { name: 'Ya, simpan & kirim' }).click();
  await expect(dlg).toBeHidden({ timeout: 120_000 });
  const sesi = await Promise.all([K.Dm1, K.Dm2, K.Dm3].map(async (k) => prisma.testSession.findUniqueOrThrow({ where: { id: await sesiDari(k.id) }, select: { interviewJenis: true, interviewLocation: true, interviewAt: true, undanganSaluran: true } })));
  const jam = sesi.map((s) => s.interviewAt!.toISOString().slice(11, 16));
  const ok =
    sesi.every((s) => s.interviewJenis === 'ONLINE' && s.undanganSaluran === 'EMAIL') &&
    sesi[1].interviewLocation === 'https://meet.google.com/e2e-khusus' &&
    sesi[0].interviewLocation === 'https://meet.google.com/e2e-umum' &&
    new Set(jam).size === 3;
  cek(B, 'D1 Atur jadwal', 'hasil simpan massal', 'ONLINE, link umum & khusus benar, 3 jam berbeda, undangan terkirim · Email', { jam, lokasi: sesi.map((s) => s.interviewLocation), saluran: sesi.map((s) => s.undanganSaluran) }, ok);
  const s1 = simpanSurat('D1', 'undangan kandidat Dm2', K.Dm2.email);
  cek(B, 'D1 Atur jadwal', 'surat undangan kandidat (ditahan)', 'memuat link meeting khusus', s1 ?? 'tidak ada', Boolean(s1) && suratUntuk(K.Dm2.email).at(-1)!.teks.includes('e2e-khusus'), s1);
  const pen = (await penilaiL4(L))[0];
  simpanSurat('D1', 'undangan penilai', pen.email, /Jadwal interview/);
  // Melebihi jatah: aturan murni yang dipakai jendela & server (sisa jatah tidak bisa dihabiskan di staging bersama).
  const lebih = ringkasJatah(200, 150);
  cek(B, 'D1 Atur jadwal', 'melebihi jatah (200 surat, sisa 150)', 'ditolak dengan saran membagi', lebih.teks, !lebih.boleh);
  // Tempat wajib (server).
  const off = await jadwal(admin, L, K.Doff, { jenis: 'OFFLINE', lokasi: '' });
  const onl = await jadwal(admin, L, K.Doff, { jenis: 'ONLINE', lokasi: 'Ruang Rapat 2' });
  cek(B, 'D1 Atur jadwal', 'Offline tanpa alamat / Online tanpa link sah', 'keduanya ditolak 400', [off.status, onl.status], off.status === 400 && onl.status === 400);
  const okOff = await jadwal(admin, L, K.Doff, { jenis: 'OFFLINE', lokasi: 'Kantor Infarm Bogor, Ruang Rapat 2' });
  cek(B, 'D9 Tanpa tes', 'jadwal satuan Offline kandidat tanpa sesi', 'sesi tanpa tes terbentuk, Terjadwal', { status: okOff.status, keadaan: await keadaan(K.Doff.id) }, okOff.status === 200 && (await keadaan(K.Doff.id)) === 'TERJADWAL');
});

test('D2. Saluran Email / antrean WhatsApp (4 jalur, bertahan) / di luar aplikasi; keterangan baris', async ({ admin }) => {
  const { L, K } = await siapkan(admin, 'D2', ["Dwa","Dwa2","Dwa3","Dm1","Dm3","Doff","Dluar"]);
  for (const k of [K.Dm1, K.Dm3, K.Doff]) await jadwal(admin, L, k, { kabar: 'EMAIL' });
  const butir = async (k: KandidatUji) => prisma.kirimanKandidat.findFirst({ where: { applicationId: k.id, jenis: 'UNDANGAN_INTERVIEW', status: 'DISIAPKAN_WA' }, orderBy: { pada: 'desc' }, select: { id: true } });
  const w1 = await jadwal(admin, L, K.Dwa, { kabar: 'WHATSAPP' });
  cek(B, 'D2 Saluran', 'antrean jalur 1: jadwal satuan WhatsApp', 'butir DISIAPKAN_WA tersimpan', { status: w1.status, butir: Boolean(await butir(K.Dwa)) }, w1.status === 200 && Boolean(await butir(K.Dwa)));
  const m = [await jadwal(admin, L, K.Dwa2, { kabar: 'WHATSAPP', jam: '11:00' }), await jadwal(admin, L, K.Dwa3, { kabar: 'WHATSAPP', jam: '12:00' })];
  cek(B, 'D2 Saluran', 'antrean jalur 2: jadwal massal WhatsApp', 'dua butir tersimpan', m.map((x) => x.status), m.every((x) => x.status === 200) && Boolean(await butir(K.Dwa2)) && Boolean(await butir(K.Dwa3)));
  const sidUlang = await sesiDari(K.Dm1.id);
  const pen = (await penilaiL4(L)).map((u) => u.email.toLowerCase());
  const u = await coba(admin.api, `/api/hrd/sessions/${sidUlang}`, { action: 'SCHEDULE_INTERVIEW', mulai: jamWib(5, '13:00'), menit: 60, jenis: 'ONLINE', lokasi: 'https://meet.google.com/e2e-umum', tamu: pen, kabar: 'WHATSAPP', alasanUlang: 'Uji E2E antrean', sertakanForm: true, formValidForDays: 14, kirim: true });
  cek(B, 'D2 Saluran', 'antrean jalur 3: Jadwalkan ulang WhatsApp', 'butir tersimpan', { status: u.status, butir: Boolean(await butir(K.Dm1)) }, u.status === 200 && Boolean(await butir(K.Dm1)));
  const k = await coba(admin.api, `/api/hrd/sessions/${await sesiDari(K.Doff.id)}`, { action: 'SIAPKAN_WA_INTERVIEW' });
  cek(B, 'D2 Saluran', 'antrean jalur 4: Kirim ulang undangan WhatsApp', 'butir tersimpan', { status: k.status, butir: Boolean(await butir(K.Doff)) }, k.status === 200 && Boolean(await butir(K.Doff)));
  const l = await jadwal(admin, L, K.Dluar, { kabar: 'LUAR' });
  const sl = await prisma.testSession.findUniqueOrThrow({ where: { id: await sesiDari(K.Dluar.id) }, select: { undanganSaluran: true } });
  cek(B, 'D2 Saluran', 'di luar aplikasi', 'saluran LUAR tercatat', { status: l.status, saluran: sl.undanganSaluran }, l.status === 200 && sl.undanganSaluran === 'LUAR');

  // Bertahan setelah muat ulang: bilah antrean dibaca dari server.
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/hrd/lamaran?tab=INTERVIEW&posisi=${L.id}&ukuran=100`);
  await page.reload();
  const bilah = page.getByRole('button', { name: /Antrean WhatsApp: \d+ dari \d+ dibuka/ });
  // Antrean akun uji menumpuk ratusan butir antar putaran (197 butir ±28 detik).
  await expect(bilah).toBeVisible({ timeout: 90_000 });
  const teksBilah = await bilah.innerText();
  await bilah.click();
  const dlg = page.getByRole('dialog');
  const isiAntrean = await dlg.innerText();
  const semua = [K.Dwa, K.Dwa2, K.Dwa3, K.Dm1, K.Doff].every((x) => isiAntrean.includes(x.nama));
  const b1 = await fotoKasus(page, 'D2', 'antrean whatsapp sesudah muat ulang');
  cek(B, 'D2 Saluran', 'muat ulang halaman', 'bilah antrean tampil; kelima kandidat dari 4 jalur ada', { bilah: teksBilah, semua }, semua, b1);
  await page.keyboard.press('Escape');

  // Keterangan baris sebelum & sesudah WhatsApp dibuka.
  const baris = (k: KandidatUji) => page.getByRole('row').filter({ hasText: k.nama }).innerText();
  const sebelum = await baris(K.Dwa);
  const t = await coba(admin.api, '/api/hrd/kiriman', { action: 'TAUTAN_WA', kirimanId: (await butir(K.Dwa))!.id });
  const sebelumDibuka = await prisma.testSession.findUniqueOrThrow({ where: { id: await sesiDari(K.Dwa.id) }, select: { undanganSaluran: true } });
  await coba(admin.api, '/api/hrd/kiriman', { action: 'DIBUKA_WA', kirimanId: (await butir(K.Dwa))!.id, judul: String(t.json.judul ?? 'Uji') });
  await page.reload();
  const [rDwa, rDm3, rLuar] = [await baris(K.Dwa), await baris(K.Dm3), await baris(K.Dluar)];
  const b2 = await fotoKasus(page, 'D2', 'keterangan baris email whatsapp luar');
  cek(B, 'D2 Saluran', 'keterangan baris', 'Belum dikirim → "Undangan dibuka · WhatsApp" (hanya saat dibuka); "Undangan terkirim · Email"; "Dikabari di luar aplikasi"', {
    waSebelum: /belum dikirim/i.test(sebelum),
    salurannyaKosongSampaiDibuka: sebelumDibuka.undanganSaluran === null,
    waSesudah: rDwa.includes('Undangan dibuka · WhatsApp'),
    email: rDm3.includes('Undangan terkirim · Email'),
    luar: rLuar.includes('Dikabari di luar aplikasi'),
  }, /belum dikirim/i.test(sebelum) && sebelumDibuka.undanganSaluran === null && rDwa.includes('Undangan dibuka · WhatsApp') && rDm3.includes('Undangan terkirim · Email') && rLuar.includes('Dikabari di luar aplikasi'), b2);
});

test('D3. Penilai di /u (ponsel 390px): 4 rekomendasi, catatan wajib Tidak lanjut, ubah, penilai lain, user hasil saja', async ({ admin, browser }) => {
  const { L, K } = await siapkan(admin, 'D3', ["Dnilai"]);
  const k = K.Dnilai;
  await jadwal(admin, L, k, { kabar: 'EMAIL' });
  const [p1, p2] = await penilaiL4(L);
  const u1 = await tautanPenilai(k, p1.email);
  const u2 = await tautanPenilai(k, p2.email);
  simpanSurat('D3', 'undangan penilai satu berisi lembar kandidat', p1.email, /Jadwal interview/);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const page = await ctx.newPage();
  await page.goto(u1);
  await page.getByRole('button', { name: /Penilaian interview/ }).first().click().catch(() => undefined);
  const opsi = await Promise.all(['Lanjut', 'Ragu-ragu', 'Tidak lanjut', 'Kandidat tidak hadir'].map((x) => page.getByText(x, { exact: true }).count()));
  const b1 = await fotoKasus(page, 'D3', 'formulir penilai ponsel 390');
  cek(B, 'D3 Penilai', 'formulir di ponsel 390px', 'keempat rekomendasi tampil', opsi, opsi.every((n) => n > 0), b1);
  await page.getByText('Tidak lanjut', { exact: true }).click();
  const kirimBtn = page.getByRole('button', { name: 'Kirim penilaian' });
  const matiTanpaCatatan = await kirimBtn.isDisabled();
  await page.locator('textarea').fill('Belum siap shift malam (uji E2E).');
  const hidup = await kirimBtn.isEnabled();
  cek(B, 'D3 Penilai', 'Tidak lanjut tanpa catatan', 'tombol Kirim mati; hidup sesudah catatan diisi', { matiTanpaCatatan, hidup }, matiTanpaCatatan && hidup);
  // Penilai lain BELUM terlihat oleh penilai 2 sebelum ia mengisi.
  const sebelum = await (await page.context().request.get(u2)).text();
  await kirimBtn.click();
  await expect(page.getByText(/terkirim/)).toBeVisible({ timeout: 30_000 });
  const b2 = await fotoKasus(page, 'D3', 'penilaian terkirim');
  const tersimpan = await prisma.penilaianInterview.findFirst({ where: { testSessionId: await sesiDari(k.id), positionUserId: p1.id }, select: { rekomendasi: true } });
  cek(B, 'D3 Penilai', 'kirim penilaian (Tidak lanjut)', 'tersimpan FAILED', tersimpan?.rekomendasi ?? 'tidak ada', tersimpan?.rekomendasi === 'FAILED', b2);
  const tokenU2 = u2.split('/u/')[1];
  const r2 = await page.context().request.post(`/api/u/${tokenU2}/penilaian`, { data: { rekomendasi: 'PASSED', catatan: 'Komunikasi baik (uji E2E).' } });
  const sesudah = await (await page.context().request.get(u2)).text();
  cek(B, 'D3 Penilai', 'penilai lain terlihat setelah mengisi', 'sebelum mengisi: catatan penilai 1 tidak tampil; sesudah: tampil', { sebelum: sebelum.includes('Belum siap shift malam'), kirim: r2.status(), sesudah: sesudah.includes('Belum siap shift malam') }, !sebelum.includes('Belum siap shift malam') && r2.ok() && sesudah.includes('Belum siap shift malam'));
  const ubah = await page.context().request.post(`/api/u/${u1.split('/u/')[1]}/penilaian`, { data: { rekomendasi: 'NEXT_ROUND', catatan: 'Perlu dicek lagi soal shift (uji E2E).' } });
  const riwayat = await prisma.penilaianInterviewRiwayat.count({ where: { penilaian: { testSessionId: await sesiDari(k.id), positionUserId: p1.id } } });
  cek(B, 'D3 Penilai', 'ubah penilaian sebelum diputuskan', 'diterima; riwayat perubahan tercatat', { status: ubah.status(), riwayat }, ubah.ok() && riwayat >= 1);
  await ctx.close();
  // User "hanya menerima hasil": tidak melihat formulir penilaian.
  const h = await prisma.positionUser.findFirstOrThrow({ where: { positionId: L.id, email: L.hasilSaja }, select: { id: true } });
  await coba(admin.api, `/api/hrd/sessions/${await sesiDari(k.id)}/kirim-hasil`, { userIds: [h.id] });
  const th = await prisma.resultLink.findFirst({ where: { testSessionId: await sesiDari(k.id), positionUserId: h.id }, select: { tokenId: true } });
  const htmlH = th ? await (await page.context().request.get(new URL(rebuildResultLink(th.tokenId)).pathname).catch(() => null))?.text() : null;
  const anon = await request.newContext({ baseURL: process.env.UJI_BASE_URL });
  const htmlHasil = th ? await (await anon.get(new URL(rebuildResultLink(th.tokenId)).pathname)).text() : '';
  await anon.dispose();
  void htmlH;
  cek(B, 'D3 Penilai', 'user "hanya menerima hasil"', 'tidak ada formulir penilaian', th ? (htmlHasil.includes('Penilaian interview Anda') ? 'formulir tampil' : 'tanpa formulir') : 'tanpa tautan (kandidat tanpa hasil tes)', !htmlHasil.includes('Penilaian interview Anda'));
});

test('D4. Tidak hadir: dari penilai & HRD (sesudah jam mulai), hapus tanda, bertanda tidak bisa ke Offering', async ({ admin }) => {
  const { L, K } = await siapkan(admin, 'D4', ["Dhadir"]);
  const k = K.Dhadir;
  await jadwal(admin, L, k, { kabar: 'EMAIL' });
  const sid = await sesiDari(k.id);
  const awal = await coba(admin.api, `/api/hrd/sessions/${sid}`, { action: 'TANDAI_TIDAK_HADIR' });
  cek(B, 'D4 Tidak hadir', 'HRD menandai sebelum jam mulai', 'ditolak 409', { status: awal.status, sebab: awal.json.message }, awal.status === 409);
  const [p1] = await penilaiL4(L);
  const anon = await request.newContext({ baseURL: process.env.UJI_BASE_URL });
  await anon.post(`/api/u/${(await tautanPenilai(k, p1.email)).split('/u/')[1]}/penilaian`, { data: { rekomendasi: 'NO_SHOW', catatan: '' } });
  cek(B, 'D4 Tidak hadir', 'penilai memilih "Kandidat tidak hadir"', 'kandidat bertanda Tidak hadir', await keadaan(k.id), (await keadaan(k.id)) === 'TIDAK_HADIR');
  const hapus = await coba(admin.api, `/api/hrd/sessions/${sid}`, { action: 'HAPUS_TIDAK_HADIR' });
  cek(B, 'D4 Tidak hadir', 'HRD menghapus tanda', 'tanda hilang (Terjadwal)', { status: hapus.status, keadaan: await keadaan(k.id) }, hapus.status === 200 && (await keadaan(k.id)) === 'TERJADWAL');
  await mundurkanJadwal(k);
  const tandai = await coba(admin.api, `/api/hrd/sessions/${sid}`, { action: 'TANDAI_TIDAK_HADIR' });
  cek(B, 'D4 Tidak hadir', 'HRD menandai sesudah jam mulai', 'berhasil, Tidak hadir', { status: tandai.status, keadaan: await keadaan(k.id) }, tandai.status === 200 && (await keadaan(k.id)) === 'TIDAK_HADIR');
  const off = await coba(admin.api, `/api/hrd/sessions/${sid}`, { action: 'PINDAH_OFFERING' });
  cek(B, 'D4 Tidak hadir', 'bertanda → Pindahkan ke Offering', 'ditolak 409 beserta sebab', { status: off.status, sebab: off.json.message }, off.status === 409);
  await anon.dispose();
});

test('D5. Jadwalkan ulang: riwayat, "Perubahan jadwal" ke penilai, kalender diperbarui; Kirim ulang hanya ke kandidat', async ({ admin }) => {
  const { L, K } = await siapkan(admin, 'D5', ["Dulang"]);
  const k = K.Dulang;
  await jadwal(admin, L, k, { kabar: 'EMAIL' });
  const sid = await sesiDari(k.id);
  const sebelum = await prisma.testSession.findUniqueOrThrow({ where: { id: sid }, select: { interviewRevision: true } });
  const [p1] = await penilaiL4(L);
  const nPenilai = suratUntuk(p1.email).length;
  const r = await coba(admin.api, `/api/hrd/sessions/${sid}`, { action: 'SCHEDULE_INTERVIEW', mulai: jamWib(6, '14:00'), menit: 60, jenis: 'OFFLINE', lokasi: 'Kantor Infarm Bogor, Ruang Rapat 3', tamu: (await penilaiL4(L)).map((u) => u.email.toLowerCase()), kabar: 'EMAIL', alasanUlang: 'Bentrok rapat (uji E2E).', sertakanForm: true, formValidForDays: 14, kirim: true });
  const rw = await prisma.jadwalInterviewRiwayat.findFirst({ where: { testSessionId: sid }, orderBy: { dibuatPada: 'desc' }, select: { alasan: true } });
  const sesudah = await prisma.testSession.findUniqueOrThrow({ where: { id: sid }, select: { interviewRevision: true } });
  const perubahan = suratUntuk(p1.email).slice(nPenilai).some((s) => /Perubahan jadwal/.test(s.perihal));
  const t1 = simpanSurat('D5', 'perubahan jadwal ke penilai', p1.email, /Perubahan jadwal/);
  cek(B, 'D5 Jadwalkan ulang', 'jadwal baru', 'jadwal lama di riwayat (+ alasan), revisi kalender naik, penilai menerima "Perubahan jadwal"', { status: r.status, riwayat: rw?.alasan, revisi: `${sebelum.interviewRevision} → ${sesudah.interviewRevision}`, perubahan }, r.status === 200 && Boolean(rw) && sesudah.interviewRevision > sebelum.interviewRevision && perubahan, t1);
  const nK = suratUntuk(k.email).length;
  const nP = suratUntuk(p1.email).length;
  const ku = await coba(admin.api, `/api/hrd/sessions/${sid}`, { action: 'KIRIM_UNDANGAN', sertakanForm: true, formValidForDays: 14, hanyaKandidat: true });
  cek(B, 'D5 Jadwalkan ulang', 'Kirim ulang undangan (Email)', 'surat hanya ke kandidat, penilai tidak dikirimi', { status: ku.status, kandidat: suratUntuk(k.email).length - nK, penilai: suratUntuk(p1.email).length - nP }, ku.status === 200 && suratUntuk(k.email).length - nK === 1 && suratUntuk(p1.email).length - nP === 0);
});

test('D6. Tinjau hasil: ringkasan rekomendasi & tombol keputusan beserta sebab', async ({ admin }) => {
  const { L, K } = await siapkan(admin, 'D6', ["Dnilai","Dulang"]);
  await jadwal(admin, L, K.Dnilai, { kabar: 'EMAIL' });
  await jadwal(admin, L, K.Dulang, { kabar: 'EMAIL' });
  const [nilai1, nilai2] = await penilaiL4(L);
  await nilai(K.Dnilai, nilai1.email, 'NEXT_ROUND', 'Perlu dicek lagi (uji E2E).');
  await nilai(K.Dnilai, nilai2.email, 'PASSED', 'Komunikasi baik (uji E2E).');
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await mundurkanJadwal(K.Dnilai);
  await page.goto(`/hrd/lamaran?tab=INTERVIEW&posisi=${L.id}&ukuran=100`);
  await page.getByRole('row').filter({ hasText: K.Dnilai.nama }).getByRole('button', { name: 'Tinjau hasil' }).click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toContainText('penilai mengisi', { timeout: 30_000 });
  const isi = await dlg.innerText();
  const b1 = await fotoKasus(page, 'D6', 'tinjau hasil perlu keputusan');
  cek(B, 'D6 Tinjau hasil', 'kandidat Perlu keputusan', 'tab Penilaian interview: "2 dari 2 penilai mengisi", jumlah per rekomendasi, tombol keputusan', isi.match(/\d dari \d penilai mengisi/)?.[0] ?? isi.slice(0, 80), /2 dari 2 penilai mengisi/.test(isi) && isi.includes('Ragu-ragu') && isi.includes('Pindahkan ke Offering'), b1);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // Terjadwal (jam belum mulai): Offering mati + sebab tertulis.
  await page.getByRole('row').filter({ hasText: K.Dulang.nama }).getByRole('button', { name: `Tindakan lain untuk ${K.Dulang.nama}` }).click();
  await page.getByText('Tinjau hasil', { exact: true }).last().click();
  const dlg2 = page.getByRole('dialog');
  await expect(dlg2).toContainText(K.Dulang.nama, { timeout: 30_000 });
  await expect(dlg2).toContainText('penilai mengisi', { timeout: 30_000 });
  const mati = await dlg2.getByRole('button', { name: 'Pindahkan ke Offering' }).isDisabled();
  const sebab = await dlg2.innerText();
  const b2 = await fotoKasus(page, 'D6', 'tinjau hasil terjadwal tombol mati');
  cek(B, 'D6 Tinjau hasil', 'kandidat Terjadwal (jam belum mulai)', 'Pindahkan ke Offering mati, sebab ditulis', { mati, sebab: /belum dimulai/.test(sebab) }, mati && /belum dimulai/.test(sebab), b2);
  await page.keyboard.press('Escape');
});

test('D7. Pindahkan ke Offering (satuan, massal; syarat jadwal dimulai); penilaian terkunci', async ({ admin }) => {
  const { L, K } = await siapkan(admin, 'D7', ["Doffer1","Doffer2","Dnilai","Dulang"]);
  await jadwal(admin, L, K.Dulang, { kabar: 'EMAIL' });
  await jadwal(admin, L, K.Dnilai, { kabar: 'EMAIL' });
  await nilai(K.Dnilai, (await penilaiL4(L))[0].email, 'NEXT_ROUND', 'Perlu dicek lagi (uji E2E).');
  await mundurkanJadwal(K.Dnilai);
  for (const k of [K.Doffer1, K.Doffer2]) {
    await jadwal(admin, L, k, { kabar: 'EMAIL' });
    await mundurkanJadwal(k);
  }
  const s = await coba(admin.api, `/api/hrd/sessions/${await sesiDari(K.Doffer1.id)}`, { action: 'PINDAH_OFFERING' });
  cek(B, 'D7 Offering', 'satuan', 'tab Offering', { status: s.status, tab: await tab(K.Doffer1.id) }, s.status === 200 && (await tab(K.Doffer1.id)) === 'OFFERING');
  const m = [];
  for (const k of [K.Doffer2, K.Dnilai, K.Dulang]) m.push((await coba(admin.api, `/api/hrd/sessions/${await sesiDari(k.id)}`, { action: 'PINDAH_OFFERING' })).status);
  cek(B, 'D7 Offering', 'massal 3 (satu jadwalnya belum dimulai)', 'dua pindah; yang belum dimulai dilewati 409', m, m[0] === 200 && m[1] === 200 && m[2] === 409);
  const [p1] = await penilaiL4(L);
  const anon = await request.newContext({ baseURL: process.env.UJI_BASE_URL });
  const r = await anon.post(`/api/u/${(await tautanPenilai(K.Dnilai, p1.email)).split('/u/')[1]}/penilaian`, { data: { rekomendasi: 'PASSED', catatan: 'Ubah sesudah diputuskan (uji E2E).' } });
  cek(B, 'D7 Offering', 'penilai mengubah sesudah Offering', 'ditolak — penilaian terkunci', r.status(), r.status() === 409);
  await anon.dispose();
});

test('D8. Cadangkan / Tidak lolos / Mengundurkan diri membatalkan kalender penilai; gagal → Surat belum terkirim', async ({ admin }) => {
  const { L, K } = await siapkan(admin, 'D8', ["Dcad","Dtl","Dmun","Dlewat"]);
  for (const k of [K.Dcad, K.Dtl, K.Dmun, K.Dlewat]) await jadwal(admin, L, k, { kabar: 'EMAIL' });
  await mundurkanJadwal(K.Dlewat);
  const batal = (k: KandidatUji) => prisma.mailDelivery.findMany({ where: { applicationId: undefined, testSession: { applications: { some: { id: k.id } } }, jenis: 'PEMBATALAN_INTERVIEW' }, select: { id: true, status: true, tujuan: true } });
  const c = await coba(admin.api, `/api/hrd/lamaran/${K.Dcad.id}`, { action: 'CADANGAN', alasan: 'Uji E2E' });
  const rc = await batal(K.Dcad);
  const [p1] = await penilaiL4(L);
  const txt = simpanSurat('D8', 'pembatalan ke penilai', p1.email, /Interview dibatalkan/);
  cek(B, 'D8 Pembatalan', 'Cadangkan (jadwal belum berlangsung)', 'pembatalan ke tiap penilai, terkirim (ditahan)', { status: c.status, baris: rc.length, status2: rc.map((x) => x.status) }, c.status === 200 && rc.length >= 2 && rc.every((x) => x.status === 'TERKIRIM'), txt);
  const t = await tidakLolos(admin, K.Dtl);
  cek(B, 'D8 Pembatalan', 'Tidak lolos', 'pembatalan terkirim', { status: t.status, baris: (await batal(K.Dtl)).length }, t.status === 200 && (await batal(K.Dtl)).length >= 2);
  const mu = await coba(admin.api, `/api/hrd/lamaran/${K.Dmun.id}`, { action: 'MUNDUR', alasanKode: 'TAWARAN_LAIN' });
  cek(B, 'D8 Pembatalan', 'Mengundurkan diri', 'pembatalan terkirim', { status: mu.status, baris: (await batal(K.Dmun)).length }, mu.status === 200 && (await batal(K.Dmun)).length >= 2);
  const tl = await tidakLolos(admin, K.Dlewat);
  cek(B, 'D8 Pembatalan', 'Tidak lolos sesudah interview berlangsung', 'tidak ada pembatalan', { status: tl.status, baris: (await batal(K.Dlewat)).length }, tl.status === 200 && (await batal(K.Dlewat)).length === 0);
  await coba(admin.api, `/api/hrd/lamaran/${K.Dcad.id}`, { action: 'BATAL_CADANGAN' });
  const t2 = await tidakLolos(admin, K.Dcad);
  cek(B, 'D8 Pembatalan', 'batal cadangan lalu Tidak lolos', 'tidak dikirim dua kali', { status: t2.status, baris: (await batal(K.Dcad)).length }, t2.status === 200 && (await batal(K.Dcad)).length === rc.length);
  // Gagal → Surat belum terkirim → kirim ulang (gagal dibuat langsung di staging; surat ditahan tidak pernah gagal sendiri).
  const satu = (await batal(K.Dmun))[0];
  await prisma.mailDelivery.update({ where: { id: satu.id }, data: { status: 'GAGAL', alasan: 'Uji E2E: dibuat gagal', sebab: 'GAGAL_KIRIM' } });
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/hrd/surat');
  const ada = (await page.getByText('Pembatalan interview untuk penilai').count()) > 0;
  const b1 = await fotoKasus(page, 'D8', 'surat belum terkirim pembatalan');
  cek(B, 'D8 Pembatalan', 'pembatalan gagal', 'tampil di Surat belum terkirim', ada, ada, b1);
  const ul = await coba(admin.api, `/api/hrd/surat/${satu.id}`, {});
  const s2 = await prisma.mailDelivery.findUniqueOrThrow({ where: { id: satu.id }, select: { status: true } });
  cek(B, 'D8 Pembatalan', 'kirim ulang dari Surat belum terkirim', 'terkirim', { status: ul.status, baris: s2.status }, ul.status === 200 && s2.status === 'TERKIRIM');
});

test('D10. Halaman sesi: Interview hanya ringkasan; Offering/Bergabung punya penawaran & masuk kerja; dibuka lewat Detail', async ({ admin }) => {
  const { L, K } = await siapkan(admin, 'D10', ["Dm3","Doffer1"]);
  await jadwal(admin, L, K.Dm3, { kabar: 'EMAIL' });
  await jadwal(admin, L, K.Doffer1, { kabar: 'EMAIL' });
  await mundurkanJadwal(K.Doffer1);
  await coba(admin.api, `/api/hrd/sessions/${await sesiDari(K.Doffer1.id)}`, { action: 'PINDAH_OFFERING' });
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  // Interview: Dm3 (Terjadwal).
  await page.goto(`/hrd/sessions/${await sesiDari(K.Dm3.id)}`);
  const iv = { ringkas: await page.getByText('Kandidat ini di tahap').count(), batal: await page.getByRole('button', { name: 'Batalkan sesi' }).count(), radio: await page.getByRole('radio', { name: /Tidak lolos/ }).count() };
  const b1 = await fotoKasus(page, 'D10', 'halaman sesi interview');
  cek(B, 'D10 Halaman sesi', 'kandidat Interview', 'hanya ringkasan penilaian; tanpa "Batalkan sesi" & tanpa "Hasil: Tidak lolos"', iv, iv.ringkas === 1 && iv.batal === 0 && iv.radio === 0, b1);
  const sidO = await sesiDari(K.Doffer1.id);
  await page.goto(`/hrd/sessions/${sidO}`);
  const off = await page.getByText('Penawaran kerja').count();
  const b2 = await fotoKasus(page, 'D10', 'halaman sesi offering');
  cek(B, 'D10 Halaman sesi', 'kandidat Offering', 'panel penawaran kerja ada', off, off > 0, b2);
  await coba(admin.api, `/api/hrd/sessions/${sidO}`, { action: 'OFFER', status: 'ACCEPTED', posisi: 'Staff', gaji: 5_000_000 });
  await coba(admin.api, `/api/hrd/sessions/${sidO}`, { action: 'ONBOARDING', status: 'JOINED', tanggalMasuk: jamWib(0, '00:00').slice(0, 10) });
  await page.goto(`/hrd/sessions/${sidO}`);
  const masuk = await page.getByText(/Masuk kerja|masuk kerja/).count();
  const b3 = await fotoKasus(page, 'D10', 'halaman sesi bergabung');
  cek(B, 'D10 Halaman sesi', 'kandidat Bergabung', 'tab Bergabung; panel masuk kerja ada', { tab: await tab(K.Doffer1.id), masuk }, (await tab(K.Doffer1.id)) === 'BERGABUNG' && masuk > 0, b3);
  await page.goto(`/hrd/lamaran?tab=INTERVIEW&posisi=${L.id}&ukuran=100`);
  await page.getByRole('row').filter({ hasText: K.Dm3.nama }).getByRole('button', { name: `Tindakan lain untuk ${K.Dm3.nama}` }).click();
  await page.getByText('Detail kandidat', { exact: true }).click();
  const link = page.getByRole('link', { name: 'Buka halaman sesi' });
  const href = await link.getAttribute('href');
  const b4 = await fotoKasus(page, 'D10', 'detail kandidat buka halaman sesi');
  cek(B, 'D10 Halaman sesi', 'dibuka lewat Detail kandidat', 'tautan "Buka halaman sesi" ke sesi kandidat', href, href === `/hrd/sessions/${await sesiDari(K.Dm3.id)}`, b4);
});
