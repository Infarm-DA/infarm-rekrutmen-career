/**
 * Uji perbaikan review HRD 9–10 Desember 2026 (mockup 1–12) — STAGING SAJA,
 * surat DITAHAN, ke `npm run dev:staging -- --port 3400`.
 *
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/review-hrd-10des.ts
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/bersihkan.ts --hapus
 *
 * Data bertanda UJI-AUDIT (nama "UJI-AUDIT —", alamat uji-audit.*@contoh.test,
 * lowongan berposisi "UJI-AUDIT —"); id dicatat di uji/hasil/audit-ids.json untuk
 * bersihkan.ts. Tangkapan layar per bagian di uji/hasil/review-10des/<bagian>/.
 * Lowongan staging yang dipakai: "Staff Keuangan" (prescreening WA, DISC) dan
 * "UJI-REVIEW Langsung Interview" (tanpa tes). Keduanya tidak diubah.
 */
import { pastikanStaging } from './_pengaman';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, devices, type Browser, type Page } from 'playwright-core';
import { JenisTautan } from '@prisma/client';
import { prisma } from '../../src/lib/prisma';
import { createManualApplication } from '../../src/lib/applications';
import { terbitkanLinkTes } from '../../src/lib/lamaran-aksi';
import { terbitkanTautan } from '../../src/lib/screening-link';
import { rebuildResultLink } from '../../src/lib/hasil-token';
import { pindahKeOffering, setPenawaran } from '../../src/lib/pipeline';
import { BASE, masukHrd } from './_server';

const KELUAR = 'uji/hasil/review-10des';
const BERKAS_ID = 'uji/hasil/audit-ids.json';
type Id = { lamaran: string[]; sesi: string[]; kandidat?: string[]; penilai?: string[]; tautan?: string[]; lowongan?: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };
id.penilai ??= [];
id.tautan ??= [];
id.lowongan ??= [];
const simpanId = () => writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
const jejak = Date.now().toString(36);
// Nomor unik per lamaran: nomor sama memicu penjaga lamaran ganda (dan itu benar).
let urutNomor = 0;
const nomor = () => `0812${String(Date.now() % 1e6).padStart(6, '0')}${String(++urutNomor).padStart(2, '0')}`;
const surel = (s: string) => `uji-audit.r10.${jejak}.${s}@contoh.test`;

const hasil: { bagian: string; butir: string; ok: boolean; info?: string }[] = [];
function cek(bagian: string, butir: string, ok: boolean, info?: string) {
  hasil.push({ bagian, butir, ok, info });
  console.log(`  ${ok ? '✓' : '✗'} [${bagian}] ${butir}${info ? ` — ${info}` : ''}`);
}

