/**
 * Audit tampilan halaman KANDIDAT & USER di ponsel/tablet — STAGING SAJA,
 * surat DITAHAN, peramban ke dev:staging.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/tampilan-ponsel.ts
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/bersihkan.ts --hapus
 *
 * Halaman: /t (pembuka, data diri, daftar tes, petunjuk & layar soal kelima
 * tes, CFIT bagian 2 dua huruf, selesai), /s (prescreening, data diri
 * berlangkah, tes teknis), /u (tiap tab). Empat ukuran: iPhone SE 1 (320),
 * Galaxy S8 (360), iPhone 13 (390), iPad Mini (768).
 *
 * Diukur per halaman: halaman melebar ke samping, elemen keluar layar (di luar
 * wadah yang memang bergulir), sasaran sentuh < 24 px (WCAG 2.5.8), kotak isian
 * < 16 px (iOS memperbesar layar saat difokus), galat konsol. Tangkapan layar
 * penuh di uji/hasil/tampilan-ponsel/. Chromium meniru ukuran & agen perangkat —
 * BUKAN Safari sungguhan.
 *
 * Data: satu sesi tes (lowongan "Staff Quality Control (Contoh)"), satu lamaran
 * uji di tab Lolos CV (prescreening), satu tautan data diri, satu user peminta uji. Semuanya bertanda
 * uji-audit dan id-nya dicatat untuk bersihkan.ts.
 */
import { pastikanStaging } from './_pengaman';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, devices, type Browser, type Page } from 'playwright-core';
import { JenisTautan } from '@prisma/client';
import { prisma } from '../../src/lib/prisma';
import { createTestSession } from '../../src/lib/sessions';
import { createManualApplication } from '../../src/lib/applications';
import { tandaiLolosCv } from '../../src/lib/lamaran-aksi';
import { closeAttempt } from '../../src/lib/candidate-session';
import { terbitkanTautan } from '../../src/lib/screening-link';
import { kirimHasilKeSatuUser } from '../../src/lib/hasil-link';
import { rebuildResultLink } from '../../src/lib/hasil-token';
import { BASE } from './_server';

const KELUAR = 'uji/hasil/tampilan-ponsel';
const BERKAS_ID = 'uji/hasil/audit-ids.json';
type Id = { lamaran: string[]; sesi: string[]; kandidat?: string[]; penilai?: string[]; tautan?: string[]; sesiPonsel?: string };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };
id.kandidat ??= [];
id.penilai ??= [];
id.tautan ??= [];
const simpanId = () => {
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
};
const tunggu = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const STAMP = Date.now().toString(36);
const BAGIAN = (process.env.BAGIAN ?? 't,s,u').split(',');
const surel = (l: string) => `uji-audit.ponsel.${STAMP}.${l}@contoh.test`;

const PERANGKAT: [string, string][] = [
  ['iPhone SE', 'se'],
  ['Galaxy S8', 's8'],
  ['iPhone 13', 'ip13'],
  ['iPad Mini', 'ipad'],
];

type Ukur = {
  halaman: string;
  perangkat: string;
  lebar: number;
  lebarDokumen: number;
  keluarLayar: string[];
  sentuhKecil: string[];
  isianKecil: string[];
  galat: string[];
};
const hasil: Ukur[] = [];

