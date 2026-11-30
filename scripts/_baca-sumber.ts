/**
 * Membaca berkas SUMBER untuk pemeriksaan teks di skrip `cek:*` — akhir baris dinormalkan ke LF
 * (30 November 2026).
 *
 * Pemeriksa seperti `cek:tahap` mencari potongan kode berbaris `\n` di berkas sumber. Repositori
 * menyimpan LF (`.gitattributes`), tapi salinan kerja di Windows ber-CRLF (`core.autocrlf`),
 * sehingga pemeriksaan yang sama lolos di satu laptop dan gagal di laptop lain tanpa ada kode
 * yang berubah. Menormalkan di SATU tempat ini — bukan di tiap pemeriksaan — membuat isinya
 * tetap persis seperti yang ditulis, hanya cara membacanya yang seragam.
 *
 * Bentuk pemanggilannya sama dengan `node:fs` (`readFileSync(berkas, 'utf8')`), jadi skrip cukup
 * mengganti baris impornya.
 *
 * `LamaranList.tsx` & `page.tsx` (Progress rekrutmen) dipecah 30 November 2026 tanpa mengubah kodenya (lihat kepala berkas itu).
 * Pemeriksaan yang menyebut berkas itu membaca SELURUH pecahannya, digabung menurut urutan
 * aslinya — jadi isi pemeriksaannya tidak perlu diubah, dan tetap menjaga kode yang sama.
 */
import { readFileSync as bacaMentah } from 'node:fs';

const DAFTAR_LAMARAN = 'src/app/hrd/lamaran/';
const PECAHAN: Record<string, string[]> = {
  [`${DAFTAR_LAMARAN}LamaranList.tsx`]: [
    'LamaranList.tsx',
    'jendela-dinamis.tsx',
    'tipe-lamaran.ts',
    'aturan-baris.ts',
    'useLamaranList.tsx',
    'BagianKepala.tsx',
    'BagianTabel.tsx',
    'JendelaBaris.tsx',
    'JendelaTindakan.tsx',
    'PanelWa.tsx',
    'SelStatus.tsx',
    'bantu-baris.tsx',
  ].map((b) => DAFTAR_LAMARAN + b),
  [`${DAFTAR_LAMARAN}page.tsx`]: ['page.tsx', 'isi-lamaran.ts'].map((b) => DAFTAR_LAMARAN + b),
};

export function readFileSync(berkas: string, _enkode: 'utf8'): string {
  const jalur = berkas.split('\\').join('/');
  const daftar = PECAHAN[jalur] ?? [berkas];
  return daftar.map((b) => bacaMentah(b, 'utf8').replace(/\r\n/g, '\n')).join('\n');
}
