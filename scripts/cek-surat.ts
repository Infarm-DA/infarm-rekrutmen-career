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

import { readFileSync } from 'node:fs';
import { LOGO_PRODUKSI, logoBawaan, suratHtml } from '../src/lib/surat-html';
import { PENUTUP_INTERVIEW, rapikanTemplateInterviewLama, suratUndanganInterview } from '../src/lib/surat-interview';
import { formatKeHtml, susunFormat, tanpaFormat, uraiFormat } from '../src/lib/format-pesan';
import { SEBAB_SURAT, sebabSuratGagal } from '../src/lib/sebab-surat';
import { TINTA } from '../src/lib/warna';
import { BATAS_SMTP, bolehUlangSmtp } from '../src/lib/smtp-ulang';
import {
  BAWAAN_SURAT,
  JENIS_SURAT_INTERNAL,
  KALIMAT_LEMBAR,
  KALIMAT_RAHASIA,
  PENANDA_SURAT,
  bacaTemplateSurat,
  periksaTemplateSurat,
  susunSuratBatal,
  susunSuratHasil,
  susunSuratJadwal,
  VERSI_SURAT,
} from '../src/lib/surat-internal';
import { blokTautanLama, suratBatalLama, suratHasilLama, suratJadwalInternalLama } from './_surat-internal-lama';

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
  /**
   * Tautan yang berdiri sendiri jadi TOMBOL, bukan huruf acak sepanjang dua
   * baris. Alamatnya di aplikasi ini memuat tanda tangan sesi, jadi ditulis apa
   * adanya ia tidak memberi tahu pembacanya akan dibawa ke mana — dan bentuk
   * seperti itu justru mirip tautan penipuan.
   */
  const html = suratHtml('Silakan buka:\n\nhttps://infarm-rekrutmen.vercel.app/u/AbC.dEf');
  benar(
    'alamatnya tetap jadi tujuan tautannya',
    html.includes('<a href="https://infarm-rekrutmen.vercel.app/u/AbC.dEf"'),
  );
  benar('alamatnya TIDAK tertulis sebagai isi tombol', !html.includes('>https://'));
  benar('tulisannya diturunkan dari alamatnya', html.includes('Lihat hasil tes'));

  const tes = suratHtml('https://infarm-rekrutmen.vercel.app/t/AbC.dEf');
  benar('tautan tes berbunyi "Mulai tes"', tes.includes('Mulai tes'));
  const form = suratHtml('https://infarm-rekrutmen.vercel.app/s/AbC.dEf');
  benar('tautan screening berbunyi "Buka formulir"', form.includes('Buka formulir'));

  /**
   * Yang tidak dikenali TETAP punya tulisan. Tombol tanpa tulisan tidak bisa
   * ditekan siapa pun, dan tidak ada error yang muncul saat itu terjadi.
   */
  const lain = suratHtml('https://contoh.co.id/apa-saja');
  benar('alamat lain tetap bertulisan', lain.includes('Buka link'));

  /**
   * Tautan yang MENEMPEL di tengah kalimat tidak boleh jadi tombol — itu
   * memutus kalimatnya jadi dua. Ia tetap tautan biasa, dan tetap boleh
   * melipat supaya tidak melebarkan seluruh surat.
   */
  const tengah = suratHtml('Kalau gagal, buka https://infarm-rekrutmen.vercel.app/t/AbC lalu ulangi.');
  benar('tautan di tengah kalimat tetap tertulis', tengah.includes('>https://'));
  benar('tautan panjang boleh melipat', tengah.includes('word-break:break-all'));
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
  const pengantar = suratHtml('Silakan buka link berikut untuk membacanya:');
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
  // Warnanya dari palet (`warna.ts`, mockup Oktober 2026), bukan hex yang ditulis
  // ulang di sini — yang diperiksa tetap sama: kaki surat memakai teks redup.
  benar('kaki surat digambar lebih redup', html.includes(TINTA.redup));
}

