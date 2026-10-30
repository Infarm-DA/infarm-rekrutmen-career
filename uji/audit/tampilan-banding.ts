/**
 * Bukti sebelum/sesudah perbaikan tampilan ponsel — STAGING SAJA, surat DITAHAN.
 *
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/tampilan-banding.ts siapkan
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/tampilan-banding.ts foto sebelum
 *   … perbaikan …
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/tampilan-banding.ts foto sesudah
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/tampilan-banding.ts banding
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/bersihkan.ts --hapus
 *
 * `siapkan` membuat data sekali (supaya kedua putaran memotret data yang sama)
 * dan mencoba mereproduksi temuan 5: galat konsol di layar CFIT bagian 2 pada
 * ukuran iPhone SE — isi pesannya disimpan.
 * `foto` memotret: data diri /t, soal DISC, tabel & radar Belbin dan tabel
 * CFIT di /u, formulir data diri /s — di iPhone SE, Galaxy S8, iPhone 13,
 * iPad Mini, dan DESKTOP 1440×900, beserta ukurannya.
 * `banding` membandingkan PNG desktop sebelum vs sesudah byte demi byte, dan
 * menulis ringkasan ukuran ke laporan.md.
 */
import { pastikanStaging } from './_pengaman';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, devices, type BrowserContextOptions, type Page } from 'playwright-core';
import { JenisTautan } from '@prisma/client';
import { prisma } from '../../src/lib/prisma';
import { createTestSession } from '../../src/lib/sessions';
import { terbitkanTautan } from '../../src/lib/screening-link';
import { kirimHasilKeSatuUser } from '../../src/lib/hasil-link';
import { rebuildResultLink } from '../../src/lib/hasil-token';
import { BASE } from './_server';

const KELUAR = 'uji/hasil/tampilan-banding';
const DATA = `${KELUAR}/data.json`;
const BERKAS_ID = 'uji/hasil/audit-ids.json';
type Id = { lamaran: string[]; sesi: string[]; kandidat?: string[]; penilai?: string[]; tautan?: string[] };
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
const surel = (l: string) => `uji-audit.banding.${STAMP}.${l}@contoh.test`;

const PERANGKAT: [string, BrowserContextOptions][] = [
  ['se', devices['iPhone SE']],
  ['s8', devices['Galaxy S8']],
  ['ip13', devices['iPhone 13']],
  ['ipad', devices['iPad Mini']],
  ['desktop', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }],
];

type Data = { profil: string; disc: string; u: string; s: string };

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

