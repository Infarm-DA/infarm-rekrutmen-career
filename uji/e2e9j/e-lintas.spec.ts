/**
 * Bagian E — Lintas tahap. Surat DITAHAN; kiriman ke kandidat sebisa mungkin
 * lewat WhatsApp (antrean) supaya jatah email 150/jam staging tidak habis oleh
 * putaran uji — penjaga jatah sendiri sudah teruji di bagian D.
 */
import { test, expect, aksiLamaran, buatLinkTes, isiProfil, kerjakanTes, sesiDari, tokenDari, type Hrd, type KandidatUji } from '../bantu/uji';
import { kosongkanJatahUji } from './_kasus';
import { execSync } from 'node:child_process';
import { bacaTabSatuLamaran } from '../bantu/db';
import { selangLamaran, sesiTesTeknisSaja, tulisDurasi, type BarisRiwayat } from '../../src/lib/durasi-tahap';
import { KOLOM_PAKEM } from '../../src/lib/kerangka-tabel';
import { cek, coba, kandidatBaru, prisma, siapkanLowongan, simpanData, type DataE2E, type LowonganE2E } from './_e2e';
import { fotoKasus } from './_bukti';
import { isiDanKirim, jawabTautan, kirimPrescreening } from './_kandidat';

const B = 'E. Lintas tahap';
let d: DataE2E;

const jamWib = (hari: number, jam: string) => {
  const t = new Date(Date.now() + hari * 86_400_000 + 7 * 3600_000).toISOString().slice(0, 10);
  return `${t}T${jam}`;
};
const tab = async (id: string) => (await bacaTabSatuLamaran(id))?.tab ?? 'tidak ada';

async function penilai(L: LowonganE2E) {
  return prisma.positionUser.findMany({ where: { positionId: L.id, ikutInterview: true, isActive: true }, select: { id: true, email: true } });
}

/** Tes teknis lewat layar kandidat (ponsel). */
async function kerjakanTesTeknis(browser: import('@playwright/test').Browser, link: string) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const page = await ctx.newPage();
  await page.goto(`/t/${tokenDari(link)}/tes-teknis`);
  await isiDanKirim(page);
  await expect(page.getByRole('heading', { name: 'Terkirim' })).toBeVisible({ timeout: 30_000 });
  await ctx.close();
}

/** Jadwal (Interview) → jadwal dimundurkan → Offering → diterima → Bergabung. */
async function interviewSampaiBergabung(admin: Hrd, L: LowonganE2E, k: KandidatUji, jejak: string[], label: string) {
  const pen = (await penilai(L)).map((u) => u.email.toLowerCase());
  let sid = await sesiDari(k.id).catch(() => null);
  if (!sid) {
    // Tanpa sesi (L4): jadwal lewat route lamaran — badan yang sama dengan jendela jadwal.
    const r = await coba(admin.api, `/api/hrd/lamaran/${k.id}`, {
      action: 'INTERVIEW_LANGSUNG', mulai: jamWib(3, '10:00'), menit: 60, jenis: 'ONLINE', lokasi: 'https://meet.google.com/e2e-lintas',
      kabar: 'WHATSAPP', userIds: (await penilai(L)).map((u) => u.id), tamu: [], sertakanForm: true, formValidForDays: 14,
    });
    jejak.push(`jadwal ${r.status}`);
    sid = await sesiDari(k.id);
  } else {
    const r = await coba(admin.api, `/api/hrd/sessions/${sid}`, {
      action: 'SCHEDULE_INTERVIEW', mulai: jamWib(3, '10:00'), menit: 60, jenis: 'ONLINE', lokasi: 'https://meet.google.com/e2e-lintas',
      tamu: pen, kabar: 'WHATSAPP', sertakanForm: true, formValidForDays: 14, kirim: true,
    });
    jejak.push(`jadwal ${r.status}`);
  }
  jejak.push(`→ ${await tab(k.id)} (terjadwal)`);
  // Jam interview dimundurkan langsung di staging (menunggu 3 hari tidak mungkin).
  await prisma.testSession.update({ where: { id: sid }, data: { interviewAt: new Date(Date.now() - 2 * 3600_000) } });
  const off = await coba(admin.api, `/api/hrd/sessions/${sid}`, { action: 'PINDAH_OFFERING' });
  jejak.push(`Offering ${off.status} → ${await tab(k.id)}`);
  const ofr = await coba(admin.api, `/api/hrd/sessions/${sid}`, { action: 'OFFER', status: 'ACCEPTED', posisi: 'Staff', gaji: 5_000_000 });
  const gab = await coba(admin.api, `/api/hrd/sessions/${sid}`, { action: 'ONBOARDING', status: 'JOINED', tanggalMasuk: jamWib(0, '00:00').slice(0, 10) });
  jejak.push(`diterima ${ofr.status}, bergabung ${gab.status} → ${await tab(k.id)}`);
  cek(B, 'E1 Satu kandidat penuh', `${label}: Interview → Offering → Bergabung`, 'tab Interview, Offering, lalu Bergabung', jejak.slice(-3), (await tab(k.id)) === 'BERGABUNG' && off.status === 200);
  return sid;
}

