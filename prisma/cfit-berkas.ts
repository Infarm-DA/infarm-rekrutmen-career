import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { hurufOpsi, JUMLAH_SOAL_CFIT, MAX_OPSI_CFIT, MIN_OPSI_CFIT } from '../src/lib/cfit';

/**
 * Pembaca berkas kunci CFIT — SATU, untuk `import:cfit` DAN `verify:cfit`
 * (audit psikotes 22 Oktober 2026, usulan 5). Dulu `verify:cfit` punya
 * pembaca sendiri, dan aturan "kunci ganda dipisah |" ditulis dua kali.
 * Isinya dipindah apa adanya dari `import-cfit.ts`; tanpa database.
 */

export const DATA_PATH = 'prisma/data/cfit-kunci.csv';
export const BAGIAN_PATH = 'prisma/data/cfit-bagian.csv';
export const DIR_GAMBAR = 'prisma/data/cfit';

export type Soal = {
  line: number;
  nomor: number;
  bagian: number;
  jumlahOpsi: number;
  kunci: string[];
};

export function bacaSoal(bagianSah: number[]): Soal[] {
  const teks = readFileSync(resolve(DATA_PATH), 'utf8').replace(/^﻿/, '');
  const soal: Soal[] = [];
  const masalah: string[] = [];

  teks.split(/\r?\n/).forEach((isiBaris, i) => {
    const nomorBaris = i + 1;
    const isi = isiBaris.trim();
    if (isi === '' || isi.startsWith('#')) return;
    if (isi.startsWith('nomor')) return;

    const kolom = isi.split(',').map((k) => k.trim());
    if (kolom.length !== 4) {
      masalah.push(
        `Baris ${nomorBaris}: harus 4 kolom (nomor,bagian,jumlah_opsi,kunci), ada ${kolom.length}.`,
      );
      return;
    }

    const [nomorTeks, bagianTeks, opsiTeks, kunciTeks] = kolom;
    const nomor = Number(nomorTeks);
    const bagian = Number(bagianTeks);
    const jumlahOpsi = Number(opsiTeks);
    if (![nomor, bagian, jumlahOpsi].every((n) => Number.isInteger(n))) {
      masalah.push(`Baris ${nomorBaris}: nomor, bagian, dan jumlah_opsi harus bilangan bulat.`);
      return;
    }
    if (jumlahOpsi < MIN_OPSI_CFIT || jumlahOpsi > MAX_OPSI_CFIT) {
      masalah.push(
        `Baris ${nomorBaris}: jumlah_opsi ${jumlahOpsi} di luar ${MIN_OPSI_CFIT}..${MAX_OPSI_CFIT}. ` +
          'Lembar CFIT memberi lima atau enam pilihan, jadi angka sejauh ini hampir pasti ' +
          'kolom yang tergeser.',
      );
      return;
    }

    /**
     * Kunci ganda dipisah "|". Ditulis dalam satu sel, bukan satu baris per
     * kunci: satu baris = satu soal, dan soal yang tersebar di beberapa baris
     * membuat kolom `jumlah_opsi`-nya bisa berbeda antar barisnya sendiri tanpa
     * ada yang menyadari.
     */
    const kunci = kunciTeks
      .split('|')
      .map((k) => k.trim().toUpperCase())
      .filter((k) => k !== '');
    if (kunci.length === 0) {
      masalah.push(
        `Baris ${nomorBaris} (soal ${nomor}): kunci kosong. Soal tanpa kunci tidak punya ` +
          'jawaban benar, jadi tidak seorang pun bisa menjawabnya dengan benar.',
      );
      return;
    }

    const opsiSah = Array.from({ length: jumlahOpsi }, (_, k) => hurufOpsi(k));
    for (const k of kunci) {
      if (!opsiSah.includes(k)) {
        masalah.push(
          `Baris ${nomorBaris} (soal ${nomor}): kunci "${k}" bukan salah satu dari ` +
            `${opsiSah.join('/')}. Soal itu hanya punya ${jumlahOpsi} pilihan.`,
        );
      }
    }
    if (new Set(kunci).size !== kunci.length) {
      masalah.push(`Baris ${nomorBaris} (soal ${nomor}): ada kunci yang ditulis dua kali.`);
    }
    /**
     * Bagian soal ini harus ada di `cfit-bagian.csv`. Kalau tidak, soalnya tidak
     * punya waktu — dan bagian tanpa waktu berarti soal yang tidak akan pernah
     * muncul di layar siapa pun.
     */
    if (!bagianSah.includes(bagian)) {
      masalah.push(
        `Baris ${nomorBaris} (soal ${nomor}): bagian ${bagian} tidak ada di ${BAGIAN_PATH}. ` +
          `Yang ada: ${bagianSah.join(', ')}.`,
      );
    }

    soal.push({ line: nomorBaris, nomor, bagian, jumlahOpsi, kunci });
  });

  /**
   * Nomor soal harus 1..N tanpa lubang dan tanpa kembar.
   *
   * Lubang di tengah bukan sekadar tidak rapi: jumlah benar tertinggi yang
   * mungkin ikut berkurang, dan tabel konversi IQ-nya disusun untuk 50 soal.
   * Satu soal yang hilang menggeser seluruh IQ ke bawah tanpa memunculkan error
   * apa pun.
   */
  const nomorTerpakai = new Set<number>();
  for (const s of soal) {
    if (nomorTerpakai.has(s.nomor)) {
      masalah.push(`Soal ${s.nomor} muncul lebih dari sekali (baris ${s.line}).`);
    }
    nomorTerpakai.add(s.nomor);
  }
  const hilang: number[] = [];
  for (let n = 1; n <= soal.length; n++) if (!nomorTerpakai.has(n)) hilang.push(n);
  if (hilang.length > 0) {
    masalah.push(
      `Nomor soal berlubang: ${hilang.join(', ')} tidak ada. Nomor harus 1..${soal.length} ` +
        'berurutan — lubangnya mengurangi jumlah benar tertinggi yang mungkin, dan tabel ' +
        'konversi IQ tidak tahu itu terjadi.',
    );
  }

  if (soal.length !== JUMLAH_SOAL_CFIT) {
    /**
     * Bukan aturan psikometri, melainkan penjaga salah berkas — tapi akibatnya
     * langsung kena ke angka: tabel IQ yang ada disusun untuk 50 soal.
     */
    masalah.push(
      `Ada ${soal.length} soal, seharusnya ${JUMLAH_SOAL_CFIT}. Kalau lembar CFIT-nya memang ` +
        'berganti jumlah, tabel konversi IQ-nya juga harus diganti — jumlah benar yang sama ' +
        'tidak berarti hal yang sama pada lembar yang jumlah soalnya berbeda.',
    );
  }

  // Setiap soal harus punya gambarnya. Soal tanpa gambar tampil sebagai kotak
  // kosong ke kandidat, dan kandidat tidak punya cara mengetahui itu bukan
  // bagian dari tesnya.
  for (const s of soal) {
    const namaBerkas = `${String(s.nomor).padStart(2, '0')}.jpg`;
    if (!existsSync(resolve(DIR_GAMBAR, namaBerkas))) {
      masalah.push(`Soal ${s.nomor}: berkas gambar ${DIR_GAMBAR}/${namaBerkas} tidak ada.`);
    }
  }

  if (masalah.length > 0) {
    throw new Error(`Import dibatalkan, ${masalah.length} masalah:\n- ${masalah.join('\n- ')}`);
  }
  return soal.sort((a, b) => a.nomor - b.nomor);
}
