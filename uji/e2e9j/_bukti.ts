/**
 * Bukti uji E2E dengan struktur yang diminta pemilik (5 November 2026):
 * `uji/hasil/e2e/<cabang>/<bagian>/<kasus>-<nn>-<langkah>.png` dan surat tertahan
 * yang relevan sebagai `.txt` di folder yang sama. Folder `uji/hasil/` tidak ikut git.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { suratUntuk } from '../bantu/uji';
import { CABANG } from './_e2e';

export const FOLDER_BAGIAN: Record<string, string> = {
  A: 'A-inbox',
  B: 'B-lolos-cv',
  C: 'C-psikotes',
  D: 'D-interview',
  E: 'E-lintas',
  P: 'P-panduan',
  F: 'F-klik',
  G: 'G-jatah',
};
const nomor: Record<string, number> = {};
const siput = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 60);

/** Folder satu bagian (huruf pertama nomor kasus, mis. "D4" → D-interview). */
export function folder(kasus: string): string {
  const f = join('uji/hasil/e2e', CABANG, FOLDER_BAGIAN[kasus[0]] ?? 'lain');
  mkdirSync(f, { recursive: true });
  return f;
}

function namaBerkas(kasus: string, langkah: string, ext: string) {
  nomor[kasus] = (nomor[kasus] ?? 0) + 1;
  return join(folder(kasus), `${kasus}-${String(nomor[kasus]).padStart(2, '0')}-${siput(langkah)}.${ext}`);
}

/** Foto bukti; mengembalikan jalur relatif ke folder cabang (dipakai index.html). */
export async function fotoKasus(page: Page, kasus: string, langkah: string): Promise<string> {
  await page.waitForTimeout(300);
  let p = namaBerkas(kasus, langkah, 'png');
  const gambar = await page.screenshot();
  // Windows kadang mengunci PNG lama bernama sama (terbuka di editor/pratinjau):
  // dicoba lagi, lalu ditulis dengan akhiran waktu supaya uji tidak berhenti.
  for (let i = 0; ; i++) {
    try {
      writeFileSync(p, gambar);
      break;
    } catch (e) {
      if (i < 2) await page.waitForTimeout(500);
      else if (i === 2) p = p.replace(/\.png$/, `-${Date.now()}.png`);
      else throw e;
    }
  }
  return p.replace(/\\/g, '/');
}

/** Surat tertahan TERAKHIR untuk alamat itu (opsional: yang perihalnya cocok), disimpan .txt. */
export function simpanSurat(kasus: string, langkah: string, email: string, perihal?: RegExp): string | undefined {
  const s = suratUntuk(email).filter((x) => !perihal || perihal.test(x.perihal)).at(-1);
  if (!s) return undefined;
  const p = namaBerkas(kasus, langkah, 'txt');
  writeFileSync(p, `Waktu: ${s.waktu}\nMode: ${s.mode}\nTujuan asli: ${s.tujuanAsli.join(', ')}\nPerihal: ${s.perihal}\n\n${s.teks}\n`);
  return p.replace(/\\/g, '/');
}

/**
 * Koreksi penilaian satu baris yang GAGAL karena harapan di skrip uji keliru
 * (bukan galat aplikasi). Baris aslinya tetap di berkas kasus; koreksi dibaca
 * pembuat laporan dan ditampilkan berdampingan dengan alasannya.
 */
export function koreksi(kasus: string, langkah: string, alasan: string) {
  const berkas = join('uji/hasil/e2e', `koreksi-${CABANG}.jsonl`);
  appendFileSync(berkas, JSON.stringify({ kasus, langkah, alasan, waktu: new Date().toISOString() }) + '\n');
}

export function bacaKoreksi(cabang: string): { kasus: string; langkah: string; alasan: string }[] {
  const berkas = join('uji/hasil/e2e', `koreksi-${cabang}.jsonl`);
  return existsSync(berkas) ? readFileSync(berkas, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
}
