/**
 * Menguji penyusun HTML surat.
 *
 *   npm run cek:surat
 *
 * Tanpa database dan tanpa .env — `src/lib/surat-html.ts` fungsi murni.
 *
 * Yang paling penting dikunci di sini:
 *
 *   1. Apa pun yang datang dari luar DILOLOSKAN. Naskah undangan boleh disunting
 *      HRD dan nama kandidat datang dari lamaran orang luar; satu tanda `<`
 *      yang lolos merusak surat yang terkirim ke orang lain, dan tidak ada layar
 *      yang menampilkan kesalahannya.
 *   2. Kalimat pengantar yang diakhiri titik dua TIDAK terbaca sebagai blok
 *      rincian. Kalau terbaca begitu, ia tergambar sebagai tabel bersel kosong
 *      di tengah surat.
 *   3. Tautannya jadi tautan yang bisa diklik — itu satu-satunya hal yang
 *      benar-benar harus dikerjakan penerimanya.
 */

import { suratHtml } from '../src/lib/surat-html';

let lolos = 0;
let gagal = 0;

function benar(nama: string, syarat: boolean) {
  if (syarat) {
    lolos++;
    console.log(`  ok   ${nama}`);
  } else {
    gagal++;
    console.log(`  GAGAL ${nama}`);
  }
}

console.log('\nMeloloskan tulisan dari luar\n');
{
  const html = suratHtml('Yth. Budi <script>alert(1)</script>,');
  benar('tag pembuka diloloskan', !html.includes('<script>'));
  benar('tetap terbaca sebagai tulisan', html.includes('&lt;script&gt;'));

  const amper = suratHtml('Hari & waktu sudah ditetapkan.');
  benar('ampersand diloloskan', amper.includes('Hari &amp; waktu'));
}

console.log('\nTautan\n');
{
  const html = suratHtml('Silakan buka:\n\nhttps://infarm-rekrutmen.vercel.app/u/AbC.dEf');
  benar(
    'jadi tautan yang bisa diklik',
    html.includes('<a href="https://infarm-rekrutmen.vercel.app/u/AbC.dEf"'),
  );
  /**
   * Tautan di aplikasi ini SELALU panjang — isinya tanda tangan sesi. Tanpa
   * pelipatan, ia melebarkan seluruh surat sampai pembacanya harus menggeser
   * layarnya ke samping untuk membaca kalimat biasa.
   */
  benar('tautan panjang boleh melipat', html.includes('word-break:break-all'));
}

console.log('\nDaftar berbutir\n');
{
  const html = suratHtml('Tes berikut:\n\n- Tes DISC\n- Tes CFIT');
  benar('jadi daftar', html.includes('<ul'));
  benar('dua butir', (html.match(/<li/g) ?? []).length === 2);
  benar('penanda "- " tidak ikut tergambar', !html.includes('- Tes DISC'));
}

console.log('\nBlok rincian\n');
{
  const html = suratHtml('Berikut rinciannya:\n\nHari & waktu: Senin\nPerkiraan: 60 menit');
  benar('jadi tabel', html.includes('<table'));
  benar('dua baris', (html.match(/<tr>/g) ?? []).length === 2);

  /**
   * Ini yang paling mudah salah. "Berikut rinciannya:" berakhir dengan titik
   * dua tapi tidak punya isi sesudahnya — kalau ikut terbaca sebagai rincian,
   * ia tergambar sebagai tabel bersel kosong tepat di atas tabel sungguhannya.
   */
  const pengantar = suratHtml('Silakan buka tautan berikut untuk membacanya:');
  benar('kalimat berakhiran titik dua bukan rincian', !pengantar.includes('<table'));

  /**
   * Satu baris sendirian juga bukan rincian: kalimat biasa yang kebetulan
   * memuat titik dua di tengahnya jauh lebih sering daripada tabel satu baris.
   */
  const sebaris = suratHtml('Catatan: mohon datang lebih awal.');
  benar('satu baris sendirian bukan rincian', !sebaris.includes('<table'));
}

console.log('\nSusunan surat\n');
{
  const html = suratHtml('Hormat kami,\nTim Rekrutmen Infarm\n\n---\nEmail ini dikirim otomatis.');
  benar('pemisah jadi garis', html.includes('<hr'));
  /**
   * "Hormat kami," dan "Tim Rekrutmen Infarm" ditulis dua baris dengan sengaja.
   * Menyatukannya jadi satu kalimat mengubah artinya jadi sapaan yang ganjil.
   */
  benar('baris tunggal dalam satu blok tetap terpisah', html.includes('<br>'));
  benar('kaki surat digambar lebih redup', html.includes('#64748b'));
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