// Dikirim sebagai TEKS: tsx menyisipkan pembantu `__name` ke fungsi yang ditulis
// di sini, dan pembantu itu tidak ada di peramban.
const SKRIP_UKUR = `(() => {
  var w = window.innerWidth;
  function desc(el, r) {
    var t = (el.getAttribute('aria-label') || el.innerText || el.getAttribute('placeholder') || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    return el.tagName.toLowerCase() + (t ? ' "' + t + '"' : '') + ' [' + Math.round(r.left) + '–' + Math.round(r.right) + ' × ' + Math.round(r.height) + ']';
  }
  function dalamGulir(el) {
    for (var p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      var ox = getComputedStyle(p).overflowX;
      if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') return true;
    }
    return false;
  }
  var keluar = [], kecil = [], isian = [];
  var semua = document.querySelectorAll('body *');
  for (var i = 0; i < semua.length; i++) {
    var el = semua[i];
    var cs = getComputedStyle(el);
    var r = el.getBoundingClientRect();
    if (cs.display === 'none' || cs.visibility === 'hidden' || r.width === 0 || r.height === 0) continue;
    if (el.closest('[aria-hidden="true"], .sr-only')) continue;
    if (r.right > w + 1 && cs.position !== 'fixed' && !dalamGulir(el)) {
      var anakKeluar = false;
      for (var j = 0; j < el.children.length; j++) if (el.children[j].getBoundingClientRect().right > w + 1) anakKeluar = true;
      if (!anakKeluar) keluar.push(desc(el, r));
    }
    if (el.matches('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab]')) {
      var lbl = el.matches('input[type=radio], input[type=checkbox]') ? el.closest('label') : null;
      var rr = lbl ? lbl.getBoundingClientRect() : r;
      if (rr.height < 24 || rr.width < 24) kecil.push(desc(el, rr));
    }
    if (el.matches('input:not([type=hidden]):not([type=radio]):not([type=checkbox]), select, textarea') && parseFloat(cs.fontSize) < 16) {
      isian.push(desc(el, r) + ' ' + cs.fontSize);
    }
  }
  return { w: w, lebarDok: document.documentElement.scrollWidth, keluar: keluar.slice(0, 15), kecil: kecil.slice(0, 25), isian: isian.slice(0, 15) };
})()`;

async function ukur(page: Page) {
  return (await page.evaluate(SKRIP_UKUR)) as { w: number; lebarDok: number; keluar: string[]; kecil: string[]; isian: string[] };
}

let browser: Browser;
async function foto(halaman: string, jalur: string, opsi: { aksi?: (p: Page) => Promise<void>; tab?: boolean; perangkat?: string[] } = {}) {
  for (const [nama, kode] of PERANGKAT) {
    if (opsi.perangkat && !opsi.perangkat.includes(kode)) continue;
    const ctx = await browser.newContext({ ...devices[nama], locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
    const page = await ctx.newPage();
    const galat: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error' && !/Failed to load resource.*(404|youtube)|favicon/i.test(m.text())) galat.push(m.text().slice(0, 140));
    });
    page.on('pageerror', (e) => galat.push(`pageerror ${e.message.slice(0, 140)}`));
    await page.goto(`${BASE}${jalur}`, { waitUntil: 'networkidle', timeout: 180_000 }).catch(() => undefined);
    await tunggu(800);
    if (opsi.aksi) await opsi.aksi(page).catch((e) => galat.push(`aksi uji: ${String(e).slice(0, 100)}`));
    const simpan = async (label: string) => {
      await tunggu(400);
      const m = await ukur(page);
      await page.screenshot({ path: `${KELUAR}/${label}-${kode}.png`, fullPage: true });
      hasil.push({ halaman: label, perangkat: nama, lebar: m.w, lebarDokumen: m.lebarDok, keluarLayar: m.keluar, sentuhKecil: m.kecil, isianKecil: m.isian, galat: [...galat] });
      const tanda = [m.lebarDok > m.w + 1 ? `MELEBAR ${m.lebarDok}px` : '', m.keluar.length ? `${m.keluar.length} keluar` : '', m.kecil.length ? `${m.kecil.length} sentuh<24` : '', m.isian.length ? `${m.isian.length} isian<16px` : '', galat.length ? `${galat.length} galat` : ''].filter(Boolean).join(', ');
      console.log(`  ${label.padEnd(28)} ${nama.padEnd(10)} ${tanda || 'ok'}`);
    };
    if (opsi.tab) {
      const tab = page.getByRole('tab');
      const n = await tab.count();
      if (n === 0) await simpan(halaman);
      for (let i = 0; i < n; i++) {
        await tab.nth(i).click();
        await simpan(`${halaman}-tab${i + 1}`);
      }
    } else {
      await simpan(halaman);
    }
    await ctx.close();
  }
}

async function api(jalur: string, badan: unknown = {}) {
  const r = await fetch(`${BASE}${jalur}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(badan) });
  if (!r.ok) throw new Error(`${jalur} → ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.json().catch(() => ({}));
}

async function serentak(tugas: (() => Promise<unknown>)[], lebar = 6) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(lebar, tugas.length) }, async () => { while (i < tugas.length) await tugas[i++](); }));
}

async function soalTes(testDefinitionId: string) {
  const items = await prisma.testItem.findMany({
    where: { testDefinitionId, isActive: true },
    orderBy: { itemNumber: 'asc' },
    select: { id: true, payload: true, options: { select: { optionKey: true }, orderBy: { optionKey: 'asc' } } },
  });
  return items.map((it) => ({ id: it.id, bagian: (it.payload as { bagian?: number } | null)?.bagian ?? null, opsi: it.options.map((o) => o.optionKey) }));
}