/** Riwayat & waktu per tahap: baris riwayat_tahap → selang (aturan halaman Kandidat). */
async function periksaRiwayat(k: KandidatUji, label: string, harusAda: string[]) {
  const rw = await prisma.riwayatTahap.findMany({ where: { applicationId: k.id }, orderBy: { terjadiPada: 'asc' }, select: { keadaan: true, tahapAsal: true, tahapTujuan: true, terjadiPada: true, jadwalPada: true } });
  const tujuan = [...new Set(rw.map((r) => r.tahapTujuan).filter(Boolean))] as string[];
  const kurang = harusAda.filter((t) => !tujuan.includes(t));
  const urut = rw.every((r, i) => i === 0 || r.terjadiPada >= rw[i - 1].terjadiPada);
  cek(B, 'E1 Riwayat & waktu', `${label}: riwayat tahap`, `tercatat berurutan, memuat ${harusAda.join(' → ')}`, { jumlah: rw.length, tujuan, kurang }, rw.length > 0 && kurang.length === 0 && urut);
  const a = await prisma.application.findUniqueOrThrow({ where: { id: k.id }, select: { testSession: { select: { alur: true, _count: { select: { attempts: true } } } } } });
  const opsi = { tesTeknisSaja: sesiTesTeknisSaja(a.testSession ? { alur: a.testSession.alur, jumlahTes: a.testSession._count.attempts } : null) };
  const h = selangLamaran(rw as BarisRiwayat[], new Date(), undefined, opsi);
  const ringkas = h.selang.map((s) => `${s.label}: ${tulisDurasi(s.jam, s.pihak)}`);
  cek(B, 'E1 Riwayat & waktu', `${label}: waktu per tahap`, 'selang per bagian terhitung, tidak ada yang terbalik', { selang: ringkas, terbalik: h.terbalik.length }, h.selang.length > 0 && h.terbalik.length === 0);
}

test.beforeEach(kosongkanJatahUji);

