/**
 * Pembantu uji end-to-end 9j: pencatat kasus (tabel hasil), foto bukti, dan data
 * bersama antar spek (lowongan, user peminta) yang disimpan di berkas — spek
 * berjalan berurutan di satu pekerja, tetapi tiap berkas modul baru.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, prisma, kirim, aksiLowongan, type Hrd, type KandidatUji } from '../bantu/uji';
import { AWALAN, buatKandidat as buatKandidatDasar, buatLowongan, formPrescreening, kode, tambahUser } from '../f1f2/bantu';

export { AWALAN, kode };
export const CABANG = process.env.E2E_CABANG ?? 'interview';
export const KELUAR = join('uji/hasil/e2e', CABANG);
mkdirSync(KELUAR, { recursive: true });
const BERKAS_KASUS = join('uji/hasil/e2e', `kasus-${CABANG}.jsonl`);
const BERKAS_DATA = join('uji/hasil/e2e', `data-${CABANG}.json`);
export const EM = process.env.UJI_EMAIL ?? 'uji-e2e.';
export const surel = (label: string) => `${EM}${label}.${kode()}@contoh.test`;

export type Kasus = {
  bagian: string;
  kasus: string;
  langkah: string;
  harap: string;
  hasil: string;
  ok: boolean;
  bukti?: string;
  waktu: string;
  cabang: string;
};

/** Mencatat satu baris tabel hasil dan memeriksa (lunak — kasus berikutnya tetap jalan). */
export function cek(bagian: string, kasus: string, langkah: string, harap: string, hasil: unknown, ok: boolean, bukti?: string) {
  const baris: Kasus = {
    bagian,
    kasus,
    langkah,
    harap,
    hasil: typeof hasil === 'string' ? hasil : JSON.stringify(hasil),
    ok,
    bukti,
    waktu: new Date().toISOString(),
    cabang: CABANG,
  };
  appendFileSync(BERKAS_KASUS, JSON.stringify(baris) + '\n');
  expect.soft(ok, `${kasus} · ${langkah} — harap: ${harap}; dapat: ${baris.hasil}`).toBe(true);
  return ok;
}

/** Foto bukti 1440×900 (atau ukuran yang sedang dipakai halaman). */
export async function foto(page: Page, nama: string): Promise<string> {
  const p = join(KELUAR, `${nama}.png`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: p });
  return p.replace(/\\/g, '/');
}

// ── Data bersama ────────────────────────────────────────────────────────────
export type LowonganE2E = { id: string; nama: string; posisi: string; penilai: string[]; hasilSaja: string; userIds: string[] };
export type DataE2E = { L1?: LowonganE2E; L2?: LowonganE2E; L3?: LowonganE2E; L4?: LowonganE2E; kandidat: Record<string, KandidatUji & { sesiId?: string }> };
export function bacaData(): DataE2E {
  return existsSync(BERKAS_DATA) ? JSON.parse(readFileSync(BERKAS_DATA, 'utf8')) : { kandidat: {} };
}
export function simpanData(d: DataE2E) {
  writeFileSync(BERKAS_DATA, JSON.stringify(d, null, 2));
}

async function formUjian(): Promise<string> {
  const f = await prisma.screeningForm.findFirstOrThrow({ where: { peran: 'UJIAN', akarId: null, arsipPada: null }, select: { id: true } });
  return f.id;
}

/**
 * Empat lowongan uji (prompt E2E): (1) prescreening form + psikotes + tes teknis,
 * (2) prescreening template WA + psikotes, (3) tanpa prescreening + tes teknis
 * saja, (4) tanpa tes. Tiap lowongan 2 penilai + 1 "hanya menerima hasil".
 */
export async function siapkanLowongan(admin: Hrd): Promise<DataE2E> {
  const d = bacaData();
  const jenis: [keyof DataE2E, Parameters<typeof buatLowongan>[1], boolean][] = [
    ['L1', { nama: 'L1 Form+Psikotes+Teknis', tes: ['PAPI'], mode: 'APLIKASI', form: true }, true],
    ['L2', { nama: 'L2 WA+Psikotes', tes: ['PAPI'], mode: 'WHATSAPP', template: true }, false],
    ['L3', { nama: 'L3 Teknis saja', tes: [] }, true],
    ['L4', { nama: 'L4 Tanpa tes', tes: [] }, false],
  ];
  for (const [kunci, opsi, ujian] of jenis) {
    if (d[kunci]) continue;
    const L = await buatLowongan(admin, opsi);
    if (ujian) {
      await aksiLowongan(admin.api, L.id, {
        action: 'SCREENING',
        naskahId: null,
        formIds: [],
        ujianIds: [await formUjian()],
        prescreeningIds: opsi.form ? [await formPrescreening(admin)] : [],
        modePrescreening: opsi.mode ?? 'WHATSAPP',
      });
    }
    const p1 = await tambahUser(admin, L.id, 'Penilai Satu', surel('penilai1'), { ikutInterview: true, terimaPsikotes: true, terimaUjian: true, terimaPrescreening: true });
    const p2 = await tambahUser(admin, L.id, 'Penilai Dua', surel('penilai2'), { ikutInterview: true, terimaPsikotes: true, terimaUjian: true });
    const h = await tambahUser(admin, L.id, 'Hanya Hasil', surel('hasil'), { ikutInterview: false, terimaPsikotes: true, terimaUjian: true });
    (d as Record<string, unknown>)[kunci] = { id: L.id, nama: L.nama, posisi: L.posisi, penilai: [p1.email, p2.email], hasilSaja: h.email, userIds: [p1.id, p2.id, h.id] };
    simpanData(d);
  }
  return d;
}

export async function kandidatBaru(admin: Hrd, L: LowonganE2E, label: string): Promise<KandidatUji> {
  return buatKandidatDasar(admin, L.id, label, surel(label.toLowerCase().replace(/[^a-z0-9]+/g, '-')));
}

/** POST tanpa memastikan kode — untuk kasus yang mencatat sendiri hasilnya. */
export async function coba(api: Hrd['api'], url: string, badan: Record<string, unknown>) {
  const r = await api.post(url, { data: badan, timeout: 60_000 });
  const teks = await r.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(teks);
  } catch {
    json = { mentah: teks.slice(0, 200) };
  }
  return { status: r.status(), json };
}

export { kirim, prisma };

/**
 * Sejak semua surat dihitung (6 November 2026), surat uji putaran sebelumnya benar-benar
 * menghabiskan jatah 150/jam staging, lalu skenario gagal karena jatah, bukan karena yang
 * diujinya. Surat uji satu jam terakhir digeser keluar jendela hitung. STAGING saja: berkas
 * ini berjalan di bawah pengaman `_staging-env`.
 */
export async function longgarkanJatahUji() {
  const batas = new Date(Date.now() - 3_700_000);
  await prisma.mailDelivery.updateMany({
    where: { terakhirDicoba: { gte: batas }, NOT: { kunci: { startsWith: 'UJI-E2E-JATAH' } } },
    data: { terakhirDicoba: new Date(batas.getTime() - 60_000) },
  });
}