console.log('\nTombol, tebal, dan logo (21 Oktober 2026)\n');
{
  /**
   * Tautan yang menempel di bawah kalimat pengantar TANPA baris kosong —
   * bentuk naskah undangan psikotes yang sebenarnya — tetap jadi tombol, dan
   * kalimat pengantarnya tidak hilang.
   */
  const html = suratHtml(
    'Silakan kerjakan lewat link berikut:\nhttps://infarm-rekrutmen.vercel.app/t/AbC.dEf\n\nTerima kasih,',
    { logoUrl: null },
  );
  benar('tautan di bawah pengantar jadi tombol', html.includes('>Mulai tes</a>'));
  benar('alamat mentahnya tidak tertulis sebagai teks', !html.includes('>https://infarm-rekrutmen.vercel.app/t/AbC.dEf<'));
  benar('kalimat pengantarnya tetap ada', html.includes('Silakan kerjakan lewat link berikut:'));

  const tebal = suratHtml('Lamaran untuk posisi *Data Analyst* dan **24 jam** saja.', { logoUrl: null });
  benar('*teks* jadi tebal', tebal.includes('<strong>Data Analyst</strong>'));
  benar('**teks** jadi tebal', tebal.includes('<strong>24 jam</strong>'));
  const gantung = suratHtml('Catatan *) berlaku. Hitung 2 * 3 kali.', { logoUrl: null });
  benar('bintang yang menggantung dibiarkan', !gantung.includes('<strong>'));
  const jahat = suratHtml('*<b>x</b>*', { logoUrl: null });
  benar('isi yang ditebalkan tetap diloloskan', jahat.includes('<strong>&lt;b&gt;x&lt;/b&gt;</strong>'));

  const berlogo = suratHtml('Halo.', { logoUrl: 'https://infarm-rekrutmen.vercel.app/logo-karier.png' });
  benar('logo tergambar di kepala surat', berlogo.includes('src="https://infarm-rekrutmen.vercel.app/logo-karier.png"'));
  benar('logo punya teks pengganti', berlogo.includes('alt="infarm.id Career"'));
  benar('tanpa alamat = tanpa logo', !suratHtml('Halo.', { logoUrl: null }).includes('<img'));
}

console.log('\nPercobaan ulang SMTP: hanya SEBELUM DATA, sekali (22 Oktober 2026)\n');
{
  const u = (fase: 'SAMBUNG' | 'LOGIN' | 'KIRIM', kode: string | undefined, terpakaiMs = 5_000, percobaan = 1) =>
    bolehUlangSmtp({ fase, kode, terpakaiMs, percobaan });
  benar('timeout sambungan → diulang', u('SAMBUNG', 'ETIMEDOUT'));
  benar('sambungan putus → diulang', u('SAMBUNG', 'ECONNECTION'));
  benar('DNS gagal → diulang', u('SAMBUNG', 'EDNS'));
  benar('TLS gagal → diulang', u('SAMBUNG', 'ETLS'));
  benar('timeout saat login → diulang', u('LOGIN', 'ETIMEDOUT'));
  benar('password salah (EAUTH) → TIDAK diulang', !u('LOGIN', 'EAUTH'));
  benar('timeout di fase KIRIM → TIDAK diulang (mungkin sudah sesudah DATA)', !u('KIRIM', 'ETIMEDOUT'));
  benar('soket putus di fase KIRIM → TIDAK diulang', !u('KIRIM', 'ECONNECTION'));
  benar('penerima ditolak (EENVELOPE) → TIDAK diulang', !u('KIRIM', 'EENVELOPE'));
  benar('galat tanpa kode → TIDAK diulang', !u('SAMBUNG', undefined));
  benar('percobaan ke-2 gagal → TIDAK diulang lagi', !u('SAMBUNG', 'ETIMEDOUT', 5_000, 2));
  benar('terpakai lewat batas → TIDAK diulang', !u('SAMBUNG', 'ETIMEDOUT', BATAS_SMTP.ulangSebelumMs + 1));
  benar('tepat di batas → masih diulang', u('SAMBUNG', 'ETIMEDOUT', BATAS_SMTP.ulangSebelumMs));
  benar('batas total satu surat di bawah maxDuration 60 dtk', BATAS_SMTP.totalMs < 60_000);
  benar('batas sambungan dinaikkan dari 15 dtk', BATAS_SMTP.sambungMs > 15_000);
}

