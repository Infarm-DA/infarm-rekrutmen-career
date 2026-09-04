/**
 * Menguji naskah undangan tes — yang ditinjau HRD sebelum dikirim.
 *
 *   npm run cek:undangan
 *
 * Tanpa database dan tanpa .env — `src/lib/naskah-undangan.ts` fungsi murni.
 *
 * Yang paling penting dikunci di sini:
 *
 *   1. Naskah tanpa `{{link}}` DITOLAK. Itu undangan tes tanpa satu pun cara
 *      membuka tesnya, dan tidak ada error yang muncul di mana pun — kandidatnya
 *      cuma diam, dan HRD mengira dia tidak berminat.
 *   2. SELURUH kemunculan penandanya diganti, bukan yang pertama saja.
 *   3. Naskah bawaannya memuat penanda itu — kalau tidak, formulirnya menolak
 *      naskahnya sendiri dan tidak ada yang bisa mengirim apa pun.
 */

import {
  naskahUndanganTesEmail,
  pasangTautan,
  PENANDA_LINK,
  periksaNaskahUndangan,
  periksaPerihalUndangan,
  PERIHAL_UNDANGAN_TES,
} from '../src/lib/naskah-undangan';
import { naskahTesWa } from '../src/lib/whatsapp';

let lolos = 0;
let gagal = 0;

function sama(nama: string, dapat: unknown, harusnya: unknown) {
  const a = JSON.stringify(dapat);
  const b = JSON.stringify(harusnya);
  if (a === b) {
    lolos++;
    console.log(`  ok   ${nama}`);
  } else {
    gagal++;
    console.log(`  GAGAL ${nama} -> dapat ${a}, harusnya ${b}`);
  }
}

function benar(nama: string, nilai: boolean, keterangan = '') {
  if (nilai) {
    lolos++;
    console.log(`  ok   ${nama}`);
  } else {
    gagal++;
    console.log(`  GAGAL ${nama}${keterangan ? ` — ${keterangan}` : ''}`);
  }
}

const CONTOH = {
  nama: 'Budi Santoso',
  namaTest: ['Tes PAPI Kostick', 'Tes CFIT'],
  berlakuSampai: '11 September 2026 pukul 17.00 WIB',
};

console.log('\n== Naskah bawaan email ==');
{
  const teks = naskahUndanganTesEmail({ ...CONTOH, tautan: PENANDA_LINK });

  benar('memuat penandanya', teks.includes(PENANDA_LINK));
  benar('lolos pemeriksaannya sendiri', periksaNaskahUndangan(teks) === null);
  benar('menyapa dengan namanya', teks.includes('Yth. Budi Santoso,'));
  benar('menyebut tesnya satu per satu', teks.includes('Tes CFIT'));
  benar('menyebut batas berlakunya', teks.includes(CONTOH.berlakuSampai));

  /**
   * Kalimat "jangan dibagikan" WAJIB ada — aturan yang sama dengan naskah
   * WhatsApp. Tautan tes itu semacam kunci: siapa pun yang memegangnya bisa
   * mengerjakan tes atas nama orang lain.
   */
  benar('mengingatkan agar tidak dibagikan', teks.includes('mohon tidak dibagikan'));

  /** Tanpa nama, sapaannya tetap sopan — bukan "Yth. ," atau "Yth. null,". */
  const tanpaNama = naskahUndanganTesEmail({ ...CONTOH, nama: null, tautan: PENANDA_LINK });
  benar('tanpa nama: sapaan umum', tanpaNama.includes('Yth. Bapak/Ibu,'));
  benar('tanpa nama: tidak ada "null"', !tanpaNama.includes('null'));

  const spasi = naskahUndanganTesEmail({ ...CONTOH, nama: '   ', tautan: PENANDA_LINK });
  benar('nama berisi spasi diperlakukan sebagai kosong', spasi.includes('Yth. Bapak/Ibu,'));

  /**
   * Paket tes kosong tidak menghasilkan daftar kosong yang menggantung. Ini
   * memang bisa terjadi: lowongan yang paket tesnya belum disusun.
   */
  const tanpaTes = naskahUndanganTesEmail({ ...CONTOH, namaTest: [], tautan: PENANDA_LINK });
  benar('tanpa daftar tes tetap terbaca', tanpaTes.includes('(paket tes menyusul)'));

  sama('perihal bawaannya tetap', PERIHAL_UNDANGAN_TES, 'Undangan Mengerjakan Tes Rekrutmen — Infarm');
}

