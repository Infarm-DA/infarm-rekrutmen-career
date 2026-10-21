/**
 * Akses database STAGING dari dalam uji. Impor pertamanya pengaman staging:
 * proses uji yang menunjuk produksi berhenti di sini sebelum PrismaClient
 * dibuat.
 */
import '../../scripts/_staging-env';
export { prisma } from '../../src/lib/prisma';
export { bacaTabSatuLamaran } from '../../src/lib/hitung-tab';
