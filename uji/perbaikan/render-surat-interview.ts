/**
 * Merender contoh email undangan interview ke BERKAS — tidak mengirim apa pun.
 *
 *   npx tsx uji/perbaikan/render-surat-interview.ts
 *
 * Dua contoh: lengkap (Tempat, catatan, formulir) dan tanpa Tempat — dua
 * keadaan yang dulu tampil berbeda (24 Oktober 2026). Penyusunnya yang SAMA
 * dengan pengirim (`suratUndanganInterview()` + `suratHtml()`), dengan logo
 * seperti dikirim dari laptop.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { logoBawaan, suratHtml } from '../../src/lib/surat-html';
import { suratUndanganInterview } from '../../src/lib/surat-interview';
import { NASKAH_UNDANGAN_INTERVIEW_EMAIL } from '../../src/lib/template-kiriman';
import { isiTemplateKiriman } from '../../src/lib/template-kiriman';
import { dataUndanganInterview } from '../../src/lib/template-wa';

const KELUAR = process.env.UJI_TANGKAP ?? 'uji/hasil/tangkap-perbaikan';
mkdirSync(KELUAR, { recursive: true });

const mulai = new Date('2026-11-02T02:00:00Z');
const data = dataUndanganInterview({ nama: 'Dani Pranayudha', posisi: 'Staff Data Analyst', mulai, lokasi: null });
const pembuka = { perihal: 'Undangan Interview — Infarm', isi: isiTemplateKiriman(NASKAH_UNDANGAN_INTERVIEW_EMAIL, data).teks };

const contoh = {
  lengkap: suratUndanganInterview({
    pembuka,
    mulai,
    lokasi: 'Kantor Infarm, Jl. Contoh No. 1, Bandung',
    catatan: 'Mohon membawa KTP dan datang 10 menit lebih awal.',
    tautanForm: 'https://infarm-rekrutmen.vercel.app/s/contoh-tautan-formulir.abcdef',
    formSampai: new Date('2026-11-01T10:00:00Z'),
    perubahan: false,
  }),
  'tanpa-tempat': suratUndanganInterview({
    pembuka,
    mulai,
    lokasi: null,
    catatan: null,
    tautanForm: null,
    formSampai: null,
    perubahan: false,
  }),
};

(async () => {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 720, height: 900 } });
  for (const [nama, s] of Object.entries(contoh)) {
    const html = suratHtml(s.teks, { logoUrl: logoBawaan('http://localhost:3200') });
    const berkas = `${KELUAR}/surat-interview-${nama}.html`;
    writeFileSync(berkas, html);
    writeFileSync(`${KELUAR}/surat-interview-${nama}.txt`, `Perihal: ${s.perihal}\n\n${s.teks}\n`);
    await page.setContent(html, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `${KELUAR}/surat-interview-${nama}.png`, fullPage: true });
    console.log(`  ${berkas}`);
  }
  await b.close();
})();
