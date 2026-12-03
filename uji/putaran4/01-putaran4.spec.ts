/**
 * Uji tangan putaran 4 (3 Desember 2026): Perlu dicek + daftar hitam · Catatan
 * pengerjaan · Surat internal (tampilan Template pesan). Ke dev:staging (UJI_BASE_URL),
 * surat DITAHAN (uji/hasil/surat-dev-staging.jsonl).
 * Data uji: kandidat "Putaran4 Uji —" @contoh.test (putaran4.uji.*), lowongan
 * "Uji Putaran4 …", entri daftar hitam bernama "Putaran4 Uji —" dengan NIK/nomor jelas
 * palsu (9999…). Semua dihapus di langkah bersih-bersih (lihat laporan).
 */
import { join } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import {
  test,
  expect,
  prisma,
  kirim,
  ditolak,
  aksiLamaran,
  aksiSesi,
  lowonganContoh,
  buatLowonganUji,
  kirimPsikotesEmail,
  kerjakanTes,
  jawabTesTeknis,
  sesiDari,
  tokenDari,
  tabDari,
  aksiLowongan,
  type Hrd,
  type KandidatUji,
} from '../bantu/uji';
import { kelompokBerulang } from '../../src/lib/screening';
import { blokTautanLama, suratJadwalInternalLama } from '../../scripts/_surat-internal-lama';
import { KALIMAT_PRIVASI } from '../../src/lib/catatan-pengerjaan';

const GAMBAR = join(__dirname, '..', '..', '..', 'putaran4-2026-12-03', 'gambar');
const LEBAR = [1440, 1366] as const;
const BERKAS_SURAT = join(__dirname, '..', 'hasil', 'surat-dev-staging.jsonl');

