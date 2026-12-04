/**
 * Uji tangan 4 (putaran 5): server dev:staging dijalankan TANPA AI_KUNCI_ENKRIPSI →
 * "Ganti kunci" mati + kalimatnya; bagian lain tab AI tetap jalan. Dijalankan terpisah
 * (server harus dimulai ulang tanpa variabel itu), lalu variabelnya dikembalikan.
 */
import { join } from 'node:path';
import { test, expect, kirim } from '../bantu/uji';

test.skip(!process.env.UJI_TANPA_KUNCI, 'Hanya dengan server tanpa AI_KUNCI_ENKRIPSI (UJI_TANPA_KUNCI=1).');
test('4 · tanpa AI_KUNCI_ENKRIPSI → Ganti kunci mati, sisanya jalan', async ({ admin }) => {
  const p = admin.page;
  await p.goto('/hrd/pengaturan?tab=ai');
  await expect(p.getByRole('button', { name: 'Ganti kunci' })).toBeDisabled();
  await expect(p.getByText('Kunci enkripsi server belum diatur — kunci API belum bisa disimpan.', { exact: false })).toBeVisible();
  await expect(p.getByRole('button', { name: 'Lihat & ubah' })).toBeEnabled();
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.screenshot({ path: join(__dirname, '..', '..', '..', 'akhir-2026-12-03', 'gambar', 'hasil-AiTanpaKunci-1440.png'), fullPage: true });
  const r = await kirim(admin.api, '/api/hrd/ai', { action: 'KUNCI', kunci: 'sk-uji-tidak-tersimpan-0000' }, 409);
  expect(String(r.message)).toContain('Kunci enkripsi server belum diatur');
});
