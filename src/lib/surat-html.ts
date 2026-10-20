import { BRAND, PUTIH, TINTA, ZINC } from './warna';
/**
 * Versi HTML surat, disusun DARI teks polosnya sendiri.
 *
 * ## Kenapa sekarang ada HTML, padahal dulu sengaja tidak
 *
 * Catatan lama di `mailer.ts` berbunyi "teks polos saja, bukan HTML" dengan tiga
 * alasan: lebih kecil kemungkinannya masuk spam, terbaca di semua aplikasi
 * email, dan tidak ada gambar yang gagal muncul di koneksi lambat. Ketiganya
 * masih benar, dan **ketiganya tetap dipenuhi** — karena yang dikirim sekarang
 * `multipart/alternative`: teks polosnya tetap berangkat utuh, dan aplikasi yang
 * tidak mau menggambar HTML membaca yang itu. Tidak ada satu pun gambar di
 * sini; seluruh gayanya inline CSS.
 *
 * Yang berubah pandangannya cuma satu hal, dan itu terlihat di layar: surat
 * teks polos di Gmail digambar dengan huruf PROPORSIONAL, dan setiap `\n`
 * dihormati apa adanya. Akibatnya paragraf yang dipotong tangan patah di tengah
 * kalimat, dan blok rincian yang diratakan dengan spasi jadi bergerigi. Yang
 * membacanya kandidat dan user departemen — orang di luar yang menilai kami
 * dari surat itu.
 *
 * ## SATU sumber: teksnya
 *
 * HTML-nya tidak diketik terpisah. Kalau diketik terpisah, dua naskah untuk satu
 * surat pasti menyimpang suatu hari — dan yang menyimpang tidak memunculkan
 * error, cuma dua penerima yang membaca kalimat berbeda tergantung aplikasi
 * email masing-masing. Ini juga yang membuat naskah SUNTINGAN HRD ikut rapi
 * tanpa dia perlu tahu apa pun soal HTML.
 *
 * ## Penandanya kebiasaan menulis surat, bukan penanda baru
 *
 *   baris kosong        memisahkan paragraf
 *   - butir             daftar
 *   Label: isi          blok rincian, kalau SELURUH baris blok itu berbentuk sama
 *   ---                 garis pemisah kaki surat
 *   https://…           jadi tautan yang bisa diklik
 *
 * Tidak ada yang perlu dihafal HRD: keempatnya sudah dipakai di naskah yang ada
 * sejak sebelum berkas ini dibuat.
 *
 * MURNI — tanpa React, tanpa DOM, tanpa database. Diuji `npm run cek:surat`.
 */

/**
 * Semua yang berasal dari luar DILOLOSKAN sebelum masuk HTML.
 *
 * Naskah undangan boleh disunting HRD, dan nama kandidat datang dari lamaran
 * yang diketik orang luar. Tanpa ini, satu nama berisi `<script>` — atau, jauh
 * lebih mungkin, satu nama perusahaan berisi `&` — merusak surat yang terkirim
 * ke orang lain, dan tidak ada layar yang menampilkan kesalahannya.
 */
const AMAN: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};