test('E1. Satu kandidat penuh per jenis lowongan: Inbox → Bergabung, riwayat & waktu per tahap', async ({ admin, anon, browser }) => {
  test.setTimeout(20 * 60_000);
  d = await siapkanLowongan(admin);
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });

  // ── L1: prescreening form (WhatsApp) + psikotes + tes teknis ──
  {
    const k = await kandidatBaru(admin, d.L1!, 'E1a');
    d.kandidat.E1a = k;
    const j = [`masuk → ${await tab(k.id)}`];
    await aksiLamaran(admin.api, k.id, { action: 'LOLOS_CV', positionId: d.L1!.id });
    j.push(`Lolos CV → ${await tab(k.id)}`);
    const w = await kirimPrescreening(admin, k, 'WHATSAPP');
    const kid = (w.json.wa as { kirimanId: string }).kirimanId;
    const t = await coba(admin.api, '/api/hrd/kiriman', { action: 'TAUTAN_WA', kirimanId: kid });
    await coba(admin.api, '/api/hrd/kiriman', { action: 'DIBUKA_WA', kirimanId: kid });
    await jawabTautan(browser, /https?:\/\/[^\s)>"]+\/s\/[^\s)>"]+/.exec(String(t.json.teks))![0]);
    j.push(`prescreening dijawab → ${await tab(k.id)}`);
    const p = await coba(admin.api, `/api/hrd/lamaran/${k.id}`, { action: 'PINDAH_PSIKOTES' });
    j.push(`Pindahkan ${p.status} → ${await tab(k.id)}`);
    const { link } = await buatLinkTes(admin, k);
    await kerjakanTes(anon, link!, { nama: k.nama, email: k.email });
    await kerjakanTesTeknis(browser, link!);
    j.push(`psikotes & tes teknis selesai → ${await tab(k.id)}`);
    const dec = await coba(admin.api, `/api/hrd/sessions/${await sesiDari(k.id)}`, { action: 'DECIDE', decision: 'INTERVIEW', note: 'Uji E2E lintas' });
    j.push(`Lolos ke Interview ${dec.status} → ${await tab(k.id)}`);
    cek(B, 'E1 Satu kandidat penuh', 'L1 (form + psikotes + teknis): Inbox → Interview', 'Inbox → Lolos CV → Psikotes & Tes teknis → Interview', j, j.join(' ').includes('BELUM_SCREENING') && j.join(' ').includes('LOLOS_CV') && j.join(' ').includes('PSIKOTES') && (await tab(k.id)) === 'INTERVIEW');
    await interviewSampaiBergabung(admin, d.L1!, k, j, 'L1');
    await periksaRiwayat(k, 'L1', ['LOLOS_CV', 'PSIKOTES', 'INTERVIEW', 'OFFERING', 'BERGABUNG']);
  }

  // ── L2: prescreening template WA + psikotes ──
  {
    const k = await kandidatBaru(admin, d.L2!, 'E1b');
    d.kandidat.E1b = k;
    const j = [`masuk → ${await tab(k.id)}`];
    await aksiLamaran(admin.api, k.id, { action: 'LOLOS_CV', positionId: d.L2!.id });
    j.push(`Lolos CV → ${await tab(k.id)}`);
    const { TEMPLATE } = await import('../f1f2/bantu');
    const r = await coba(admin.api, '/api/hrd/kiriman', { action: 'KIRIM', jenis: 'PRESCREENING_WA', lamaranId: k.id, saluran: 'WHATSAPP', isi: TEMPLATE('E') });
    await coba(admin.api, '/api/hrd/kiriman', { action: 'DIBUKA_WA', kirimanId: (r.json.wa as { kirimanId: string }).kirimanId });
    const p = await coba(admin.api, `/api/hrd/lamaran/${k.id}`, { action: 'PINDAH_PSIKOTES' });
    j.push(`WA dibuka, Pindahkan ${p.status} → ${await tab(k.id)}`);
    const { link } = await buatLinkTes(admin, k);
    await kerjakanTes(anon, link!, { nama: k.nama, email: k.email });
    const dec = await coba(admin.api, `/api/hrd/sessions/${await sesiDari(k.id)}`, { action: 'DECIDE', decision: 'INTERVIEW', note: 'Uji E2E lintas' });
    j.push(`psikotes selesai, Lolos ${dec.status} → ${await tab(k.id)}`);
    cek(B, 'E1 Satu kandidat penuh', 'L2 (WA + psikotes): Inbox → Interview', 'Inbox → Lolos CV → Psikotes → Interview (tanpa tes teknis)', j, (await tab(k.id)) === 'INTERVIEW' && j.join(' ').includes('PSIKOTES'));
    await interviewSampaiBergabung(admin, d.L2!, k, j, 'L2');
    await periksaRiwayat(k, 'L2', ['LOLOS_CV', 'PSIKOTES', 'INTERVIEW', 'OFFERING', 'BERGABUNG']);
  }

  // ── L3: tanpa prescreening, tes teknis saja ──
  {
    const k = await kandidatBaru(admin, d.L3!, 'E1c');
    d.kandidat.E1c = k;
    const j = [`masuk → ${await tab(k.id)}`];
    await aksiLamaran(admin.api, k.id, { action: 'LOLOS_CV', positionId: d.L3!.id });
    j.push(`Lolos CV → ${await tab(k.id)} (Lolos CV dilewati)`);
    const { link } = await buatLinkTes(admin, k);
    // Tes teknis baru terbuka sesudah formulir data diri diisi (aturan /t).
    await isiProfil(anon, link!, k.nama, k.email);
    await kerjakanTesTeknis(browser, link!);
    const dec = await coba(admin.api, `/api/hrd/sessions/${await sesiDari(k.id)}`, { action: 'DECIDE', decision: 'INTERVIEW', note: 'Uji E2E lintas' });
    j.push(`tes teknis selesai, Lolos ${dec.status} → ${await tab(k.id)}`);
    cek(B, 'E1 Satu kandidat penuh', 'L3 (tes teknis saja): Inbox → Interview', 'Lolos CV dilewati: Inbox → Psikotes & Tes teknis → Interview', j, j[1].includes('PSIKOTES') && (await tab(k.id)) === 'INTERVIEW');
    await interviewSampaiBergabung(admin, d.L3!, k, j, 'L3');
    await periksaRiwayat(k, 'L3', ['PSIKOTES', 'INTERVIEW', 'OFFERING', 'BERGABUNG']);
  }

  // ── L4: tanpa tes ──
  {
    const k = await kandidatBaru(admin, d.L4!, 'E1d');
    d.kandidat.E1d = k;
    const j = [`masuk → ${await tab(k.id)}`];
    await aksiLamaran(admin.api, k.id, { action: 'LOLOS_CV', positionId: d.L4!.id });
    j.push(`Lolos CV → ${await tab(k.id)} (langsung Interview)`);
    cek(B, 'E1 Satu kandidat penuh', 'L4 (tanpa tes): Inbox → Interview', 'Lolos CV langsung ke Interview', j, (await tab(k.id)) === 'INTERVIEW');
    await interviewSampaiBergabung(admin, d.L4!, k, j, 'L4');
    await periksaRiwayat(k, 'L4', ['INTERVIEW', 'OFFERING', 'BERGABUNG']);
  }
  simpanData(d);

  // Bukti: halaman Kandidat (waktu per tahap) memuat kandidat-kandidat ini.
  await page.goto('/hrd');
  const b = await fotoKasus(page, 'E1', 'halaman kandidat waktu per tahap');
  cek(B, 'E1 Riwayat & waktu', 'halaman Kandidat', 'halaman terbuka tanpa galat', (await page.title()) || 'terbuka', !(await page.locator('body').innerText()).includes('Application error'), b);
});