async function potret(page: Page, nama: string, sasaran?: Locator) {
  for (const w of LEBAR) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(400);
    if (sasaran) await sasaran.screenshot({ path: join(GAMBAR, `hasil-${nama}-${w}.png`) });
    else await page.screenshot({ path: join(GAMBAR, `hasil-${nama}-${w}.png`), fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}
const dlg = (p: Page) => p.getByRole('dialog').last();
type Surat = { waktu: string; tujuanAsli: string[]; perihal: string; teks: string };
const surat = (): Surat[] =>
  existsSync(BERKAS_SURAT) ? readFileSync(BERKAS_SURAT, 'utf8').trim().split('\n').filter(Boolean).map((b) => JSON.parse(b) as Surat) : [];
const suratSejak = (t: string, ke?: string) => surat().filter((s) => s.waktu >= t && (!ke || s.tujuanAsli.includes(ke)));

const kode = Date.now().toString(36);
const nama = (x: string) => `Putaran4 Uji — ${x} ${kode}`;
const email = (x: string) => `putaran4.uji.${x.toLowerCase().replace(/\s+/g, '')}.${kode}@contoh.test`;
const acakHp = () => `0812${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
/** NIK & nomor jelas palsu. */
const NIK_PALSU = `99990000${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
const HP_DH = `0899${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;

async function lamaran(admin: Hrd, pos: string, x: string, o: { em?: string; hp?: string; lolos?: boolean } = {}) {
  const r = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: nama(x),
    applicantEmail: o.em ?? email(x),
    phone: o.hp ?? acakHp(),
    positionId: pos,
    tahap: 'BELUM_SCREENING',
    paksa: true,
  });
  if (o.lolos) await aksiLamaran(admin.api, r.id, { action: 'LOLOS_CV', positionId: pos });
  return r.id;
}
const dh = (admin: Hrd, badan: Record<string, unknown>, harap = 200) =>
  kirim<{ id?: string }>(admin.api, '/api/hrd/daftar-hitam', { action: 'TAMBAH', alasan: 'KECURANGAN', catatan: '', berlaku: '1T', ...badan }, harap);
const baris = (p: Page, x: string) => p.getByRole('row').filter({ hasText: nama(x) }).first();
async function menu(p: Page, x: string) {
  await baris(p, x).getByRole('button', { name: /^Tindakan lain untuk/ }).click();
}

const ids: Record<string, string> = {};

test.describe.configure({ mode: 'serial' });

test('siapkan data: entri daftar hitam (API) + lamaran Inbox', async ({ admin }) => {
  const E = (await lowonganContoh('E')).id;
  ids.E = E;
  await dh(admin, { nama: nama('DH Email'), email: email('Cocok Email') });
  await dh(admin, { nama: nama('DH HP'), nomor: HP_DH });
  await dh(admin, { nama: nama('DH NIK'), nik: NIK_PALSU });
  ids.cocokEmail = await lamaran(admin, E, 'Cocok Email');
  ids.cocokHp = await lamaran(admin, E, 'Cocok HP', { hp: HP_DH });
  ids.ganda1 = await lamaran(admin, E, 'Ganda', { em: email('Ganda') });
  ids.ganda2 = await lamaran(admin, E, 'Ganda', { em: email('Ganda') });
  ids.biasa = await lamaran(admin, E, 'Biasa');
});

test('1 · chip Perlu dicek + 3 kapsul · 5 · cocok HP & email di Inbox', async ({ admin }) => {
  const p = admin.page;
  await p.goto(`/hrd/lamaran?tab=BELUM_SCREENING&cari=${encodeURIComponent(`Putaran4 Uji`)}`);
  const chip = p.getByRole('link', { name: /^Perlu dicek · \d+$/ });
  await expect(chip).toBeVisible();
  await expect(p.getByText('Lamaran ganda, cocok daftar hitam, atau pernah melamar — belum ditandai "Sudah dicek".')).toBeVisible();
  await chip.click();
  await expect(p).toHaveURL(/dicek=perlu/);
  for (const x of ['Cocok Email', 'Cocok HP', 'Ganda']) await expect(baris(p, x)).toBeVisible();
  await expect(baris(p, 'Biasa')).toHaveCount(0);
  await expect(baris(p, 'Cocok Email')).toContainText('Daftar hitam · cocok email');
  await expect(baris(p, 'Cocok HP')).toContainText('Daftar hitam · cocok nomor HP');
  await expect(baris(p, 'Ganda').getByRole('button', { name: 'Sudah dicek' })).toBeVisible();
  await potret(p, 'InboxPerluDicek');
});

test('2 · Sudah dicek mengeluarkan dari chip', async ({ admin }) => {
  const p = admin.page;
  await p.goto(`/hrd/lamaran?tab=BELUM_SCREENING&dicek=perlu&cari=${encodeURIComponent(nama('Ganda'))}`);
  const n0 = await p.getByRole('row').filter({ hasText: nama('Ganda') }).count();
  await p.getByRole('row').filter({ hasText: nama('Ganda') }).first().getByRole('button', { name: 'Sudah dicek' }).click();
  await expect.poll(async () => p.getByRole('row').filter({ hasText: nama('Ganda') }).count()).toBe(n0 - 1);
  const dicek = await prisma.application.count({ where: { id: { in: [ids.ganda1, ids.ganda2] }, dicekPada: { not: null } } });
  expect(dicek).toBe(1);
  const cat = await prisma.catatanPengaturan.count({ where: { jenis: 'SUDAH_DICEK', sasaran: { in: [`lamaran:${ids.ganda1}`, `lamaran:${ids.ganda2}`] } } });
  expect(cat).toBeGreaterThanOrEqual(1);
});

test('3 · Lolos CV: kotak kuning "belum dicek"', async ({ admin }) => {
  const p = admin.page;
  await p.goto(`/hrd/lamaran?tab=BELUM_SCREENING&cari=${encodeURIComponent(nama('Cocok HP'))}`);
  await baris(p, 'Cocok HP').getByRole('button', { name: /Lolos CV/ }).first().click();
  const d = dlg(p);
  await expect(d.getByText(/1 kandidat belum dicek:/)).toBeVisible();
  await expect(d).toContainText(`${nama('Cocok HP')} — Daftar hitam (cocok nomor HP). Anda tetap bisa melanjutkan.`);
  await potret(p, 'LolosCvPeringatan', d);
  await p.keyboard.press('Escape');
});

test('4 · tambah manual: aturan isian · Pengaturan → Daftar hitam', async ({ admin }) => {
  const p = admin.page;
  await p.goto('/hrd/pengaturan?tab=daftar-hitam');
  await expect(p.getByRole('heading', { name: 'Daftar hitam' })).toBeVisible();
  await potret(p, 'DaftarHitam');
  await p.getByRole('button', { name: '+ Tambah ke daftar hitam' }).click();
  const d = dlg(p);
  await d.locator('#dh-nama').fill(nama('Manual'));
  const simpan = d.getByRole('button', { name: /^Simpan/ });
  await expect(d.getByText(/minimal satu/i).first()).toBeVisible();
  await expect(simpan).toBeDisabled();
  await d.locator('#dh-email').fill(email('Manual'));
  // Tanpa batas hanya untuk mantan karyawan.
  const tanpa = d.getByRole('radio', { name: 'Tanpa batas' });
  await d.locator('#dh-alasan').selectOption('KECURANGAN');
  await expect(tanpa).toBeDisabled();
  // Lainnya wajib catatan.
  await d.locator('#dh-alasan').selectOption('LAINNYA');
  await expect(d.getByText(/Catatan wajib/).first()).toBeVisible();
  await expect(simpan).toBeDisabled();
  await d.locator('#dh-alasan').selectOption('MANTAN_KARYAWAN');
  await expect(tanpa).toBeEnabled();
  await tanpa.click();
  await d.locator('#dh-nomor').fill('0812 9999 0001');
  await d.locator('#dh-nik').fill('9999 0000 1111 2222');
  await potret(p, 'TambahDaftarHitam', d);
  await expect(simpan).toBeEnabled();
  await simpan.click();
  await expect(d).toHaveCount(0);
  const r = p.locator('tr').filter({ hasText: nama('Manual') });
  await expect(r).toContainText('9999********2222');
  await expect(r).toContainText('0812****0001');
  await expect(r).toContainText('Tanpa batas');
});

test('7 · kedaluwarsa & cabut', async ({ admin }) => {
  const p = admin.page;
  // Kedaluwarsa: entri email dimundurkan berlakunya → lamaran tidak cocok lagi.
  await prisma.daftarHitam.updateMany({ where: { nama: nama('DH Email') }, data: { berlakuSampai: new Date(Date.now() - 86_400_000) } });
  await p.goto('/hrd/pengaturan?tab=daftar-hitam');
  await p.getByRole('button', { name: /^Kedaluwarsa · \d+$/ }).click();
  await expect(p.locator('tr').filter({ hasText: nama('DH Email') })).toBeVisible();
  await p.goto(`/hrd/lamaran?tab=BELUM_SCREENING&cari=${encodeURIComponent(nama('Cocok Email'))}`);
  await expect(baris(p, 'Cocok Email')).not.toContainText('Daftar hitam');
  // Cabut: entri HP lewat tombol + penegasan.
  await p.goto('/hrd/pengaturan?tab=daftar-hitam');
  const r = p.locator('tr').filter({ hasText: nama('DH HP') });
  await r.getByRole('button', { name: 'Cabut' }).click();
  await r.getByRole('button', { name: 'Ya, cabut' }).click();
  await expect(p.getByText(/Entri dicabut/)).toBeVisible();
  await p.getByRole('button', { name: /^Dicabut · \d+$/ }).click();
  await expect(p.locator('tr').filter({ hasText: nama('DH HP') })).toBeVisible();
  await p.goto(`/hrd/lamaran?tab=BELUM_SCREENING&cari=${encodeURIComponent(nama('Cocok HP'))}`);
  await expect(baris(p, 'Cocok HP')).not.toContainText('Daftar hitam');
});

test('8 · menu ⋯ dari tab Psikotes & Tidak lolos — kandidat tidak pindah', async ({ admin }) => {
  const p = admin.page;
  const L = await buatLowonganUji(admin, { nama: 'Putaran4 Psikotes', tes: ['DISC'] });
  ids.Lpsi = L.id;
  ids.psi = await lamaran(admin, L.id, 'Menu Psikotes', { lolos: true });
  ids.tolak = await lamaran(admin, ids.E, 'Menu Tolak');
  await aksiLamaran(admin.api, ids.tolak, { action: 'ABAIKAN', kabar: 'TIDAK', alasanKode: 'TEKNIS_BELUM_SESUAI', note: 'Uji putaran 4', positionId: ids.E });
  for (const [tab, x, id] of [['PSIKOTES', 'Menu Psikotes', ids.psi], ['TIDAK_LOLOS', 'Menu Tolak', ids.tolak]] as const) {
    const t0 = (await tabDari(id)).tab;
    await p.goto(`/hrd/lamaran?tab=${tab}&cari=${encodeURIComponent(nama(x))}`);
    await menu(p, x);
    await p.getByRole('button', { name: 'Masukkan ke daftar hitam' }).click();
    const d = dlg(p);
    await expect(d.getByText('Dari menu ⋯ kandidat: data terisi otomatis.')).toBeVisible();
    await expect(d.locator('#dh-nama')).toHaveValue(nama(x));
    await expect(d.locator('#dh-email')).toHaveValue(email(x));
    await d.getByRole('button', { name: /^Simpan/ }).click();
    await expect(d).toHaveCount(0);
    expect((await tabDari(id)).tab).toBe(t0);
    expect(await prisma.daftarHitam.count({ where: { email: email(x) } })).toBe(1);
    await p.goto(`/hrd/lamaran?tab=${tab}&cari=${encodeURIComponent(nama(x))}`);
    await expect(baris(p, x)).toContainText('Daftar hitam · cocok email');
  }
});

test('9 · Tidak lolos + daftar hitam (satu kandidat) · massal tanpa centang', async ({ admin }) => {
  const p = admin.page;
  ids.tl1 = await lamaran(admin, ids.E, 'TL Satu');
  ids.tl2 = await lamaran(admin, ids.E, 'TL Dua');
  ids.tl3 = await lamaran(admin, ids.E, 'TL Tiga');
  await p.goto(`/hrd/lamaran?tab=BELUM_SCREENING&cari=${encodeURIComponent(nama('TL Satu'))}`);
  await menu(p, 'TL Satu');
  await p.getByRole('button', { name: /^Tidak lolos/ }).first().click();
  let d = dlg(p);
  // Posisi wajib di Inbox, alasan dropdown.
  const pos = d.getByRole('combobox').first();
  if (await pos.isVisible().catch(() => false)) {
    const opsi = await pos.locator('option').allTextContents();
    const lw = opsi.find((o) => /Contoh Kurir/.test(o));
    if (lw) await pos.selectOption({ label: lw });
  }
  const alasan = d.getByRole('combobox', { name: /Alasan/ });
  if (await alasan.count()) await alasan.selectOption({ index: 1 });
  const cat = d.getByRole('textbox', { name: /^Catatan/ });
  if (await cat.count()) await cat.first().fill('Uji putaran 4');
  await d.getByRole('button', { name: /^Periksa sebelum menandai/ }).click();
  await d.getByText('Masukkan juga ke daftar hitam').click();
  await expect(d.getByRole('button', { name: 'Tidak lolos + daftar hitam' })).toBeVisible();
  await expect(d.getByText('Kandidat tidak diberi tahu soal daftar hitam.')).toBeVisible();
  await d.getByText('Saya sudah memeriksa daftar ini').click();
  await potret(p, 'TidakLolosDaftarHitam', d);
  await d.getByRole('button', { name: 'Tidak lolos + daftar hitam' }).click();
  await expect.poll(async () => prisma.daftarHitam.count({ where: { email: email('TL Satu') } })).toBe(1);
  expect((await tabDari(ids.tl1)).tab).toBe('TIDAK_LOLOS');
  // Massal: dua kandidat — tidak ada centang daftar hitam.
  await p.goto(`/hrd/lamaran?tab=BELUM_SCREENING&cari=${encodeURIComponent(`Putaran4 Uji — TL`)}`);
  for (const x of ['TL Dua', 'TL Tiga']) await baris(p, x).getByRole('checkbox').first().check();
  await p.getByRole('button', { name: /^Tidak lolos/ }).first().click();
  d = dlg(p);
  await expect(d).toContainText('2 kandidat');
  await expect(d.getByText('Masukkan juga ke daftar hitam')).toHaveCount(0);
  const btn = d.getByRole('button', { name: /^Periksa sebelum menandai/ });
  if (await btn.isEnabled().catch(() => false)) {
    await btn.click().catch(() => {});
    await expect(d.getByText('Masukkan juga ke daftar hitam')).toHaveCount(0);
  }
  await p.keyboard.press('Escape');
  await p.keyboard.press('Escape');
});

test('10 · HRD biasa: tanpa tab, kapsul terlihat, route 403', async ({ hrd1 }) => {
  const p = hrd1.page;
  await p.goto('/hrd/pengaturan?tab=daftar-hitam');
  await expect(p.getByRole('heading', { name: 'Pengaturan' })).toBeVisible();
  await expect(p.getByRole('link', { name: /^Daftar hitam/ })).toHaveCount(0);
  await expect(p.getByRole('heading', { name: 'Daftar hitam' })).toHaveCount(0);
  await p.goto(`/hrd/lamaran?tab=PSIKOTES&cari=${encodeURIComponent(nama('Menu Psikotes'))}`);
  await expect(baris(p, 'Menu Psikotes')).toContainText('Daftar hitam · cocok email');
  await menu(p, 'Menu Psikotes');
  await expect(p.getByRole('button', { name: 'Masukkan ke daftar hitam' })).toHaveCount(0);
  await p.keyboard.press('Escape');
  expect((await hrd1.api.get('/api/hrd/daftar-hitam?lamaran=' + ids.psi)).status()).toBe(403);
  await ditolak(hrd1.api, '/api/hrd/daftar-hitam', { action: 'TAMBAH', nama: 'x', email: 'x@contoh.test', alasan: 'KECURANGAN', catatan: '', berlaku: '1T' }, [403]);
});

/** Kandidat mengisi formulir data diri (/s) lewat API kandidat — NIK diisi `nik`. */
async function isiFormulir(anon: import('@playwright/test').APIRequestContext, link: string, k: KandidatUji, nik: string) {
  const token = link.split('/s/')[1].split(/[?#]/)[0];
  const sub = await prisma.screeningSubmission.findFirstOrThrow({
    where: { applicationId: k.id, jenis: 'FORM' },
    orderBy: { createdAt: 'desc' },
    select: {
      forms: {
        orderBy: { sequence: 'asc' },
        select: { form: { select: { pertanyaan: { orderBy: { sequence: 'asc' }, select: { id: true, label: true, bentuk: true, pilihan: true, berulang: true, maksBaris: true, wajib: true } } } } },
      },
    },
  });
  const soal = sub.forms.flatMap((f) => f.form.pertanyaan);
  const jawab = (q: { label: string; bentuk: string; pilihan: string[] }): string | string[] => {
    if (/\bNIK\b|nomor\s+ktp/i.test(q.label)) return nik;
    switch (q.bentuk) {
      case 'ANGKA': return '3';
      case 'YA_TIDAK': return 'YA';
      case 'PILIHAN_BANYAK': return q.pilihan.slice(0, 1);
      case 'PILIHAN_SATU': return q.pilihan[0] ?? '';
      case 'RUPIAH': return '6500000';
      case 'RENTANG_RUPIAH': return '6000000-8000000';
      case 'TANGGAL': return '1998-05-16';
      case 'BULAN_TAHUN': return '2024-03';
      case 'TAUTAN': return 'https://contoh.test/portofolio';
      case 'EMAIL': return 'kandidat@contoh.test';
      case 'TELEPON': return '081234567890';
      case 'PERSETUJUAN': return 'SETUJU';
      default: return 'Jawaban uji putaran 4';
    }
  };
  const kelompok = kelompokBerulang(soal);
  const anggota = new Set([...kelompok.values()].flatMap((x) => x.anggota));
  const perId = new Map(soal.map((q) => [q.id, q]));
  const jawaban = [
    ...soal.filter((q) => q.bentuk !== 'JUDUL_BAGIAN' && !anggota.has(q.id)).map((q) => ({ questionId: q.id, nilai: jawab(q) })),
    ...[...kelompok].map(([judulId, x]) => ({ questionId: judulId, nilai: null, baris: [x.anggota.map((id) => ({ questionId: id, nilai: jawab(perId.get(id)!) }))] })),
  ];
  await kirim(anon, `/api/screening/${token}`, { aksi: 'SETUJU', nama: k.nama, email: k.email, telepon: '081234567890', jabatan: 'Staff', posisi: '', jawaban });
}

test('6 · NIK di formulir data diri cocok daftar hitam → kapsul Interview + chip', async ({ admin, anon }) => {
  // Lowongan uji: tanpa tes, formulir data diri yang memuat "Nomor KTP".
  const form = await prisma.screeningForm.findFirstOrThrow({
    where: { peran: 'FORM', isActive: true, publishedAt: { not: null }, arsipPada: null, pertanyaan: { some: { label: { contains: 'KTP', mode: 'insensitive' }, bentuk: { not: 'JUDUL_BAGIAN' } } } },
    select: { id: true, akarId: true },
  });
  const L = await buatLowonganUji(admin, { nama: 'Putaran4 NIK' });
  ids.Lnik = L.id;
  await aksiLowongan(admin.api, L.id, { action: 'SCREENING', naskahId: null, formIds: [form.akarId ?? form.id], ujianIds: [], prescreeningIds: [], modePrescreening: 'WHATSAPP' });
  ids.nik = await lamaran(admin, L.id, 'NIK Cocok', { lolos: true });
  expect((await tabDari(ids.nik)).tab).toBe('INTERVIEW');
  const penilai = await prisma.positionUser.findMany({ where: { positionId: L.id, isActive: true, ikutInterview: true }, select: { id: true } });
  const t0 = new Date().toISOString();
  await kirim(admin.api, `/api/hrd/lamaran/${ids.nik}`, {
    action: 'INTERVIEW_LANGSUNG',
    mulai: '2027-03-03T09:00',
    menit: 60,
    jenis: 'OFFLINE',
    lokasi: 'Kantor uji',
    kabar: 'EMAIL',
    sertakanForm: true,
    userIds: penilai.map((u) => u.id),
    tamu: [],
  });
  const ke = suratSejak(t0, email('NIK Cocok'));
  const link = ke.map((s) => /https?:\/\/[^\s)>"]+\/s\/[^\s)>"]+/.exec(s.teks)?.[0]).find(Boolean);
  expect(link, 'tautan formulir data diri di surat').toBeTruthy();
  await isiFormulir(anon, link!, { id: ids.nik, nama: nama('NIK Cocok'), email: email('NIK Cocok'), positionId: L.id }, NIK_PALSU);
  expect(await prisma.screeningSubmission.count({ where: { applicationId: ids.nik, nik: NIK_PALSU } })).toBe(1);
  const p = admin.page;
  await p.goto(`/hrd/lamaran?tab=INTERVIEW&cari=${encodeURIComponent(nama('NIK Cocok'))}`);
  await expect(baris(p, 'NIK Cocok')).toContainText('Daftar hitam · cocok NIK');
  await expect(p.getByRole('link', { name: /^Perlu dicek · [1-9]\d*$/ })).toBeVisible();
  await potret(p, 'InterviewDaftarHitamNik');
  // Sudah dicek dari menu ⋯ (Interview) mengeluarkan dari chip.
  await menu(p, 'NIK Cocok');
  await p.getByRole('button', { name: 'Sudah dicek' }).click();
  await expect.poll(async () => (await prisma.application.findUniqueOrThrow({ where: { id: ids.nik }, select: { dicekPada: true } })).dicekPada).not.toBeNull();
});

test('11 · catatan pengerjaan: pindah tab 2× + tempel · 12 · tanpa kejadian · 13 · kalimat /t', async ({ admin, anon, browser }) => {
  const L = await buatLowonganUji(admin, { nama: 'Putaran4 Catatan', tes: ['DISC'], ujian: true });
  ids.Lcat = L.id;
  const k: KandidatUji = { id: await lamaran(admin, L.id, 'Catatan', { lolos: true }), nama: nama('Catatan'), email: email('Catatan'), positionId: L.id };
  const link = await kirimPsikotesEmail(admin, k);
  const token = tokenDari(link);
  // 13 · kalimat privasi di halaman awal /t (ponsel).
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'id-ID' });
  const hp = await ctx.newPage();
  await hp.goto(link);
  await expect(hp.getByText(KALIMAT_PRIVASI)).toBeVisible();
  await hp.screenshot({ path: join(GAMBAR, 'hasil-KandidatPrivasi-390.png'), fullPage: true });
  await ctx.close();
  // Mulai DISC lewat API, lalu halaman tes dibuka di peramban → pindah tab 2×.
  await kerjakanTes(anon, link, { nama: k.nama, email: k.email, berhentiSetelahMulai: true });
  const sesiId = await sesiDari(k.id);
  const att = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: sesiId }, select: { id: true } });
  const pk = await browser.newPage();
  await pk.goto(`/t/${token}/test/${att.id}`);
  await pk.waitForTimeout(1500);
  const sembunyi = async (ms: number) => {
    await pk.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await pk.waitForTimeout(ms);
    await pk.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
  };
  await sembunyi(1600);
  await sembunyi(1300);
  await expect.poll(async () => prisma.catatanPengaturan.count({ where: { sasaran: `attempt:${att.id}`, jenis: 'KELUAR_HALAMAN' } })).toBe(2);
  await kerjakanTes(anon, link, { nama: k.nama, email: k.email, isiProfil: false });
  // Tes teknis: tempel teks di soal 1 & 2 (soal 1 dua kali — dicatat sekali).
  await pk.goto(`/t/${token}/tes-teknis`);
  await pk.waitForSelector('[data-soal]');
  const tempel = async (n: number) =>
    pk.evaluate((n) => {
      const el = document.querySelector(`[data-soal="${n}"] textarea, [data-soal="${n}"] input`) ?? document.querySelector(`[data-soal="${n}"]`);
      el?.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true }));
    }, n);
  const nomor = await pk.$$eval('[data-soal]', (els) => els.map((e) => Number(e.getAttribute('data-soal'))));
  await tempel(nomor[0]);
  await tempel(nomor[0]);
  if (nomor[1]) await tempel(nomor[1]);
  await sembunyi(1200);
  const tautan = await prisma.screeningSubmission.findFirstOrThrow({ where: { testSessionId: sesiId, jenis: 'UJIAN' }, select: { id: true } });
  await expect.poll(async () => prisma.catatanPengaturan.count({ where: { sasaran: `tes-teknis:${tautan.id}`, jenis: 'TEMPEL_TEKS' } })).toBe(nomor[1] ? 2 : 1);
  await pk.close();
  await jawabTesTeknis(anon, link, sesiId);
  // 12 · kandidat kedua tanpa kejadian apa pun (semua lewat API).
  const k2: KandidatUji = { id: await lamaran(admin, L.id, 'Tanpa Kejadian', { lolos: true }), nama: nama('Tanpa Kejadian'), email: email('Tanpa Kejadian'), positionId: L.id };
  const link2 = await kirimPsikotesEmail(admin, k2);
  await kerjakanTes(anon, link2, { nama: k2.nama, email: k2.email });
  ids.sesiCat = sesiId;
  ids.sesiTanpa = await sesiDari(k2.id);

  const p = admin.page;
  await p.goto(`/hrd/lamaran?tab=PSIKOTES&cari=${encodeURIComponent(nama('Catatan'))}`);
  await baris(p, 'Catatan').getByRole('button', { name: 'Tinjau hasil' }).first().click();
  const d = dlg(p);
  await d.getByRole('tab', { name: /DISC/ }).first().click();
  await expect(d.getByText(/Catatan pengerjaan:/).first()).toBeVisible();
  await expect(d).toContainText(/keluar halaman 2× \(total \d/);
  await expect(d).toContainText('dikerjakan dari 1 perangkat');
  await potret(p, 'TinjauCatatan', d);
  await d.getByRole('tab', { name: /Tes teknis/ }).first().click();
  await expect(d).toContainText(new RegExp(`tempel teks ${nomor[1] ? 2 : 1}× \\(soal`));
  await potret(p, 'TinjauCatatanTesTeknis', d);
  await p.keyboard.press('Escape');

  await p.goto(`/hrd/lamaran?tab=PSIKOTES&cari=${encodeURIComponent(nama('Tanpa Kejadian'))}`);
  await baris(p, 'Tanpa Kejadian').getByRole('button', { name: 'Tinjau hasil' }).first().click();
  const d2 = dlg(p);
  await d2.getByRole('tab', { name: /DISC/ }).first().click();
  await expect(d2).toContainText('tidak keluar halaman');
  await p.keyboard.press('Escape');

  // 11 · tidak tampil di /u: kirim hasil ke penilai Tim HRD (surat ditahan), buka /u.
  const user = await prisma.positionUser.findFirstOrThrow({ where: { positionId: L.id, isActive: true }, select: { id: true, email: true } });
  const t0 = new Date().toISOString();
  await kirim(admin.api, `/api/hrd/sessions/${sesiId}/kirim-hasil`, { userIds: [user.id], bagian: { [user.id]: ['PSIKOTES', 'UJIAN'] } });
  const u = suratSejak(t0, user.email).map((s) => /https?:\/\/[^\s)>"]+\/u\/[^\s)>"]+/.exec(s.teks)?.[0]).find(Boolean);
  expect(u, 'tautan /u').toBeTruthy();
  const halU = await anon.get(new URL(u!).pathname);
  expect(halU.status()).toBe(200);
  const isiU = await halU.text();
  expect(isiU).not.toContain('Catatan pengerjaan');
  expect(isiU).not.toContain('keluar halaman');
});

test('16 · template belum disimpan = surat lama byte demi byte', async ({ admin }) => {
  expect(await prisma.templateKiriman.count({ where: { sasaran: { startsWith: 'SURAT_INTERNAL|' } } })).toBe(0);
  const E = ids.E;
  const penilai = await prisma.positionUser.findMany({ where: { positionId: E, isActive: true, ikutInterview: true }, select: { id: true } });
  ids.penilaiE = JSON.stringify(penilai.map((u) => u.id));
  const id = await lamaran(admin, E, 'Surat Lama', { lolos: true });
  const t0 = new Date().toISOString();
  await kirim(admin.api, `/api/hrd/lamaran/${id}`, {
    action: 'INTERVIEW_LANGSUNG', mulai: '2027-02-03T09:00', menit: 60, jenis: 'OFFLINE', lokasi: 'Kantor Infarm uji', kabar: 'EMAIL', sertakanForm: true, userIds: penilai.map((u) => u.id), tamu: [], catatan: 'Bawa laptop',
  });
  const s1 = suratSejak(t0).filter((s) => s.perihal === `Jadwal interview: ${nama('Surat Lama')}`);
  expect(s1.length).toBeGreaterThanOrEqual(1);
  for (const s of s1) {
    const b = s.teks.split('\n');
    const lembar = b.find((x) => /\/u\//.test(x));
    const dash = b.find((x) => /\/hrd\/sessions\//.test(x));
    const blok = lembar ? blokTautanLama('LEMBAR', lembar) : dash ? blokTautanLama('HRD', dash) : blokTautanLama('BEBAS', '');
    const lama = suratJadwalInternalLama({
      nama: nama('Surat Lama'),
      posisi: b.find((x) => x.startsWith('Posisi: '))?.slice(8) ?? null,
      waktu: b.find((x) => x.startsWith('Hari & waktu: '))!.slice(14),
      menit: 60,
      lokasi: 'Kantor Infarm uji',
      pewawancara: b.find((x) => x.startsWith('Pewawancara: '))?.slice(13) ?? null,
      catatan: 'Bawa laptop',
      perubahan: false,
      jadwalLama: null,
      keKandidat: true,
      blok,
    });
    expect(s.perihal).toBe(lama.perihal);
    expect(s.teks).toBe(lama.teks);
  }
  console.log('SURAT LAMA COCOK', s1.length, 'penerima');
});

test('15 · hapus penanda wajib → baris merah, Simpan mati, server tolak', async ({ admin }) => {
  const p = admin.page;
  await p.goto('/hrd/template-pesan?tab=surat-internal&surat=jadwal');
  await expect(p.getByRole('heading', { name: 'Surat internal — Jadwal interview untuk penilai & HRD' })).toBeVisible();
  await expect(p.getByText('Bawaan aplikasi — belum pernah diubah.')).toBeVisible();
  await expect(p.getByText('Lolos pemeriksaan')).toBeVisible();
  await potret(p, 'SuratInternalTemplate');
  await p.getByRole('button', { name: 'Jadwal berubah' }).click();
  await expect(p.getByLabel('Perihal email')).toHaveValue('Perubahan jadwal interview: {{kandidat}}');
  // Tooltip keterangan penanda di tombol Sisipkan.
  await expect(p.getByRole('button', { name: '{{tautan_lembar}}' })).toHaveAttribute('title', /wajib, isinya disusun aplikasi/);
  await p.evaluate(() => {
    const el = document.querySelector('[aria-label="Isi surat"] [data-penanda="tautan_lembar"]');
    const kotak = document.querySelector('[aria-label="Isi surat"]');
    el?.remove();
    kotak?.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(p.getByText('{{tautan_lembar}} hilang — tanpa penanda ini penilai tidak menerima tautan Lembar. Sisipkan lagi di tempatnya.', { exact: false })).toBeVisible();
  await expect(p.getByText('1 masalah')).toBeVisible();
  await expect(p.getByRole('button', { name: 'Simpan', exact: true })).toBeDisabled();
  await potret(p, 'SuratInternalPenanda', p.locator('main').locator('div.rounded-xl').filter({ hasText: 'Pemeriksaan sebelum disimpan' }).first());
  await ditolak(admin.api, '/api/hrd/surat-internal', { jenis: 'JADWAL_INTERNAL', template: { perihalBaru: 'a {{kandidat}}', isiBaru: '{{rincian}}', perihalBerubah: 'b', isiBerubah: '{{rincian}} {{tautan_lembar}}' } }, [400]);
  expect(await prisma.templateKiriman.count({ where: { sasaran: { startsWith: 'SURAT_INTERNAL|' } } })).toBe(0);
});

test('14 · saklar · pratinjau · simpan · surat ditahan memakai teks baru (tebal ikut)', async ({ admin }) => {
  const p = admin.page;
  await p.goto('/hrd/template-pesan?tab=surat-internal&surat=jadwal');
  const kotak = p.getByRole('textbox', { name: 'Isi surat' });
  await kotak.click();
  await p.keyboard.press('Control+Home');
  await p.keyboard.press('Control+b');
  await p.keyboard.type('Penting:');
  await p.keyboard.press('Control+b');
  await p.keyboard.type(' ');
  await expect(p.getByText('Pratinjau — surat untuk penilai')).toBeVisible();
  const prat = p.locator('strong').filter({ hasText: /^Penting:$/ });
  await expect(prat.first()).toBeVisible();
  await p.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(p.getByText(/Terakhir diubah/)).toBeVisible();
  const t = await prisma.templateKiriman.findFirstOrThrow({ where: { sasaran: 'SURAT_INTERNAL|JADWAL_INTERNAL' }, select: { isi: true } });
  const isi = JSON.parse(t.isi) as Record<string, string>;
  expect(isi.isiBaru.startsWith('*Penting:* Anda dijadwalkan')).toBe(true);
  // Berubah tetap bawaan.
  expect(isi.isiBerubah.startsWith('Jadwal interview berikut berubah.')).toBe(true);
  // Jadwalkan → surat penilai memakai teks baru.
  const penilai = JSON.parse(ids.penilaiE) as string[];
  const id = await lamaran(admin, ids.E, 'Surat Baru', { lolos: true });
  const t0 = new Date().toISOString();
  await kirim(admin.api, `/api/hrd/lamaran/${id}`, {
    action: 'INTERVIEW_LANGSUNG', mulai: '2027-02-04T09:00', menit: 60, jenis: 'OFFLINE', lokasi: 'Kantor Infarm uji', kabar: 'EMAIL', sertakanForm: true, userIds: penilai, tamu: [],
  });
  const s2 = suratSejak(t0).filter((s) => s.perihal === `Jadwal interview: ${nama('Surat Baru')}`);
  expect(s2.length).toBeGreaterThanOrEqual(1);
  for (const s of s2) expect(s.teks.startsWith('*Penting:* Anda dijadwalkan mengikuti interview berikut.')).toBe(true);
  await potret(p, 'SuratInternalTersimpan');
  // Kembalikan: hapus baris template uji (dicatat di laporan).
  await prisma.templateKiriman.deleteMany({ where: { sasaran: 'SURAT_INTERNAL|JADWAL_INTERNAL' } });
});

test('konsol bersih: halaman putaran 4', async ({ admin }) => {
  const p = admin.page;
  const galat: string[] = [];
  p.on('console', (m) => {
    if (m.type() === 'error' || (m.type() === 'warning' && /React|hydrat/i.test(m.text()))) galat.push(`${p.url()} · ${m.text().slice(0, 200)}`);
  });
  p.on('pageerror', (e) => galat.push(`${p.url()} · ${e.message}`));
  for (const u of [
    '/hrd/lamaran?tab=BELUM_SCREENING&dicek=perlu',
    '/hrd/lamaran?tab=INTERVIEW',
    '/hrd/pengaturan?tab=daftar-hitam',
    '/hrd/template-pesan?tab=surat-internal&surat=jadwal',
    '/hrd/template-pesan?tab=surat-internal&surat=batal',
    '/hrd/template-pesan?tab=surat-internal&surat=hasil',
  ]) {
    await p.goto(u);
    await p.waitForTimeout(1500);
  }
  await p.goto('/hrd/template-pesan?tab=surat-internal&surat=batal');
  await potret(p, 'SuratBatalBaru');
  await p.goto('/hrd/template-pesan?tab=surat-internal&surat=hasil');
  await potret(p, 'SuratHasilBaru');
  console.log('GALAT', JSON.stringify(galat));
  expect(galat).toEqual([]);
});
