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

import { userJadwal } from '../src/lib/jadwal-bahan';
import {
  naskahUndanganTesEmail,
  pasangTautan,
  PENANDA_LINK,
  periksaPerihalUndangan,
  PERIHAL_UNDANGAN_TES,
} from '../src/lib/naskah-undangan';
import { naskahTesWa } from '../src/lib/whatsapp';
import { bolehUbahTemplate, JENIS_TEMPLATE_HRD_BIASA, KALIMAT_SUNTINGAN_SEKALI, KOTAK_HANYA_ADMIN } from '../src/lib/hak-template';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BATAS_EMAIL_SEKALI,
  barisTerkunci,
  jamJatahLonggar,
  pesanJatahHabis,
  pukulWib,
  tulisGagalKirim,
  isiTemplateKiriman,
  kunciSasaran,
  naskahBawaan,
  naskahScreeningEmail,
  pesanBatasEmail,
  periksaTemplateKiriman,
  isianBelumDiganti,
  periksaNaskahPsikotes,
  pratinjauTemplate,
  TAUTAN_CONTOH_PRATINJAU,
  cakupanTemplate,
  halanganPrescreeningWa,
  CONTOH_PRESCREENING_WA,
  bagiVersi,
  hurufVersi,
  sebutanVersi,
  judulTemplatePrescreeningWa,
  BATAS_VERSI_WA,
  isiTesUntuk,
  KOMBINASI_ISI_TES,
  aturanWaktuUntuk,
  penandaTes,
  penandaUntuk,
  NASKAH_TES_TEKNIS_EMAIL,
  NASKAH_TES_TEKNIS_WA,
} from '../src/lib/template-kiriman';

/** Penolakan naskah undangan psikotes yang disunting — `null` = boleh (Tahap H3). */
const tolakNaskah = (teks: string): string | null => periksaNaskahPsikotes(teks).tolak.join(' ') || null;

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
  posisi: 'Internship Data Analyst',
};

console.log('\n== Naskah bawaan email ==');
{
  const teks = naskahUndanganTesEmail({ ...CONTOH, tautan: PENANDA_LINK });

  benar('memuat penandanya', teks.includes(PENANDA_LINK));
  benar('lolos pemeriksaannya sendiri', tolakNaskah(teks) === null);
  benar('menyapa dengan namanya', teks.startsWith('Halo Budi Santoso,'));
  // Posisinya ditebalkan `*…*` sejak 21 Oktober 2026 (tebal WhatsApp, digambar
  // tebal juga di surat email).
  benar('menyebut posisinya (tebal)', teks.includes('untuk posisi *Internship Data Analyst*'));

  /**
   * EMAIL = WHATSAPP, huruf per huruf (14 September 2026, permintaan HRD).
   *
   * Kalau suatu hari keduanya dipisah lagi, yang terjadi bukan error melainkan
   * kandidat yang menerima aturan berbeda tergantung saluran yang kebetulan
   * dipilih HRD. Pisahkan dengan sengaja, bukan karena ada yang lupa.
   */
  sama('sama persis dengan naskah WhatsApp', teks, naskahTesWa({ ...CONTOH, tautan: PENANDA_LINK }));

  /**
   * Kalimat "jangan diteruskan" WAJIB ada. Tautan tes itu semacam kunci: siapa
   * pun yang memegangnya bisa mengerjakan tes atas nama orang lain.
   */
  benar('mengingatkan agar tidak diteruskan', teks.includes('mohon tidak diteruskan kepada orang lain'));

  /**
   * NAMA ASLI TES TIDAK DISEBUT — kebocoran lama yang tertutup dengan
   * penyamaan ini. Layar kandidat menyamarkannya jadi "Tes A"; surat yang
   * menulis "Tes PAPI Kostick" membuat penyamaran itu tidak ada artinya.
   */
  benar('tidak menyebut nama tes', !/PAPI|DISC|Belbin|Kraepelin|CFIT/i.test(teks));

  /**
   * "24 jam", bukan tanggal batas, dan tidak pernah dalam HARI. Arah selisih
   * yang aman: naskah menyebut tenggat yang lebih PENDEK daripada sebenarnya.
   */
  benar('menyebut 24 jam', teks.includes('24 jam'));
  benar('tidak menyebut lamanya dalam hari', !/\b\d+\s*hari\b/.test(teks));

  /** Tanpa nama, sapaannya tetap sopan — bukan "Halo null,". */
  const tanpaNama = naskahUndanganTesEmail({ ...CONTOH, nama: null, tautan: PENANDA_LINK });
  benar('tanpa nama: sapaan umum', tanpaNama.startsWith('Halo,'));
  benar('tanpa nama: tidak ada "null"', !tanpaNama.includes('null'));

  const spasi = naskahUndanganTesEmail({ ...CONTOH, nama: '   ', tautan: PENANDA_LINK });
  benar('nama berisi spasi diperlakukan sebagai kosong', spasi.startsWith('Halo,'));

  /** Lamaran yang belum dipetakan: kalimatnya tetap utuh, tanpa "untuk posisi null". */
  const tanpaPosisi = naskahUndanganTesEmail({ ...CONTOH, posisi: null, tautan: PENANDA_LINK });
  benar('tanpa posisi tetap terbaca', tanpaPosisi.includes('Selamat, lamaran Anda di Infarm'));
  benar('tanpa posisi: tidak ada "null"', !tanpaPosisi.includes('null'));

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
  });

  benar('penandanya tetap utuh', teks.includes(PENANDA_LINK));
  benar('lolos pemeriksaan naskah', tolakNaskah(teks) === null);
  benar(
    'kalimat "tidak diteruskan" tetap ada',
    teks.includes('mohon tidak diteruskan kepada orang lain'),
  );
}

