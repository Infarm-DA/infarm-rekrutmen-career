/**
 * Uji tangan penyedia AI (7 Desember 2026) — dev:staging dijalankan dengan
 * AI_ALAMAT_TIRUAN=http://127.0.0.1:3999, jadi TIDAK ADA panggilan ke Anthropic/OpenAI.
 * Server tiruannya di spek ini: kunci berisi "salah" → 401, "saldo" → 429, "jalan" → 200.
 * Semua kunci di sini PALSU. Pengaturan staging dikembalikan `kembalikan.ts`.
 */
import { createServer, type Server } from 'node:http';
import { appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, prisma } from '../bantu/uji';

const OUT = join(__dirname, '..', '..', '..', 'penyedia-ai-2026-12-07');
const catat = (s: string) => appendFileSync(join(OUT, 'uji-tangan.txt'), `${s}\n`);

function tiruan(minta: string[]): Promise<Server> {
  const s = createServer((req, res) => {
    let badan = '';
    req.on('data', (d) => (badan += d));
    req.on('end', () => {
      minta.push(`${req.method} ${req.url}`);
      const k = `${req.headers.authorization ?? ''} ${String(req.headers['x-api-key'] ?? '')}`;
      const jawab = (status: number, isi: unknown) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(isi));
      if (k.includes('salah')) return jawab(401, { type: 'error', error: { type: 'authentication_error', message: 'GALAT-MENTAH invalid key' } });
      if (k.includes('saldo')) return jawab(429, { type: 'error', error: { type: 'rate_limit_error', code: 'credit_balance_exhausted', message: 'GALAT-MENTAH' } });
      const model = (JSON.parse(badan) as { model: string }).model;
      if (req.url === '/v1/messages')
        return jawab(200, { id: 'm', type: 'message', role: 'assistant', model, stop_reason: 'end_turn', stop_sequence: null, content: [{ type: 'text', text: 'JAWABAN TIRUAN CLAUDE' }], usage: { input_tokens: 1500, output_tokens: 600, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } });
      return jawab(200, { id: 'r', status: 'completed', model, output: [{ type: 'message', content: [{ type: 'output_text', text: 'JAWABAN TIRUAN OPENAI' }] }], usage: { input_tokens: 1500, output_tokens: 600 } });
    });
  });
  return new Promise((ok) => s.listen(3999, '127.0.0.1', () => ok(s)));
}