console.log('\n== Naskah bawaan WhatsApp ==');
{
  /**
   * Dipakai formulir sebagai naskah bawaan jalur WhatsApp — dengan penanda,
   * bukan tautan sungguhan. Kalau `naskahTesWa()` suatu hari merapikan atau
   * memotong tautannya, penandanya ikut rusak dan naskahnya berhenti lolos
   * pemeriksaan tanpa ada yang tahu sebabnya.
   */
  const teks = naskahTesWa({
    nama: CONTOH.nama,
    posisi: 'Internship Data Analyst',
    tautan: PENANDA_LINK,
    berlakuSampai: CONTOH.berlakuSampai,
    namaTest: CONTOH.namaTest,
  });

  benar('penandanya tetap utuh', teks.includes(PENANDA_LINK));
  benar('lolos pemeriksaan naskah', periksaNaskahUndangan(teks) === null);
  benar(
    'kalimat "tidak diteruskan" tetap ada',
    teks.includes('mohon tidak diteruskan kepada orang lain'),
  );
}

console.log('\n== Naskah yang ditolak ==');
{
  benar('kosong ditolak', periksaNaskahUndangan('') !== null);
  benar('spasi saja ditolak', periksaNaskahUndangan('   \n  ') !== null);

  const tanpaPenanda = 'Halo, silakan kerjakan tesnya. Terima kasih.';
  benar('tanpa penanda ditolak', periksaNaskahUndangan(tanpaPenanda) !== null);
  benar(
    'alasannya menyebut penandanya',
    (periksaNaskahUndangan(tanpaPenanda) ?? '').includes(PENANDA_LINK),
  );

  /** Penanda yang salah tulis TIDAK diterima — ia tidak akan diganti apa pun. */
  benar('penanda salah tulis ditolak', periksaNaskahUndangan('Halo {link} ya') !== null);
  benar('penanda kurung tunggal ditolak', periksaNaskahUndangan('Halo {{ link }} ya') !== null);

  benar('terlalu panjang ditolak', periksaNaskahUndangan(PENANDA_LINK + 'x'.repeat(9000)) !== null);
  benar('yang wajar diterima', periksaNaskahUndangan(`Halo, ini tesnya: ${PENANDA_LINK}`) === null);
}

console.log('\n== Perihal ==');
{
  benar('kosong ditolak', periksaPerihalUndangan('') !== null);
  benar('spasi saja ditolak', periksaPerihalUndangan('   ') !== null);
  benar('terlalu panjang ditolak', periksaPerihalUndangan('x'.repeat(201)) !== null);
  benar('yang wajar diterima', periksaPerihalUndangan('Undangan Tes — Infarm') === null);
}

console.log('\n== Memasang tautannya ==');
{
  const tautan = 'https://rekrutmen.infarm.co.id/t/abc?sig=xyz';

  sama(
    'penanda diganti tautannya',
    pasangTautan(`Buka: ${PENANDA_LINK}`, tautan),
    `Buka: ${tautan}`,
  );

  /**
   * SELURUH kemunculannya, bukan yang pertama saja. HRD yang menyebut tautannya
   * dua kali — sekali di tengah, sekali di penutup — akan mengirimkan satu
   * tautan hidup dan satu tulisan "{{link}}" yang tidak bisa diklik.
   */
  sama(
    'dua penanda dua-duanya diganti',
    pasangTautan(`${PENANDA_LINK} dan lagi ${PENANDA_LINK}`, tautan),
    `${tautan} dan lagi ${tautan}`,
  );

  benar(
    'naskah bawaan email setelah dipasang tidak menyisakan penanda',
    !pasangTautan(naskahUndanganTesEmail({ ...CONTOH, tautan: PENANDA_LINK }), tautan).includes(
      PENANDA_LINK,
    ),
  );

  sama('naskah tanpa penanda dibiarkan apa adanya', pasangTautan('Halo', tautan), 'Halo');
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
