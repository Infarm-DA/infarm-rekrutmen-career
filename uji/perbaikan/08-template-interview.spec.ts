/**
 * Perbaikan 26 Oktober 2026 — butir 13: Template pesan → Undangan interview
 * disamakan dengan Undangan psikotes. Tidak menyimpan apa pun.
 */
import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect } from '../bantu/uji';

const KELUAR = process.env.UJI_TANGKAP ?? 'uji/hasil/tangkap-perbaikan';
mkdirSync(KELUAR, { recursive: true });

async function tangkap(page: Page, nama: string) {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${KELUAR}/${nama}-1600.png` });
}

test('13. Undangan interview: saklar di kartu penyunting, Email = umum, WhatsApp = variasi', async ({ admin }) => {
  const { page } = admin;

  await page.goto('/hrd/template-pesan?tab=psikotes');
  await expect(page.getByRole('heading', { name: /Undangan psikotes & tes teknis — Umum/ })).toBeVisible();
  await tangkap(page, 'template-psikotes');

  await page.goto('/hrd/template-pesan?tab=interview');
  const nav = page.getByRole('navigation', { name: 'Jenis pesan' });
  await expect(nav.getByText('Email · WhatsApp beberapa versi, dirotasi', { exact: true })).toBeVisible();

  // Email (bawaan): kartu "Umum", perihal, pratinjau surat utuh.
  const judulEmail = page.getByRole('heading', { name: /Undangan interview — Umum/ });
  await expect(judulEmail).toBeVisible();
  const kartuEmail = judulEmail.locator('xpath=ancestor::div[contains(@class,"rounded")][1]');
  const saklar = kartuEmail.getByRole('group', { name: 'Saluran' });
  await expect(saklar, 'saklar di kartu penyunting').toBeVisible();
  // Judul daftar ada di sisi Email DAN WhatsApp (yang lain disembunyikan) — periksa yang tampil.
  await expect(page.getByText('Template undangan interview').locator('visible=true')).toHaveCount(1);
  const perihal = page.getByRole('textbox', { name: 'Perihal email' });
  await expect(perihal).toBeVisible();
  await expect(page.getByText(/^Perihal: ?$/).first()).toBeVisible();
  await expect(page.getByText('Hari & waktu:', { exact: false }).first(), 'pratinjau memuat rincian').toBeVisible();
  await tangkap(page, 'template-interview-email');

  // Draf tidak hilang saat pindah saklar.
  const asal = await perihal.inputValue();
  await perihal.fill(`${asal} (uji)`);
  await saklar.getByRole('button', { name: 'WhatsApp' }).click();
  // Sisi WhatsApp memakai penyunting berversi yang sama dengan psikotes (27 Oktober 2026).
  await expect(page.getByText('Versi WhatsApp · semua lowongan', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '+ Tambah versi' }).locator('visible=true')).toBeVisible();
  await expect(page.getByRole('heading', { name: /Undangan interview — Umum/ }).locator('visible=true')).toHaveCount(1);
  await expect(perihal, 'sisi email disembunyikan').toBeHidden();
  await tangkap(page, 'template-interview-wa');
  await page.getByRole('group', { name: 'Saluran' }).locator('visible=true').getByRole('button', { name: 'Email' }).click();
  await expect(perihal).toHaveValue(`${asal} (uji)`);
});