async function main() {
  await pastikanStaging({ server: BASE });
  mkdirSync(KELUAR, { recursive: true });
  const admin = await prisma.hrdUser.findFirstOrThrow({ where: { email: 'uji.admin@contoh.test' } });
  const lowongan = await prisma.position.findFirstOrThrow({ where: { name: 'Staff Quality Control (Contoh)' }, select: { id: true } });
  browser = await chromium.launch();

  // ── /t ────────────────────────────────────────────────────────────────────
  let sesiId = id.sesiPonsel ?? '';
  if (BAGIAN.includes('t')) {
  console.log('/t — halaman kandidat');
  const email = surel('kandidat');
  const { session, link } = await createTestSession({
    testCodes: ['PAPI', 'DISC', 'BELBIN', 'KRAEPELIN_KOTAK', 'CFIT'],
    invitedEmail: email,
    validForDays: 1,
    createdById: admin.id,
    positionId: lowongan.id,
  });
  id.sesi.push(session.id);
  id.sesiPonsel = sesiId = session.id;
  simpanId();
  const t = new URL(link).pathname;
  const token = t.split('/t/')[1];
  await foto('t-pembuka', t);
  await foto('t-data-diri', `${t}/profile`);
  const kandidat = await prisma.candidate.create({ data: { fullName: 'UJI-AUDIT — Kandidat Ponsel Dengan Nama Yang Cukup Panjang', email } });
  id.kandidat!.push(kandidat.id);
  simpanId();
  await prisma.testSession.update({ where: { id: session.id }, data: { candidateId: kandidat.id, status: 'PROFILE_COMPLETED' } });
  await foto('t-daftar-tes', t);

  const attempts = await prisma.testAttempt.findMany({
    where: { testSessionId: session.id },
    orderBy: { sequence: 'asc' },
    select: { id: true, testDefinitionId: true, testDefinition: { select: { code: true, config: true } } },
  });
  const jalurApi = `/api/candidate/${token}/attempt`;
  for (const a of attempts) {
    const kode = a.testDefinition.code.toLowerCase().replace('_kotak', '');
    const halamanTes = `${t}/test/${a.id}`;
    await foto(`tes-${kode}-petunjuk`, halamanTes);
    await api(`${jalurApi}/${a.id}/start`);
    const soal = await soalTes(a.testDefinitionId);
    const jawab = (s: (typeof soal)[number], answer: unknown) => api(`${jalurApi}/${a.id}/answer`, { testItemId: s.id, answer, timeSpentMs: 800 });
    if (a.testDefinition.code === 'CFIT') {
      const cfg = a.testDefinition.config as { bagian: { nomor: number; jumlahJawaban?: number }[] };
      for (const b of cfg.bagian) {
        if (b.nomor === 2) await foto('tes-cfit-layar-bagian2', halamanTes);
        await api(`${jalurApi}/${a.id}/bagian/${b.nomor}`);
        if (b.nomor === 1) await foto('tes-cfit-soal-bagian1', halamanTes);
        if (b.nomor === 2) {
          await foto('tes-cfit-soal-bagian2', halamanTes, {
            aksi: async (p) => {
              const op = p.getByRole('button', { name: /^[a-f]$/ });
              await op.nth(0).click();
              await op.nth(1).click();
            },
          });
        }
        const n = b.jumlahJawaban ?? 1;
        for (const s of soal.filter((x) => x.bagian === b.nomor)) await jawab(s, { pilihan: n === 1 ? s.opsi[0] : s.opsi.slice(0, n) });
        await api(`${jalurApi}/${a.id}/bagian/${b.nomor}`, { tutup: true });
      }
      await api(`${jalurApi}/${a.id}/submit`);
      continue;
    }
    await foto(`tes-${kode}-soal`, halamanTes);
    if (a.testDefinition.code === 'KRAEPELIN_KOTAK') {
      await closeAttempt(a.id, 'MANUAL');
      continue;
    }
    // Paling banyak 6 serentak, seperti E2E: 90 permintaan sekaligus dari satu
    // laptop menghabiskan kolam sambungan (P2028), bukan pola kandidat.
    await serentak(
      soal.map((s, i) => () =>
        a.testDefinition.code === 'PAPI'
          ? jawab(s, { choice: s.opsi[i % 2] })
          : a.testDefinition.code === 'DISC'
            ? jawab(s, { most: s.opsi[0], least: s.opsi[s.opsi.length - 1] })
            : jawab(s, { allocations: { [s.opsi[0]]: 4, [s.opsi[1]]: 3, [s.opsi[2]]: 2, [s.opsi[3]]: 1 } }),
      ),
    );
    await api(`${jalurApi}/${a.id}/submit`);
  }
  await foto('t-selesai', `${t}/done?reason=submitted`);
  }

  // ── /s ────────────────────────────────────────────────────────────────────
  if (BAGIAN.includes('s')) {
    console.log('\n/s — prescreening & data diri');
    // Prescreening hanya terbit untuk lamaran di tab Lolos CV (G3) — lamaran uji.
    const lamaran = await createManualApplication(
      { source: 'REFERENSI', applicantEmail: surel('pelamar'), applicantName: 'UJI-AUDIT — Pelamar Ponsel', positionId: lowongan.id },
      { olehId: admin.id, paksa: true },
    );
    id.lamaran.push(lamaran.id);
    simpanId();
    await tandaiLolosCv({ lamaranId: lamaran.id, olehId: admin.id, positionId: lowongan.id, telepon: '081234567890' });
    // Tes teknis memakai komponen halaman yang SAMA dengan prescreening; tautannya
    // menuntut tab Tes teknis (G4), jadi diwakili dua halaman ini.
    for (const [jenis, label] of [
      [JenisTautan.PRESCREENING, 's-prescreening'],
      [JenisTautan.FORM, 's-data-diri'],
    ] as const) {
      const tt = await terbitkanTautan({
        applicationId: jenis === JenisTautan.PRESCREENING ? lamaran.id : null,
        positionId: lowongan.id,
        nama: 'UJI-AUDIT — Kandidat Ponsel',
        email: surel(label),
        jenis,
        olehId: admin.id,
        validForDays: 1,
      });
      id.tautan!.push(tt.id);
      simpanId();
      const jalur = new URL(tt.link).pathname;
      await foto(label, jalur);
      // Menekan tombol maju tanpa mengisi: pesan isian wajib harus terbaca di layar kecil.
      await foto(`${label}-galat-isian`, jalur, {
        perangkat: ['se', 'ipad'],
        aksi: async (p) => {
          const maju = p.getByRole('button', { name: /^(Lanjut|Berikutnya|Kirim jawaban|Saya setuju)/ }).last();
          await maju.click({ timeout: 10_000 });
        },
      });
    }
  }

  // ── /u ────────────────────────────────────────────────────────────────────
  if (BAGIAN.includes('u')) {
    console.log('\n/u — hasil untuk user');
    await tunggu(3_000); // penilaian berjalan sesudah kirim
    const user = await prisma.positionUser.create({
      data: { positionId: lowongan.id, nama: 'UJI-AUDIT — Penilai Ponsel', email: surel('penilai'), peran: 'Manajer Uji' },
    });
    id.penilai!.push(user.id);
    simpanId();
    const kirimHasil = await kirimHasilKeSatuUser({ sessionId: sesiId, positionUserId: user.id, hari: 1, olehId: admin.id });
    const tautanHasil = await prisma.resultLink.findFirstOrThrow({ where: { testSessionId: sesiId, positionUserId: user.id }, select: { tokenId: true } });
    console.log(`  tautan hasil: ${kirimHasil.bagian.join(', ')} (surat ${kirimHasil.terkirim ? 'tercatat' : 'tidak terkirim'} — mode tahan)`);
    await foto('u-hasil', new URL(rebuildResultLink(tautanHasil.tokenId)).pathname, { tab: true });
  }

  await browser.close();
  writeFileSync(`${KELUAR}/laporan.json`, JSON.stringify(hasil, null, 2));
  const masalah = hasil.filter((h) => h.lebarDokumen > h.lebar + 1 || h.keluarLayar.length || h.galat.length);
  console.log(`\n${hasil.length} tangkapan layar · ${masalah.length} dengan halaman melebar / elemen keluar / galat. Rincian: ${KELUAR}/laporan.json`);
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  simpanId();
  await browser?.close().catch(() => undefined);
  await prisma.$disconnect();
  process.exit(2);
});