test('tab AI: Claude, OpenAI, Lainnya, kunci, galat, biaya, HRD biasa', async ({ admin, hrd1 }) => {
  writeFileSync(join(OUT, 'uji-tangan.txt'), '');
  const p = admin.page;
  const konsol: string[] = [];
  p.on('console', (m) => m.type() === 'error' && konsol.push(m.text()));
  p.on('pageerror', (e) => konsol.push(`pageerror ${e.message}`));
  await p.setViewportSize({ width: 1440, height: 900 });
  const foto = (n: string) => p.screenshot({ path: join(OUT, 'gambar', `${n}.png`), fullPage: true });
  const minta: string[] = [];
  const s = await tiruan(minta);
  const pilih = p.getByLabel('Penyedia & model');
  const galat = p.getByRole('alert').filter({ hasText: /\S/ });
  const ujiTombol = p.getByRole('button', { name: 'Uji dengan contoh hasil' });
  const pos = () => p.waitForResponse((r) => r.url().endsWith('/api/hrd/ai') && r.request().method() === 'POST');
  const pakai = async (v: string) => { const r = pos(); await pilih.selectOption(v); expect((await r).status()).toBe(200); await expect(pilih).toHaveValue(v); await expect(pilih).toBeEnabled(); };
  const kunci = async (penyedia: string, k: string) => {
    await p.getByRole('button', { name: 'Ganti kunci' }).click();
    const d = p.getByRole('dialog');
    await d.locator('select').selectOption(penyedia);
    await d.locator('input[type=password]').fill(k);
    await d.getByRole('button', { name: 'Simpan kunci' }).click();
    await expect(d).toHaveCount(0);
  };

  await p.goto('/hrd/pengaturan?tab=ai');
  await foto('01-awal');
  catat(`pilihan: ${(await pilih.locator('option').allInnerTexts()).join(' | ')}`);
  await expect(p.getByRole('button', { name: 'Ganti kunci' })).toBeEnabled();

  await pakai('ANTHROPIC|claude-sonnet-5-5');
  await expect(p.getByText('Belum bisa ON: Isi kunci API dulu.')).toBeVisible();
  await expect(ujiTombol).toBeDisabled();
  catat('Claude tanpa kunci: ON & Uji mati, "Isi kunci API dulu."');

  // Kunci palsu → tersimpan terenkripsi, tampil ••••.
  await p.getByRole('button', { name: 'Ganti kunci' }).click();
  await foto('02-ganti-kunci');
  await p.getByRole('dialog').getByRole('button', { name: 'Batal' }).click();
  const PALSU = 'sk-uji-palsu-salah-000000-ab12';
  await kunci('ANTHROPIC', PALSU);
  await expect(p.locator('code').filter({ hasText: '••••••••••••ab12' })).toBeVisible();
  const baris = await prisma.pengaturanAi.findUniqueOrThrow({ where: { fitur: 'PENYEDIA:ANTHROPIC' } });
  expect(baris.kunciTerenkripsi).toMatch(/^v1:/);
  expect(JSON.stringify(baris)).not.toContain(PALSU);
  const html = await (await admin.api.get('/hrd/pengaturan?tab=ai')).text();
  expect(html.includes(PALSU) || html.includes(baris.kunciTerenkripsi!)).toBe(false);
  expect(JSON.stringify(await prisma.catatanPengaturan.findMany({ where: { jenis: 'AI' }, orderBy: { createdAt: 'desc' }, take: 5 }))).not.toContain(PALSU);
  catat('kunci palsu: terenkripsi di database, tampil ••••ab12; tidak ada di HTML maupun catatan');

  const ujiGalat = async (nama: string, bunyi: RegExp) => {
    await ujiTombol.click();
    await expect(galat.filter({ hasText: bunyi })).toBeVisible();
    const t = await galat.first().innerText();
    expect(t).not.toContain('MENTAH');
    catat(`${nama}: "${t}"`);
  };
  await ujiGalat('Claude kunci salah', /Kunci API salah/);
  await foto('03-kunci-salah');
  await kunci('ANTHROPIC', 'sk-uji-palsu-saldo-000000-cd34');
  await ujiGalat('Claude saldo habis', /Saldo\/batas penyedia habis/);

  await kunci('ANTHROPIC', 'sk-uji-palsu-jalan-000000-ef56');
  await ujiTombol.click();
  await expect(p.getByText('JAWABAN TIRUAN CLAUDE')).toBeVisible();
  const biaya = p.locator('[data-biaya-uji]');
  await expect(biaya).toContainText('US$ 0,0090 (1500 token masukan · 600 token keluaran)');
  catat(`Claude jawaban tiruan: ${await biaya.innerText()}`);
  await foto('04-uji-claude');
  await p.keyboard.press('Escape');

  // OpenAI: kuncinya sendiri; kembali ke Claude, kunci Claude masih ada.
  await pakai('OPENAI|gpt-6.1-terra');
  await expect(p.locator('code').filter({ hasText: 'belum ada' })).toBeVisible();
  await kunci('OPENAI', 'sk-uji-palsu-salah-000000-gh78');
  await ujiGalat('OpenAI kunci salah', /Kunci API salah/);
  await pakai('ANTHROPIC|claude-haiku-5-5');
  await expect(p.locator('code').filter({ hasText: '••••ef56' })).toBeVisible();
  catat('ganti penyedia bolak-balik: kunci Claude (••••ef56) dan OpenAI sama-sama tersimpan');

  // Lainnya: tarif wajib.
  await pilih.selectOption('OPENAI|__LAINNYA__');
  const d = p.getByRole('dialog');
  const simpan = d.getByRole('button', { name: 'Simpan model' });
  await expect(simpan).toBeDisabled();
  await d.locator('input').nth(0).fill('model-uji-lain');
  await expect(simpan).toBeDisabled();
  await d.locator('input').nth(1).fill('3');
  await expect(simpan).toBeDisabled();
  await foto('05-lainnya-tanpa-tarif');
  const tanpa = await admin.api.post('/api/hrd/ai', { data: { action: 'PENYEDIA', penyedia: 'OPENAI', model: 'model-uji-lain' } });
  expect(tanpa.status()).toBe(400);
  await d.locator('input').nth(2).fill('12,5');
  await expect(simpan).toBeEnabled();
  await simpan.click();
  await expect(d).toHaveCount(0);
  await expect(pilih).toHaveValue('OPENAI|model-uji-lain');
  await expect(p.getByText('Tarif isian admin: US$ 3 masukan · US$ 12,5 keluaran per 1 juta token')).toBeVisible();
  await foto('06-lainnya-tersimpan');
  catat('Lainnya: Simpan mati tanpa kedua tarif; route tanpa tarif 400; lengkap → tersimpan');
  await kunci('OPENAI', 'sk-uji-palsu-jalan-000000-ij90');
  await ujiTombol.click();
  await expect(p.getByText('JAWABAN TIRUAN OPENAI')).toBeVisible();
  await expect(biaya).toContainText('US$ 0,0120');
  catat(`Lainnya dihitung dari tarif admin: ${await biaya.innerText()}`);
  await p.keyboard.press('Escape');

  // Penyedia mati.
  s.closeAllConnections();
  await new Promise((ok) => s.close(ok));
  await ujiGalat('penyedia mati', /Penyedia tidak bisa dihubungi, coba lagi\./);

  // Uji (tanpa AI) tetap jalan.
  await pakai('UJI|uji-tanpa-ai');
  await ujiTombol.click();
  await expect(p.getByText('Draf dari penyedia Uji')).toBeVisible();
  await expect(biaya).toContainText('US$ 0,0000');
  catat(`Uji (tanpa AI): jalan, ${await biaya.innerText()}`);
  await p.keyboard.press('Escape');

  // HRD biasa: lihat saja.
  const h = hrd1.page;
  await h.setViewportSize({ width: 1440, height: 900 });
  await h.goto('/hrd/pengaturan?tab=ai');
  await expect(h.getByLabel('Penyedia & model')).toBeDisabled();
  for (const n of ['Ganti kunci', 'Ubah batas', 'Uji dengan contoh hasil']) await expect(h.getByRole('button', { name: n })).toBeDisabled();
  const st: number[] = [];
  for (const data of [{ action: 'UJI' }, { action: 'KUNCI', penyedia: 'OPENAI', kunci: 'sk-uji-palsu-000' }, { action: 'PENYEDIA', penyedia: 'OPENAI', model: 'gpt-6-luna' }]) st.push((await hrd1.api.post('/api/hrd/ai', { data })).status());
  expect(st).toEqual([403, 403, 403]);
  await h.screenshot({ path: join(OUT, 'gambar', '07-hrd-biasa.png'), fullPage: true });
  catat('HRD biasa: semua tombol mati; UJI/KUNCI/PENYEDIA 403');

  const pk = await prisma.pemakaianAi.findMany({ orderBy: { createdAt: 'asc' }, select: { penyedia: true, model: true, biayaSen: true } });
  catat(`pemakaian tercatat (sen): ${JSON.stringify(pk)}`);
  catat(`permintaan ke tiruan: ${minta.join(', ')}`);
  // 502 yang memang diuji muncul sebagai "Failed to load resource"; selebihnya harus kosong.
  const asing = konsol.filter((x) => !/Failed to load resource.*502/.test(x));
  catat(`konsol asing: ${JSON.stringify(asing)}`);
  expect(asing).toEqual([]);
});
