/**
 * Uji tangan 3 (uji Preview 20): pilihan B di tengah / awal / akhir baris → surat penilai.
 * TANPA database: ruas yang dihasilkan penyunting (pilihan yang bergeser satu huruf, kejadian
 * pemilik) disusun `susunFormat()` (penyimpan template), lalu `susunSuratJadwal()` +
 * `suratHtml()` — fungsi yang sama dengan pengiriman surat internal. Template tersimpan di
 * staging tidak disentuh. Keluaran: perbaikan-uji-2026-12-04/u3-surat-penilai.html
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { susunFormat, type Ruas } from '../../src/lib/format-pesan';
import { BAWAAN_SURAT, KALIMAT_LEMBAR, susunSuratJadwal } from '../../src/lib/surat-internal';
import { suratHtml } from '../../src/lib/surat-html';

const R = (teks: string, tebal = false): Ruas => ({ teks, tebal, miring: false });
const KALIMAT = 'Kalau berhalangan, segera kabari tim rekrutmen supaya dijadwalkan ulang.';
const kasus: [string, Ruas[]][] = [
  ['tengah (pilihan bergeser: "dijadwalka|n ulang.")', [R('Kalau berhalangan, segera kabari tim rekrutmen supaya dijadwalka'), R('n ulang.', true)]],
  ['awal ("Kal|au")', [R('Kal', true), R('au berhalangan, segera kabari tim rekrutmen supaya dijadwalkan ulang.')]],
  ['akhir ("ula|ng.")', [R('Kalau berhalangan, segera kabari tim rekrutmen supaya dijadwalkan ula'), R('ng.', true)]],
];
let html = '<!doctype html><meta charset="utf-8"><title>U3 surat penilai</title><body style="font-family:sans-serif">';
let ok = true;
for (const [judul, ruas] of kasus) {
  const baris = susunFormat([ruas]);
  const t = { ...BAWAAN_SURAT.JADWAL_INTERNAL, isiBaru: BAWAAN_SURAT.JADWAL_INTERNAL.isiBaru!.replace(KALIMAT, baris) };
  const s = susunSuratJadwal(
    { namaKandidat: 'Perbaikan Uji — Contoh', posisi: 'Staff Perbaikan Uji', waktu: 'Senin, 7 Des 2026 pukul 09.00 WIB', menit: 60, lokasi: 'Kantor', pewawancara: null, catatan: null, perubahan: false, jadwalLama: null, keKandidat: true, tautan: ['Lembar kandidat:', '', 'https://contoh.test/u/x', '', KALIMAT_LEMBAR] },
    t,
  );
  const h = suratHtml(s.teks, { logoUrl: null });
  const bintangMentah = /\*/.test(h.replace(/<[^>]+>/g, ''));
  const strong = h.match(/<strong>[^<]*<\/strong>/g)?.filter((x) => /jadwal|Kalau|ulang/.test(x)) ?? [];
  console.log(`${judul}: tersimpan "${baris}" → HTML ${strong.join(' ')} · bintang mentah: ${bintangMentah}`);
  ok &&= !bintangMentah && strong.length === 1;
  html += `<h3>${judul}</h3><p><code>${baris}</code></p>${h.replace(/^[\s\S]*?<body[^>]*>/, '').replace(/<\/body>[\s\S]*$/, '')}<hr>`;
}
writeFileSync(join(__dirname, '..', '..', '..', 'perbaikan-uji-2026-12-04', 'u3-surat-penilai.html'), html + '</body>');
console.log(ok ? 'LOLOS' : 'GAGAL');
if (!ok) process.exitCode = 1;
