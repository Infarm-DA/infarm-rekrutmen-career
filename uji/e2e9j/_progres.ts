/**
 * Pelapor Playwright: status per kasus di uji/hasil/e2e/progres.json — lulus/gagal, commit saat
 * diuji, waktu, alasan gagal. Dibaca `jalan.ts` untuk `--lanjut`.
 */
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Reporter, TestCase, TestResult } from '@playwright/test/reporter';

export const BERKAS_PROGRES = 'uji/hasil/e2e/progres.json';
export type StatusKasus = { status: 'lulus' | 'gagal' | 'dilewati' | 'diketahui'; commit: string; waktu: string; alasan?: string; bukti?: string };
export type Progres = Record<string, Record<string, StatusKasus>>;

export const bacaProgres = (): Progres => (existsSync(BERKAS_PROGRES) ? JSON.parse(readFileSync(BERKAS_PROGRES, 'utf8')) : {});
export const kodeKasus = (judul: string) => judul.match(/^([A-Z]\d*[a-z]?)\. /)?.[1] ?? null;

function commitSekarang() {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return '?';
  }
}

export default class PelaporProgres implements Reporter {
  private commit = commitSekarang();
  private cabang = process.env.E2E_CABANG ?? 'interview';

  onTestEnd(test: TestCase, result: TestResult) {
    const kode = kodeKasus(test.title);
    if (!kode) return;
    const p = bacaProgres();
    const lulus = result.status === 'passed';
    const dilewati = result.status === 'skipped';
    const alasan = result.errors.map((e) => (e.message ?? '').replace(/\u001b\[[0-9;]*m/g, '').split('\n')[0]).join(' | ').slice(0, 600);
    p[this.cabang] ??= {};
    p[this.cabang][kode] = {
      status: lulus ? 'lulus' : dilewati ? 'dilewati' : 'gagal',
      commit: this.commit,
      waktu: new Date().toISOString(),
      ...(alasan ? { alasan } : {}),
      ...(lulus || dilewati ? {} : { bukti: result.attachments.find((a) => a.name === 'error-context')?.path }),
    };
    mkdirSync('uji/hasil/e2e', { recursive: true });
    writeFileSync(BERKAS_PROGRES, JSON.stringify(p, null, 2));
  }
}
