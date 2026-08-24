/**
 * Penanda susunan pada naskah perjanjian: tebal, miring, dan perataan.
 *
 * KENAPA PENANDA, BUKAN HTML. Naskah disimpan sebagai teks apa adanya — itu
 * aturan yang tidak berubah. Yang dikirim HRD adalah naskah, dan menerima HTML
 * dari kotak isian berarti menerima juga skrip yang ikut tertempel di dalamnya,
 * sering tanpa disadari orang yang menempelnya. Di sini yang tersimpan tetap
 * teks; aplikasi sendiri yang menerjemahkan penandanya jadi elemen React, jadi
 * `<script>` yang ditempel HRD tampil sebagai tulisan, bukan dijalankan.
 *
 * Modul ini MURNI — tanpa React, tanpa DOM, tanpa database — supaya bisa diuji
 * `npm run cek:naskah` seperti engine scoring.
 *
 * BENTUK PENANDANYA
 *
 *   ::tengah:: Judul Perjanjian      perataan, di awal baris
 *   ::kanan::  Jakarta, 24 Agustus
 *   ::rata::   Paragraf yang diratakan kiri-kanan
 *   (tanpa penanda)                  rata kiri, dan itu bawaannya
 *
 *   **tebal**        di tengah baris
 *   _miring_
 *
 * Naskah lama yang tidak memuat satu penanda pun terbaca **persis seperti
 * sebelumnya**: satu baris jadi satu baris, rata kiri, tanpa gaya. Itu syarat
 * yang tidak boleh dilanggar — naskah yang sudah terbit dibekukan dan tidak
 * bisa disunting lagi, jadi tampilannya tidak boleh berubah di belakang HRD
 * yang menerbitkannya.
 *
 * Penanda yang tidak berpasangan dibiarkan APA ADANYA, bukan dibuang. Naskah
 * hukum memakai `*)` untuk catatan kaki dan `nama_lengkap` untuk isian — kalau
 * penanda yang menggantung ikut dimakan, tulisan HRD hilang tanpa ada yang
 * memberitahunya. Karena itu `**` hanya berlaku kalau ada pasangannya di baris
 * yang sama, dan `_` hanya berlaku kalau ia berdiri di batas kata.
 */

export type RataNaskah = 'KIRI' | 'TENGAH' | 'KANAN' | 'RATA';

/** Sepotong tulisan dengan gayanya. */
export type PotonganNaskah = {
  teks: string;
  tebal: boolean;
  miring: boolean;
};

/** Satu baris naskah beserta perataannya. */
export type BarisNaskah = {
  rata: RataNaskah;
  isi: PotonganNaskah[];
};

const PENANDA_RATA: Record<string, RataNaskah> = {
  kiri: 'KIRI',
  tengah: 'TENGAH',
  kanan: 'KANAN',
  rata: 'RATA',
};

/**
 * `::tengah::` beserta SATU spasi sesudahnya kalau ada.
 *
 * Satu, bukan semua: naskah yang sengaja menjorok ("      Pasal 1") kehilangan
 * jorokannya kalau seluruh spasi ikut dimakan.
 */
const POLA_RATA = /^::(kiri|tengah|kanan|rata)::[ \t]?/;

/** Tulisan penanda untuk satu perataan, siap ditaruh di awal baris. */
export function penandaRata(rata: RataNaskah): string {
  return rata === 'KIRI' ? '' : `::${rata.toLowerCase()}:: `;
}

/** Membaca perataan satu baris beserta sisa tulisannya. */
export function bacaRataBaris(baris: string): { rata: RataNaskah; sisa: string } {
  const cocok = POLA_RATA.exec(baris);
  if (!cocok) return { rata: 'KIRI', sisa: baris };
  return { rata: PENANDA_RATA[cocok[1]], sisa: baris.slice(cocok[0].length) };
}

// Tanda bintang ikut dihitung batas kata supaya `**_miring di dalam tebal_**`
// terbaca. Tanpa itu, penanda yang dipasang tombol Tebal lalu tombol Miring
// tidak menghasilkan apa-apa di pratinjau — dan tidak ada error yang muncul.
const PEMBUKA_MIRING = new Set([' ', '\t', '(', '[', '{', '"', "'", '“', '‘', '*']);
const PENUTUP_MIRING = new Set([
  ' ',
  '\t',
  ')',
  ']',
  '}',
  '"',
  "'",
  '”',
  '’',
  '.',
  ',',
  ';',
  ':',
  '!',
  '?',
  '*',
]);

