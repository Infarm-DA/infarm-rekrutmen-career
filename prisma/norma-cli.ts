import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  SPEK_NORMA,
  bacaBerkasNorma,
  periksaAlasan,
  periksaNorma,
  type IsiNorma,
  type KodeNorma,
} from '../src/lib/norma';
import { NormaError, simpanVersiNorma } from '../src/lib/norma-simpan';
import { prisma } from '../src/lib/prisma';

/**
 * Jalannya keempat importer norma (Tahap H5). Pembaca, pemeriksa, dan
 * penyimpannya SAMA dengan layar Psikotes → Norma — importer cuma membaca
 * berkas dari `prisma/data/` lalu menyerahkannya ke sana.
 *
 *   npm run import:papi-norms -- --alasan "Lembar tafsir baru dari psikolog"
 *   npm run import:papi-norms -- --periksa      (tanpa database)
 *
 * `--alasan` WAJIB (minimal 10 huruf) dan tersimpan di versi barunya, sama
 * seperti perubahan dari layar. `--periksa` hanya membaca dan memeriksa.
 */
export async function jalankanImportNorma(
  kode: KodeNorma,
  meta: { source: string; populationDesc: string },
  cetak: (isi: IsiNorma) => void,
): Promise<void> {
  const args = process.argv.slice(2);
  const periksaSaja = args.includes('--periksa');
  const i = args.indexOf('--alasan');
  const alasan = i >= 0 ? (args[i + 1] ?? '') : '';

  const teks: Record<string, string> = {};
  for (const b of SPEK_NORMA[kode].berkas) teks[b.id] = readFileSync(resolve(b.path), 'utf8');

  const hasil = bacaBerkasNorma(kode, teks);
  const periksa = hasil.isi ? periksaNorma(kode, hasil.isi) : { masalah: [], peringatan: [] };
  const masalah = [...hasil.masalah, ...periksa.masalah];
  if (!hasil.isi || masalah.length > 0) {
    throw new Error(`Import dibatalkan, ${masalah.length} masalah:\n- ${masalah.join('\n- ')}`);
  }

  for (const p of periksa.peringatan) console.log(`PERHATIAN — ${p}`);
  if (periksaSaja) {
    console.log(`Berkas ${SPEK_NORMA[kode].berkas.map((b) => b.path).join(' + ')} lolos pemeriksaan. Tidak ada yang disimpan.`);
    cetak(hasil.isi);
    return;
  }

  const salahAlasan = periksaAlasan(alasan);
  if (salahAlasan) {
    throw new Error(
      `${salahAlasan}\nContoh: npm run import:${namaSkrip(kode)} -- --alasan "Batas baru dari lembar psikolog 26 Okt"`,
    );
  }

  try {
    const { versi, baris } = await simpanVersiNorma({
      kode,
      isi: hasil.isi,
      asal: 'BERKAS_REPO',
      alasan,
      olehId: null,
      ...meta,
    });
    console.log(`Berhasil import ${baris} baris norma ${SPEK_NORMA[kode].kodeTabel} (versi ${versi}).`);
    cetak(hasil.isi);
    if (versi > 1) console.log(`\nVersi sebelumnya dinonaktifkan, tidak dihapus. Hasil lama tetap merujuknya.`);
  } catch (e) {
    if (e instanceof NormaError) {
      throw new Error([e.message, ...e.masalah.map((m) => `- ${m}`)].join('\n'));
    }
    throw e;
  } finally {
    await prisma.$disconnect();
  }
}

function namaSkrip(kode: KodeNorma): string {
  return { PAPI: 'papi-norms', DISC: 'disc-norms', KRAEPELIN: 'kraepelin-norma', CFIT: 'cfit-norma' }[kode];
}

export function selesai(p: Promise<void>): void {
  p.catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
