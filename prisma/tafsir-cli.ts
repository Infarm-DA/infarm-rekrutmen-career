import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { periksaAlasan } from '../src/lib/norma';
import { SPEK_TAFSIR, bacaBerkasTafsir, bacaTinjauan, periksaTafsir, type KodeTafsir } from '../src/lib/tafsir';
import { TafsirError, simpanVersiTafsir } from '../src/lib/tafsir-simpan';

/**
 * Jalannya importer TAFSIR (1 November 2026). Pembaca, pemeriksa, dan
 * penyimpannya SAMA dengan layar Psikotes → Norma & tafsir — importer cuma
 * membaca berkas dari `prisma/data/` lalu menyerahkannya ke sana.
 *
 *   npm run import:tafsir -- --kode PAPI --alasan "Keterangan faktor dari psikolog"
 *   npm run import:tafsir -- --kode DISC --periksa          (tanpa database)
 *   npm run import:tafsir -- --kode CFIT --alasan "…" --ditinjau "Dr. X" --tanggal 2026-11-03
 *
 * `--alasan` WAJIB (minimal 10 huruf). Hasilnya SELALU versi baru; versi lama
 * tidak dihapus. Isi yang sama persis dengan versi berlaku tetap jadi versi
 * baru — sama dengan importer norma, yang memang menggantikan apa pun yang
 * berlaku.
 */
export async function jalankanImportTafsir(kode: KodeTafsir, args: readonly string[]): Promise<void> {
  const periksaSaja = args.includes('--periksa');
  const nilai = (k: string) => {
    const i = args.indexOf(k);
    return i >= 0 ? (args[i + 1] ?? '') : '';
  };
  const alasan = nilai('--alasan');

  const teks: Record<string, string> = {};
  for (const b of SPEK_TAFSIR[kode].berkas) teks[b.id] = readFileSync(resolve(b.path), 'utf8');
  const hasil = bacaBerkasTafsir(kode, teks);
  const periksa = hasil.isi ? periksaTafsir(hasil.isi) : { masalah: [], peringatan: [] };
  const masalah = [...hasil.masalah, ...periksa.masalah];
  if (!hasil.isi || masalah.length > 0) {
    throw new Error(`Import tafsir ${kode} dibatalkan, ${masalah.length} masalah:\n- ${masalah.join('\n- ')}`);
  }
  for (const p of periksa.peringatan) console.log(`PERHATIAN — ${p}`);
  const berkas = SPEK_TAFSIR[kode].berkas.map((b) => b.path).join(' + ');
  if (periksaSaja) {
    console.log(`Tafsir ${kode}: ${berkas} lolos pemeriksaan. Tidak ada yang disimpan.`);
    return;
  }
  const salahAlasan = periksaAlasan(alasan);
  if (salahAlasan) {
    throw new Error(`${salahAlasan}\nContoh: npm run import:tafsir -- --kode ${kode} --alasan "Kalimat baru dari psikolog 3 Nov"`);
  }
  const tinjau = bacaTinjauan(nilai('--ditinjau'), nilai('--tanggal'));
  if (!tinjau.ok) throw new Error(tinjau.alasan);

  try {
    const { versi } = await simpanVersiTafsir({
      kode,
      isi: hasil.isi,
      asal: 'BERKAS_REPO',
      alasan,
      olehId: null,
      ditinjau: tinjau.nama && tinjau.pada ? { nama: tinjau.nama, pada: tinjau.pada } : null,
    });
    console.log(`Tafsir ${kode} dari ${berkas} tersimpan sebagai versi ${versi}${versi > 1 ? ' — versi sebelumnya dinonaktifkan, tidak dihapus' : ''}.`);
  } catch (e) {
    if (e instanceof TafsirError) throw new Error([e.message, ...e.masalah.map((m) => `- ${m}`)].join('\n'));
    throw e;
  }
}