// ---------------------------------------------------------------------------
// Tebal & miring (26 Oktober 2026) — format-pesan.ts, satu pengurai untuk
// penyunting, pratinjau, dan surat.
// ---------------------------------------------------------------------------
console.log('\nTebal & miring (26 Oktober 2026)');
{
  benar('*tebal* → strong', formatKeHtml('Halo *Budi*, apa kabar') === 'Halo <strong>Budi</strong>, apa kabar');
  benar('_miring_ → em', formatKeHtml('mohon _segera_ dibaca') === 'mohon <em>segera</em> dibaca');
  benar('*_bersarang_* → strong>em', formatKeHtml('*_penting_*') === '<strong><em>penting</em></strong>');
  benar('**tebal** bentuk lama tetap', formatKeHtml('**Tes**') === '<strong>Tes</strong>');
  benar('nama_file_baru tidak dimiringkan', formatKeHtml('nama_file_baru') === 'nama_file_baru');
  benar('2*3*4 tidak ditebalkan', formatKeHtml('2*3*4') === '2*3*4');
  benar('bintang menggantung *) dibiarkan', formatKeHtml('catatan *) di bawah') === 'catatan *) di bawah');
  benar('teks diloloskan sebelum dibungkus', formatKeHtml('*<b>x</b>*') === '<strong>&lt;b&gt;x&lt;/b&gt;</strong>');
  benar('penanda di dalam teks tebal tetap utuh', formatKeHtml('*Halo {{nama}}*') === '<strong>Halo {{nama}}</strong>');
  const url = suratHtml('Buka https://contoh.test/a_b_c/_x_/ sekarang _ya_');
  benar('garis bawah di dalam URL bukan miring', url.includes('https://contoh.test/a_b_c/_x_/') && !url.includes('<em>x</em>'));
  benar('miring di luar URL tetap', url.includes('<em>ya</em>'));
  // Pulang-balik penyunting: urai → susun = semula.
  for (const t of ['Halo *Budi* dan _Ani_.', '*_dua gaya_* lalu biasa', 'Baris satu\n*Baris dua*', 'Tanpa gaya apa pun']) {
    benar(`pulang-balik: ${t.replace('\n', ' ⏎ ')}`, susunFormat(uraiFormat(t)) === t);
  }
  // Spasi di tepi ruas bergaya dipindah ke luar penanda.
  benar(
    'spasi tepi keluar dari penanda',
    susunFormat([
      [
        { teks: 'Halo ', tebal: false, miring: false },
        { teks: 'Budi ', tebal: true, miring: false },
        { teks: 'ya', tebal: false, miring: false },
      ],
    ]) === 'Halo *Budi* ya',
  );
}