function bolehMembuka(s: string, i: number): boolean {
  const sebelum = i === 0 ? undefined : s[i - 1];
  const sesudah = s[i + 1];
  if (sebelum !== undefined && !PEMBUKA_MIRING.has(sebelum)) return false;
  if (sesudah === undefined || sesudah === ' ' || sesudah === '\t' || sesudah === '_') return false;
  return true;
}

function bolehMenutup(s: string, i: number): boolean {
  const sebelum = s[i - 1];
  const sesudah = s[i + 1];
  if (sebelum === undefined || sebelum === ' ' || sebelum === '\t') return false;
  if (sesudah !== undefined && !PENUTUP_MIRING.has(sesudah)) return false;
  return true;
}

/** Apakah ada `**` penutup di sisa baris ini. */
function adaPenutupTebal(s: string, dari: number): boolean {
  return s.indexOf('**', dari) !== -1;
}

/** Apakah ada `_` yang sah sebagai penutup di sisa baris ini. */
function adaPenutupMiring(s: string, dari: number): boolean {
  for (let i = dari; i < s.length; i += 1) {
    if (s[i] === '_' && bolehMenutup(s, i)) return true;
  }
  return false;
}

/**
 * Memecah satu baris jadi potongan bergaya.
 *
 * Gaya TIDAK menyeberang baris. Tebal yang dibuka di satu baris dan ditutup di
 * baris lain hampir selalu salah ketik, dan menerimanya berarti satu tanda
 * bintang yang terlewat menebalkan sisa naskahnya.
 */
export function bacaPotongan(baris: string): PotonganNaskah[] {
  const isi: PotonganNaskah[] = [];
  let simpanan = '';
  let tebal = false;
  let miring = false;

  const setor = () => {
    if (simpanan === '') return;
    isi.push({ teks: simpanan, tebal, miring });
    simpanan = '';
  };

  let i = 0;
  while (i < baris.length) {
    if (baris.startsWith('**', i) && (tebal || adaPenutupTebal(baris, i + 2))) {
      setor();
      tebal = !tebal;
      i += 2;
      continue;
    }

    if (baris[i] === '_') {
      const bisa = miring
        ? bolehMenutup(baris, i)
        : bolehMembuka(baris, i) && adaPenutupMiring(baris, i + 1);
      if (bisa) {
        setor();
        miring = !miring;
        i += 1;
        continue;
      }
    }

    simpanan += baris[i];
    i += 1;
  }

  setor();
  return isi;
}

/**
 * Naskah utuh -> daftar baris siap ditampilkan.
 *
 * Baris kosong DIPERTAHANKAN sebagai baris berisi nol potongan. Jarak antar
 * pasal adalah bagian dari naskahnya; membuangnya membuat seluruh perjanjian
 * menempel jadi satu blok.
 */
export function bacaNaskah(naskah: string): BarisNaskah[] {
  return naskah
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((baris) => {
      const { rata, sisa } = bacaRataBaris(baris);
      return { rata, isi: bacaPotongan(sisa) };
    });
}

/**
 * Naskah tanpa satu penanda pun.
 *
 * BELUM dipakai halaman mana pun — sekarang isi naskah tidak pernah keluar dari
 * layar; yang dikirim lewat email dan WhatsApp cuma tautannya. Yang memakainya
 * baru `npm run cek:naskah`, dan di sana gunanya nyata: ia yang membuktikan
 * naskah tanpa penanda kembali persis seperti aslinya.
 *
 * Disediakan sekarang karena begitu ada yang mengirim isi naskah sebagai teks —
 * badan surat, berkas unduhan — penandanya akan ikut terbawa, dan kandidat
 * membaca `::tengah::` di tengah perjanjian. Yang begitu tidak memunculkan
 * error, cuma terlihat oleh orang yang sedang dinilai.
 */
export function naskahPolos(naskah: string): string {
  return bacaNaskah(naskah)
    .map((b) => b.isi.map((p) => p.teks).join(''))
    .join('\n');
}

