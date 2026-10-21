/**
 * Aturan gambar soal CFIT di Supabase Storage (Tahap H6, 27 Oktober 2026) —
 * MURNI: tanpa database, tanpa env, tanpa `node:*`. Dipakai layar (Ganti
 * gambar), route unggah, skrip pindah, dan `npm run cek:gambar-cfit`.
 *
 * Keputusan HRD: yang bisa dilakukan atas bank soal CFIT hanya MENGGANTI
 * GAMBAR dengan pindaian lebih tajam — soal, kunci, jumlah jawaban per bagian,
 * lamanya bagian, dan tabel IQ tidak berubah. Menambah atau mengubah soal
 * ditunda sampai ada tabel IQ baru dari psikolog.
 */

/**
 * Bucket PRIVAT tempat gambar soal. Sengaja TERPISAH dari `video-instruksi`:
 * bucket video yang suatu hari keliru dijadikan publik tidak boleh ikut
 * membuka bank soal — dan bank soal CFIT yang terbuka membuat IQ, satu-satunya
 * angka di aplikasi ini yang dibandingkan antar orang, tidak ada artinya.
 */
export const BUCKET_GAMBAR_CFIT = 'soal-cfit';

/** Lebar minimal gambar PENGGANTI — sasaran pindaian ulang (mockup PS-Tes/PS-CFIT). */
export const LEBAR_MIN_GANTI = 1500;

/**
 * Batas ukuran berkas pengganti: 4 MB. Di bawah batas satu kiriman function
 * Vercel (±4,5 MB), dan jauh di atas yang dibutuhkan JPEG 1.500–3.000 px.
 * Setiap byte di sini dikirim ke setiap kandidat CFIT — gambar 10 MB berarti
 * kuota Supabase yang habis untuk ketajaman yang tidak terlihat di layar.
 */
export const UKURAN_MAKS_GANTI = 4 * 1024 * 1024;

/** Lebar terbesar yang diterima — penjaga salah berkas (foto kamera utuh). */
export const LEBAR_MAKS_GANTI = 6000;

/**
 * Selisih perbandingan lebar:tinggi yang memicu PERINGATAN (bukan penolakan).
 * Pindaian ulang soal yang sama hampir selalu berbentuk sama; yang bergeser
 * lebih dari 5% paling mungkin soal lain atau potongan yang keliru. Program
 * tidak bisa memastikan "isinya soal yang sama" — itu yang dikonfirmasi orang.
 */
export const BATAS_SELISIH_RASIO = 0.05;

export type BankGambar = 'ASLI' | 'CONTOH';

/**
 * Jalur berkas di bucket: `asli/14/<id>.jpg`. Nomor dan id saja — TIDAK pernah
 * huruf kunci (berkas lama sempat bernama `14 B E.jpg`), dan tidak pernah
 * ditimpa: setiap versi punya jalurnya sendiri.
 */
export function letakGambarCfit(bank: BankGambar, nomor: number, id: string): string {
  if (!Number.isInteger(nomor) || nomor < 1 || nomor > 999) throw new Error(`Nomor soal tidak sah: ${nomor}`);
  if (!/^[a-z0-9-]{8,64}$/.test(id)) throw new Error(`Id gambar tidak sah: ${id}`);
  return `${bank === 'CONTOH' ? 'contoh' : 'asli'}/${String(nomor).padStart(2, '0')}/${id}.jpg`;
}

/**
 * Lebar & tinggi JPEG dibaca dari KEPALA berkasnya (penanda SOF), tanpa
 * pustaka gambar. `null` kalau bukan JPEG atau penandanya tidak ditemukan di
 * potongan yang diberikan.
 */
export function ukuranJpeg(buf: Uint8Array): { lebar: number; tinggi: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 3 < buf.length) {
    if (buf[i] !== 0xff) {
      i++;
      continue;
    }
    const penanda = buf[i + 1];
    // Isian 0xFF berturut-turut dan penanda tanpa panjang dilewati.
    if (penanda === 0xff) {
      i++;
      continue;
    }
    if (penanda === 0xd8 || penanda === 0x01 || (penanda >= 0xd0 && penanda <= 0xd7)) {
      i += 2;
      continue;
    }
    const panjang = (buf[i + 2] << 8) | buf[i + 3];
    // SOF0–SOF15, kecuali DHT (C4), JPG (C8), DAC (CC).
    if (penanda >= 0xc0 && penanda <= 0xcf && penanda !== 0xc4 && penanda !== 0xc8 && penanda !== 0xcc) {
      if (i + 8 >= buf.length) return null;
      const tinggi = (buf[i + 5] << 8) | buf[i + 6];
      const lebar = (buf[i + 7] << 8) | buf[i + 8];
      return lebar > 0 && tinggi > 0 ? { lebar, tinggi } : null;
    }
    if (penanda === 0xda || panjang < 2) return null; // data gambar mulai, SOF tidak ada
    i += 2 + panjang;
  }
  return null;
}