// Surat undangan interview — SATU penyusun (26 Oktober 2026). Dua tampilan
// berbeda pada 24 Oktober: logo hanya dari alamat https, dan tabel hilang
// kalau Tempat kosong. Keduanya dikunci di sini.
console.log('\nSurat undangan interview (26 Oktober 2026)\n');
{
  const mulai = new Date('2026-11-02T02:00:00Z'); // Senin 09.00 WIB
  const pembuka = { perihal: 'Undangan Interview — Infarm', isi: 'Yth. Budi,\n\nSelamat, Bapak/Ibu kami undang. Berikut rinciannya:' };
  const lengkap = suratUndanganInterview({
    pembuka,
    mulai,
    lokasi: 'Kantor Infarm Bandung',
    catatan: 'Bawa KTP.\nDatang 10 menit lebih awal.',
    tautanForm: 'https://contoh.test/s/abc.def',
    formSampai: new Date('2026-11-01T10:00:00Z'),
    perubahan: false,
  });
  const tanpaTempat = suratUndanganInterview({ pembuka, mulai, lokasi: '  ', catatan: null, tautanForm: null, formSampai: null, perubahan: false });
  const hL = suratHtml(lengkap.teks, { logoUrl: logoBawaan('http://localhost:3200') });
  const hT = suratHtml(tanpaTempat.teks, { logoUrl: logoBawaan('https://infarm-rekrutmen.vercel.app') });

  benar('pembuka template di awal', lengkap.teks.startsWith('Yth. Budi,'));
  benar('rincian: Hari & waktu · Tempat · Catatan berurutan', /Hari & waktu: .+ - Selesai\nTempat: Kantor Infarm Bandung\nCatatan: Bawa KTP\. Datang 10 menit lebih awal\./.test(lengkap.teks));
  benar('rincian lengkap jadi tabel', (hL.match(/<tr>/g) ?? []).length === 3);
  benar('tanpa Tempat: baris Tempat DIBUANG', !tanpaTempat.teks.includes('Tempat'));
  benar('tanpa Tempat: Hari & waktu TETAP tabel', hT.includes('<table') && hT.includes('Hari &amp; waktu'));
  benar('formulir jadi tombol "Buka formulir"', hL.includes('>Buka formulir</a>'));
  benar('batas pengisian = sebelum interview', /Mohon diisi sebelum interview berlangsung\./.test(lengkap.teks));
  benar('tanggal kedaluwarsa link TIDAK ditulis', !/paling lambat/.test(lengkap.teks));
  benar('penutup tetap', lengkap.teks.trimEnd().endsWith(PENUTUP_INTERVIEW.join('\n')));
  benar('tanpa formulir = tanpa tombol', !hT.includes('Buka formulir'));
  benar('logo dari laptop = logo produksi', hL.includes(`src="${LOGO_PRODUKSI}"`));
  benar('logo dari server https = alamatnya sendiri', hT.includes('src="https://infarm-rekrutmen.vercel.app/logo-karier.png"'));
  const ubah = suratUndanganInterview({ pembuka, mulai, lokasi: null, catatan: null, tautanForm: null, formSampai: null, perubahan: true });
  benar('perubahan: perihal & kalimat pembuka', ubah.perihal.startsWith('Perubahan Jadwal — ') && ubah.teks.startsWith('Jadwal interview Bapak/Ibu'));
  benar('"Catatan: …" sendirian di surat lain tetap kalimat', !suratHtml('Catatan: mohon datang.').includes('<table'));

  // {{rincian}} (27 Oktober 2026): rincian + formulir disisipkan di situ,
  // penutup = yang ditulis di template, PENUTUP_INTERVIEW tidak ditempel.
  const berpenanda = {
    perihal: 'Undangan Interview — Infarm',
    isi: 'Yth. Budi,\n\nBerikut rinciannya:\n\n{{rincian}}\n\nSampai jumpa!\nSalam, HRD',
  };
  const sisip = suratUndanganInterview({
    pembuka: berpenanda,
    mulai,
    lokasi: 'Kantor Infarm Bandung',
    catatan: null,
    tautanForm: 'https://contoh.test/s/abc.def',
    formSampai: null,
    perubahan: true,
  });
  benar('{{rincian}}: penanda hilang dari surat', !sisip.teks.includes('{{rincian}}'));
  benar('{{rincian}}: rincian di tempat penanda', /Berikut rinciannya:\n\nHari & waktu: .+ - Selesai\nTempat: Kantor Infarm Bandung\n\n/.test(sisip.teks));
  benar('{{rincian}}: formulir ikut sebelum penutup HRD', sisip.teks.indexOf('https://contoh.test/s/abc.def') < sisip.teks.indexOf('Sampai jumpa!'));
  benar('{{rincian}}: penutup = tulisan HRD, bawaan tidak ditempel', sisip.teks.trimEnd().endsWith('Salam, HRD') && !sisip.teks.includes(PENUTUP_INTERVIEW[0]));
  benar('{{rincian}}: kalimat perubahan tetap di depan', sisip.teks.startsWith('Jadwal interview Bapak/Ibu'));
  benar('{{rincian}}: rincian tetap jadi tabel', suratHtml(sisip.teks).includes('<table'));

  // Template LAMA dirapikan = surat yang SAMA PERSIS dengan yang selama ini
  // terkirim (dengan & tanpa formulir) — perapian tidak mengubah bunyi apa pun.
  for (const tautanForm of [null, 'https://contoh.test/s/abc.def']) {
    const dasar = { mulai, lokasi: 'Kantor Infarm Bandung', catatan: 'Bawa KTP.', tautanForm, formSampai: null, perubahan: false };
    const lama = suratUndanganInterview({ pembuka, ...dasar });
    const rapi = suratUndanganInterview({ pembuka: { ...pembuka, isi: rapikanTemplateInterviewLama(pembuka.isi) }, ...dasar });
    benar(`template lama dirapikan = surat sama persis${tautanForm ? ' (dengan formulir)' : ''}`, rapi.teks === lama.teks);
  }
  benar('perapian tidak menyentuh template yang sudah ber-{{rincian}}', rapikanTemplateInterviewLama(berpenanda.isi) === berpenanda.isi);
  const hanya = suratUndanganInterview({ pembuka, mulai, lokasi: 'X', catatan: null, tautanForm: null, formSampai: null, perubahan: false, hanyaYangDitulis: true });
  benar('pratinjau tanpa {{rincian}} = hanya yang ditulis', hanya.teks === pembuka.isi);
}

console.log('\n== T030: teks polos surat tanpa penanda gaya WhatsApp ==');
{
  const polos = tanpaFormat('Undangan untuk posisi *Staff Gudang*.\n*Link berlaku 24 jam.*\nhttps://contoh.test/t/ab_cd_ef');
  benar('bintang di sekitar posisi dibuang', polos.includes('posisi Staff Gudang.'));
  benar('tidak ada bintang tersisa', !polos.includes('*'));
  benar('garis bawah di dalam tautan utuh', polos.includes('https://contoh.test/t/ab_cd_ef'));
  benar('baris tetap terpisah', polos.split('\n').length === 3);
}