async function siapkan() {
  const admin = await prisma.hrdUser.findFirstOrThrow({ where: { email: 'uji.admin@contoh.test' } });
  const lowongan = await prisma.position.findFirstOrThrow({ where: { name: 'Staff Quality Control (Contoh)' }, select: { id: true } });

  // Sesi A: belum mengisi data diri — halaman /t/…/profile.
  const a = await createTestSession({ testCodes: ['DISC'], invitedEmail: surel('profil'), validForDays: 2, createdById: admin.id, positionId: lowongan.id });
  id.sesi.push(a.session.id);
  simpanId();

  // Sesi B: Belbin & CFIT selesai (untuk /u), DISC berjalan (layar soal).
  const email = surel('kandidat');
  const b = await createTestSession({ testCodes: ['BELBIN', 'CFIT', 'DISC'], invitedEmail: email, validForDays: 2, createdById: admin.id, positionId: lowongan.id });
  id.sesi.push(b.session.id);
  const kandidat = await prisma.candidate.create({ data: { fullName: 'UJI-AUDIT — Kandidat Banding', email } });
  id.kandidat!.push(kandidat.id);
  simpanId();
  await prisma.testSession.update({ where: { id: b.session.id }, data: { candidateId: kandidat.id, status: 'PROFILE_COMPLETED' } });
  const t = new URL(b.link).pathname;
  const jalurApi = `/api/candidate/${t.split('/t/')[1]}/attempt`;
  const attempts = await prisma.testAttempt.findMany({
    where: { testSessionId: b.session.id },
    orderBy: { sequence: 'asc' },
    select: { id: true, testDefinitionId: true, testDefinition: { select: { code: true, config: true } } },
  });
  let discId = '';
  const browser = await chromium.launch();
  const galatCfit: string[] = [];
  for (const at of attempts) {
    const kode = at.testDefinition.code;
    if (kode === 'DISC') {
      await api(`${jalurApi}/${at.id}/start`);
      discId = at.id;
      continue;
    }
    await api(`${jalurApi}/${at.id}/start`);
    const soal = await soalTes(at.testDefinitionId);
    const jawab = (s: (typeof soal)[number], answer: unknown) => api(`${jalurApi}/${at.id}/answer`, { testItemId: s.id, answer, timeSpentMs: 800 });
    if (kode === 'BELBIN') {
      await serentak(soal.map((s) => () => jawab(s, { allocations: { [s.opsi[0]]: 4, [s.opsi[1]]: 3, [s.opsi[2]]: 2, [s.opsi[3]]: 1 } })));
    } else {
      const cfg = at.testDefinition.config as { bagian: { nomor: number; jumlahJawaban?: number }[] };
      for (const bg of cfg.bagian) {
        if (bg.nomor === 2) {
          // Temuan 5: layar instruksi CFIT bagian 2 di iPhone SE, dua kali, pesan konsol disimpan.
          for (let ulang = 1; ulang <= 2; ulang++) {
            const ctx = await browser.newContext({ ...devices['iPhone SE'], locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
            const p = await ctx.newPage();
            p.on('console', (m) => { if (m.type() === 'error') galatCfit.push(`[percobaan ${ulang}] console: ${m.text()}`); });
            p.on('pageerror', (e) => galatCfit.push(`[percobaan ${ulang}] pageerror: ${e.stack ?? e.message}`));
            p.on('requestfailed', (q) => galatCfit.push(`[percobaan ${ulang}] requestfailed: ${q.url()} ${q.failure()?.errorText}`));
            await p.goto(`${BASE}${t}/test/${at.id}`, { waitUntil: 'networkidle', timeout: 180_000 }).catch((e) => galatCfit.push(`goto: ${e}`));
            await tunggu(3_000);
            await p.screenshot({ path: `${KELUAR}/temuan5-cfit-layar-bagian2-se-${ulang}.png`, fullPage: true });
            await ctx.close();
          }
        }
        await api(`${jalurApi}/${at.id}/bagian/${bg.nomor}`);
        const n = bg.jumlahJawaban ?? 1;
        for (const s of soal.filter((x) => x.bagian === bg.nomor)) await jawab(s, { pilihan: n === 1 ? s.opsi[0] : s.opsi.slice(0, n) });
        await api(`${jalurApi}/${at.id}/bagian/${bg.nomor}`, { tutup: true });
      }
    }
    await api(`${jalurApi}/${at.id}/submit`);
  }
  await browser.close();
  writeFileSync(`${KELUAR}/temuan5-galat.txt`, galatCfit.length ? galatCfit.join('\n') : 'Tidak ada galat konsol, pageerror, maupun permintaan gagal dalam 2 percobaan.');
  console.log(`temuan 5: ${galatCfit.length} catatan galat (lihat ${KELUAR}/temuan5-galat.txt)`);

  await tunggu(3_000);
  const user = await prisma.positionUser.create({ data: { positionId: lowongan.id, nama: 'UJI-AUDIT — Penilai Banding', email: surel('penilai'), peran: 'Manajer Uji' } });
  id.penilai!.push(user.id);
  simpanId();
  await kirimHasilKeSatuUser({ sessionId: b.session.id, positionUserId: user.id, hari: 2, olehId: admin.id });
  const rl = await prisma.resultLink.findFirstOrThrow({ where: { testSessionId: b.session.id, positionUserId: user.id }, select: { tokenId: true } });

  const s = await terbitkanTautan({ positionId: lowongan.id, nama: 'UJI-AUDIT — Kandidat Banding', email: surel('form'), jenis: JenisTautan.FORM, olehId: admin.id, validForDays: 2 });
  id.tautan!.push(s.id);
  simpanId();

  const data: Data = {
    profil: `${new URL(a.link).pathname}/profile`,
    disc: `${t}/test/${discId}`,
    u: new URL(rebuildResultLink(rl.tokenId)).pathname,
    s: new URL(s.link).pathname,
  };
  writeFileSync(DATA, JSON.stringify(data, null, 2));
  console.log('data siap:', DATA);
}

// Diukur di peramban sebagai TEKS (tsx menyisipkan __name ke fungsi).
const UKUR = `(() => {
  var hasil = {};
  var isian = Array.prototype.slice.call(document.querySelectorAll('input:not([type=hidden]):not([type=radio]):not([type=checkbox]), select, textarea'))
    .filter(function (e) { return e.getBoundingClientRect().width > 0; });
  hasil.isianKecil = isian.filter(function (e) { return parseFloat(getComputedStyle(e).fontSize) < 16; }).length + '/' + isian.length;
  var radio = Array.prototype.slice.call(document.querySelectorAll('input[type=radio]')).filter(function (e) { return e.getBoundingClientRect().width > 0; });
  if (radio.length) hasil.tinggiSentuhRadio = Math.round(Math.min.apply(null, radio.map(function (e) { return (e.closest('label') || e).getBoundingClientRect().height; })));
  var tabel = Array.prototype.slice.call(document.querySelectorAll('[data-panel-hasil]:not([hidden]) table'));
  if (tabel.length) hasil.tabelMeluber = tabel.map(function (t) { var w = t.parentElement; while (w && ['auto','scroll'].indexOf(getComputedStyle(w).overflowX) < 0) w = w.parentElement; w = w || t.parentElement; return Math.round(w.scrollWidth) + '>' + Math.round(w.clientWidth); }).filter(function (x) { var p = x.split('>'); return +p[0] > +p[1] + 1; }).length + '/' + tabel.length;
  var lbl = Array.prototype.slice.call(document.querySelectorAll('[data-panel-hasil]:not([hidden]) svg text'))
    .filter(function (e) { return e.getAttribute('font-weight') === '600'; });
  if (lbl.length) hasil.tinggiLabelRadarPx = Math.round(lbl[0].getBoundingClientRect().height / (lbl[0].querySelectorAll('tspan').length > 2 ? 2 : 1) * 10) / 10;
  hasil.lebarDokumen = document.documentElement.scrollWidth + '/' + window.innerWidth;
  return hasil;
})()`;

async function foto(label: string) {
  const data = JSON.parse(readFileSync(DATA, 'utf8')) as Data;
  const dir = `${KELUAR}/${label}`;
  mkdirSync(dir, { recursive: true });
  const ukuran: Record<string, unknown> = {};
  const browser = await chromium.launch();
  const ambil = async (nama: string, jalur: string, aksi?: (p: Page) => Promise<void>) => {
    for (const [kode, opsi] of PERANGKAT) {
      const ctx = await browser.newContext({ ...opsi, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
      const p = await ctx.newPage();
      await p.goto(`${BASE}${jalur}`, { waitUntil: 'networkidle', timeout: 180_000 });
      await tunggu(600);
      if (aksi) await aksi(p);
      await tunggu(400);
      ukuran[`${nama}/${kode}`] = await p.evaluate(UKUR);
      await p.screenshot({ path: `${dir}/${nama}-${kode}.png`, fullPage: true });
      await ctx.close();
    }
    console.log(`  ${nama}`);
  };
  const tab = (teks: RegExp) => async (p: Page) => {
    await p.getByRole('tab', { name: teks }).click();
  };
  await ambil('t1-data-diri-t', data.profil);
  await ambil('t1-data-diri-s', data.s);
  await ambil('t2-disc-soal', data.disc);
  await ambil('t3-u-belbin', data.u, tab(/Belbin/));
  await ambil('t3-u-cfit', data.u, tab(/CFIT/));
  await browser.close();
  writeFileSync(`${dir}/ukuran.json`, JSON.stringify(ukuran, null, 2));
}

function banding() {
  const s = JSON.parse(readFileSync(`${KELUAR}/sebelum/ukuran.json`, 'utf8')) as Record<string, Record<string, unknown>>;
  const d = JSON.parse(readFileSync(`${KELUAR}/sesudah/ukuran.json`, 'utf8')) as Record<string, Record<string, unknown>>;
  const baris: string[] = ['| Halaman / perangkat | Sebelum | Sesudah |', '|---|---|---|'];
  for (const k of Object.keys(s)) baris.push(`| ${k} | ${JSON.stringify(s[k])} | ${JSON.stringify(d[k])} |`);
  const desktop = Object.keys(s).filter((k) => k.endsWith('/desktop')).map((k) => {
    const nama = k.replace('/desktop', '');
    const a = readFileSync(`${KELUAR}/sebelum/${nama}-desktop.png`);
    const b = readFileSync(`${KELUAR}/sesudah/${nama}-desktop.png`);
    return `| ${nama} | ${a.equals(b) ? 'IDENTIK (byte sama)' : `BERBEDA (${a.length} vs ${b.length} byte)`} |`;
  });
  const teks = ['# Sebelum vs sesudah', '', '## Ukuran', '', ...baris, '', '## Desktop 1440×900', '', '| Halaman | Hasil |', '|---|---|', ...desktop, ''].join('\n');
  writeFileSync(`${KELUAR}/laporan.md`, teks);
  console.log(teks);
}

async function main() {
  await pastikanStaging({ server: BASE });
  mkdirSync(KELUAR, { recursive: true });
  const [mode, label] = process.argv.slice(2);
  if (mode === 'siapkan') await siapkan();
  else if (mode === 'foto' && (label === 'sebelum' || label === 'sesudah')) await foto(label);
  else if (mode === 'banding') banding();
  else throw new Error('Pakai: siapkan | foto sebelum | foto sesudah | banding');
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  simpanId();
  await prisma.$disconnect();
  process.exit(2);
});
