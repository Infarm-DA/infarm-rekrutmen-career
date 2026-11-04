/**
 * Potret tampilan Interview & Hasil interview SEKARANG — bahan mockup.
 * STAGING SAJA, surat DITAHAN. Tidak ada tombol akhir yang ditekan: setiap
 * jendela ditutup lewat Esc/Batal sesudah dipotret.
 *
 *   UJI_BASE=http://localhost:3500 SURAT_UJI_BERKAS=uji/hasil/surat-dev-staging.jsonl \
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/mockup-interview/foto.ts
 *
 * Membaca uji/hasil/mockup-interview/_data.json (ditulis isi-data.ts). Setiap
 * gambar (atau sebab gagalnya) dicatat ke _daftar.json; index.html disusun dari
 * situ di akhir.
 */
import { BASE, buka, diam, masuk, mulai, selesai, tamu, tunggu } from '../screenshot/_bersama';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Locator, Page } from 'playwright-core';
import { suratHtml } from '../../src/lib/surat-html';

const AKAR = 'uji/hasil/mockup-interview';
const data = JSON.parse(readFileSync(join(AKAR, '_data.json'), 'utf8')) as {
  lowongan: { id: string; posisi: string };
  users: { id: string; nama: string; email: string }[];
  kandidat: Record<string, { nama: string; email: string; sessionId: string; uLink?: Record<string, string> }>;
};
const K = (l: string) => data.kandidat[l];
const L = data.lowongan;

type Entri = { berkas?: string; judul: string; ket: string; gagal?: string };
const daftar: Entri[] = [];
const dialog = (p: Page) => p.locator('[role="dialog"][aria-modal="true"]').last();

async function potret(p: Page, berkas: string, judul: string, ket: string, o: { penuh?: boolean; klip?: Locator } = {}) {
  const jalur = join(AKAR, berkas);
  if (o.klip) await o.klip.screenshot({ path: jalur });
  else {
    if (o.penuh) {
      await p.evaluate(() => window.scrollTo(0, 0));
      await tunggu(250);
    }
    await p.screenshot({ path: jalur, fullPage: !!o.penuh });
  }
  daftar.push({ berkas, judul, ket });
  console.log(`  ✓ ${berkas}`);
}
function gagal(judul: string, sebab: string) {
  daftar.push({ judul, ket: '', gagal: sebab });
  console.log(`  ✗ ${judul}: ${sebab}`);
}
async function coba(judul: string, f: () => Promise<void>) {
  try {
    await f();
  } catch (e) {
    gagal(judul, String(e instanceof Error ? e.message : e).split('\n')[0].slice(0, 300));
  }
}

/** Potret isi jendela yang bergulir, satu layar per gambar (berkas -gulir-N). */
async function gulirDialog(p: Page, dasar: string, judul: string) {
  const wadah = await dialog(p).evaluateHandle((d) => {
    const semua = [d, ...Array.from(d.querySelectorAll('*'))] as HTMLElement[];
    return (
      semua
        .filter((e) => e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY))
        .sort((a, z) => z.clientHeight - a.clientHeight)[0] ?? null
    );
  });
  for (let i = 1; i <= 6; i++) {
    const lanjut = await wadah.evaluate((w) => {
      if (!w) return false;
      const e = w as HTMLElement;
      if (e.scrollTop + e.clientHeight >= e.scrollHeight - 4) return false;
      e.scrollTop += e.clientHeight - 80;
      return true;
    });
    if (!lanjut) break;
    await tunggu(400);
    await potret(p, dasar.replace(/\.png$/, `-gulir-${i}.png`), `${judul} (gulir ${i})`, 'Lanjutan isi jendela setelah digulir.');
  }
}

async function tutup(p: Page) {
  for (let i = 0; i < 4 && (await p.locator('[role="dialog"][aria-modal="true"]').count()); i++) {
    await p.keyboard.press('Escape');
    await tunggu(350);
  }
}

const baris = (p: Page, nama: string) => p.locator('tr', { hasText: nama }).first();
async function bukaMenu(p: Page, nama: string) {
  await baris(p, nama).getByRole('button', { name: /^Tindakan lain untuk/ }).click();
  await tunggu(500);
}
const tabUrl = (tab: string) => `/hrd/lamaran?tab=${tab}&posisi=${L.id}`;