function lolos(teks: string): string {
  return teks.replace(/[&<>"]/g, (c) => AMAN[c]);
}

const POLA_TAUTAN = /https?:\/\/[^\s<>"]+/g;

/**
 * `Label: isi` — label pendek tanpa titik dua di dalamnya, lalu isinya.
 *
 * Isinya WAJIB ada. Tanpa syarat itu, kalimat pengantar yang memang diakhiri
 * titik dua ("Silakan buka tautan berikut untuk membacanya:") ikut terbaca
 * sebagai baris rincian, lalu tergambar sebagai tabel berisi satu sel kosong.
 */
const POLA_RINCIAN = /^([^:]{1,30}):[ \t]+(.+)$/;

// Warna surat diambil dari palet aplikasi (`warna.ts`), bukan ditulis ulang:
// klien email memang menuntut gaya inline, tapi nilainya tetap satu sumber.
const WARNA_TAUTAN = BRAND[600];

/**
 * Tulisan tombol untuk tautan yang berdiri sendiri di satu baris.
 *
 * ## Kenapa tautannya tidak ditulis mentah
 *
 * Tautan di aplikasi ini panjang — isinya tanda tangan sesi — jadi ditulis apa
 * adanya ia jadi dua baris huruf acak di tengah surat. Yang membacanya tidak
 * bisa menebak itu akan membawanya ke mana, dan bentuk seperti itu justru mirip
 * tautan penipuan.
 *
 * ## Tulisannya diturunkan dari ALAMATNYA
 *
 * Bukan dari penanda baru yang harus diketik HRD: naskah undangan boleh
 * disunting, dan penanda yang bisa terhapus berarti tombol tanpa tulisan.
 * Bukan pula satu kata umum untuk semuanya — "Buka tautan" tidak memberi tahu
 * apa pun, padahal satu surat undangan interview bisa memuat DUA tautan yang
 * berbeda (formulir kandidat dan halaman sesi).
 *
 * Alamatnya sendiri sudah menyatakan jenisnya, dan ketiga awalan ini nama route
 * yang tidak berganti sepanjang umur aplikasi. Yang tidak dikenali jatuh ke
 * "Buka tautan" — tidak pernah kosong, karena tombol tanpa tulisan tidak bisa
 * ditekan siapa pun.
 *
 * TEKS POLOSNYA TIDAK BERUBAH: di sana alamatnya tetap tertulis utuh. Aplikasi
 * email yang tidak menggambar HTML tidak punya tombol untuk ditekan, dan
 * mengganti alamat dengan kata "Buka tautan" di situ berarti mengirim surat
 * yang menyuruh membuka sesuatu tanpa menyebutkan apa.
 */
function sebutanTautan(url: string): string {
  if (url.includes('/t/')) return 'Mulai tes';
  if (url.includes('/s/')) return 'Buka formulir';
  if (url.includes('/u/')) return 'Lihat hasil tes';
  return 'Buka tautan';
}

/** Mengubah tautan telanjang jadi tautan yang bisa diklik, sisanya diloloskan. */
function tautkan(teks: string): string {
  let hasil = '';
  let akhir = 0;
  POLA_TAUTAN.lastIndex = 0;

  let cocok = POLA_TAUTAN.exec(teks);
  while (cocok !== null) {
    hasil += lolos(teks.slice(akhir, cocok.index));
    const url = lolos(cocok[0]);
    // `word-break` supaya tautan panjang — dan tautan di aplikasi ini semuanya
    // panjang, karena memuat tanda tangan sesi — melipat sendiri alih-alih
    // melebarkan seluruh surat sampai harus digeser ke samping.
    hasil += `<a href="${url}" style="color:${WARNA_TAUTAN};word-break:break-all">${url}</a>`;
    akhir = cocok.index + cocok[0].length;
    cocok = POLA_TAUTAN.exec(teks);
  }

  return hasil + lolos(teks.slice(akhir));
}

/** Satu blok = beberapa baris berturut-turut tanpa baris kosong di antaranya. */
function pecahBlok(teks: string): string[][] {
  const blok: string[][] = [];
  let sekarang: string[] = [];

  for (const baris of teks.replace(/\r\n/g, '\n').split('\n')) {
    if (baris.trim() === '') {
      if (sekarang.length > 0) blok.push(sekarang);
      sekarang = [];
    } else {
      sekarang.push(baris.trim());
    }
  }
  if (sekarang.length > 0) blok.push(sekarang);

  return blok;
}

/**
 * Teks surat -> HTML utuh.
 *
 * Lebarnya dibatasi 560px: baris sepanjang layar penuh melelahkan dibaca, dan
 * itu justru yang terjadi begitu potongan baris tangan dibuang.
 */
export function suratHtml(teks: string): string {
  const isi: string[] = [];
  let sesudahPemisah = false;

  for (const blokAsli of pecahBlok(teks)) {
    /**
     * Pemisah `---` DIKUPAS dari kepala bloknya, bukan dicari sebagai blok
     * tersendiri.
     *
     * Di surat sungguhan ia menempel pada baris kaki tanpa baris kosong di
     * antaranya ("---\nEmail ini dikirim otomatis…"), jadi keduanya satu blok.
     * Mencarinya sebagai blok sendirian membuat pemisahnya tidak pernah
     * ditemukan — dan yang tergambar cuma tiga tanda hubung di tengah surat.
     */
    const blok = [...blokAsli];
    while (blok.length > 0 && /^-{3,}$/.test(blok[0])) {
      isi.push(`<hr style="border:0;border-top:1px solid ${ZINC[200]};margin:24px 0">`);
      // Yang di bawah garis adalah kaki surat mesin, bukan isi yang ditujukan
      // ke pembacanya. Digambar lebih kecil dan redup supaya tidak terbaca
      // sebagai kalimat terakhir yang penting.
      sesudahPemisah = true;
      blok.shift();
    }
    if (blok.length === 0) continue;

    const gaya = sesudahPemisah
      ? `margin:0 0 4px;font-size:12px;line-height:1.5;color:${TINTA.redup}`
      : `margin:0 0 14px;font-size:14px;line-height:1.6;color:${TINTA.utama}`;

    /**
     * Tautan yang BERDIRI SENDIRI di satu blok jadi tombol, bukan tulisan.
     *
     * Syaratnya sengaja ketat — satu blok, satu baris, dan barisnya HANYA
     * alamat. Tautan yang menempel di tengah kalimat tetap digambar sebagai
     * tautan biasa oleh `tautkan()`: mengubahnya jadi tombol akan memutus
     * kalimatnya jadi dua.
     */
    if (blok.length === 1 && /^https?:\/\/\S+$/.test(blok[0])) {
      const url = lolos(blok[0]);
      isi.push(
        `<p style="${gaya};margin-top:4px"><a href="${url}" ` +
          `style="display:inline-block;background:${WARNA_TAUTAN};color:${PUTIH};` +
          `text-decoration:none;font-weight:600;padding:11px 22px;border-radius:8px">` +
          `${lolos(sebutanTautan(blok[0]))}</a></p>`,
      );
      continue;
    }

    if (blok.every((b) => b.startsWith('- '))) {
      const butir = blok
        .map((b) => `<li style="margin:0 0 4px">${tautkan(b.slice(2))}</li>`)
        .join('');
      isi.push(`<ul style="${gaya};padding-left:20px">${butir}</ul>`);
      continue;
    }

    // Blok rincian hanya kalau SELURUH barisnya berbentuk `Label: isi`, dan ada
    // lebih dari satu. Satu baris sendirian hampir selalu kalimat biasa yang
    // kebetulan memuat titik dua.
    const rincian = blok.map((b) => POLA_RINCIAN.exec(b));
    if (blok.length > 1 && rincian.every((r) => r !== null)) {
      const baris = rincian
        .map(
          (r) =>
            `<tr><td style="padding:2px 16px 2px 0;color:${TINTA.redup};white-space:nowrap;vertical-align:top">${lolos(
              r![1],
            )}</td><td style="padding:2px 0;color:${TINTA.utama};font-weight:600">${tautkan(
              r![2],
            )}</td></tr>`,
        )
        .join('');
      isi.push(
        `<table role="presentation" cellpadding="0" cellspacing="0" style="${gaya};border-collapse:collapse">${baris}</table>`,
      );
      continue;
    }

    // Baris tunggal di dalam satu blok tetap jadi baris tersendiri (`<br>`) —
    // "Hormat kami," dan "Tim Rekrutmen Infarm" ditulis dua baris dengan
    // sengaja, dan menyatukannya jadi satu kalimat mengubah artinya.
    isi.push(`<p style="${gaya}">${blok.map(tautkan).join('<br>')}</p>`);
  }

  return [
    '<!doctype html>',
    '<html lang="id"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1"></head>',
    `<body style="margin:0;padding:24px 16px;background:${ZINC[50]}">`,
    `<div style="max-width:560px;margin:0 auto;background:${PUTIH};border-radius:12px;padding:28px 28px 20px;` +
      "font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif\">",
    isi.join(''),
    '</div></body></html>',
  ].join('');
}
