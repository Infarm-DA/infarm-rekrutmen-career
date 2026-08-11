import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Memeriksa papi-norms.csv TANPA menyentuh database.
 *
 *   npm run cek:papi-norms
 *
 * Dipakai psikolog/HRD saat merapikan rentang skor: jalankan, betulkan yang
 * dilaporkan, jalankan lagi, sampai bersih. Baru setelah itu import.
 *
 * Yang diperiksa cuma hal yang bisa dipastikan mesin — bentuk tabel dan cakupan
 * skor 0..9. **Isi kalimat dan letak batasnya tetap keputusan psikolog**; program
 * tidak pernah menebak atau membetulkannya sendiri.
 *
 * Dua kesalahan yang paling penting ditangkap di sini:
 *   - rentang bertindih  -> satu skor punya dua penjelasan, dan yang menang
 *     ditentukan urutan baris. Tidak akan pernah disadari saat membaca CSV.
 *   - rentang berlubang  -> ada kandidat yang skornya tidak dapat penjelasan
 *     apa pun di halaman hasil.
 */

const NORMS_PATH = 'prisma/data/papi-norms.csv';
const MIN_SCORE = 0;
const MAX_SCORE = 9;

const FACTORS = [
  'A', 'N', 'G',
  'C', 'D', 'R',
  'T', 'V',
  'W', 'F',
  'L', 'P', 'I',
  'S', 'B', 'O', 'X',
  'E', 'K', 'Z',
] as const;

const HEADER = ['faktor', 'skor_min', 'skor_max', 'deskripsi'];

type Baris = { nomor: number; faktor: string; min: number; max: number; deskripsi: string };

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

const masalah: string[] = [];
const catatan: string[] = [];

function baca(): Baris[] {
  const teks = readFileSync(resolve(NORMS_PATH), 'utf8').replace(/^﻿/, '');
  const baris: Baris[] = [];
  let headerSeen = false;

  teks.split(/\r?\n/).forEach((line, i) => {
    const nomor = i + 1;
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('#')) return;

    const sel = splitCsvLine(line);

    if (!headerSeen) {
      headerSeen = true;
      const cols = sel.map((c) => c.toLowerCase());
      if (cols.length !== HEADER.length || HEADER.some((c, j) => cols[j] !== c)) {
        masalah.push(
          `Baris ${nomor} (kepala tabel): seharusnya\n      ${HEADER.join(',')}\n    ditemukan\n      ${cols.join(',')}`,
        );
      }
      return;
    }

    if (sel.length !== HEADER.length) {
      masalah.push(
        `Baris ${nomor}: ada ${sel.length} kolom, seharusnya ${HEADER.length}. ` +
          'Teks yang memuat koma harus dibungkus tanda kutip.',
      );
      return;
    }

    const [faktor, minRaw, maxRaw, deskripsi] = sel;
    const code = faktor.toUpperCase();
    if (!(FACTORS as readonly string[]).includes(code)) {
      masalah.push(`Baris ${nomor}: faktor "${faktor}" tidak dikenali.`);
      return;
    }

    const min = Number(minRaw);
    const max = Number(maxRaw);
    if (!Number.isInteger(min) || !Number.isInteger(max)) {
      masalah.push(`Baris ${nomor} (faktor ${code}): skor_min/skor_max harus bilangan bulat.`);
      return;
    }
    if (min > max) {
      masalah.push(`Baris ${nomor} (faktor ${code}): skor_min ${min} lebih besar dari skor_max ${max}.`);
      return;
    }
    if (min < MIN_SCORE || max > MAX_SCORE) {
      masalah.push(
        `Baris ${nomor} (faktor ${code}): rentang ${min}-${max} keluar dari skor yang mungkin (${MIN_SCORE}-${MAX_SCORE}).`,
      );
      return;
    }
    if (!deskripsi) {
      catatan.push(`Faktor ${code} rentang ${min}-${max} (baris ${nomor}): deskripsi masih kosong.`);
    }

    baris.push({ nomor, faktor: code, min, max, deskripsi });
  });

  if (!headerSeen) masalah.push(`${NORMS_PATH} kosong.`);
  return baris;
}

function periksaCakupan(baris: Baris[]) {
  for (const faktor of FACTORS) {
    const rows = baris.filter((b) => b.faktor === faktor).sort((a, b) => a.min - b.min);
    if (rows.length === 0) {
      masalah.push(`Faktor ${faktor}: tidak ada satu pun baris rentang.`);
      continue;
    }

    const pemilik = new Map<number, number[]>();
    for (const row of rows) {
      for (let s = row.min; s <= row.max; s++) {
        pemilik.set(s, [...(pemilik.get(s) ?? []), row.nomor]);
      }
    }

    const lubang: number[] = [];
    const tindih: string[] = [];
    for (let s = MIN_SCORE; s <= MAX_SCORE; s++) {
      const hits = pemilik.get(s) ?? [];
      if (hits.length === 0) lubang.push(s);
      if (hits.length > 1) tindih.push(`skor ${s} ada di baris ${hits.join(' dan ')}`);
    }

    const rentang = rows.map((r) => `${r.min}-${r.max}`).join(', ');
    if (lubang.length > 0) {
      masalah.push(
        `Faktor ${faktor} (rentang: ${rentang})\n    BERLUBANG — skor ${lubang.join(', ')} tidak masuk rentang mana pun.\n` +
          '    Kandidat dengan skor itu tidak akan dapat penjelasan apa pun.',
      );
    }
    if (tindih.length > 0) {
      masalah.push(
        `Faktor ${faktor} (rentang: ${rentang})\n    BERTINDIH — ${tindih.join('; ')}.\n` +
          '    Skor itu punya dua penjelasan, dan yang dipakai ditentukan urutan baris.',
      );
    }
  }
}

const baris = baca();
periksaCakupan(baris);

console.log(`Memeriksa ${NORMS_PATH}`);
console.log(`${baris.length} baris rentang terbaca dari ${FACTORS.length} faktor.\n`);

if (masalah.length > 0) {
  console.log(`${masalah.length} hal yang harus dibetulkan:\n`);
  for (const m of masalah) console.log(`  - ${m}\n`);
}

if (catatan.length > 0) {
  console.log(`${catatan.length} catatan (tidak menghalangi import):\n`);
  for (const c of catatan) console.log(`  - ${c}`);
  console.log('');
}

if (masalah.length === 0) {
  console.log('Bentuk tabel dan cakupan skor sudah benar — siap di-import.');
  console.log('Jalankan: npm run import:papi-norms');
  console.log('\nCatatan: yang diperiksa hanya bentuk tabelnya. Ketepatan batas dan');
  console.log('isi kalimatnya tetap tanggung jawab psikolog — program tidak menilainya.');
} else {
  process.exit(1);
}