async function main() {
  await mulai();
  const hrd = await masuk('admin');
  const p = await hrd.newPage();

  // ── 1–3. Tab Interview ───────────────────────────────────────────────────
  await coba('Tab Interview — daftar', async () => {
    await buka(p, tabUrl('INTERVIEW'));
    await potret(p, '01-tab-interview.png', 'Tab Interview — daftar', `Disaring ke lowongan "${L.posisi}". Tiga kandidat: belum dijadwalkan, terjadwal (formulir belum diisi), terjadwal (formulir sudah diisi).`, { penuh: true });
  });
  await coba('Tab Interview — semua posisi', async () => {
    await buka(p, '/hrd/lamaran?tab=INTERVIEW');
    await potret(p, '01b-tab-interview-semua-posisi.png', 'Tab Interview — semua posisi', 'Tanpa saringan posisi: ikut baris data uji lain di staging, untuk melihat kepadatan daftar.', { penuh: true });
  });
  await coba('Tab Interview — menu ⋯ (belum dijadwalkan)', async () => {
    await buka(p, tabUrl('INTERVIEW'));
    await bukaMenu(p, K('k1-belum-dijadwalkan').nama);
    await potret(p, '02-tab-interview-menu-belum-dijadwalkan.png', 'Tab Interview — menu ⋯, kandidat belum dijadwalkan', 'Menu tindakan lain pada baris yang belum punya jadwal.');
    await p.keyboard.press('Escape');
  });
  await coba('Tab Interview — menu ⋯ (terjadwal)', async () => {
    await buka(p, tabUrl('INTERVIEW'));
    await bukaMenu(p, K('k2-terjadwal').nama);
    await potret(p, '02b-tab-interview-menu-terjadwal.png', 'Tab Interview — menu ⋯, kandidat terjadwal', 'Menu tindakan lain pada baris yang sudah dijadwalkan.');
    await p.keyboard.press('Escape');
  });
  await coba('Tab Interview — aksi massal', async () => {
    await buka(p, tabUrl('INTERVIEW'));
    for (const l of ['k2-terjadwal', 'k2b-terjadwal-formulir-diisi']) await p.getByRole('checkbox', { name: `Pilih ${K(l).nama}` }).check();
    await tunggu(500);
    await potret(p, '03-tab-interview-aksi-massal.png', 'Tab Interview — dua baris dicentang', 'Bilah aksi massal: satu-satunya aksi massal di tab ini adalah "Kirim undangan interview…".');
  });

  // ── 6. Jendela kirim undangan massal ─────────────────────────────────────
  await coba('Jendela kirim undangan massal', async () => {
    await p.getByRole('button', { name: 'Kirim undangan interview…' }).click();
    await diam(p, 800);
    await potret(p, '06-kirim-undangan-massal.png', 'Jendela kirim undangan interview massal', 'Dibuka dari bilah aksi massal untuk dua kandidat terjadwal. Tidak dikirim.');
    await gulirDialog(p, '06-kirim-undangan-massal.png', 'Jendela kirim undangan interview massal');
    await tutup(p);
  });
  await coba('Tab Interview — centang semua', async () => {
    await buka(p, tabUrl('INTERVIEW'));
    await p.getByRole('checkbox', { name: /^Pilih semua yang ditampilkan/ }).check();
    await tunggu(500);
    await potret(p, '03b-tab-interview-centang-semua.png', 'Tab Interview — semua baris dicentang', 'Termasuk kandidat yang belum dijadwalkan.');
  });

  // ── 4. Tab Hasil interview ───────────────────────────────────────────────
  await coba('Tab Hasil interview — daftar', async () => {
    await buka(p, tabUrl('HASIL_INTERVIEW'));
    await potret(p, '04-tab-hasil-interview.png', 'Tab Hasil interview — daftar', 'Tiga kandidat: 1 dari 2 penilai mengisi; 3 dari 3 penilai mengisi; sudah Lolos tapi penawaran belum disiapkan. Tab ini tidak punya kotak centang (tidak ada aksi massal).', { penuh: true });
  });
  for (const [l, akhiran, ket] of [
    ['k3-satu-dari-dua', 'belum-dicatat', 'hasil belum dicatat'],
    ['k5-lolos', 'lolos', 'sudah Lolos, penawaran belum disiapkan'],
  ] as const) {
    await coba(`Tab Hasil interview — menu ⋯ (${ket})`, async () => {
      await buka(p, tabUrl('HASIL_INTERVIEW'));
      await bukaMenu(p, K(l).nama);
      await potret(p, `04b-tab-hasil-interview-menu-${akhiran}.png`, `Tab Hasil interview — menu ⋯, ${ket}`, 'Menu tindakan lain.');
      await p.keyboard.press('Escape');
    });
  }

  // ── 5. Atur jadwal & kirim (dari Progress rekrutmen) ────────────────────
  await coba('Atur jadwal & kirim — kosong', async () => {
    await buka(p, tabUrl('INTERVIEW'));
    await baris(p, K('k1-belum-dijadwalkan').nama).getByRole('button', { name: 'Atur jadwal & kirim' }).click();
    await diam(p, 1000);
    await potret(p, '05-atur-jadwal-kosong.png', 'Atur jadwal & kirim — keadaan awal', 'Kandidat belum dijadwalkan; jendela baru dibuka. User bercentang "ikut interview" sudah tercentang sebagai tamu.');
    await gulirDialog(p, '05-atur-jadwal-kosong.png', 'Atur jadwal & kirim — keadaan awal');
  });
  await coba('Atur jadwal & kirim — terisi', async () => {
    const d = dialog(p);
    const besok = new Date(Date.now() + 7 * 3600_000 + 4 * 86_400_000).toISOString().slice(0, 10);
    await d.getByLabel('Tanggal interview').fill(besok);
    const pilih = d.locator('select');
    // Dua select pertama = PilihJam (jam, menit), sesudahnya lama interview.
    // Pilih menurut NILAI: opsi pertama "--" mengosongkan jam dan ikut
    // mengosongkan tanggal (onUbah('') di PilihJam).
    await pilih.nth(0).selectOption('10');
    await pilih.nth(1).selectOption('00');
    await d.locator('#jadwal-lokasi').fill('Kantor Infarm Bogor, Ruang Rapat 2 (contoh)').catch(() => undefined);
    await d.locator('#jadwal-pewawancara').fill('Budi Santoso (contoh)').catch(() => undefined);
    await d.locator('#jadwal-catatan').fill('Mohon membawa KTP dan datang 15 menit lebih awal (contoh).').catch(() => undefined);
    await tunggu(500);
    await d.evaluate((e) => {
      const g = [e, ...Array.from(e.querySelectorAll('*'))].find((x) => (x as HTMLElement).scrollTop > 0) as HTMLElement | undefined;
      if (g) g.scrollTop = 0;
    });
    await potret(p, '05b-atur-jadwal-terisi.png', 'Atur jadwal & kirim — terisi (saluran bawaan)', 'Tanggal, jam, tempat, pewawancara, catatan diisi; saluran belum disentuh, jadi yang terpilih adalah bawaannya. Tidak disimpan.');
    await gulirDialog(p, '05b-atur-jadwal-terisi.png', 'Atur jadwal & kirim — terisi (saluran bawaan)');
    for (const [teks, akhiran] of [
      ['Email', 'email'],
      ['WhatsApp', 'wa'],
      ['Sudah dikabari di luar aplikasi', 'luar'],
    ] as const) {
      const tombol = d.getByRole('button', { name: teks, exact: true }).or(d.getByRole('radio', { name: teks })).first();
      const mati = await tombol.isDisabled().catch(() => false);
      const sebab = mati ? (await tombol.getAttribute('title').catch(() => null)) ?? 'tanpa keterangan' : '';
      if (!mati) await tombol.click();
      await tunggu(500);
      await d.getByText('Kabari kandidat lewat', { exact: false }).first().scrollIntoViewIfNeeded().catch(() => undefined);
      await d.getByRole('button', { name: 'Batal', exact: true }).scrollIntoViewIfNeeded().catch(() => undefined);
      await potret(
        p,
        `05c-atur-jadwal-saluran-${akhiran}.png`,
        `Atur jadwal & kirim — saluran ${teks}`,
        mati ? `Pilihan "${teks}" MATI (tidak bisa dipilih): ${sebab}.` : `Pilihan saluran "${teks}" dipilih; bagian bawah jendela.`,
      );
    }
    await tutup(p);
  });

  // ── 7. Tinjau hasil kandidat 3 & 4 ───────────────────────────────────────
  for (const [l, nn, ket] of [
    ['k3-satu-dari-dua', '07', '1 dari 2 penilai mengisi'],
    ['k4-semua-menilai', '07b', '3 penilai mengisi, rekomendasi berbeda'],
  ] as const) {
    await coba(`Tinjau hasil — ${ket}`, async () => {
      await buka(p, tabUrl('HASIL_INTERVIEW'));
      await bukaMenu(p, K(l).nama);
      await p.getByRole('menuitem', { name: /^Tinjau/ }).or(p.getByRole('button', { name: /^Tinjau/ })).first().click();
      await diam(p, 1500);
      const tab = dialog(p).getByRole('tab', { name: /Penilaian interview/ });
      if (await tab.count()) await tab.first().click();
      await diam(p, 1000);
      await potret(p, `${nn}-tinjau-hasil-penilaian-${l.split('-')[0]}.png`, `Tinjau hasil — tab Penilaian interview (${ket})`, `Kandidat ${K(l).nama}.`);
      await gulirDialog(p, `${nn}-tinjau-hasil-penilaian-${l.split('-')[0]}.png`, `Tinjau hasil — Penilaian interview (${ket})`);
      const papi = dialog(p).getByRole('tab', { name: /PAPI/ });
      if (l === 'k4-semua-menilai' && (await papi.count())) {
        await papi.first().click();
        await diam(p, 800);
        await potret(p, `${nn}c-tinjau-hasil-tab-papi.png`, 'Tinjau hasil — tab PAPI', 'Tab hasil tes di jendela yang sama, untuk perbandingan tata letak.');
      }
      await tutup(p);
    });
  }

  // ── 8. Halaman sesi ──────────────────────────────────────────────────────
  for (const [l, nn, ket] of [
    ['k3-satu-dari-dua', '08', 'hasil belum dicatat'],
    ['k5-lolos', '08b', 'Lolos — bagian Penawaran'],
  ] as const) {
    await coba(`Halaman sesi — ${ket}`, async () => {
      await buka(p, `/hrd/sessions/${K(l).sessionId}`);
      await potret(p, `${nn}-halaman-sesi-${l.split('-')[0]}-penuh.png`, `Halaman sesi — ${ket} (halaman penuh)`, `Kandidat ${K(l).nama}.`, { penuh: true });
      const judul = p.getByText('Tahap setelah interview', { exact: true });
      const bagian = judul.locator('xpath=ancestor::section[1]');
      if (await bagian.count()) {
        await bagian.scrollIntoViewIfNeeded();
        await potret(p, `${nn}-halaman-sesi-${l.split('-')[0]}-tahap-setelah-interview.png`, `Halaman sesi — Tahap setelah interview (${ket})`, 'Bagian pencatatan hasil wawancara, penawaran, masuk kerja.', { klip: bagian });
      } else gagal(`Halaman sesi — potongan Tahap setelah interview (${ket})`, 'bagian <section> tidak ditemukan; lihat gambar halaman penuh');
    });
  }

  // ── 9. Halaman user /u ───────────────────────────────────────────────────
  const uKosong = K('k3-satu-dari-dua').uLink?.[data.users[1].email];
  const uIsi = K('k4-semua-menilai').uLink?.[data.users[0].email];
  for (const [lebar, tinggi, label] of [
    [1440, 900, 'desktop'],
    [390, 844, 'ponsel'],
  ] as const) {
    const ctx = await tamu(lebar, tinggi);
    const u = await ctx.newPage();
    const nn = label === 'desktop' ? '09' : '09b';
    await coba(`/u ${label} — formulir kosong`, async () => {
      if (!uKosong) throw new Error('tautan /u penilai kedua kandidat 3 tidak tercatat');
      await buka(u, new URL(uKosong).pathname);
      await potret(u, `${nn}-u-${label}-pembuka.png`, `/u ${label} — tampilan awal`, `Lembar Kandidat milik ${data.users[1].nama}, kandidat ${K('k3-satu-dari-dua').nama}.`, { penuh: true });
      await u.getByRole('tab', { name: /Penilaian interview/ }).first().click();
      await diam(u, 600);
      await potret(u, `${nn}-u-${label}-formulir-kosong.png`, `/u ${label} — Penilaian interview, belum diisi`, 'Penilai ini belum mengisi; penilai lain disembunyikan sampai ia mengisi.', { penuh: true });
      await u.getByRole('tab', { name: /Prescreening/ }).first().click();
      await diam(u, 600);
      await potret(u, `${nn}-u-${label}-tab-prescreening.png`, `/u ${label} — tab Prescreening`, 'Keputusan prescreening (lewat WhatsApp) beserta tanggalnya.', { penuh: true });
      await u.getByRole('tab', { name: /PAPI/ }).first().click();
      await diam(u, 600);
      await potret(u, `${nn}-u-${label}-tab-papi.png`, `/u ${label} — tab hasil tes PAPI`, 'Satu tab hasil tes, untuk tata letak halaman.', { penuh: true });
    });
    await coba(`/u ${label} — sesudah mengisi`, async () => {
      if (!uIsi) throw new Error('tautan /u penilai pertama kandidat 4 tidak tercatat');
      await buka(u, new URL(uIsi).pathname);
      await u.getByRole('tab', { name: /Penilaian interview/ }).first().click();
      await diam(u, 600);
      await potret(u, `${nn}-u-${label}-sesudah-mengisi.png`, `/u ${label} — Penilaian interview, sudah diisi`, `Milik ${data.users[0].nama}, kandidat ${K('k4-semua-menilai').nama}; penilaian dua penilai lain terlihat.`, { penuh: true });
    });
    await u.close();
  }

  // ── 10. Email undangan (surat tertahan) ─────────────────────────────────
  await coba('Email undangan', async () => {
    const berkas = process.env.SURAT_UJI_BERKAS!;
    const surat = readFileSync(berkas, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((b) => JSON.parse(b) as { perihal: string; teks: string; tujuanAsli: string[]; waktu: string });
    const k2 = K('k2-terjadwal');
    // Surat interview ke alamat itu YANG MENYEBUT kandidat 2 — satu user menilai
    // beberapa kandidat, jadi "surat terakhir ke Budi" bisa milik kandidat lain.
    const pilih = (alamat: string) =>
      surat
        .filter((s) => s.tujuanAsli.some((t) => t.toLowerCase() === alamat.toLowerCase()) && /interview/i.test(s.perihal))
        .filter((s) => `${s.perihal}\n${s.teks}`.includes(k2.nama))
        .pop();
    const ctx = await tamu(900, 900);
    const e = await ctx.newPage();
    for (const [alamat, nn, siapa] of [
      [k2.email, '10', 'kandidat'],
      [data.users[0].email, '10b', 'user (penilai)'],
    ] as const) {
      const s = pilih(alamat);
      if (!s) {
        gagal(`Email undangan ke ${siapa}`, `tidak ada surat interview tertahan untuk ${alamat}`);
        continue;
      }
      const html = suratHtml(s.teks, { logoUrl: `${BASE}/logo-karier.png` });
      const kepala = `<div style="font:13px system-ui;background:#f4f4f5;border-bottom:1px solid #ddd;padding:10px 16px"><b>Perihal:</b> ${s.perihal.replace(/</g, '&lt;')}<br><b>Kepada:</b> ${alamat}<br><span style="color:#777">Surat TERTAHAN di staging (${s.waktu}) — dirender dari teksnya dengan suratHtml() yang sama dengan pengiriman.</span></div>`;
      const jalur = resolve(AKAR, `_surat-${nn}.html`);
      writeFileSync(jalur, kepala + html);
      await e.goto(pathToFileURL(jalur).href);
      await diam(e, 500);
      await potret(e, `${nn}-email-undangan-${siapa.split(' ')[0]}.png`, `Email undangan interview ke ${siapa}`, `Perihal "${s.perihal}". Undangan kandidat 2 (${k2.nama}).`, { penuh: true });
    }
    await e.close();
  });

  writeFileSync(join(AKAR, '_daftar.json'), JSON.stringify(daftar, null, 2));
  susunIndex();
  await selesai();
}

function susunIndex() {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const kartu = daftar
    .map((d) =>
      d.berkas
        ? `<figure><figcaption><b>${esc(d.berkas)}</b> — ${esc(d.judul)}<br><span>${esc(d.ket)}</span></figcaption><a href="${d.berkas}"><img src="${d.berkas}" loading="lazy" alt="${esc(d.judul)}"></a></figure>`
        : `<figure class="gagal"><figcaption><b>Tidak berhasil:</b> ${esc(d.judul)}<br><span>${esc(d.gagal ?? '')}</span></figcaption></figure>`,
    )
    .join('\n');
  writeFileSync(
    join(AKAR, 'index.html'),
    `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Interview sekarang</title>
<style>body{font:14px system-ui;margin:0 auto;max-width:1500px;padding:16px;background:#f5f5f4;color:#18181b}
figure{margin:0 0 28px;background:#fff;border:1px solid #e4e4e7;border-radius:8px;padding:12px}
figcaption{margin-bottom:8px}figcaption span{color:#52525b}img{max-width:100%;border:1px solid #e4e4e7}
.gagal{border-color:#fda4af;background:#fff1f2}</style>
<h1>Tampilan Interview &amp; Hasil interview — keadaan sekarang</h1>
<p>Branch progress-rekrutmen-ringkas, staging, ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB. Data uji berawalan "UJI-MOCKUP —". Klik gambar untuk ukuran asli.</p>
${kartu}</html>`,
  );
}

main().catch(async (e) => {
  console.error(e);
  writeFileSync(join(AKAR, '_daftar.json'), JSON.stringify(daftar, null, 2));
  susunIndex();
  await selesai();
  process.exit(1);
});