{
  // T004: sebab surat gagal dalam kalimat Indonesia; galat asli tetap tersimpan.
  console.log('\nT004 — sebab surat gagal');
  const r = (s: string) => sebabSuratGagal(s, 'GAGAL').ringkas;
  benar('550 5.1.1 → alamat tidak ditemukan', r('Can\'t send mail - all recipients were rejected: 550 5.1.1 <x@contoh.test>: User unknown') === SEBAB_SURAT.TIDAK_ADA);
  benar('552 → kotak masuk penuh', r('552 5.2.2 Mailbox full') === SEBAB_SURAT.PENUH);
  benar('ECONNREFUSED → server tidak bisa dihubungi', r('connect ECONNREFUSED 127.0.0.1:2525') === SEBAB_SURAT.TAK_TERHUBUNG);
  benar('421 → server sibuk', r('421 4.7.0 Try again later') === SEBAB_SURAT.SIBUK);
  benar('lainnya → server menolak', r('Message rejected') === SEBAB_SURAT.DITOLAK);
  benar('galat asli tetap tersedia sebagai rincian teknis', sebabSuratGagal('550 5.1.1 User unknown', 'GAGAL').teknis === '550 5.1.1 User unknown');
  benar('alasan aplikasi (bukan GAGAL) diteruskan apa adanya', sebabSuratGagal('Pengaturan pengiriman email (SMTP_*) belum diisi.', 'BELUM_DIATUR').ringkas === 'Pengaturan pengiriman email (SMTP_*) belum diisi.');
}

{
  // T034: surat perubahan jadwal menyebut jadwal lama, bentuk tanggal surat itu.
  console.log('\nT034 — jadwal lama di surat perubahan');
  const dasar = {
    pembuka: { perihal: 'Undangan Interview — Infarm', isi: 'Yth. Budi,\n\n{{rincian}}' },
    mulai: new Date('2026-11-20T03:00:00.000Z'),
    lokasi: null,
    catatan: null,
    tautanForm: null,
    formSampai: null,
  };
  const ubah = suratUndanganInterview({ ...dasar, perubahan: true, jadwalLama: new Date('2026-11-16T02:00:00.000Z') }).teks;
  benar('perubahan + jadwal lama → "Jadwal sebelumnya:" dengan jam WIB', ubah.includes('Jadwal sebelumnya:') && ubah.includes('09.00'));
  const pertama = suratUndanganInterview({ ...dasar, perubahan: false, jadwalLama: new Date('2026-11-16T02:00:00.000Z') }).teks;
  benar('undangan pertama tidak menyebut jadwal sebelumnya', !pertama.includes('Jadwal sebelumnya'));
}


