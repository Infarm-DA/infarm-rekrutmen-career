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
 */
import { readFileSync as bacaMentah } from 'node:fs';

export function readFileSync(berkas: string, _enkode: 'utf8'): string {
  return bacaMentah(berkas, 'utf8').replace(/\r\n/g, '\n');
}