test('E2. Dua HRD bersamaan: peringatan di pop-up, satu berhasil satu ditolak', async ({ admin, hrd1, hrd2 }) => {
  d = await siapkanLowongan(admin);
  const k = await kandidatBaru(admin, d.L4!, 'E2');
  d.kandidat.E2 = k;
  simpanData(d);
  await aksiLamaran(admin.api, k.id, { action: 'LOLOS_CV', positionId: d.L4!.id });
  const jd = await coba(admin.api, `/api/hrd/lamaran/${k.id}`, {
    action: 'INTERVIEW_LANGSUNG', mulai: jamWib(3, '10:00'), menit: 60, jenis: 'ONLINE', lokasi: 'https://meet.google.com/e2e-dua',
    kabar: 'WHATSAPP', userIds: (await penilai(d.L4!)).map((u) => u.id), tamu: [], sertakanForm: true, formValidForDays: 14,
  });
  expect(jd.status, `jadwal: ${String(jd.json.message ?? '')}`).toBe(200);
  const sid = await sesiDari(k.id);
  await prisma.testSession.update({ where: { id: sid }, data: { interviewAt: new Date(Date.now() - 2 * 3600_000) } });

  // HRD 1 membuka Tinjau hasil; HRD 2 membuka jendela yang sama → peringatan.
  await coba(hrd1.api, '/api/hrd/jendela-dibuka', { aksi: 'BUKA', lamaranIds: [k.id], jendela: 'TINJAU_HASIL' });
  const page = hrd2.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/hrd/lamaran?tab=INTERVIEW&posisi=${d.L4!.id}&ukuran=100`);
  await page.getByRole('row').filter({ hasText: k.nama }).getByRole('button', { name: 'Tinjau hasil' }).click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toContainText('sedang dibuka', { timeout: 30_000 });
  const b1 = await fotoKasus(page, 'E2', 'peringatan dua hrd');
  const teks = await dlg.innerText();
  cek(B, 'E2 Dua HRD', 'HRD 2 membuka Tinjau hasil yang sedang dibuka HRD 1', 'kotak amber "Kandidat ini sedang dibuka …"', /sedang dibuka[^.]*\./.exec(teks)?.[0] ?? teks.slice(0, 80), /Kandidat ini sedang dibuka/.test(teks), b1);
  await page.keyboard.press('Escape');

  // Keduanya menekan "Pindahkan ke Offering" bersamaan.
  const [r1, r2] = await Promise.all([
    coba(hrd1.api, `/api/hrd/sessions/${sid}`, { action: 'PINDAH_OFFERING' }),
    coba(hrd2.api, `/api/hrd/sessions/${sid}`, { action: 'PINDAH_OFFERING' }),
  ]);
  const kode = [r1.status, r2.status].sort();
  const riwayat = await prisma.riwayatTahap.count({ where: { applicationId: k.id, tahapTujuan: 'OFFERING', tahapAsal: 'INTERVIEW' } });
  const ditolak = [r1, r2].find((x) => x.status !== 200);
  cek(B, 'E2 Dua HRD', 'Pindahkan ke Offering bersamaan', 'satu 200, satu 409 "Kandidat ini sudah dipindahkan oleh {nama} pukul {jam}"; riwayat tercatat sekali', { kode, pesan: ditolak?.json.message, riwayat }, kode[0] === 200 && kode[1] === 409 && /Kandidat ini sudah dipindahkan oleh .+ pukul \d\d\.\d\d/.test(String(ditolak?.json.message)) && riwayat === 1);
  for (const [nama, badan] of [
    ['Cadangkan', { action: 'CADANGAN', dariTab: 'INTERVIEW', alasan: 'Uji dua HRD' }],
    ['Mengundurkan diri', { action: 'MUNDUR', dariTab: 'INTERVIEW', alasanKode: 'LAINNYA', alasan: 'Uji dua HRD' }],
    ['Tidak lolos', { action: 'ABAIKAN', dariTab: 'INTERVIEW', kabar: 'TIDAK', alasanKode: 'TEKNIS_BELUM_SESUAI', positionId: k.positionId }],
  ] as const) {
    const t = await coba(hrd2.api, `/api/hrd/lamaran/${k.id}`, badan);
    cek(B, 'E2 Dua HRD', `${nama} sesudah HRD lain memindahkan`, '409 menyebut siapa & kapan; kandidat tetap di Offering', { status: t.status, pesan: t.json.message }, t.status === 409 && /sudah dipindahkan oleh .+ pukul/.test(String(t.json.message)));
  }
  const hadir = await coba(hrd2.api, `/api/hrd/sessions/${sid}`, { action: 'TANDAI_TIDAK_HADIR' });
  cek(B, 'E2 Dua HRD', 'Tandai tidak hadir sesudah HRD lain memindahkan', '409 menyebut siapa & kapan', { status: hadir.status, pesan: hadir.json.message }, hadir.status === 409 && /sudah dipindahkan oleh/.test(String(hadir.json.message)));
  const tabAkhir = (await bacaTabSatuLamaran(k.id))?.tab;
  cek(B, 'E2 Dua HRD', 'tab sesudah semua percobaan', 'tetap Offering', tabAkhir, tabAkhir === 'OFFERING');
  await coba(hrd1.api, '/api/hrd/jendela-dibuka', { aksi: 'TUTUP', lamaranIds: [k.id], jendela: 'TINJAU_HASIL' });
});

test('E3. Tabel pakem: garis kolom tidak bergeser antar tab', async ({ admin }) => {
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  const tabs = ['BELUM_SCREENING', 'LOLOS_CV', 'PSIKOTES', 'INTERVIEW', 'OFFERING', 'BERGABUNG', 'CADANGAN', 'TIDAK_LOLOS'];
  const garis: Record<string, number[]> = {};
  for (const t of tabs) {
    await page.goto(`/hrd/lamaran?tab=${t}`);
    const kepala = page.locator('table thead th');
    await expect(kepala.first()).toBeVisible({ timeout: 30_000 });
    garis[t] = await kepala.evaluateAll((el) => el.map((e) => Math.round(e.getBoundingClientRect().left)));
    await fotoKasus(page, 'E3', `tabel ${t.toLowerCase().replace(/_/g, '-')}`);
  }
  const acuan = JSON.stringify(garis.BELUM_SCREENING);
  const geser = tabs.filter((t) => JSON.stringify(garis[t]) !== acuan);
  cek(B, 'E3 Tabel pakem', `${tabs.length} tab, 1440×900`, `${KOLOM_PAKEM.length} kolom; posisi kiri tiap kolom sama di semua tab`, { kolom: garis.BELUM_SCREENING.length, geser }, garis.BELUM_SCREENING.length === KOLOM_PAKEM.length && geser.length === 0, `uji/hasil/e2e/${process.env.E2E_CABANG ?? 'interview'}/E-lintas/`);
});

test('E4. cek:konsistensi ke staging BERES', async () => {
  test.setTimeout(15 * 60_000);
  // Data uji: template WA L2 memakai {{sow}} (contoh awal), jadi lowongannya diberi
  // tautan SoW — tanpa itu cek:konsistensi §5 benar menandainya (putaran pertama E4).
  await prisma.position.updateMany({ where: { OR: [{ name: { contains: 'UJI-E2E — L2' } }, { name: { contains: 'UJI-M2A — WA' } }], sowUrl: null }, data: { sowUrl: 'https://docs.google.com/document/d/uji-e2e-sow' } });
  let keluaran = '';
  let ok = false;
  try {
    keluaran = execSync('npx tsx uji/m1/konsistensi-staging.ts', { encoding: 'utf8', env: { ...process.env, KONSISTENSI_ULANG_SAMBUNGAN: '1' }, timeout: 14 * 60_000 });
    ok = true;
  } catch (e) {
    keluaran = String((e as { stdout?: string }).stdout ?? e);
  }
  const akhir = keluaran.trim().split('\n').slice(-6).join(' | ');
  cek(B, 'E4 cek:konsistensi', 'ke staging', 'BERES (tanpa temuan)', akhir, ok && /BERES/i.test(keluaran));
});