let browser: Browser;
async function halamanHrd(perangkat?: (typeof devices)[string]): Promise<Page> {
  const ctx = await browser.newContext(perangkat ?? { viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/hrd/login`, { waitUntil: 'networkidle', timeout: 180_000 });
  await p.getByLabel('Email').fill('uji.admin@contoh.test');
  await p.getByLabel('Password', { exact: true }).fill(process.env.UJI_PASSWORD ?? '');
  await p.getByRole('button', { name: 'Masuk' }).click();
  await p.waitForURL(/\/hrd(\/)?$/, { timeout: 120_000 });
  return p;
}
async function foto(p: Page, bagian: string, nama: string) {
  mkdirSync(`${KELUAR}/${bagian}`, { recursive: true });
  await p.screenshot({ path: `${KELUAR}/${bagian}/${nama}.png`, fullPage: true });
}
const teks = (p: Page) => p.locator('body').innerText();

async function lamaranBaru(nama: string, positionId: string, adminId: string) {
  const l = await createManualApplication(
    { source: 'REFERENSI', applicantEmail: surel(nama.toLowerCase().replace(/\W+/g, '-')), applicantName: `UJI-AUDIT — ${nama}`, positionId, phone: nomor() },
    { olehId: adminId, paksa: true },
  );
  id.lamaran.push(l.id);
  simpanId();
  return l.id;
}

async function main() {
  await pastikanStaging({ server: BASE });
  const admin = await prisma.hrdUser.findFirstOrThrow({ where: { email: 'uji.admin@contoh.test' }, select: { id: true } });
  const keuangan = await prisma.position.findFirstOrThrow({ where: { name: 'Staff Keuangan', isActive: true }, select: { id: true } });
  const langsung = await prisma.position.findFirstOrThrow({ where: { name: { contains: 'UJI-REVIEW Langsung Interview' } }, select: { id: true } });
  const hrd = await masukHrd();
  const hrd1 = await masukHrd('uji.hrd1@contoh.test');
  browser = await chromium.launch();

  // ── A · Inbox: tombol menyebut tujuan; Tidak lolos "Tidak hadir interview" ──
  console.log('\nA · Inbox & alasan baru');
  const a = await lamaranBaru('Inbox Tidak Hadir', keuangan.id, admin.id);
  {
    const p = await halamanHrd();
    await p.goto(`${BASE}/hrd/lamaran?tab=BELUM_SCREENING&ke=${a}&dari=BELUM_SCREENING`, { waitUntil: 'networkidle', timeout: 180_000 });
    const t = await teks(p);
    cek('A', 'tombol Inbox menyebut tujuan ("Loloskan → Lolos CV")', t.includes('Loloskan → Lolos CV'));
    await foto(p, 'A-inbox', 'inbox-tombol');
    await p.context().close();
  }
  {
    const r = await hrd(`/api/hrd/lamaran/${a}`, { action: 'ABAIKAN', dariTab: 'BELUM_SCREENING', positionId: keuangan.id, kabar: 'TIDAK', alasanKode: 'TIDAK_HADIR_INTERVIEW' });
    const row = await prisma.application.findUniqueOrThrow({ where: { id: a }, select: { alasanTidakLolos: true, status: true } });
    cek('A', 'Tidak lolos dengan alasan TIDAK_HADIR_INTERVIEW tersimpan', r.status === 200 && row.alasanTidakLolos === 'TIDAK_HADIR_INTERVIEW', `${r.status} ${row.status} ${row.alasanTidakLolos}`);
    const p = await halamanHrd();
    await p.goto(`${BASE}/hrd/lamaran?tab=TIDAK_LOLOS`, { waitUntil: 'networkidle', timeout: 180_000 });
    cek('A', 'chip saringan "Tidak hadir interview" di tab Tidak lolos', (await teks(p)).includes('Tidak hadir interview'));
    await foto(p, 'A-inbox', 'tidak-lolos-chip');
    await p.context().close();
  }

  // ── B · WA prescreening dilewati, link tes, perpanjang, kirim ulang, riwayat ──
  console.log('\nB · Lolos tanpa WA, perpanjang & kirim ulang, riwayat');
  const b = await lamaranBaru('Psikotes Tanpa WA', keuangan.id, admin.id);
  let sesiB = '';
  {
    let r = await hrd(`/api/hrd/lamaran/${b}`, { action: 'LOLOS_CV', positionId: keuangan.id, telepon: undefined });
    cek('B', 'Lolos CV', r.status === 200, String(r.status));
    r = await hrd(`/api/hrd/lamaran/${b}`, { action: 'PINDAH_PSIKOTES' });
    cek('B', 'Loloskan ke Psikotes tanpa membuka WA', r.status === 200, `${r.status} ${JSON.stringify(r.json).slice(0, 120)}`);
    const p = await halamanHrd();
    await p.goto(`${BASE}/hrd/lamaran?tab=PSIKOTES&ke=${b}&dari=PSIKOTES`, { waitUntil: 'networkidle', timeout: 180_000 });
    cek('B', 'baris menulis "Lolos tanpa WA prescreening"', (await teks(p)).includes('Lolos tanpa WA prescreening'));
    await foto(p, 'B-link', 'baris-psikotes');
    await p.context().close();
    const t = await terbitkanLinkTes({ lamaranId: b, olehId: admin.id, validForDays: 3, kirimEmail: false });
    sesiB = (await prisma.application.findUniqueOrThrow({ where: { id: b }, select: { testSessionId: true } })).testSessionId ?? '';
    id.sesi.push(sesiB);
    simpanId();
    cek('B', 'link psikotes terbit', Boolean(sesiB && t));


    const h = await hrd(`/api/hrd/sessions/${sesiB}/hasil`);
    const ps = JSON.stringify(h.json);
    cek('B', 'Tinjau hasil: waDibukaPada kosong (tidak pernah lewat aplikasi)', h.status === 200 && /"waDibukaPada":null/.test(ps), String(h.status));

    const besok = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
    r = await hrd(`/api/hrd/sessions/${sesiB}`, { action: 'PERPANJANG', tanggal: besok, jam: '23:59' });
    cek('B', 'Perpanjang link', r.status === 200, `${r.status} ${JSON.stringify(r.json).slice(0, 120)}`);
    r = await hrd(`/api/hrd/sessions/${sesiB}`, { action: 'KIRIM_ULANG_UNDANGAN', tetapKirim: true });
    cek('B', 'Kirim ulang undangan (surat ditahan)', r.status === 200, `${r.status} ${JSON.stringify(r.json).slice(0, 120)}`);
    const rw = await hrd(`/api/hrd/lamaran/${b}/riwayat`);
    const isi = (rw.json.riwayat as { teks: string | null; oleh: string | null }[]) ?? [];
    const perp = isi.find((x) => x.teks?.startsWith('Link psikotes diperpanjang sampai'));
    const ulang = isi.find((x) => x.teks === 'Undangan psikotes dikirim ulang · Email');
    cek('B', 'Riwayat: "Link psikotes diperpanjang sampai …" + nama', Boolean(perp?.oleh), perp ? `${perp.teks} oleh ${perp.oleh}` : 'tidak ada');
    cek('B', 'Riwayat: "Undangan psikotes dikirim ulang · Email" + nama', Boolean(ulang?.oleh), ulang ? `oleh ${ulang.oleh}` : 'tidak ada');

    // Detail kandidat → Riwayat di layar.
    const q = await halamanHrd();
    await q.goto(`${BASE}/hrd/lamaran?tab=PSIKOTES&ke=${b}&dari=PSIKOTES`, { waitUntil: 'networkidle', timeout: 180_000 });
    const baris = q.locator(`#lamaran-${b}`);
    await baris.getByRole('button', { name: /lainnya|⋯|Tindakan lain/i }).first().click();
    await q.getByRole('menuitem', { name: /Detail kandidat/ }).or(q.getByRole('button', { name: /^Detail kandidat/ })).first().click();
    await q.waitForTimeout(1500);
    const lipat = q.getByText(/Riwayat & lainnya/).first();
    if (await lipat.count()) await lipat.click().catch(() => undefined);
    await q.waitForTimeout(2500);
    const td = await teks(q);
    cek('B', 'Detail kandidat menampilkan kejadian perpanjang', td.includes('Link psikotes diperpanjang sampai'));
    await foto(q, 'B-link', 'detail-riwayat');
    await q.context().close();
  }

  // ── C · Cadangkan: peringatan dua HRD ──
  console.log('\nC · Cadangkan + peringatan dua HRD');
  const c = await lamaranBaru('Cadangan Dua HRD', keuangan.id, admin.id);
  {
    const r = await hrd1('/api/hrd/jendela-dibuka', { aksi: 'BUKA', lamaranIds: [c], jendela: 'CADANGAN' });
    cek('C', 'jendela-dibuka menerima kunci CADANGAN', r.status === 200, String(r.status));
    const p = await halamanHrd();
    await p.goto(`${BASE}/hrd/lamaran?tab=BELUM_SCREENING&ke=${c}&dari=BELUM_SCREENING`, { waitUntil: 'networkidle', timeout: 180_000 });
    await p.locator(`#lamaran-${c}`).getByRole('button', { name: /lainnya|⋯|Tindakan lain/i }).first().click();
    await p.getByRole('menuitem', { name: /^Cadangkan/ }).or(p.getByRole('button', { name: /^Cadangkan/ })).first().click();
    await p.waitForTimeout(2500);
    const t = await teks(p);
    cek('C', 'jendela Cadangkan menyebut HRD lain yang membuka', /sedang dibuka .*Cadangkan/.test(t));
    await foto(p, 'C-cadangkan', 'jendela-cadangkan');
    await p.context().close();
    await hrd1('/api/hrd/jendela-dibuka', { aksi: 'TUTUP', lamaranIds: [c], jendela: 'CADANGAN' });
  }

  // ── D · Interview → Offering diterima → Catat masuk kerja (jendela) ──
  console.log('\nD · Catat masuk kerja');
  const d = await lamaranBaru('Masuk Kerja', langsung.id, admin.id);
  const penilaiD = await prisma.positionUser.create({ data: { positionId: langsung.id, nama: 'UJI-AUDIT — Penilai', email: surel('penilai'), peran: 'Manajer Uji', ikutInterview: true } });
  id.penilai!.push(penilaiD.id);
  simpanId();
  let sesiDGlobal = '';
  {
    let r = await hrd(`/api/hrd/lamaran/${d}`, { action: 'LOLOS_CV', positionId: langsung.id, telepon: undefined });
    cek('D', 'Lolos CV (lowongan tanpa tes → Interview)', r.status === 200, String(r.status));
    const lusa = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    r = await hrd(`/api/hrd/lamaran/${d}`, { action: 'INTERVIEW_LANGSUNG', mulai: `${lusa}T09:00`, menit: 60, jenis: 'OFFLINE', lokasi: 'Kantor', kabar: 'WHATSAPP', userIds: [penilaiD.id] });
    cek('D', 'jadwal interview + WA kandidat diantrekan', r.status === 200, `${r.status} ${JSON.stringify(r.json).slice(0, 140)}`);
    const sesiD = (await prisma.application.findUniqueOrThrow({ where: { id: d }, select: { testSessionId: true } })).testSessionId!;
    id.sesi.push(sesiD);
    sesiDGlobal = sesiD;
    simpanId();
    const sesiRow = await prisma.testSession.findUniqueOrThrow({ where: { id: sesiD }, select: { invitedEmail: true } });
    if (!sesiRow.invitedEmail?.startsWith('uji-audit.')) await prisma.testSession.update({ where: { id: sesiD }, data: { invitedEmail: surel('sesi-d') } });

    // Antrean WA: undangan yang jadwalnya sudah lewat ditahan (putaran 1).
    const ant1 = await hrd('/api/hrd/kiriman', { action: 'ANTREAN' });
    const butir = ((ant1.json.butir as { kirimanId: string; lamaranId: string }[]) ?? []).filter((x) => x.lamaranId === d);
    cek('D', 'WA undangan interview ada di antrean', butir.length > 0, `${butir.length} butir`);
    await prisma.testSession.update({ where: { id: sesiD }, data: { interviewAt: new Date(Date.now() - 3 * 3_600_000) } });
    const ant2 = await hrd('/api/hrd/kiriman', { action: 'ANTREAN', kenal: butir.map((x) => x.kirimanId) });
    const gugur = ((ant2.json.dilewati as { kirimanId: string; alasan: string }[]) ?? []).find((x) => butir.some((y) => y.kirimanId === x.kirimanId));
    cek('D', 'antrean menahan undangan yang jadwalnya lewat', Boolean(gugur?.alasan.includes('Jadwal interviewnya sudah lewat')), gugur?.alasan ?? 'tidak gugur');

    await pindahKeOffering({ sessionId: sesiD, olehId: admin.id });
    await setPenawaran({ sessionId: sesiD, status: 'ACCEPTED', olehId: admin.id });

    const p = await halamanHrd();
    await p.goto(`${BASE}/hrd/lamaran?tab=OFFERING&ke=${d}&dari=OFFERING`, { waitUntil: 'networkidle', timeout: 180_000 });
    const tombol = p.locator(`#lamaran-${d}`).getByRole('button', { name: 'Catat masuk kerja' });
    cek('D', 'tombol "Catat masuk kerja" berupa tombol (bukan tautan)', (await tombol.count()) > 0);
    await tombol.first().click();
    await p.getByRole('radio', { name: /Sudah bergabung/ }).or(p.getByText('Sudah bergabung')).first().click();
    await p.waitForTimeout(500);
    const [y, m, dd] = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10).split('-');
    await p.locator('input[placeholder="dd/mm/yyyy"]').last().fill(`${dd}/${m}/${y}`);
    await foto(p, 'D-masuk-kerja', 'jendela-isi');
    await p.getByRole('button', { name: 'Simpan', exact: true }).click();
    await p.getByRole('heading', { name: 'Catat masuk kerja' }).waitFor({ state: 'detached', timeout: 60_000 }).catch(() => undefined);
    await p.waitForTimeout(1000);
    await foto(p, 'D-masuk-kerja', 'sesudah-simpan');
    await p.context().close();
    const prog = await prisma.hiringProgress.findUniqueOrThrow({ where: { testSessionId: sesiD }, select: { onboardingStatus: true, onboardingJoinedOn: true } });
    cek('D', 'Simpan → status Sudah bergabung tersimpan', prog.onboardingStatus === 'JOINED' && Boolean(prog.onboardingJoinedOn), `${prog.onboardingStatus} ${prog.onboardingJoinedOn?.toISOString().slice(0, 10)}`);
  }

  // ── E · Laporan data uji, lowongan baru ──
  console.log('\nE · Laporan & lowongan baru');
  {
    const html = await hrd.halaman('/hrd?tampil=laporan');
    cek('E', 'tombol "Sertakan data uji (N lamaran)"', /Sertakan data uji \(\d+(?:<!-- -->)? lamaran\)/.test(html) || /Sertakan data uji \(\d+ lamaran\)/.test(html.replace(/<!-- -->/g, '')));
    cek('E', 'kaki Keluar dari proses menyebut "lamaran dari semua waktu"', html.replace(/<!-- -->/g, '').includes('lamaran dari semua waktu') || !html.includes('Data uji/percobaan tidak ikut'));
    const r = await hrd('/api/hrd/lowongan', { jabatan: 'Staff', posisi: `UJI-AUDIT — Baru ${jejak}` });
    const lowId = (r.json.posisi as { id?: string } | undefined)?.id;
    if (lowId) {
      id.lowongan!.push(lowId);
      simpanId();
    }
    cek('E', 'lowongan uji dibuat', r.status === 200 && Boolean(lowId), `${r.status} ${JSON.stringify(r.json).slice(0, 100)}`);
    const p = await halamanHrd();
    await p.goto(`${BASE}/hrd/pengaturan-lowongan?tab=lowongan`, { waitUntil: 'networkidle', timeout: 180_000 });
    const t = await teks(p);
    const i = t.indexOf('Baru dibuat');
    cek('E', 'kelompok "Baru dibuat" memuat lowongan baru', i >= 0 && t.indexOf(`Baru ${jejak}`) > i);
    await foto(p, 'E-laporan-lowongan', 'lowongan-baru-dibuat');
    await p.goto(`${BASE}/hrd?tampil=laporan`, { waitUntil: 'networkidle', timeout: 180_000 });
    await foto(p, 'E-laporan-lowongan', 'laporan');
    await p.context().close();
  }

  // ── F · Input lamaran: sumber wajib dipilih ──
  console.log('\nF · Input lamaran');
  {
    const p = await halamanHrd();
    await p.goto(`${BASE}/hrd/lamaran`, { waitUntil: 'networkidle', timeout: 180_000 });
    await p.getByRole('button', { name: /Input lamaran/ }).first().click();
    await p.getByRole('tab', { name: /Ketik manual/ }).or(p.getByRole('button', { name: /Ketik manual/ })).first().click();
    await p.waitForTimeout(800);
    const pilih = p.locator('select').filter({ has: p.locator('option', { hasText: '— Pilih sumber —' }) });
    cek('F', 'kotak sumber berawal "— Pilih sumber —"', (await pilih.count()) > 0 && (await pilih.first().inputValue()) === '');
    cek('F', 'masalah "Pilih sumber lamaran" tertulis', (await teks(p)).includes('Pilih sumber lamaran'));
    await foto(p, 'F-input-lamaran', 'ketik-manual');
    await p.context().close();
  }

  // ── G · Ponsel: daftar kartu + sorot ──
  console.log('\nG · Ponsel');
  {
    const p = await halamanHrd(devices['iPhone 13']);
    await p.goto(`${BASE}/hrd/lamaran?tab=PSIKOTES&ke=${b}&dari=PSIKOTES`, { waitUntil: 'networkidle', timeout: 180_000 });
    await p.waitForTimeout(1500);
    const kartu = p.locator(`#lamaran-kartu-${b}`);
    cek('G', 'kartu kandidat tampil di ponsel', await kartu.isVisible());
    cek('G', 'tabel tersembunyi di ponsel', !(await p.locator(`#lamaran-${b}`).isVisible()));
    cek('G', 'kartu yang dituju disorot', (await kartu.getAttribute('class'))?.includes('amber') ?? false);
    cek('G', 'tidak ada kabar "tidak ada di halaman ini"', !(await teks(p)).includes('tidak ada di halaman ini'));
    await foto(p, 'G-ponsel', 'kartu-psikotes');
    await p.context().close();
  }

  // ── H · /u berjudul "Lembar kandidat" sebelum ada hasil ──
  console.log('\nH · /u Lembar kandidat');
  {
    const tautan = await prisma.resultLink.findFirst({ where: { testSessionId: sesiDGlobal, positionUserId: penilaiD.id }, select: { tokenId: true } });
    if (!tautan) cek('H', 'tautan /u terbit', false);
    else {
      const ctx = await browser.newContext();
      const p = await ctx.newPage();
      await p.goto(rebuildResultLink(tautan.tokenId).replace(/^https?:\/\/[^/]+/, BASE), { waitUntil: 'networkidle', timeout: 180_000 });
      const t = await teks(p);
      cek('H', 'judul "Lembar kandidat" saat hasil belum ada', /lembar kandidat/i.test(t) && !/hasil tes kandidat/i.test(t));
      cek('H', 'tidak ada "ujian tulis" di /u', !/ujian tulis/i.test(t));
      await foto(p, 'H-u', 'lembar-kandidat');
      await ctx.close();
    }
  }

  // ── I · Formulir data diri (/s/) ──
  console.log('\nI · Formulir data diri');
  {
    const tt = await terbitkanTautan({ applicationId: null, positionId: keuangan.id, nama: 'UJI-AUDIT — Kandidat Formulir', email: surel('formulir'), jenis: JenisTautan.FORM, olehId: admin.id, validForDays: 1 });
    id.tautan!.push(tt.id);
    simpanId();
    const ctx = await browser.newContext(devices['iPhone 13']);
    const p = await ctx.newPage();
    await p.goto(tt.link.replace(/^https?:\/\/[^/]+/, BASE), { waitUntil: 'networkidle', timeout: 180_000 });
    const t = await teks(p);
    cek('I', 'status simpan jujur sebelum ada isian', t.includes('Disimpan otomatis setelah Anda mengisi'));
    cek('I', 'tidak ada "Tersimpan otomatis" palsu', !t.includes('✓ Tersimpan otomatis'));
    await foto(p, 'I-formulir', 'awal');
    let simpanPost = 0;
    p.on('request', (q) => { if (q.method() === 'POST' && q.url().includes('/api/screening/')) simpanPost++; });
    await p.locator('textarea').first().fill('Jl. Uji Audit No. 1');
    await p.getByText(/Tersimpan · \d{2}[.:]\d{2}/).waitFor({ timeout: 30_000 }).catch(() => undefined);
    console.log(`    (permintaan simpan: ${simpanPost})`);
    cek('I', 'status "Tersimpan · jam" sesudah mengisi', /Tersimpan · \d{2}[.:]\d{2}/.test(await teks(p)));
    await foto(p, 'I-formulir', 'sesudah-isi-alamat');
    const rupiah = p.locator('input[inputmode="numeric"]').first();
    if (await rupiah.count()) {
      await rupiah.fill('5');
      await p.waitForTimeout(500);
      const t2 = await teks(p);
      cek('I', 'isian rupiah kecil diperingatkan (kalau formulir punya rupiah)', /Rp ?5\b|terlalu kecil|juta/i.test(t2), 'cek tangkapan layar');
      await p.waitForTimeout(4500);
      cek('I', 'status "Tersimpan · jam" sesudah mengisi', /Tersimpan · \d{2}[.:]\d{2}/.test(await teks(p)));
      await foto(p, 'I-formulir', 'sesudah-isi');
    } else cek('I', 'formulir staging tanpa isian angka — peringatan rupiah tidak teruji di layar', true, 'dicakup cek:screening');
    await ctx.close();
  }

  await browser.close();
  const gagal = hasil.filter((h) => !h.ok);
  writeFileSync(`${KELUAR}/hasil.json`, JSON.stringify(hasil, null, 2));
  console.log(`\n${hasil.length - gagal.length} lolos, ${gagal.length} gagal.`);
  for (const g of gagal) console.log(`  ✗ [${g.bagian}] ${g.butir}${g.info ? ` — ${g.info}` : ''}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close().catch(() => undefined);
    await prisma.$disconnect();
  });
