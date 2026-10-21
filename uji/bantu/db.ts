/**
 * Akses database STAGING dari dalam uji. Impor pertamanya pengaman staging:
 * proses uji yang menunjuk produksi berhenti di sini sebelum PrismaClient
 * dibuat. Yang kedua memasang klien yang mengulang sambungan yang gagal
 * dibuka (lihat `scripts/_prisma-ulang.cjs`) — harus SEBELUM modul aplikasi
 * mana pun memuat `src/lib/prisma`.
 */
import '../../scripts/_staging-env';
import '../../scripts/_prisma-ulang.cjs';
export { prisma } from '../../src/lib/prisma';
export { bacaTabSatuLamaran } from '../../src/lib/hitung-tab';
