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
import {
  BATAS_EMAIL_SEKALI,
  isiTemplateKiriman,
  kunciSasaran,
  naskahBawaan,
  naskahScreeningEmail,
  pesanBatasEmail,
  periksaTemplateKiriman,
  halanganPrescreeningWa,
  CONTOH_PRESCREENING_WA,
} from '../src/lib/template-kiriman';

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
  benar('lolos pemeriksaannya sendiri', periksaNaskahUndangan(teks) === null);
  benar('menyapa dengan namanya', teks.startsWith('Halo Budi Santoso,'));
  benar('menyebut posisinya', teks.includes('untuk posisi Internship Data Analyst'));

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

// ============================================================
// TEMPLATE KIRIMAN PER LOWONGAN (20 Oktober 2026)
// ============================================================
//
// Kalimat terkunci undangan psikotes TETAP dikunci sampai halaman template
// dibuat (keputusan HRD bagian 6). Template yang melanggarnya ditolak saat
// disimpan DAN saat dikirim — pemeriksanya satu, jadi yang dikunci di sini
// berlaku di kedua tempat.

console.log('\n== Template kiriman ==');
{
  const tautan = 'https://rekrutmen.infarm.co.id/t/xyz';
  const psikotes = naskahBawaan({ jenis: 'PSIKOTES', saluran: 'EMAIL' });

  sama('template umum psikotes lolos pemeriksaannya sendiri', periksaTemplateKiriman({ jenis: 'PSIKOTES', saluran: 'EMAIL', ...psikotes }), []);
  sama('perihal template umum = perihal undangan yang sudah ada', psikotes.perihal, PERIHAL_UNDANGAN_TES);

  // Template umum psikotes, diisi untuk satu kandidat, SAMA PERSIS dengan
  // naskahTesWa() — template umum bukan teks baru, ia naskah yang sudah ada.
  const terisi = isiTemplateKiriman(psikotes.isi, { nama: CONTOH.nama, posisi: CONTOH.posisi });
  sama(
    'template umum psikotes terisi = naskahTesWa() apa adanya',
    pasangTautan(terisi.teks, tautan),
    naskahTesWa({ ...CONTOH, tautan }),
  );
  sama('{{link}} tidak diganti sebelum tautannya terbit', terisi.teks.includes(PENANDA_LINK), true);

  const buang = (teks: string, kalimat: string) => teks.split('\n').filter((b) => !b.includes(kalimat)).join('\n');
  const tolak = (isi: string) => periksaTemplateKiriman({ jenis: 'PSIKOTES', saluran: 'WHATSAPP', perihal: null, isi }).length > 0;

  benar('psikotes tanpa {{link}} ditolak', tolak(psikotes.isi.replace(PENANDA_LINK, '')));
  benar('psikotes tanpa "24 jam kedepan" ditolak', tolak(buang(psikotes.isi, '24 jam kedepan')));
  benar('psikotes tanpa "mohon tidak diteruskan" ditolak', tolak(buang(psikotes.isi, 'mohon tidak diteruskan')));
  benar('psikotes yang menyebut nama asli tes ditolak', tolak(psikotes.isi + '\nTes PAPI Kostick'));
  benar('psikotes yang menyebut "7 hari" ditolak', tolak(psikotes.isi + '\nBerlaku 7 hari.'));
  benar('psikotes dengan {{tenggat}} ditolak', tolak(psikotes.isi + '\nBatas: {{tenggat}}'));
  benar('penanda asing ditolak', tolak(psikotes.isi + ' {{jabatan}}'));
  benar(
    'baris bebas boleh disunting tanpa ditolak',
    !tolak(psikotes.isi.replace('Silakan kerjakan lewat tautan berikut:', 'Silakan kerjakan psikotesnya di sini:')),
  );
  benar(
    'email tanpa perihal ditolak',
    periksaTemplateKiriman({ jenis: 'PSIKOTES', saluran: 'EMAIL', perihal: '', isi: psikotes.isi }).length > 0,
  );

  const pre = naskahBawaan({ jenis: 'PRESCREENING', saluran: 'EMAIL', adaSow: true });
  sama('template umum prescreening email lolos', periksaTemplateKiriman({ jenis: 'PRESCREENING', saluran: 'EMAIL', ...pre }), []);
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
  sama('template umum penolakan lolos', periksaTemplateKiriman({ jenis: 'PENOLAKAN', saluran: 'EMAIL', ...tolakan }), []);
  benar(
    'penolakan yang memuat {{link}} ditolak',
    periksaTemplateKiriman({ jenis: 'PENOLAKAN', saluran: 'WHATSAPP', perihal: null, isi: tolakan.isi + PENANDA_LINK }).length > 0,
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
}

console.log('\nTemplate prescreening WhatsApp (20 Oktober 2026, siang):');
{
  const cek = (isi: string, saluran: 'WHATSAPP' | 'EMAIL' = 'WHATSAPP') =>
    periksaTemplateKiriman({ jenis: 'PRESCREENING_WA', saluran, perihal: null, isi });
  sama('teks bebas tanpa penanda apa pun boleh (soal ditulis langsung)', cek('Halo, jawab:\n1. Siapa Anda?'), []);
  sama('{{pertanyaan}} boleh', cek('Halo {{nama}} ({{posisi}})\n{{pertanyaan}}'), []);
  benar('{{link}} DITOLAK', cek('Buka {{link}}').length > 0);
  benar('{{tenggat}} DITOLAK', cek('Sampai {{tenggat}}').length > 0);
  benar('lewat email DITOLAK', cek('Halo', 'EMAIL').length > 0);
  benar(
    '{{pertanyaan}} DITOLAK di jenis lain',
    periksaTemplateKiriman({ jenis: 'PRESCREENING', saluran: 'WHATSAPP', perihal: null, isi: '{{link}} {{pertanyaan}}' }).length > 0,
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
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