export type PeriksaGambarBaru = {
  tolak: string[];
  peringatan: string[];
  ukuran: { lebar: number; tinggi: number } | null;
};

/**
 * Pemeriksa SATU-SATUNYA untuk gambar pengganti — layar (sebelum dikirim)
 * dan route (yang benar-benar menjaga) memakai fungsi ini.
 *
 * `lama` = ukuran gambar yang sedang berlaku, untuk peringatan rasio.
 */
export function periksaGambarBaru(
  isi: Uint8Array,
  lama: { lebar: number; tinggi: number } | null,
): PeriksaGambarBaru {
  const tolak: string[] = [];
  const peringatan: string[] = [];
  if (isi.length === 0) {
    tolak.push('Berkasnya kosong.');
    return { tolak, peringatan, ukuran: null };
  }
  if (isi.length > UKURAN_MAKS_GANTI) {
    tolak.push(`Berkas terlalu besar (${mb(isi.length)} MB; maksimal ${mb(UKURAN_MAKS_GANTI)} MB).`);
  }
  const ukuran = ukuranJpeg(isi.subarray(0, Math.min(isi.length, 512 * 1024)));
  if (!ukuran) {
    tolak.push('Bukan berkas JPEG yang terbaca. Simpan pindaiannya sebagai .jpg.');
    return { tolak, peringatan, ukuran: null };
  }
  if (ukuran.lebar < LEBAR_MIN_GANTI) {
    tolak.push(
      `Lebarnya ${ribu(ukuran.lebar)} px — minimal ${ribu(LEBAR_MIN_GANTI)} px. Gambar pengganti ` +
        'gunanya justru lebih tajam dari yang sekarang.',
    );
  }
  if (ukuran.lebar > LEBAR_MAKS_GANTI) {
    tolak.push(`Lebarnya ${ribu(ukuran.lebar)} px — maksimal ${ribu(LEBAR_MAKS_GANTI)} px. Perkecil dulu pindaiannya.`);
  }
  const selisih = selisihRasio(ukuran, lama);
  if (selisih !== null && selisih > BATAS_SELISIH_RASIO) {
    peringatan.push(
      `Bentuknya berbeda ${Math.round(selisih * 100)}% dari gambar yang sekarang ` +
        `(${ribu(lama!.lebar)}×${ribu(lama!.tinggi)} → ${ribu(ukuran.lebar)}×${ribu(ukuran.tinggi)}). ` +
        'Pastikan ini memang soal yang sama dan tidak terpotong.',
    );
  }
  return { tolak, peringatan, ukuran };
}

/** Selisih relatif perbandingan lebar:tinggi; `null` kalau salah satunya tidak ada. */
export function selisihRasio(
  baru: { lebar: number; tinggi: number } | null,
  lama: { lebar: number; tinggi: number } | null,
): number | null {
  if (!baru || !lama || lama.tinggi <= 0 || baru.tinggi <= 0) return null;
  const a = baru.lebar / baru.tinggi;
  const b = lama.lebar / lama.tinggi;
  return Math.abs(a - b) / b;
}

/**
 * Header gambar yang dilayani lewat NOMOR soal (route kandidat & halaman hasil).
 *
 * `private`: tidak boleh menumpang di cache bersama mana pun — yang
 * mengizinkan pembukaannya adalah token/sesi, dan cache bersama berarti
 * membagikan izinnya. `max-age=3600` (keputusan HRD 27 Oktober 2026, dulu
 * `no-store`): browser orang itu SENDIRI boleh menyimpannya sejam, supaya
 * "Perbesar gambar" dan kembali ke soal tidak mengunduh ulang dari Supabase.
 * Alamat route kandidat memuat tanda tangan sesinya, jadi salinan itu tetap
 * milik satu orang. Akibat yang diterima: gambar yang baru diganti bisa
 * terlihat versi lamanya sampai sejam — isinya soal yang sama.
 */
export const HEADER_GAMBAR_CFIT = {
  'Content-Type': 'image/jpeg',
  'Cache-Control': 'private, max-age=3600',
  'Content-Disposition': 'inline',
  'X-Content-Type-Options': 'nosniff',
} as const;

/**
 * Header gambar yang dilayani lewat ID VERSI (halaman bank soal). Isi satu id
 * tidak pernah berubah, jadi boleh disimpan lama — tetap `private`.
 */
export const HEADER_GAMBAR_VERSI = {
  ...HEADER_GAMBAR_CFIT,
  'Cache-Control': 'private, max-age=86400, immutable',
} as const;

function mb(n: number): string {
  return (n / (1024 * 1024)).toLocaleString('id-ID', { maximumFractionDigits: 1 });
}

function ribu(n: number): string {
  return n.toLocaleString('id-ID');
}