console.log('\nSurat internal (3 Desember 2026): tanpa template = surat lama, BYTE DEMI BYTE');
{
  const sama = (nama: string, a: { perihal: string; teks: string }, b: { perihal: string; teks: string }) =>
    benar(nama, a.perihal === b.perihal && a.teks === b.teks);
  const waktuContoh = ['Senin, 7 Desember 2026 pukul 09.00 WIB', 'Rabu, 9 Desember 2026 pukul 13.30 WIB'];
  let n = 0;
  let cocok = 0;
  // Jadwal: baru/berubah × jadwal lama ada/tidak × kabari email/WA × catatan ada/tidak (termasuk spasi ujung) ×
  // posisi/lokasi/pewawancara ada/tidak × penerima penilai/HRD/email bebas × nama kosong.
  for (const perubahan of [false, true])
    for (const lama of [null, waktuContoh[1]])
      for (const keKandidat of [true, false])
        for (const catatan of [null, 'Bawa laptop', 'Baris satu  \nBaris dua  '])
          for (const posisi of [null, 'Staff Admin'])
            for (const lokasi of [null, 'Kantor Infarm, Lt. 2'])
              for (const pewawancara of [null, 'Budi, Citra'])
                for (const penerima of ['LEMBAR', 'HRD', 'BEBAS'] as const)
                  for (const nama of [null, 'Ani Wijaya']) {
                    const tautan = penerima === 'LEMBAR' ? 'https://contoh.test/u/abc' : 'https://contoh.test/hrd/sessions/x';
                    const blok = blokTautanLama(penerima, tautan);
                    const lamaS = suratJadwalInternalLama({ nama, posisi, waktu: waktuContoh[0], menit: 60, lokasi, pewawancara, catatan, perubahan, jadwalLama: lama, keKandidat, blok });
                    const baru = susunSuratJadwal(
                      { namaKandidat: nama ?? 'kandidat', posisi, waktu: waktuContoh[0], menit: 60, lokasi, pewawancara, catatan, perubahan, jadwalLama: lama, keKandidat, tautan: blok.slice(0, -1) },
                      null,
                    );
                    n++;
                    if (lamaS.perihal === baru.perihal && lamaS.teks === baru.teks) cocok++;
                    else if (n - cocok === 1) console.log('    BEDA jadwal:', JSON.stringify({ lama: lamaS.teks, baru: baru.teks }));
                  }
  benar(`jadwal internal: ${cocok}/${n} kombinasi sama persis dengan surat lama`, cocok === n);
  // Bawaan juga lewat template "tersimpan" yang isinya = bawaan (pratinjau = surat sungguhan).
  const contohJ = { namaKandidat: 'Ani', posisi: 'Staff', waktu: waktuContoh[0], menit: 45, lokasi: 'Kantor', pewawancara: null, catatan: 'x', perubahan: true, jadwalLama: waktuContoh[1], keKandidat: false, tautan: blokTautanLama('LEMBAR', 'u').slice(0, -1) };
  sama('jadwal: template tersimpan = bawaan → sama', susunSuratJadwal(contohJ, BAWAAN_SURAT.JADWAL_INTERNAL), susunSuratJadwal(contohJ, null));

  let nb = 0;
  let cb = 0;
  for (const nama of [null, 'Ani'])
    for (const posisi of [null, 'Staff'])
      for (const lokasi of [null, 'Kantor']) {
        nb++;
        const a = suratBatalLama({ nama, posisi, waktu: waktuContoh[0], lokasi });
        const b = susunSuratBatal({ namaKandidat: nama ?? 'kandidat', posisi, waktu: waktuContoh[0], lokasi }, null);
        if (a.perihal === b.perihal && a.teks === b.teks) cb++;
      }
  benar(`pembatalan: ${cb}/${nb} kombinasi sama persis`, cb === nb);

  let nh = 0;
  let ch = 0;
  const peringatanContoh = 'Skor DISC, Belbin, dan PAPI hanya bermakna untuk orang yang sama. IQ CFIT boleh dibandingkan.';
  for (const nama of [null, '  ', 'Bu Rina'])
    for (const posisi of [null, ' Staff Gudang '])
      for (const ikutProses of [false, true])
        for (const [bagian, bagianBaru] of [
          [['Hasil psikotes'], []],
          [['Hasil psikotes', 'Jawaban tes teknis'], ['Jawaban tes teknis']],
          [['Hasil psikotes', 'Jawaban tes teknis'], ['Hasil psikotes', 'Jawaban tes teknis']],
        ] as [string[], string[]][]) {
          nh++;
          const a = suratHasilLama({ nama, namaKandidat: 'Ani', posisi, link: 'https://contoh.test/u/x', batas: 'Rabu, 6 Januari 2027 pukul 10.00', ikutProses, bagian, bagianBaru, peringatan: peringatanContoh });
          const b = susunSuratHasil({ namaUser: nama, namaKandidat: 'Ani', posisi, link: 'https://contoh.test/u/x', batas: 'Rabu, 6 Januari 2027 pukul 10.00', ikutProses, bagian, bagianBaru, peringatan: peringatanContoh }, null);
          if (a.perihal === b.perihal && a.teks === b.teks) ch++;
        }
  benar(`hasil ke user (pertama & susulan, ikutProses ya/tidak): ${ch}/${nh} sama persis`, ch === nh);

  // Pemeriksa template: penanda wajib, asing, kosong.
  const hapus = (t: string | undefined, p: string) => (t ?? '').replace(`{{${p}}}`, '');
  benar('bawaan ketiga surat lolos pemeriksa', JENIS_SURAT_INTERNAL.every((j) => periksaTemplateSurat(j, BAWAAN_SURAT[j]).ok));
  for (const j of JENIS_SURAT_INTERNAL)
    for (const v of VERSI_SURAT[j])
      for (const p of PENANDA_SURAT[j].filter((x) => x.wajib && v.penanda.includes(x.kunci))) {
        const r = periksaTemplateSurat(j, { ...BAWAAN_SURAT[j], [v.isi]: hapus(BAWAAN_SURAT[j][v.isi], p.kunci) });
        benar(`${j}/${v.kunci}: tanpa {{${p.kunci}}} ditolak (baris merah "hilang")`, !r.ok && r.perVersi[v.kunci].tolak.some((m) => m.startsWith(`{{${p.kunci}}} hilang — `)));
      }
  {
    const r = periksaTemplateSurat('JADWAL_INTERNAL', { ...BAWAAN_SURAT.JADWAL_INTERNAL, isiBerubah: hapus(BAWAAN_SURAT.JADWAL_INTERNAL.isiBerubah, 'tautan_lembar') });
    benar(
      'baris merah persis mockup SuratInternalPenanda',
      r.perVersi.berubah.tolak.includes('{{tautan_lembar}} hilang — tanpa penanda ini penilai tidak menerima tautan Lembar. Sisipkan lagi di tempatnya.'),
    );
    benar(
      'baris ✓ persis mockup SuratInternalTemplate',
      periksaTemplateSurat('JADWAL_INTERNAL', BAWAAN_SURAT.JADWAL_INTERNAL).perVersi.baru.terpenuhi.join('|') ===
        '{{rincian}} ada — Kandidat, Posisi, Hari & waktu, Durasi, Tempat, Pewawancara disusun aplikasi.|{{tautan_lembar}} ada — tautan Lembar milik penilai + "Mohon tidak diteruskan kepada orang lain." (kotak HRD: tautan dashboard).',
    );
    benar('masalah di versi lain ikut menolak simpan (pesan berawalan nama versi)', !r.ok && r.tolak.length > 0 && r.tolak.every((m) => m.startsWith('Jadwal berubah: ')));
  }
  benar('{{jadwal_lama}} hanya di versi "Jadwal berubah"', !periksaTemplateSurat('JADWAL_INTERNAL', { ...BAWAAN_SURAT.JADWAL_INTERNAL, isiBaru: `${BAWAAN_SURAT.JADWAL_INTERNAL.isiBaru} {{jadwal_lama}}` }).ok);
  benar('perihal hanya boleh {{kandidat}}', !periksaTemplateSurat('PEMBATALAN_INTERVIEW', { ...BAWAAN_SURAT.PEMBATALAN_INTERVIEW, perihal: 'Batal {{rincian}}' }).ok);
  benar(
    'bentuk simpanan lama (pembuka terpisah) dibaca sebagai bawaan',
    bacaTemplateSurat('JADWAL_INTERNAL', JSON.stringify({ perihalBaru: 'a {{kandidat}}', pembukaBaru: 'x', isi: '{{rincian}} {{tautan_lembar}}' })) === null,
  );
  {
    // Tebal & miring: teks template jadi <strong>/<em>; tautan bergaris bawah tetap utuh; teks polos tanpa penanda gaya.
    const tm = { ...BAWAAN_SURAT.JADWAL_INTERNAL, isiBaru: 'Jadwal *penting* dan _segera_.\n\n{{rincian}}\n\n{{tautan_lembar}}' };
    const sj = susunSuratJadwal({ ...contohJ, perubahan: false, tautan: ['https://contoh.test/u/a_b_c'] }, tm);
    const html = suratHtml(sj.teks);
    benar('tebal & miring template ikut ke HTML email', html.includes('<strong>penting</strong>') && html.includes('<em>segera</em>'));
    benar('tautan bergaris bawah tidak dibaca miring', html.includes('https://contoh.test/u/a_b_c') && !html.includes('<em>b</em>'));
    benar('bagian teks polos tanpa penanda gaya', tanpaFormat(sj.teks).startsWith('Jadwal penting dan segera.'));
  }
  {
    const route = readFileSync('src/app/api/hrd/surat-internal/route.ts', 'utf8');
    const db = readFileSync('src/lib/surat-internal-db.ts', 'utf8');
    benar('route surat internal: admin saja (cekApiAdmin) & server menolak lewat pemeriksa yang sama', route.includes('cekApiAdmin()') && db.includes('if (!p.ok) throw new SuratInternalError(p.tolak.join'));
  }
  benar('penanda wajib dua kali ditolak', !periksaTemplateSurat('PEMBATALAN_INTERVIEW', { perihal: 'x', isi: '{{rincian}}\n{{rincian}}' }).ok);
  benar('penanda asing ditolak', !periksaTemplateSurat('PEMBATALAN_INTERVIEW', { perihal: 'x {{alasan}}', isi: '{{rincian}}' }).ok);
  benar('pembatalan: tidak ada penanda alasan', !PENANDA_SURAT.PEMBATALAN_INTERVIEW.some((p) => p.kunci.includes('alasan')));
  benar('perihal kosong ditolak', !periksaTemplateSurat('HASIL_KE_USER', { ...BAWAAN_SURAT.HASIL_KE_USER, perihal: '  ' }).ok);
  // Template diubah: teks baru dipakai, blok tautan & kalimat keamanan tetap dari aplikasi.
  const ubah = { ...BAWAAN_SURAT.JADWAL_INTERNAL, isiBaru: 'Halo, ada interview baru. {{kabar_kandidat}}\n\n{{rincian}}\n\n{{tautan_lembar}}\n\nTerima kasih.' };
  const s = susunSuratJadwal({ ...contohJ, perubahan: false, catatan: null }, ubah);
  benar('template diubah: pembuka baru dipakai', s.teks.startsWith('Halo, ada interview baru. Kandidat dikabari tim rekrutmen secara terpisah.\n\nKandidat: Ani'));
  benar('template diubah: kalimat "Mohon tidak diteruskan" tetap ada', s.teks.includes(KALIMAT_LEMBAR) && s.teks.endsWith('Terima kasih.'));
  const h = susunSuratHasil(
    { namaUser: 'Rina', namaKandidat: 'Ani', posisi: null, link: 'L', batas: 'B', ikutProses: false, bagian: ['A'], bagianBaru: [], peringatan: 'P' },
    { perihal: 'Hasil {{kandidat}}', isi: 'Halo {{nama_user}}\n{{daftar_hasil}}\n{{tautan}}\n{{peringatan}}\n{{kalimat_rahasia}}' },
  );
  benar('hasil diubah: kalimat rahasia tetap', h.perihal === 'Hasil Ani' && h.teks.includes(KALIMAT_RAHASIA) && h.teks.includes('\nP\n'));
  benar('isi JSON rusak → bawaan (null)', bacaTemplateSurat('JADWAL_INTERNAL', '{rusak') === null && bacaTemplateSurat('JADWAL_INTERNAL', JSON.stringify({ isi: 'tanpa penanda' })) === null);
}
// A2 (uji Preview 20, 4 Desember 2026): batas tebal di tengah kata digeser ke batas kata.
console.log('\nTombol B — batas tebal di tengah kata (uji Preview 20):');
{
  const R = (teks: string, tebal = false, miring = false) => ({ teks, tebal, miring });
  const kasus: [string, ReturnType<typeof R>[], string][] = [
    ['tengah baris: "dijadwalka|n ulang." (kejadian pemilik)', [R('supaya dijadwalka'), R('n ulang.', true)], 'supaya *dijadwalkan ulang.*'],
    ['tengah baris, tebal berhenti di tengah kata', [R('supaya '), R('dijad', true), R('walkan ulang.')], 'supaya *dijadwalkan* ulang.'],
    ['awal baris, tebal berhenti di tengah kata', [R('Kal', true), R('au berhalangan,')], '*Kalau* berhalangan,'],
    ['akhir baris, tebal mulai di tengah kata', [R('dijadwalkan ula'), R('ng.', true)], 'dijadwalkan *ulang.*'],
    ['miring di tengah kata', [R('jad'), R('wal', false, true), R('kan')], '_jadwalkan_'],
    ['pilihan tepat tidak diubah', [R('supaya '), R('dijadwalkan ulang.', true)], 'supaya *dijadwalkan ulang.*'],
    ['tanda baca di sebelah tidak ikut', [R('('), R('penting', true), R(').')], '(*penting*).'],
  ];
  for (const [judul, ruas, harus] of kasus) {
    const hasil = susunFormat([ruas]);
    benar(`${judul} → ${harus}`, hasil === harus);
    // Yang tersimpan terurai TEBAL oleh pengurai email/pratinjau — tidak ada bintang mentah.
    benar(`  …dan email menebalkannya tanpa bintang mentah`, !formatKeHtml(hasil).includes('*') && !formatKeHtml(hasil).includes('_'));
  }
  const si = readFileSync('src/lib/mailer.ts', 'utf8');
  benar('surat internal lewat kirim() → suratHtml(), pengurai yang sama dengan email kandidat', si.includes('html: suratHtml(args.teks)') && (si.match(/html:/g) ?? []).length === 1);
}
console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