console.log('\n== Naskah yang ditolak ==');
{
  benar('kosong ditolak', tolakNaskah('') !== null);
  benar('spasi saja ditolak', tolakNaskah('   \n  ') !== null);

  const tanpaPenanda = 'Halo, silakan kerjakan tesnya. Terima kasih.';
  benar('tanpa penanda ditolak', tolakNaskah(tanpaPenanda) !== null);
  benar(
    'alasannya menyebut penandanya',
    (tolakNaskah(tanpaPenanda) ?? '').includes(PENANDA_LINK),
  );

  /** Penanda yang salah tulis TIDAK diterima — ia tidak akan diganti apa pun. */
  benar('penanda salah tulis ditolak', tolakNaskah('Halo {link} ya') !== null);
  benar('penanda kurung tunggal ditolak', tolakNaskah('Halo {{ link }} ya') !== null);

  benar('terlalu panjang ditolak', tolakNaskah(PENANDA_LINK + 'x'.repeat(9000)) !== null);
  benar('yang wajar diterima', tolakNaskah(`Halo, ini tesnya: ${PENANDA_LINK}`) === null);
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

// ============================================================
// TEMPLATE KIRIMAN PER LOWONGAN (20 Oktober 2026)
// ============================================================
//
// Pemeriksanya satu dan bertingkat (Tahap H3, 24 Oktober 2026): `tolak` tidak
// boleh disimpan maupun dikirim, `peringatan` boleh tapi dikatakan. Dua
// kalimat undangan psikotes yang DULU terkunci ("24 jam", "mohon tidak
// diteruskan") sekarang PERINGATAN — DENGAN SADAR, keputusan 9a. Yang tetap
// DITOLAK: {{link}} hilang, nama asli tes, {{tenggat}}, dan lama berlaku
// dalam hari/minggu/bulan (tenggat yang bisa terbaca lebih panjang dari
// sebenarnya — dikonfirmasi HRD 24 Oktober 2026).

type ArgPeriksa = Parameters<typeof periksaTemplateKiriman>;
/**
 * Setiap berkas di src yang MEMANGGIL pengirim surat — dicari, bukan didaftar: daftar tulisan
 * tangan tidak pernah tahu ada pemanggil baru. Baris komentar dilewati; `mailer.ts` pembuatnya.
 */
const PENGIRIM = /\b(kirimUndanganTest|kirimTautanScreening|kirimPenolakan|kirimJadwalInterview|kirimHasilKeUser|kirimPembatalanInterview)\(/;
function berkasSrc(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? berkasSrc(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : [],
  );
}
const JALUR_KIRIM = berkasSrc('src').filter((f) => {
  if (f.replace(/\\/g, '/').endsWith('src/lib/mailer.ts')) return false;
  return readFileSync(f, 'utf8')
    .split(/\r?\n/)
    .some((b) => !/^\s*(\*|\/\/|\/\*)/.test(b) && !/\bfunction\b/.test(b) && PENGIRIM.test(b));
});
const periksaTolak = (...a: ArgPeriksa) => periksaTemplateKiriman(...a).tolak;
const periksaPeringatan = (...a: ArgPeriksa) => periksaTemplateKiriman(...a).peringatan;

console.log('\n== Template kiriman ==');
{
  const tautan = 'https://rekrutmen.infarm.co.id/t/xyz';
  const psikotes = naskahBawaan({ jenis: 'PSIKOTES', saluran: 'EMAIL' });

  sama('template umum psikotes lolos pemeriksaannya sendiri', periksaTolak({ jenis: 'PSIKOTES', saluran: 'EMAIL', ...psikotes }), []);
  sama('perihal template umum = perihal undangan yang sudah ada', psikotes.perihal, PERIHAL_UNDANGAN_TES);

  // Template umum psikotes, diisi untuk satu kandidat, SAMA PERSIS dengan
  // naskahTesWa() — template umum bukan teks baru, ia naskah yang sudah ada.
  // Template gabungan (9i Tahap 8): {{isi_tes}} diisi menurut lowongan. Untuk
  // "psikotes saja" bunyinya SAMA PERSIS dengan naskah lama.
  const isiPsikotes = isiTesUntuk({ psikotes: true, tesTeknis: false });
  const terisi = isiTemplateKiriman(psikotes.isi, {
    nama: CONTOH.nama,
    posisi: CONTOH.posisi,
    ...penandaTes({ psikotes: true, tesTeknis: false }),
  });
  sama(
    'template umum psikotes terisi = naskahTesWa() apa adanya',
    pasangTautan(terisi.teks, tautan),
    naskahTesWa({ ...CONTOH, tautan }),
  );
  for (const k of KOMBINASI_ISI_TES) {
    const t = isiTemplateKiriman(psikotes.isi, { nama: CONTOH.nama, posisi: CONTOH.posisi, ...k.penanda });
    sama(
      `template gabungan (${k.label}) = naskahTesWa({ isiTes, aturanWaktu })`,
      pasangTautan(t.teks, tautan),
      naskahTesWa({ ...CONTOH, tautan, isiTes: k.penanda.isi_tes, aturanWaktu: k.penanda.aturan_waktu }),
    );
    benar(`template gabungan (${k.label}) tidak menyisakan penanda`, !/\{\{(isi_tes|aturan_waktu)\}\}/.test(t.teks));
    benar(`template gabungan (${k.label}) tidak berlubang dua baris kosong`, !t.teks.includes('\n\n\n'));
    sama(`template gabungan (${k.label}) tidak melapor aturan_waktu kosong`, t.kosong.includes('aturan_waktu'), false);
  }
  // Keputusan atas laporan Tahap 8 (31 Oktober 2026): {{aturan_waktu}}.
  sama('aturan waktu ada psikotes', aturanWaktuUntuk({ psikotes: true }), 'Setiap tes psikotes memiliki batas waktu yang berjalan sejak Anda menekan tombol Mulai.');
  sama('aturan waktu tes teknis saja = kosong', aturanWaktuUntuk({ psikotes: false }), '');
  sama(
    'naskahTesWa tanpa argumen baru = psikotes saja (bunyi bawaan tidak bergeser)',
    naskahTesWa({ ...CONTOH, tautan }),
    naskahTesWa({ ...CONTOH, tautan, isiTes: 'tes psikotes', aturanWaktu: aturanWaktuUntuk({ psikotes: true }) }),
  );
  benar('tes teknis saja tidak menyebut tombol Mulai', !naskahTesWa({ ...CONTOH, tautan, isiTes: 'tes teknis', aturanWaktu: '' }).includes('tombol Mulai'));
  benar('kalimat "24 jam" tetap untuk tes teknis saja', naskahTesWa({ ...CONTOH, tautan, isiTes: 'tes teknis', aturanWaktu: '' }).includes('24 jam ke depan'));
  benar('{{aturan_waktu}} sah di PSIKOTES', penandaUntuk('PSIKOTES').includes('aturan_waktu'));
  benar('{{aturan_waktu}} TIDAK sah di UJIAN', !penandaUntuk('UJIAN').includes('aturan_waktu'));
  benar('{{aturan_waktu}} TIDAK sah di PENOLAKAN', !penandaUntuk('PENOLAKAN').includes('aturan_waktu'));
  benar('naskah bawaan memakai {{aturan_waktu}}', psikotes.isi.includes('{{aturan_waktu}}'));
  benar(
    'template psikotes tanpa {{aturan_waktu}} diperingatkan, tidak ditolak',
    (() => {
      const isi = psikotes.isi.replace('{{aturan_waktu}}', '');
      const h = periksaTemplateKiriman({ jenis: 'PSIKOTES', saluran: 'WHATSAPP', perihal: null, isi });
      return h.tolak.length === 0 && h.peringatan.some((m) => m.includes('{{aturan_waktu}}'));
    })(),
  );
  // {{aturan_waktu}} di tengah kalimat yang kosong tidak membuang barisnya.
  sama(
    'aturan_waktu kosong di tengah kalimat: hanya penandanya hilang',
    isiTemplateKiriman('Halo. {{aturan_waktu}} Terima kasih.', { aturan_waktu: '' }).teks,
    'Halo.  Terima kasih.',
  );
  sama('isiTesUntuk keduanya', isiTesUntuk({ psikotes: true, tesTeknis: true }), 'tes psikotes dan tes teknis');
  sama('isiTesUntuk tes teknis saja', isiTesUntuk({ psikotes: false, tesTeknis: true }), 'tes teknis');
  sama('isiTesUntuk psikotes saja', isiPsikotes, 'tes psikotes');
  benar('{{isi_tes}} sah di PSIKOTES', penandaUntuk('PSIKOTES').includes('isi_tes'));
  benar('{{isi_tes}} TIDAK sah di UJIAN', !penandaUntuk('UJIAN').includes('isi_tes'));
  benar('{{isi_tes}} TIDAK sah di PENOLAKAN', !penandaUntuk('PENOLAKAN').includes('isi_tes'));
  benar(
    'template psikotes tanpa {{isi_tes}} diperingatkan, tidak ditolak',
    (() => {
      const isi = psikotes.isi.replace('{{isi_tes}}', 'tes psikotes');
      const h = periksaTemplateKiriman({ jenis: 'PSIKOTES', saluran: 'WHATSAPP', perihal: null, isi });
      return h.tolak.length === 0 && h.peringatan.some((m) => m.includes('{{isi_tes}}'));
    })(),
  );
  benar('naskah bawaan memakai {{isi_tes}}', psikotes.isi.includes('{{isi_tes}}'));
  sama('{{link}} tidak diganti sebelum tautannya terbit', terisi.teks.includes(PENANDA_LINK), true);

  const buang = (teks: string, kalimat: string) => teks.split('\n').filter((b) => !b.includes(kalimat)).join('\n');
  const tolak = (isi: string) => periksaTolak({ jenis: 'PSIKOTES', saluran: 'WHATSAPP', perihal: null, isi }).length > 0;

  const ingatkan = (isi: string) =>
    periksaPeringatan({ jenis: 'PSIKOTES', saluran: 'WHATSAPP', perihal: null, isi });
  sama('template umum psikotes tanpa peringatan', ingatkan(psikotes.isi), []);

  benar('psikotes tanpa {{link}} ditolak', tolak(psikotes.isi.replace(PENANDA_LINK, '')));

  // DILONGGARKAN DENGAN SADAR (Tahap H3): dulu keduanya DITOLAK.
  const tanpa24 = buang(psikotes.isi, '24 jam ke depan');
  benar('psikotes tanpa "24 jam ke depan" BOLEH disimpan', !tolak(tanpa24));
  benar('… tapi diperingatkan', ingatkan(tanpa24).some((m) => m.includes('24 jam')));
  const tanpaTerus = buang(psikotes.isi, 'mohon tidak diteruskan');
  benar('psikotes tanpa "mohon tidak diteruskan" BOLEH disimpan', !tolak(tanpaTerus));
  benar('… tapi diperingatkan', ingatkan(tanpaTerus).some((m) => /mohon tidak diteruskan/i.test(m)));
  // Bunyi LAMA ("Tautan … kedepan", sebelum 12 November 2026) masih ada di
  // template yang disimpan HRD. Ia tidak boleh tiba-tiba diperingatkan atau
  // kehilangan tanda "disarankan" hanya karena naskah bawaannya berganti.
  const lama = psikotes.isi.replace(/\bLink\b/g, 'Tautan').replace('ke depan', 'kedepan');
  benar('naskah bawaan memakai bunyi baru (Link … ke depan)', psikotes.isi.includes('Link berlaku sampai 24 jam ke depan'));
  benar('template bunyi lama memang berbeda', lama.includes('Tautan berlaku sampai 24 jam kedepan'));
  sama('template bunyi lama tanpa peringatan', ingatkan(lama), []);
  benar('template bunyi lama tidak ditolak', !tolak(lama));
  for (const [nama, baris] of [
    ['baru', '*Link berlaku sampai 24 jam ke depan.*'],
    ['lama', '*Tautan berlaku sampai 24 jam kedepan.*'],
    ['campuran 1', '*Tautan berlaku sampai 24 jam ke depan.*'],
    ['campuran 2', '*Link berlaku sampai 24 jam kedepan.*'],
    ['teruskan (baru)', '*Link ini hanya untuk Anda, mohon tidak diteruskan kepada orang lain.*'],
    ['teruskan (lama)', '*Tautan ini hanya untuk Anda, mohon tidak diteruskan kepada orang lain.*'],
  ] as const) sama(`baris disarankan dikenali: ${nama}`, barisTerkunci('PSIKOTES', baris), 'DISARANKAN');
  sama('baris biasa tidak ditandai', barisTerkunci('PSIKOTES', 'Halo Budi'), null);
  const jam48 = psikotes.isi.replace('24 jam', '48 jam');
  benar('"24 jam" diganti "48 jam" BOLEH disimpan', !tolak(jam48));
  benar('… tapi diperingatkan dan angkanya disebut', ingatkan(jam48).some((m) => m.includes('48 jam')));

  // TETAP DITOLAK: tenggat yang bisa terbaca LEBIH PANJANG dari sebenarnya.
  benar('psikotes yang menyebut "7 hari" ditolak', tolak(psikotes.isi + '\nBerlaku 7 hari.'));
  benar('psikotes yang menyebut "2 minggu" ditolak', tolak(psikotes.isi + '\nBerlaku 2 minggu.'));
  benar('psikotes yang menyebut "1 bulan" ditolak', tolak(psikotes.isi + '\nBerlaku 1 bulan.'));
  benar('psikotes dengan {{tenggat}} ditolak', tolak(psikotes.isi + '\nBatas: {{tenggat}}'));

  // Nama asli tes: kata utuh, tanpa peduli besar-kecil huruf.
  benar('psikotes yang menyebut nama asli tes ditolak', tolak(psikotes.isi + '\nTes PAPI Kostick'));
  benar('"kraepelin" huruf kecil ditolak', tolak(psikotes.isi + '\ntermasuk tes kraepelin'));
  benar('"DISC" ditolak', tolak(psikotes.isi + '\nTes DISC'));
  benar('"Culture  Fair" berspasi ganda ditolak', tolak(psikotes.isi + '\nCulture  Fair'));
  benar('"discount" TIDAK tertangkap sebagai DISC', !tolak(psikotes.isi + '\nAda discount.'));
  benar('"Disclaimer" TIDAK tertangkap', !tolak(psikotes.isi + '\nDisclaimer: …'));
  benar('"papirus" TIDAK tertangkap sebagai PAPI', !tolak(psikotes.isi + '\nKertas papirus.'));
  benar(
    'nama dari TestDefinition ikut diperiksa (awalan "Tes " dibuang)',
    periksaTolak(
      { jenis: 'PSIKOTES', saluran: 'WHATSAPP', perihal: null, isi: psikotes.isi + '\nMengerjakan Wartegg.' },
      { namaTesTambahan: ['Tes Wartegg'] },
    ).length > 0,
  );
  benar(
    'nama asli tes di PERIHAL ditolak',
    periksaTolak({ jenis: 'PSIKOTES', saluran: 'EMAIL', perihal: 'Undangan Tes CFIT', isi: psikotes.isi }).length > 0,
  );
  benar(
    'nama asli tes ditolak di PENOLAKAN juga',
    periksaTolak({ jenis: 'PENOLAKAN', saluran: 'WHATSAPP', perihal: null, isi: 'Hasil tes Belbin Anda…' }).length > 0,
  );
  benar(
    'nama asli tes ditolak di PRESCREENING WA juga',
    periksaTolak({ jenis: 'PRESCREENING_WA', saluran: 'WHATSAPP', perihal: null, isi: 'Nanti ada tes PAPI.' }).length > 0,
  );
  benar(
    '{{sow}} di undangan psikotes ditolak dengan kalimatnya sendiri',
    periksaTolak({ jenis: 'PSIKOTES', saluran: 'WHATSAPP', perihal: null, isi: psikotes.isi + ' {{sow}}' }).some((m) =>
      m.includes('hanya bisa dipakai di template prescreening WhatsApp'),
    ),
  );
  benar('penanda asing ditolak', tolak(psikotes.isi + ' {{jabatan}}'));
  benar(
    'baris bebas boleh disunting tanpa ditolak',
    !tolak(psikotes.isi.replace('Silakan kerjakan lewat link berikut:', 'Silakan kerjakan psikotesnya di sini:')),
  );
  benar(
    'email tanpa perihal ditolak',
    periksaTolak({ jenis: 'PSIKOTES', saluran: 'EMAIL', perihal: '', isi: psikotes.isi }).length > 0,
  );

  const pre = naskahBawaan({ jenis: 'PRESCREENING', saluran: 'EMAIL', adaSow: true });
  sama('template umum prescreening email lolos', periksaTolak({ jenis: 'PRESCREENING', saluran: 'EMAIL', ...pre }), []);
  benar('prescreening ber-SoW menyebut SoW', pre.isi.includes('SoW') && (pre.perihal ?? '').includes('SoW'));
  benar('prescreening ber-SoW tidak lagi menyebut "perjanjian"', !/perjanjian/i.test(pre.isi + (pre.perihal ?? '')));
  const preTanpa = naskahBawaan({ jenis: 'PRESCREENING', saluran: 'WHATSAPP', adaSow: false });
  benar('prescreening tanpa SoW tidak menyebut SoW', !/\bsow\b/i.test(preTanpa.isi));
  // Prescreening BOLEH menyebut tenggat sesungguhnya — tautannya memang
  // berakhir di tanggal itu.
  benar('prescreening memakai {{tenggat}}', pre.isi.includes('{{tenggat}}'));
  sama(
    'email prescreening template umum = isi surat lama, kalimat dokumennya saja yang berganti',
    isiTemplateKiriman(pre.isi, { nama: 'Ainur', posisi: 'Data Analyst', tenggat: '3 September 2026', link: tautan }).teks,
    naskahScreeningEmail({ nama: 'Ainur', posisi: 'Data Analyst', tautan, berlakuSampai: '3 September 2026', adaNaskah: true }),
  );

  const tolakan = naskahBawaan({ jenis: 'PENOLAKAN', saluran: 'EMAIL', tahap: 'BELUM_SCREENING' });
  sama('template umum penolakan lolos', periksaTolak({ jenis: 'PENOLAKAN', saluran: 'EMAIL', ...tolakan }), []);
  benar(
    'penolakan yang memuat {{link}} ditolak',
    periksaTolak({ jenis: 'PENOLAKAN', saluran: 'WHATSAPP', perihal: null, isi: tolakan.isi + PENANDA_LINK }).length > 0,
  );

  sama('nama kosong: "Halo {{nama}}," jadi "Halo,"', isiTemplateKiriman('Halo {{nama}},', { nama: '' }).teks, 'Halo,');
  sama('penanda kosong dilaporkan', isiTemplateKiriman('Halo {{nama}},', { nama: '' }).kosong, ['nama']);

  // Satu sasaran = satu kunci. Tahap TIDAK ikut lagi, termasuk untuk penolakan
  // (21 Oktober 2026): templat penolakan sama di tahap mana pun.
  sama(
    'kunci sasaran template umum',
    kunciSasaran({ jenis: 'PSIKOTES', saluran: 'EMAIL', tahap: 'LOLOS_CV', positionId: null }),
    'PSIKOTES|EMAIL||',
  );
  sama(
    'kunci sasaran penolakan: per lowongan, BUKAN per tahap',
    kunciSasaran({ jenis: 'PENOLAKAN', saluran: 'WHATSAPP', tahap: 'LOLOS_CV', positionId: 'p1' }),
    'PENOLAKAN|WHATSAPP||p1',
  );
  sama(
    'penolakan di tahap berbeda memakai template yang sama',
    naskahBawaan({ jenis: 'PENOLAKAN', saluran: 'EMAIL', tahap: 'INTERVIEW' }),
    naskahBawaan({ jenis: 'PENOLAKAN', saluran: 'EMAIL', tahap: 'BELUM_SCREENING' }),
  );
  benar(
    'template umum penolakan tidak menyebut berkas atau hasil tes',
    !/berkas lamaran|hasil tes/i.test(tolakan.isi),
  );

  // Batas email sekali jalan (sementara, sampai antrean per jam ada). Harus di
  // bawah batas hosting 200/jam — kalau dinaikkan sampai menyamainya, satu
  // jalan menghabiskan jatah yang dipakai bersama sistem Infarm lain.
  benar('batas email sekaligus di bawah batas hosting 200/jam', BATAS_EMAIL_SEKALI < 200, String(BATAS_EMAIL_SEKALI));
  benar('pesan batas email menyebut batasnya', pesanBatasEmail(151).includes(String(BATAS_EMAIL_SEKALI)));
  benar('pesan batas email menyebut jumlah yang dipilih', pesanBatasEmail(151).includes('151'));

  // Jatah email habis (6 November 2026): satu kalimat, jam longgar yang benar, dan
  // SETIAP jalur kirim memakai pemeriksa yang sama — jalur yang lupa berangkat
  // melewati jatah, atau menjawab "berhasil" tanpa surat.
  {
    const kalimat = pesanJatahHabis('Budi', '10.32');
    sama('jatah habis: bunyi kalimat', kalimat, 'Surat ke Budi belum terkirim: jatah email 150/jam habis, coba lagi setelah pukul 10.32.');
    const mulai = Date.UTC(2026, 10, 6, 1, 0, 0);
    const waktu = (n: number) => Array.from({ length: n }, (_, i) => new Date(mulai + i * 60_000));
    sama('jatah: 149 terpakai → belum habis', jamJatahLonggar(waktu(149)), null);
    sama('jatah: 150 terpakai → longgar saat yang TERTUA lewat sejam', jamJatahLonggar(waktu(150))?.getTime(), mulai + 3_600_000);
    sama('jatah: 152 terpakai → longgar saat yang ke-3 tertua lewat sejam', jamJatahLonggar(waktu(152))?.getTime(), mulai + 2 * 60_000 + 3_600_000);
    sama('pukul WIB, bukan UTC', pukulWib(new Date(mulai)), '08.00');
    sama('pukul WIB tengah malam = 00', pukulWib(new Date(Date.UTC(2026, 10, 5, 17, 5))), '00.05');
    sama(
      'kabar massal: kalimat jatah tanpa awalan nama ganda',
      tulisGagalKirim('Budi', 'tautan terbit', { sebab: 'JATAH', alasan: kalimat }),
      `${kalimat} Tersimpan di Surat belum terkirim.`,
    );
    // T004: galat SMTP (sebab GAGAL) dibaca dalam kalimat Indonesia; awalan nama tetap.
    sama('kabar massal: gagal lain tetap berawalan nama', tulisGagalKirim('Budi', 'gagal', { sebab: 'GAGAL', alasan: 'x' }), 'Budi: gagal — Server email menolak surat ini.');
    sama('kabar massal: alasan aplikasi (bukan GAGAL) apa adanya', tulisGagalKirim('Budi', 'gagal', { sebab: 'BELUM_DIATUR', alasan: 'x' }), 'Budi: gagal — x');
    const km = readFileSync('src/lib/kiriman.ts', 'utf8');
    benar('jatah dihitung dari mail_delivery saja (semua jenis surat)', km.includes('prisma.mailDelivery.findMany') && km.includes("OR: [{ sebab: null }, { sebab: 'GAGAL' }]"));
    benar('jatah: surat yang tertahan tidak ikut terhitung', !km.slice(km.indexOf('async function waktuEmailSejamIni'), km.indexOf('export async function emailTerpakaiSejamIni')).includes('kirimanKandidat'));
    {
      const f = km.slice(km.indexOf('export async function antreanTersimpan'), km.indexOf('async function bacaButir'));
      benar('antrean WhatsApp: tidak ada pemeriksaan per butir (bahan dibaca sekali jalan)', !f.includes('periksaButir(') && f.includes('muatBahanButir('));
      benar('antrean WhatsApp: butir kandidat yang sudah keluar tidak dimuat', f.includes('ApplicationStatus.IGNORED') && f.includes('ApplicationStatus.MENGUNDURKAN_DIRI'));
      benar('antrean WhatsApp: butir yang sudah dibuka tidak dimuat', f.includes('dibukaUntuk(b, sudahDibuka)'));
    }
    benar('jatah: pemanggil pengirim surat ditemukan', JALUR_KIRIM.length >= 6, String(JALUR_KIRIM.length));
    for (const f of JALUR_KIRIM) {
      benar(`jatah: ${f} memakai jatahEmailHabis()`, readFileSync(f, 'utf8').includes('jatahEmailHabis('));
    }
    for (const f of [...JALUR_KIRIM, 'src/lib/kiriman.ts']) {
      benar(`jatah: ${f} tidak lagi menolak di muka`, !readFileSync(f, 'utf8').includes('periksaJatahEmail'));
    }
  }

  // Cakupan template (Tahap H3): satu aturan untuk simpan, baca, dan jendela.
  sama('undangan psikotes: template umum saja', cakupanTemplate('PSIKOTES'), 'UMUM');
  sama('tidak lolos: template umum saja', cakupanTemplate('PENOLAKAN'), 'UMUM');
  sama('prescreening WA: per lowongan saja, TANPA umum', cakupanTemplate('PRESCREENING_WA'), 'LOWONGAN');
  sama('prescreening aplikasi: per lowongan + umum', cakupanTemplate('PRESCREENING'), 'KEDUANYA');

  // Pratinjau terisi: pengisinya isiTemplateKiriman() yang sama, dan {{link}}
  // diganti penanda contoh yang jelas BUKAN alamat sungguhan.
  const pr = pratinjauTemplate({ perihal: 'Untuk {{nama}}', isi: psikotes.isi }, { nama: 'Kandidat Contoh', posisi: 'X' });
  benar('pratinjau mengisi {{link}} dengan penanda contoh', pr.teks.includes(TAUTAN_CONTOH_PRATINJAU));
  benar('pratinjau tidak memuat alamat yang tampak sah', !/https?:\/\//.test(pr.teks));
  sama('pratinjau mengisi perihal', pr.perihal, 'Untuk Kandidat Contoh');
  sama(
    'pratinjau = pengiriman sungguhan, selain tautannya',
    pr.teks.split(TAUTAN_CONTOH_PRATINJAU).join(PENANDA_LINK),
    isiTemplateKiriman(psikotes.isi, { nama: 'Kandidat Contoh', posisi: 'X' }).teks,
  );
  sama(
    // D4 (keputusan pemilik 18 November 2026): baris {{sow}} dibuang, bukan dilaporkan kosong.
    'pratinjau prescreening: tanpa SoW, baris {{sow}} tidak ikut',
    pratinjauTemplate({ perihal: null, isi: 'Halo.\nSoW: {{sow}}\nTerima kasih.' }, { sow: null }),
    { teks: 'Halo.\nTerima kasih.', perihal: null, kosong: [] },
  );
}

console.log('\nTemplate prescreening WhatsApp (20 Oktober 2026, siang):');
{
  const cek = (isi: string, saluran: 'WHATSAPP' | 'EMAIL' = 'WHATSAPP') =>
    periksaTolak({ jenis: 'PRESCREENING_WA', saluran, perihal: null, isi });
  sama('teks bebas tanpa penanda apa pun boleh (soal ditulis langsung)', cek('Halo, jawab:\n1. Siapa Anda?'), []);
  sama('{{pertanyaan}} boleh', cek('Halo {{nama}} ({{posisi}})\n{{pertanyaan}}'), []);
  benar('{{link}} DITOLAK', cek('Buka {{link}}').length > 0);
  benar('{{tenggat}} DITOLAK', cek('Sampai {{tenggat}}').length > 0);
  benar('lewat email DITOLAK', cek('Halo', 'EMAIL').length > 0);
  benar(
    '{{pertanyaan}} DITOLAK di jenis lain',
    periksaTolak({ jenis: 'PRESCREENING', saluran: 'WHATSAPP', perihal: null, isi: '{{link}} {{pertanyaan}}' }).length > 0,
  );
  sama('contoh awal lolos pemeriksaan', cek(CONTOH_PRESCREENING_WA), []);
  benar('contoh awal TIDAK memuat tautan karangan', !/https?:\/\//.test(CONTOH_PRESCREENING_WA));
  benar('tanpa template = halangan', halanganPrescreeningWa({ isi: null, jumlahSoal: 3 }) !== null);
  benar('{{pertanyaan}} tanpa soal = halangan', halanganPrescreeningWa({ isi: '{{pertanyaan}}', jumlahSoal: 0 }) !== null);
  sama('soal ditulis langsung, tanpa soal pustaka = boleh', halanganPrescreeningWa({ isi: '1. Siapa?', jumlahSoal: 0 }), null);
  sama('{{pertanyaan}} + soal = boleh', halanganPrescreeningWa({ isi: '{{pertanyaan}}', jumlahSoal: 2 }), null);
  sama(
    '{{pertanyaan}} diisi saat dikirim',
    isiTemplateKiriman('Halo {{nama}}\n{{pertanyaan}}', { nama: 'Ainur', pertanyaan: '1. A' }).teks,
    'Halo Ainur\n1. A',
  );
  sama(
    'template WA prescreening TIDAK berbagi kunci dengan mode aplikasi',
    kunciSasaran({ jenis: 'PRESCREENING_WA', saluran: 'WHATSAPP', tahap: null, positionId: 'p' }) ===
      kunciSasaran({ jenis: 'PRESCREENING', saluran: 'WHATSAPP', tahap: null, positionId: 'p' }),
    false,
  );

  // Peringatan SoW (Tahap H3) — kedua arah, dan hanya kalau tautanSow disebut.
  const ingat = (isi: string, tautanSow?: string | null) =>
    periksaPeringatan(
      { jenis: 'PRESCREENING_WA', saluran: 'WHATSAPP', perihal: null, isi },
      tautanSow === undefined ? {} : { tautanSow },
    );
  const DOC = 'https://docs.google.com/document/d/abc';
  benar('punya SoW tapi {{sow}} tidak dipakai = peringatan', ingat('Halo {{nama}}', DOC).length === 1);
  benar('{{sow}} dipakai tapi belum ada SoW = peringatan', ingat('SoW: {{sow}}', null).length === 1);
  sama('{{sow}} dipakai & ada SoW = tanpa peringatan', ingat('SoW: {{sow}}', DOC), []);
  sama('tanpa SoW & tanpa {{sow}} = tanpa peringatan', ingat('Halo', null), []);
  sama('tautanSow tidak disebut = SoW tidak diperiksa', ingat('Halo {{nama}}'), []);
  benar('peringatan SoW TIDAK menahan simpan', cek('Halo {{nama}}').length === 0);
  // {{pertanyaan}} OPSIONAL dan TIDAK diperiksa saat simpan — halangannya
  // ("dipakai tapi tanpa soal") dijaga saat kirim, lihat halanganPrescreeningWa.
  sama('{{pertanyaan}} tidak memunculkan peringatan saat simpan', ingat('{{pertanyaan}}', null), []);
}

// ---------------------------------------------------------------------------
// Undangan interview lewat EMAIL (26 Oktober 2026) — template umum, tanggal &
// jam wajib, tanpa {{link}}.
// ---------------------------------------------------------------------------
console.log('\nUndangan interview lewat email (26 Oktober 2026)');
{
  const bawaan = naskahBawaan({ jenis: 'UNDANGAN_INTERVIEW', saluran: 'EMAIL' });
  sama(
    'naskah bawaan email interview lolos pemeriksaan',
    periksaTolak({ jenis: 'UNDANGAN_INTERVIEW', saluran: 'EMAIL', perihal: bawaan.perihal, isi: bawaan.isi }),
    [],
  );
  // Versi EMAIL cuma pembuka (26 Oktober 2026): rincian jadwal disusun
  // `suratUndanganInterview()`, jadi tanggal & jam tidak wajib di sana.
  sama(
    'email tanpa {{tanggal}}/{{jam}} DITERIMA (jadwal lewat {{rincian}})',
    periksaTolak({ jenis: 'UNDANGAN_INTERVIEW', saluran: 'EMAIL', perihal: 'Undangan', isi: 'Halo {{nama}}, selamat.\n\n{{rincian}}\n\nSalam' }),
    [],
  );
  sama(
    'email interview tanpa {{rincian}} DITOLAK (surat tanpa jadwal)',
    periksaTolak({ jenis: 'UNDANGAN_INTERVIEW', saluran: 'EMAIL', perihal: 'Undangan', isi: 'Halo {{nama}}, selamat.' }).length,
    1,
  );
  benar(
    'WhatsApp tanpa {{jam}} tetap ditolak',
    periksaTolak({ jenis: 'UNDANGAN_INTERVIEW', saluran: 'WHATSAPP', perihal: null, isi: 'Halo {{nama}}, {{tanggal}}' }).some(
      (m) => m.includes('{{jam}}'),
    ),
  );
  // Sejak 27 Oktober 2026 bawaannya memuat {{rincian}} + penutup yang bisa disunting.
  benar(
    'naskah bawaan: {{rincian}} sekali, penutup ikut, tanpa rincian ketikan',
    bawaan.isi.split('{{rincian}}').length === 2 && bawaan.isi.includes('Hormat kami') && !bawaan.isi.includes('Hari & waktu'),
  );
  benar(
    '{{rincian}} sah di email interview',
    periksaTolak({ jenis: 'UNDANGAN_INTERVIEW', saluran: 'EMAIL', perihal: 'P', isi: 'Halo\n{{rincian}}' }).length === 0,
  );
  benar(
    '{{rincian}} tanpa penutup sesudahnya = peringatan (tidak menahan)',
    periksaTemplateKiriman(
      { jenis: 'UNDANGAN_INTERVIEW', saluran: 'EMAIL', perihal: 'P', isi: 'Halo\n\n{{rincian}}\n' },
      {},
    ).peringatan.some((m) => m.includes('penutup')),
  );
  benar(
    '{{rincian}} dengan penutup = tanpa peringatan',
    periksaTemplateKiriman(
      { jenis: 'UNDANGAN_INTERVIEW', saluran: 'EMAIL', perihal: 'P', isi: 'Halo\n\n{{rincian}}\n\nSalam' },
      {},
    ).peringatan.length === 0,
  );
  benar(
    '{{rincian}} dua kali ditolak',
    periksaTolak({ jenis: 'UNDANGAN_INTERVIEW', saluran: 'EMAIL', perihal: 'P', isi: '{{rincian}}\n{{rincian}}' }).length > 0,
  );
  benar(
    '{{rincian}} ditolak di WhatsApp interview',
    periksaTolak({ jenis: 'UNDANGAN_INTERVIEW', saluran: 'WHATSAPP', perihal: null, isi: '{{tanggal}} {{jam}} {{rincian}}' }).length > 0,
  );
  benar(
    '{{rincian}} ditolak di jenis lain',
    periksaTolak({ jenis: 'PENOLAKAN', saluran: 'EMAIL', perihal: 'P', isi: 'Halo {{rincian}}' }).length > 0,
  );
  benar(
    'email tanpa perihal ditolak',
    periksaTolak({ jenis: 'UNDANGAN_INTERVIEW', saluran: 'EMAIL', perihal: '', isi: '{{tanggal}} {{jam}}' }).length > 0,
  );
  benar(
    '{{link}} tidak dikenal di undangan interview',
    periksaTolak({ jenis: 'UNDANGAN_INTERVIEW', saluran: 'EMAIL', perihal: 'U', isi: '{{tanggal}} {{jam}} {{link}}' }).some(
      (m) => m.includes('Penanda tidak dikenal'),
    ),
  );
  sama('kunci template email interview umum', kunciSasaran({ jenis: 'UNDANGAN_INTERVIEW', saluran: 'EMAIL', tahap: null, positionId: null }), 'UNDANGAN_INTERVIEW|EMAIL||');
  sama(
    'penanda tanggal/jam/lokasi diisi',
    isiTemplateKiriman('{{tanggal}} · {{jam}} · {{lokasi}}', { tanggal: 'Senin, 2 November 2026', jam: '09.00 - Selesai', lokasi: 'Kantor' }).teks,
    'Senin, 2 November 2026 · 09.00 - Selesai · Kantor',
  );
}

// "Atur jadwal & kirim" (26 Oktober 2026): user lowongan yang dicentang.
console.log('\nUser lowongan di jendela jadwal interview (26 Oktober 2026)');
{
  const daftar = [
    { id: 'a', nama: 'Ani', email: 'Ani@contoh.test', peran: null, ikutInterview: true },
    { id: 'b', nama: 'Budi', email: 'budi@contoh.test', peran: 'Manajer', ikutInterview: false },
  ];
  const pertama = userJadwal(daftar, null);
  sama('jadwal pertama: centang = "ikut interview"', pertama.users.map((u) => u.dicentang), [true, false]);
  const ada = userJadwal(daftar, ['budi@contoh.test', ' lain@contoh.test ']);
  sama('jadwal yang ada: centang = tamunya sendiri', ada.users.map((u) => u.dicentang), [false, true]);
  sama('tamu yang bukan user jadi "email lain"', ada.tamuLain, ['lain@contoh.test']);
  sama('huruf besar-kecil tidak membedakan', userJadwal(daftar, ['ANI@contoh.test']).users[0].dicentang, true);
}

// Template "Tes teknis" — tautan ujian tulis (27 Oktober 2026).
console.log('\nTemplate Tes teknis (27 Oktober 2026)');
{
  sama('tes teknis = template umum', cakupanTemplate('UJIAN'), 'UMUM');
  for (const saluran of ['EMAIL', 'WHATSAPP'] as const) {
    const b = naskahBawaan({ jenis: 'UJIAN', saluran });
    sama(
      `naskah bawaan tes teknis ${saluran} lolos pemeriksaan`,
      periksaTolak({ jenis: 'UJIAN', saluran, perihal: b.perihal, isi: b.isi }),
      [],
    );
  }
  // Isi awal = naskah TES TEKNIS tersendiri (24 November 2026, keputusan
  // pemilik) — dulu naskah prescreening tanpa SoW ("Formulir prescreening").
  const ttWa = naskahBawaan({ jenis: 'UJIAN', saluran: 'WHATSAPP' });
  const ttEmail = naskahBawaan({ jenis: 'UJIAN', saluran: 'EMAIL' });
  sama('isi awal email = naskah tes teknis', ttEmail.isi, NASKAH_TES_TEKNIS_EMAIL);
  sama('perihal awal email = undangan tes teknis', ttEmail.perihal, 'Undangan tes teknis — {{posisi}} Infarm');
  sama('isi awal WA = naskah tes teknis', ttWa.isi, NASKAH_TES_TEKNIS_WA);
  for (const [s, isi] of [['EMAIL', ttEmail.isi], ['WHATSAPP', ttWa.isi]] as const) {
    sama(`naskah tes teknis ${s} menyebut tes teknis, link, "24 jam", dan tes sebelumnya tidak diulang`,
      /tes teknis/.test(isi) && isi.includes('{{link}}') && /dalam 24 jam/.test(isi) && /tidak perlu dikerjakan ulang/.test(isi), true);
    // 25 November 2026 (keputusan pemilik): tanpa tanggal batas — sama dengan
    // aturan undangan psikotes 20 November.
    sama(`naskah tes teknis ${s} tanpa {{tenggat}} dan tanpa "berlaku sampai"`,
      isi.includes('{{tenggat}}') || /berlaku sampai/i.test(isi), false);
    sama(`naskah tes teknis ${s} tidak berbunyi prescreening / psikotes`, /prescreening|pertanyaan singkat|psikotes/i.test(isi), false);
  }
  // Naskah PRESCREENING tidak ikut berubah — masih dipakai prescreening.
  sama(
    'naskah prescreening (tanpa SoW) tetap berbunyi formulir',
    /pertanyaan singkat/.test(naskahScreeningEmail({ nama: '{{nama}}', posisi: '{{posisi}}', tautan: '{{link}}', berlakuSampai: '{{tenggat}}', adaNaskah: false })),
    true,
  );
  sama('naskah bawaan PRESCREENING email tidak berubah', naskahBawaan({ jenis: 'PRESCREENING', saluran: 'EMAIL', adaSow: false }).perihal, 'Formulir prescreening Infarm');
  sama(
    'tes teknis tanpa {{link}} ditolak',
    periksaTolak({ jenis: 'UJIAN', saluran: 'WHATSAPP', perihal: null, isi: 'Halo {{nama}}' }).length > 0,
    true,
  );
  sama(
    'nama asli tes ditolak di tes teknis',
    periksaTolak({ jenis: 'UJIAN', saluran: 'WHATSAPP', perihal: null, isi: 'Kerjakan tes Kraepelin {{link}}' }).length > 0,
    true,
  );
  // {{tenggat}} (keputusan pemilik 27 November 2026): tombolnya tidak ditawarkan lagi di
  // Tes teknis & Tidak lolos, tapi template yang SUDAH memuatnya (produksi: UJIAN·WHATSAPP
  // varian 1) tetap sah — diperingatkan, TIDAK ditolak, dan tetap diisi tanggal saat dikirim.
  const ujianTenggat = { jenis: 'UJIAN' as const, saluran: 'WHATSAPP' as const, perihal: null, isi: 'Halo {{nama}}, kerjakan di {{link}} sebelum {{tenggat}} WIB.' };
  sama('tes teknis ber-{{tenggat}} TIDAK ditolak (template lama tetap terkirim)', periksaTolak(ujianTenggat), []);
  sama('tes teknis ber-{{tenggat}} diperingatkan', periksaPeringatan(ujianTenggat).some((p) => p.includes('{{tenggat}}')), true);
  sama(
    'tes teknis ber-{{tenggat}} tetap diisi tanggal saat dikirim',
    isiTemplateKiriman(ujianTenggat.isi, { nama: 'Ainur', link: 'https://x.test/t/1', tenggat: '3 Desember 2026 23.59' }).teks,
    'Halo Ainur, kerjakan di https://x.test/t/1 sebelum 3 Desember 2026 23.59 WIB.',
  );
  const tolakTenggat = { jenis: 'PENOLAKAN' as const, saluran: 'EMAIL' as const, perihal: 'Hasil seleksi', isi: 'Yth. {{nama}}, {{tenggat}}' };
  sama('penolakan ber-{{tenggat}} TIDAK ditolak, diperingatkan', [
    periksaTolak(tolakTenggat).length,
    periksaPeringatan(tolakTenggat).some((p) => p.includes('{{tenggat}}')),
  ], [0, true]);
  sama('tes teknis tanpa {{tenggat}} tidak diperingatkan soal tenggat',
    periksaPeringatan({ jenis: 'UJIAN', saluran: 'WHATSAPP', perihal: null, isi: NASKAH_TES_TEKNIS_WA }).some((p) => p.includes('{{tenggat}}')), false);
  // Tombol penanda di penyunting (27 Nov 2026, putaran 2): {{link}} tidak ditawarkan di
  // Tidak lolos — penolakan tidak membawa link, dan ditolak kalau diketik tangan.
  const pt = readFileSync('src/app/hrd/template-pesan/PenyuntingTemplate.tsx', 'utf8');
  sama('penyunting: {{tenggat}} disembunyikan di psikotes, Tes teknis, Tidak lolos',
    pt.includes("(k === 'tenggat' && (jenis === 'PSIKOTES' || jenis === 'UJIAN' || jenis === 'PENOLAKAN'))"), true);
  sama('penyunting: {{link}} disembunyikan di Tidak lolos', pt.includes("(k === 'link' && jenis === 'PENOLAKAN')"), true);
  sama('{{link}} di Tidak lolos tetap DITOLAK kalau diketik tangan',
    periksaTolak({ jenis: 'PENOLAKAN', saluran: 'EMAIL', perihal: 'Hasil seleksi', isi: 'Yth. {{nama}} {{link}}' }).length > 0, true);
}

// Versi pesan WhatsApp + rotasi (27 Oktober 2026).
console.log('\nVersi pesan WhatsApp + rotasi (27 Oktober 2026)');
{
  // Kunci versi 1 = kunci lama apa adanya — template tersimpan terbaca sebagai Versi A.
  const lama = kunciSasaran({ jenis: 'PSIKOTES', saluran: 'WHATSAPP', tahap: null, positionId: null });
  sama('versi 1 = kunci lama', kunciSasaran({ jenis: 'PSIKOTES', saluran: 'WHATSAPP', tahap: null, positionId: null, varian: 1 }), lama);
  sama('versi kosong = kunci lama', kunciSasaran({ jenis: 'PSIKOTES', saluran: 'WHATSAPP', tahap: null, positionId: null, varian: null }), lama);
  sama(
    'versi 2 berakhiran |v2',
    kunciSasaran({ jenis: 'PRESCREENING_WA', saluran: 'WHATSAPP', tahap: null, positionId: 'p', varian: 2 }),
    'PRESCREENING_WA|WHATSAPP||p|v2',
  );
  sama('huruf versi A–E', [1, 2, 3, 4, 5].map(hurufVersi), ['A', 'B', 'C', 'D', 'E']);
  sama('batas versi 5', BATAS_VERSI_WA, 5);
  sama('sebutan tanpa judul', sebutanVersi({ varian: 2, judul: null }), 'Versi B');
  sama('sebutan dengan judul', sebutanVersi({ varian: 1, judul: ' Formal ' }), 'Versi A · Formal');
  sama(
    'judul prescreening menyebut versinya',
    judulTemplatePrescreeningWa('Staff Gudang', false, 'Versi B · Singkat'),
    'Prescreening WA — Staff Gudang · Versi B · Singkat',
  );
  sama(
    'judul prescreening tanpa versi tidak berubah',
    judulTemplatePrescreeningWa('Staff Gudang', true),
    'Prescreening WA — Staff Gudang (disunting untuk pengiriman ini)',
  );

  const ids = ['k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7'];
  const v = ['A', 'B', 'C'];
  const dari = (n: number) => () => n;
  const bagi = bagiVersi(ids, v, dari(0.5)); // mulai dari indeks 1 (B)
  sama('bergiliran mulai dari versi acak', ids.map((i) => bagi.get(i)), ['B', 'C', 'A', 'B', 'C', 'A', 'B']);
  let berurutanSama = false;
  for (const r of [0, 0.2, 0.4, 0.6, 0.8, 0.999]) {
    const b = bagiVersi(ids, v, dari(r));
    for (let i = 1; i < ids.length; i++) if (b.get(ids[i]) === b.get(ids[i - 1])) berurutanSama = true;
  }
  sama('dua pesan berurutan tidak pernah sama (versi > 1)', berurutanSama, false);
  const hitung = new Map<string, number>();
  for (const x of bagiVersi(ids, v, dari(0)).values()) hitung.set(x, (hitung.get(x) ?? 0) + 1);
  sama('terbagi hampir rata (selisih paling banyak 1)', Math.max(...hitung.values()) - Math.min(...hitung.values()) <= 1, true);
  sama('satu versi = semua kandidat versi itu', [...bagiVersi(ids, ['A'], dari(0.9)).values()].every((x) => x === 'A'), true);
  sama('tanpa versi = kosong', bagiVersi(ids, [], dari(0.5)).size, 0);
  sama('acak = 1 tidak melewati batas', bagiVersi(['k'], v, dari(1)).get('k'), 'A');
}

// T031: isian pengganti "[isi …]" — peringatan saat menyunting, DITOLAK saat mengirim.
{
  console.log('\nT031 — isian "[isi …]" yang belum diganti');
  sama('isianBelumDiganti menemukan [isi manual] & [Isi tanggal]', isianBelumDiganti('Link: [isi manual]\nJam: [Isi tanggal]'), ['[isi manual]', '[Isi tanggal]']);
  sama('teks biasa dalam kurung siku tidak dianggap isian', isianBelumDiganti('Catatan [penting] dan [isian]'), []);
  const t = { jenis: 'PENOLAKAN' as const, saluran: 'WHATSAPP' as const, perihal: null, isi: 'Halo {{nama}}, link: [isi manual]' };
  const sunting = periksaTemplateKiriman(t);
  benar('menyunting: peringatan, bukan tolak', sunting.tolak.length === 0 && sunting.peringatan.some((m) => m.includes('[isi manual]')));
  const kirim = periksaTemplateKiriman(t, { untukKirim: true });
  benar('mengirim: DITOLAK dengan menyebut isiannya', kirim.tolak.some((m) => m.includes('[isi manual]') && m.includes('Ganti dulu sebelum dikirim')));
  const src = (p: string) => readFileSync(p, 'utf8');
  benar('server kirim & penolakan memeriksa sebagai kiriman', src('src/app/api/hrd/kiriman/route.ts').includes('untukKirim: true') && src('src/app/api/hrd/lamaran/[id]/route.ts').includes('untukKirim: true'));
  benar('email undangan interview tidak siap kalau masih berisi isian', src('src/lib/naskah-interview.ts').includes('isianBelumDiganti('));
  benar('WA undangan interview: template berisi isian tidak dipilih untuk dikirim', src('src/lib/antrean-interview.ts').includes('untukKirim: true'));
}

// Keputusan pemilik 20 November 2026: tes teknis DI DALAM link psikotes tidak menyebut
// tanggal/jam batas asli — undangannya sengaja menulis "24 jam". /s/ tetap menulis tanggalnya.
{
  const src = (p: string) => readFileSync(p, 'utf8');
  const hal = src('src/app/t/[token]/tes-teknis/page.tsx');
  benar('tes teknis link psikotes: tanpa tanggal batas (berlakuSampai={null}, tanpa expiresAt)', hal.includes('berlakuSampai={null}') && !hal.includes('expiresAt'));
  const kalimat = /KALIMAT_BATAS_TES_TEKNIS =\s*'([^']*)'/.exec(src('src/app/s/[token]/FormScreeningKandidat.tsx'))?.[1];
  benar('kalimat pengganti ada dan tidak menyebut angka, tanggal, jam, atau hari', !!kalimat && !/[0-9]|WIB|\bjam\b|\bhari\b/i.test(kalimat));
  benar('/s/ (prescreening & formulir data diri) tetap menulis tanggal batas', /berlakuSampai=\{[^n]/.test(src('src/app/s/[token]/page.tsx')));
}

// Hak ubah template (putaran 3, keputusan #10, mockup TemplateHrdBiasa & KirimHrdBiasa):
// HRD biasa hanya prescreening; route yang MENJAGA, layar cuma tidak menawarkan.
{
  const SEMUA = ['PRESCREENING', 'PRESCREENING_WA', 'PSIKOTES', 'UJIAN', 'PENOLAKAN', 'UNDANGAN_INTERVIEW', 'SURAT_INTERNAL'];
  benar('hak template: admin boleh semua jenis', SEMUA.every((j) => bolehUbahTemplate('ADMIN', j)));
  benar('hak template: HRD biasa hanya PRESCREENING & PRESCREENING_WA', SEMUA.filter((j) => bolehUbahTemplate('HRD', j)).join(',') === 'PRESCREENING,PRESCREENING_WA');
  benar('hak template: peran tidak dikenal / kosong = HRD biasa', !bolehUbahTemplate(null, 'PSIKOTES') && !bolehUbahTemplate('admin', 'PENOLAKAN') && bolehUbahTemplate(undefined, 'PRESCREENING_WA'));
  benar('hak template: jenis baru yang belum dikenal = admin saja', !bolehUbahTemplate('HRD', 'JENIS_BARU') && JENIS_TEMPLATE_HRD_BIASA.length === 2);
  benar(
    'hak template: kalimat kotak & jendela kirim persis mockup',
    `${KOTAK_HANYA_ADMIN.tebal} ${KOTAK_HANYA_ADMIN.sisa}` ===
      'Hanya admin yang bisa mengubah template ini. Anda tetap bisa menyunting pesan untuk satu kali kirim di jendela kirim.' &&
      `${KALIMAT_SUNTINGAN_SEKALI.tebal} ${KALIMAT_SUNTINGAN_SEKALI.sisa}` ===
        'Suntingan ini hanya untuk pengiriman ini. Template tidak berubah — hanya admin yang bisa memperbaruinya di Template pesan.',
  );
  const src = (p: string) => readFileSync(p, 'utf8');
  const kiriman = src('src/app/api/hrd/kiriman/route.ts');
  for (const aksi of ['TEMPLATE', 'HAPUS_TEMPLATE', 'VERSI_AKTIF', 'HAPUS_VERSI', 'SALIN_VERSI']) {
    // Setiap case penyimpan template memanggil tolakTemplate SEBELUM menulis apa pun.
    const awal = kiriman.indexOf(`case '${aksi}'`);
    const blok = kiriman.slice(awal, kiriman.indexOf('return NextResponse.json({ ok: true', awal));
    benar(`hak template: /api/hrd/kiriman ${aksi} dijaga tolakTemplate()`, awal > 0 && blok.includes('tolakTemplate('));
  }
  benar('hak template: VERSI_AKTIF/HAPUS_VERSI membaca jenis dari BARIS', kiriman.includes('tolakTemplate(v.jenis)'));
  const wa = src('src/app/api/hrd/template-wa/route.ts');
  const waId = src('src/app/api/hrd/template-wa/[id]/route.ts');
  const jagaWa = "bolehUbahTemplate(user.role, 'UNDANGAN_INTERVIEW')";
  benar('hak template: /api/hrd/template-wa POST dijaga sebelum membaca body', wa.indexOf(jagaWa) > 0 && wa.indexOf(jagaWa) < wa.indexOf('await req.json()'));
  benar('hak template: /api/hrd/template-wa/[id] PATCH & DELETE dijaga', waId.split(jagaWa).length - 1 === 2);
  benar('hak template: /api/hrd/surat-internal tetap admin (cekApiAdmin)', src('src/app/api/hrd/surat-internal/route.ts').includes('cekApiAdmin()'));
  const kirim = src('src/app/hrd/_ui/JendelaKirim.tsx');
  benar('hak template: jendela kirim mengganti fieldset dengan kalimat (dua tempat)', kirim.split('!bolehPerbarui && <KalimatSuntinganSekali').length - 1 === 2);
  benar('hak template: jendela Tidak lolos memakai aturan yang sama', src('src/app/hrd/_ui/JendelaKeluar.tsx').includes("bolehUbahTemplate(admin ? 'ADMIN' : 'HRD', 'PENOLAKAN')"));
}

// Uji Preview 8 (4 Desember 2026): lencana "Admin" di navigasi Template pesan terbaca.
console.log('\nLencana "Admin" di navigasi Template pesan:');
{
  const tp = readFileSync('src/app/hrd/template-pesan/page.tsx', 'utf8');
  benar('lencana Admin berlatar arang + tulisan putih (bukan abu menyatu)', tp.includes('data-lencana-admin className="ml-1.5 inline-block rounded-full bg-arang') && tp.includes('text-white">\n                    Admin'));
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
