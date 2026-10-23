/**
 * cek:kraepelin-benih — MENGUNCI keluaran setiap versi pembuat soal Kraepelin
 * kotak (keputusan HRD 23 Oktober 2026, M4).
 *
 * Soal Kraepelin tidak disimpan per sesi; yang tersimpan cuma BENIH-nya, dan
 * kotaknya disusun ulang setiap kali hasilnya dibaca atau dihitung ulang. Itu
 * hanya sah selama penyusunnya tidak pernah berubah. Pemeriksaan ini menyimpan
 * sidik SHA-256 dari 130 kotak untuk beberapa benih per versi — kalau satu
 * baris saja di `soalKraepelinGrid()` atau `soalKraepelinGridV2()` berubah,
 * sidiknya berubah dan pemeriksaan ini GAGAL.
 *
 * Aturannya (juga di CLAUDE.md):
 *   - versi lama TIDAK BOLEH diubah atau dihapus;
 *   - versi baru = fungsi baru + tanda versi baru di `soalDariBenih()`, lalu
 *     sidiknya DITAMBAHKAN ke daftar di bawah — baris lama tidak disentuh;
 *   - kalau pemeriksaan ini gagal, yang benar mengembalikan kodenya, BUKAN
 *     memperbarui sidiknya.
 *
 * Murni, tanpa database. `--cetak` menampilkan sidik yang dihitung sekarang.
 */
import { createHash } from 'node:crypto';
import {
  benihBaru,
  soalDariBenih,
  soalKraepelinGrid,
  soalKraepelinGridV2,
  versiPembuatSoal,
} from '../src/lib/kraepelin-soal';

const JUMLAH = 130;
const sidik = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');

/** Benih (bertanda, seperti tersimpan di `soal_seed`) → sidik 130 kotak. */
const TERKUNCI: { versi: 'v1' | 'v2'; benih: number; sidik: string }[] = [
  // v1 — benih positif, attempt sebelum 14 September 2026.
  { versi: 'v1', benih: 1, sidik: 'ec4ad20ff61bb9be14c01f201fdcaf097e8ff2f4936fd8db5509a5e7d2bdefa2' },
  { versi: 'v1', benih: 7, sidik: 'd4b81b21579f1ab7ea6de5add9a62931e7862eaaea00f5b454fab23ea2306a34' },
  { versi: 'v1', benih: 12345, sidik: 'e1f5a17835f44f91e53e0d95de2287451393258287686e752dbfc25f58346acc' },
  { versi: 'v1', benih: 987654321, sidik: '029efdfe3c4b24cc031e397b08f37d5c48ac41b5dc39a59337a2990eb84d37b1' },
  { versi: 'v1', benih: 2147483647, sidik: '8e3a4b3265693836425d9fbdd0cbe5b930de656877eabf654a34aca1b978bd1b' },
  // v2 — benih negatif, sejak 14 September 2026.
  { versi: 'v2', benih: -1, sidik: '084e317e89d7025ad888c962f8118713ccf6d09341a969309984ecddd785d58c' },
  { versi: 'v2', benih: -7, sidik: '92a78a710304399cf8408760c92b43e6399cc566c8ad8e6b4d244018ace06d62' },
  { versi: 'v2', benih: -12345, sidik: '90c7db6f0c5de028232921759e1afc60c2cd6eefd5820a8e2178308090425552' },
  { versi: 'v2', benih: -987654321, sidik: '5b0055c1d0abcc04bad1c27b28dbf51150bad1d9cbc6fad9c8dd96ad3517db13' },
  { versi: 'v2', benih: -2147483646, sidik: 'c336e9a0d4883eea0ec7b6df0796526b9d7fd294501553e65ad91ddd0c434cd4' },
];

if (process.argv.includes('--cetak')) {
  for (const t of TERKUNCI) console.log(`{ versi: '${t.versi}', benih: ${t.benih}, sidik: '${sidik(soalDariBenih(t.benih, JUMLAH))}' },`);
  process.exit(0);
}

let gagal = 0;
function periksa(judul: string, ok: boolean, rincian = '') {
  console.log(`${ok ? '  ✓' : '  ✗'} ${judul}${ok || !rincian ? '' : ` — ${rincian}`}`);
  if (!ok) gagal++;
}

console.log('Sidik soal per versi pembuat soal (130 kotak)');
for (const t of TERKUNCI) {
  const s = sidik(soalDariBenih(t.benih, JUMLAH));
  periksa(`${t.versi} benih ${t.benih}`, s === t.sidik, `sidik ${s.slice(0, 16)}… ≠ ${t.sidik.slice(0, 16)}…`);
}

console.log('\nTanda benih memilih versi');
for (const t of TERKUNCI) {
  periksa(`benih ${t.benih} → ${t.versi}`, versiPembuatSoal(t.benih) === t.versi);
  const langsung = t.versi === 'v1' ? soalKraepelinGrid(t.benih, JUMLAH) : soalKraepelinGridV2(-t.benih, JUMLAH);
  periksa(`benih ${t.benih}: soalDariBenih = fungsi ${t.versi} langsung`, sidik(langsung) === sidik(soalDariBenih(t.benih, JUMLAH)));
}
periksa('tanpa benih → tanpa versi (payload bank apa adanya)', versiPembuatSoal(null) === null);

console.log('\nDeterministik & awalan');
for (const t of TERKUNCI.slice(0, 2).concat(TERKUNCI.slice(5, 7))) {
  periksa(`benih ${t.benih}: dua kali disusun sama`, sidik(soalDariBenih(t.benih, JUMLAH)) === sidik(soalDariBenih(t.benih, JUMLAH)));
  periksa(
    `benih ${t.benih}: 20 kotak pertama = awalan 130 kotak`,
    sidik(soalDariBenih(t.benih, 20)) === sidik(soalDariBenih(t.benih, JUMLAH).slice(0, 20)),
  );
}

console.log('\nBenih baru memakai versi terakhir');
const sampel = Array.from({ length: 200 }, () => benihBaru());
periksa('200 benih baru semuanya v2 (negatif, ≠ 0, muat di Int)', sampel.every((b) => b < 0 && b >= -2147483647 && versiPembuatSoal(b) === 'v2'));

console.log(gagal === 0 ? '\nBERES — keluaran setiap versi pembuat soal tidak berubah.' : `\nGAGAL — ${gagal} pemeriksaan. Kembalikan kode pembuat soal; jangan perbarui sidiknya.`);
process.exit(gagal === 0 ? 0 : 1);
