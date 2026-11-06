/** Langkah kandidat & HRD yang dipakai beberapa bagian E2E. */
import type { Browser, Page } from '@playwright/test';
import { expect, type Hrd, type KandidatUji } from '../bantu/uji';
import { naskahBawaan } from '../../src/lib/template-kiriman';
import { coba } from './_e2e';

/** Isi semua isian yang tampil dengan nilai wajar, lalu "Kirim jawaban" (dari uji rilis 9i). */
export async function isiDanKirim(page: Page) {
  for (const t of await page.locator('textarea:visible').all()) await t.fill('Jawaban uji E2E.');
  for (const i of await page.locator('input:visible').all()) {
    const tipe = (await i.getAttribute('type')) ?? 'text';
    if (tipe === 'radio' || tipe === 'checkbox' || tipe === 'hidden') continue;
    if ((await i.inputValue()) !== '') continue;
    const konteks = await i.evaluate((el) => el.parentElement?.parentElement?.textContent ?? '');
    if (tipe === 'url' || /tautan|link|url/i.test(`${(await i.getAttribute('placeholder')) ?? ''} ${konteks}`)) await i.fill('https://contoh.test/portofolio');
    else if (tipe === 'email') await i.fill('uji-e2e.isi@contoh.test');
    else if (tipe === 'date') await i.fill('2026-11-01');
    else if ((await i.getAttribute('inputmode')) === 'numeric') await i.fill('1000000');
    else await i.fill('Jawaban uji');
  }
  const grup = new Set<string>();
  for (const r of await page.locator('input[type=radio]:visible, input[type=checkbox]:visible').all()) {
    const n = (await r.getAttribute('name')) ?? '';
    if (grup.has(n)) continue;
    grup.add(n);
    await r.check();
  }
  for (const s of await page.locator('select:visible').all()) {
    for (const o of await s.locator('option').all()) {
      const v = await o.getAttribute('value');
      if (v) {
        await s.selectOption(v);
        break;
      }
    }
  }
  for (const b of await page.getByRole('button', { name: 'Ya', exact: true }).all()) await b.click();
  // Tautan berlangkah (formulir data diri): "Lanjut" sampai tombol kirim muncul.
  for (let i = 0; i < 12; i++) {
    const kirimBtn = page.getByRole('button', { name: /Kirim jawaban|Saya setuju|Setuju/ });
    if ((await kirimBtn.count()) > 0 && (await kirimBtn.first().isVisible())) {
      await kirimBtn.first().click();
      return;
    }
    const lanjut = page.getByRole('button', { name: /^Lanjut/ });
    if ((await lanjut.count()) === 0) break;
    await lanjut.first().click();
    await page.waitForTimeout(300);
  }
}

/** Kandidat membuka tautan /s/ di peramban (ponsel) dan mengirim jawabannya. */
export async function jawabTautan(browser: Browser, tautan: string) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const page = await ctx.newPage();
  await page.goto(tautan);
  await isiDanKirim(page);
  await expect(page.getByRole('heading', { name: /Terkirim|Terima kasih/ })).toBeVisible({ timeout: 30_000 });
  await ctx.close();
}

/** Prescreening lewat aplikasi: Email (surat ditahan) atau WhatsApp (antrean → tautan). */
export async function kirimPrescreening(hrd: Hrd, k: KandidatUji, saluran: 'EMAIL' | 'WHATSAPP') {
  const n = naskahBawaan({ jenis: 'PRESCREENING', saluran, adaSow: false });
  return coba(hrd.api, '/api/hrd/kiriman', {
    action: 'KIRIM',
    jenis: 'PRESCREENING',
    lamaranId: k.id,
    saluran,
    ...(saluran === 'EMAIL' ? { perihal: n.perihal } : {}),
    isi: n.isi,
  });
}

/**
 * "Tidak lolos" lewat jalur yang dipilih server untuk keadaan kandidat — layar
 * membaca jalurnya dari baris (`pilihTidakLolos`); di sini dicoba berurutan,
 * jalur yang salah ditolak 409 tanpa menulis apa pun.
 */
export async function tidakLolos(hrd: Hrd, k: KandidatUji, kabar: 'EMAIL' | 'WHATSAPP' | 'TIDAK' = 'TIDAK') {
  const n = kabar === 'TIDAK' ? null : naskahBawaan({ jenis: 'PENOLAKAN', saluran: kabar });
  let akhir = { status: 0, json: {} as Record<string, unknown>, jalur: '' };
  for (const action of ['TOLAK_PRESCREENING', 'TOLAK_HASIL_TES', 'TOLAK_SEBELUM_TES', 'ABAIKAN']) {
    const r = await coba(hrd.api, `/api/hrd/lamaran/${k.id}`, {
      action,
      kabar,
      alasanKode: 'TEKNIS_BELUM_SESUAI',
      note: 'Uji E2E',
      positionId: k.positionId,
      ...(n ? { perihal: n.perihal ?? null, isi: n.isi } : {}),
    });
    akhir = { ...r, jalur: action };
    if (r.status !== 409 || !/sudah berubah/i.test(String(r.json.message ?? ''))) break;
  }
  return akhir;
}
