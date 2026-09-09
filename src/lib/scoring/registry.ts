import { ScoringMethod } from '@prisma/client';
import type { ScoringEngine } from './types';
import { scoreCfit } from './cfit';
import { scoreDisc } from './disc';
import { scoreBelbin } from './belbin';
import { scoreKraepelin } from './kraepelin';
import {
  scoreKraepelinGrid,
  scoreKraepelinGridV2,
  scoreKraepelinGridV3,
} from './kraepelin-grid';
import { scorePapi } from './papi';

/**
 * Peta (metode scoring, versi formula) -> fungsi.
 *
 * Versi formula ikut jadi kunci supaya hasil lama bisa dihitung ulang dengan
 * formula yang sama seperti saat pertama dihitung. Menambah Holland/PAPI nanti
 * = menambah entri di sini, tanpa mengubah pemanggil.
 */
const engines: Partial<Record<ScoringMethod, Record<string, ScoringEngine>>> = {
  [ScoringMethod.DISC_FORCED_CHOICE]: {
    v1: scoreDisc,
  },
  [ScoringMethod.BELBIN_POINT_ALLOCATION]: {
    v1: scoreBelbin,
  },
  [ScoringMethod.PAPI_PAIRED_COMPARISON]: {
    v1: scorePapi,
  },
  // v1 menghitung angka mentahnya saja. Pemetaan ke panker/tianker/janker/hanker
  // masuk sebagai v2 begitu lembar kerja HRD tersedia — hasil lama tetap dibaca
  // dengan v1, jadi tidak ada skor yang berubah arti belakangan.
  [ScoringMethod.KRAEPELIN_SPEED_ACCURACY]: {
    v1: scoreKraepelin,
  },
  // Bentuk kotak — meniru lembar/form yang dipakai HRD. Engine terpisah dari
  // bentuk kolom di atas karena yang diukurnya memang berbeda: ketelitian
  // membaca, bukan kecepatan berhitung. Angkanya tidak boleh dibandingkan.
  //
  // v1 = perpindahan OTOMATIS tiap 15 detik; selisih jumlah pindah tidak
  // menyentuh skor. v2 = perpindahan MANUAL, kandidat sendiri yang menekan
  // tombol PINDAH, dan kelebihan maupun kekurangannya dihitung sebagai jawaban
  // salah (keputusan HRD, 28 Agustus 2026).
  //
  // v1 ditinggalkan, tidak dihapus: hasil yang pernah dihitung dengannya harus
  // tetap bisa dihitung ulang persis sama. Yang menentukan versi mana yang
  // dipakai satu attempt adalah TestDefinition.formulaVersion saat itu.
  [ScoringMethod.KRAEPELIN_GRID_ACCURACY]: {
    v1: scoreKraepelinGrid,
    v2: scoreKraepelinGridV2,
    // v3 sama persis dengan v2 untuk kandidat yang waktunya habis. Bedanya cuma
    // pada yang menghabiskan seluruh soal lebih cepat: pembandingnya mengikuti
    // lamanya pengerjaan, bukan 8 menit penuh. Lihat mesinnya.
    v3: scoreKraepelinGridV3,
  },
  // CFIT — jumlah benar diubah jadi IQ lewat tabel norma. Sebagian soal punya
  // lebih dari satu kunci; menjawab salah satunya sudah dihitung benar.
  [ScoringMethod.CFIT_IQ]: {
    v1: scoreCfit,
  },
  // [ScoringMethod.HOLLAND_RIASEC_COUNT]: { v1: scoreHolland },
};

export function getScoringEngine(method: ScoringMethod, formulaVersion: string): ScoringEngine {
  const engine = engines[method]?.[formulaVersion];
  if (!engine) {
    throw new Error(`Tidak ada engine scoring untuk ${method} versi ${formulaVersion}.`);
  }
  return engine;
}

export function hasScoringEngine(method: ScoringMethod, formulaVersion: string): boolean {
  return Boolean(engines[method]?.[formulaVersion]);
}