// ---------------------------------------------------------------------------
// Penyuntingan — dipakai tombol-tombol di penyunting HRD.
//
// Ditaruh di sini, bukan di komponennya, karena ini semata olah teks: menaruh
// penanda di tempat yang tepat dan mengembalikan letak sorotan yang baru. Yang
// begini paling mudah salah di ujung-ujungnya (sorotan kosong, sorotan yang
// memuat separuh penanda), dan di sini ia bisa diuji tanpa membuka peramban.
// ---------------------------------------------------------------------------

/** Isi kotak beserta letak sorotannya sesudah tombol ditekan. */
export type HasilSunting = {
  teks: string;
  mulai: number;
  selesai: number;
};

/**
 * Mengubah perataan SELURUH baris yang tersentuh sorotan.
 *
 * Seluruh baris, bukan cuma yang ada kursornya: perataan sifatnya per baris,
 * dan menyorot tiga paragraf lalu menekan "rata tengah" jelas memaksudkan
 * ketiganya. Menekan perataan yang sedang berlaku mengembalikannya ke rata
 * kiri, jadi satu tombol cukup untuk memasang dan melepas.
 */
export function ubahRata(
  teks: string,
  mulai: number,
  selesai: number,
  rata: RataNaskah,
): HasilSunting {
  const baris = teks.replace(/\r\n/g, '\n').split('\n');

  // Baris pertama & terakhir yang tersentuh sorotan.
  let posisi = 0;
  let dari = 0;
  let sampai = 0;
  for (let n = 0; n < baris.length; n += 1) {
    if (posisi <= mulai) dari = n;
    if (posisi <= selesai) sampai = n;
    posisi += baris[n].length + 1;
  }

  // Kalau SEMUA baris tersentuh sudah memakai perataan ini, tombolnya melepas.
  const semuaSama = baris.slice(dari, sampai + 1).every((b) => bacaRataBaris(b).rata === rata);
  const tujuan: RataNaskah = semuaSama ? 'KIRI' : rata;

  let geserAwal = 0;
  let geserAkhir = 0;
  for (let n = dari; n <= sampai; n += 1) {
    const { sisa } = bacaRataBaris(baris[n]);
    const panjangLama = baris[n].length;
    baris[n] = penandaRata(tujuan) + sisa;
    const beda = baris[n].length - panjangLama;
    if (n === dari) geserAwal = beda;
    geserAkhir += beda;
  }

  return {
    teks: baris.join('\n'),
    mulai: Math.max(0, mulai + geserAwal),
    selesai: Math.max(0, selesai + geserAkhir),
  };
}

/**
 * Memasang atau melepas `**tebal**` / `_miring_` pada sorotan.
 *
 * Sorotan KOSONG menyisipkan sepasang penanda dan menaruh kursor di tengahnya,
 * supaya HRD bisa menekan tombolnya lalu langsung mengetik — kebiasaan dari
 * setiap pengolah kata.
 */
export function ubahGaya(
  teks: string,
  mulai: number,
  selesai: number,
  penanda: '**' | '_',
): HasilSunting {
  const p = penanda.length;
  const sorotan = teks.slice(mulai, selesai);

  // Sudah bergaya, dan penandanya ikut tersorot -> lepas.
  if (sorotan.length >= p * 2 && sorotan.startsWith(penanda) && sorotan.endsWith(penanda)) {
    const dalam = sorotan.slice(p, -p);
    return {
      teks: teks.slice(0, mulai) + dalam + teks.slice(selesai),
      mulai,
      selesai: mulai + dalam.length,
    };
  }

  // Sudah bergaya, tapi penandanya di LUAR sorotan -> lepas juga. Tanpa ini,
  // menyorot kata yang sama dua kali menghasilkan `****kata****`.
  if (
    mulai >= p &&
    teks.slice(mulai - p, mulai) === penanda &&
    teks.slice(selesai, selesai + p) === penanda
  ) {
    return {
      teks: teks.slice(0, mulai - p) + sorotan + teks.slice(selesai + p),
      mulai: mulai - p,
      selesai: selesai - p,
    };
  }

  const baru = penanda + sorotan + penanda;
  return {
    teks: teks.slice(0, mulai) + baru + teks.slice(selesai),
    mulai: mulai + p,
    selesai: mulai + p + sorotan.length,
  };
}
