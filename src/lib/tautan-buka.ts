import { JenisTautan, StatusScreening } from '@prisma/client';

/**
 * Aturan membuka kembali tautan screening/ujian yang sudah kedaluwarsa.
 *
 * MURNI — tanpa database, tanpa env, tanpa jam sistem yang dibaca sendiri.
 * Diuji `npm run cek:screening`, prinsip yang sama dengan `sesi-buka.ts`.
 *
 * **Kenapa ini bisa dikerjakan tanpa menerbitkan tautan baru.** `KEDALUWARSA`
 * bukan nilai status: ia turunan dari `expires_at` dibandingkan jam sekarang.
 * Tautannya sendiri tidak pernah berubah — tanda tangannya HMAC atas `tokenId`
 * yang tersimpan, dan barisnya masih ada. Memajukan `expires_at` menghidupkan
 * tautan yang **sudah dipegang kandidat**, tanpa satu pun surat baru dan tanpa
 * dia perlu menebak tautan mana yang berlaku.
 *
 * Itu bedanya dari menerbitkan ulang, dan bedanya besar: menerbitkan ulang
 * **mematikan tautan yang lama**. Kandidat yang sedang mengisi formnya
 * kehilangan isiannya, dan kalau dia memakai tautan dari pesan yang lama, yang
 * ditemukannya halaman mati. Tidak ada error yang muncul di layar HRD saat itu
 * terjadi.
 *
 * **YANG BISA DIBUKA HANYA YANG BELUM DIJAWAB.** Sekali dijawab, kiriman kedua
 * memang ditolak — jadi membuka kembali tautan yang sudah dijawab tidak
 * mengembalikan apa pun, ia cuma memberi kandidat halaman yang menolaknya. Yang
 * benar untuk kasus itu tautan baru, dan jawaban lamanya tetap tersimpan.
 *
 * Berbeda dari `sesi-buka.ts`, di sini **tidak ada keberatan psikometri**:
 * form screening dan ujian tulis tidak dihitung waktunya dan tidak diadu antar
 * kandidat. Karena itu tidak ada daftar "yang tetap tertutup", dan alasannya
 * tidak diwajibkan panjang — yang dijaga cuma rujukan yang masuk akal.
 */

export type TautanUntukBuka = {
  status: StatusScreening;
  jenis: JenisTautan;
  expiresAt: Date;
};

export type HasilPeriksaBukaTautan = { bisa: true } | { bisa: false; pesan: string };

/** Sebutan tautan di layar, mengikuti alur tiga tautan (29 Agustus 2026). */
export function sebutanTautan(jenis: JenisTautan): string {
  return jenis === JenisTautan.UJIAN
    ? 'tautan ujian'
    : jenis === JenisTautan.PRESCREENING
      ? 'tautan prescreening'
      : 'tautan form kandidat';
}

/**
 * Boleh atau tidak, dan kalau tidak — kenapa.
 *
 * Dipakai layar DAN server. Kalau layar memakai aturannya sendiri, keduanya
 * pasti menyimpang, dan penyimpangannya muncul sebagai "tombolnya ada kok
 * ditolak" dari orang yang tidak bisa memperbaiki apa pun.
 */
export function periksaBukaTautan(
  tautan: TautanUntukBuka,
  sekarang: Date,
): HasilPeriksaBukaTautan {
  const sebutan = sebutanTautan(tautan.jenis);

  if (tautan.status === StatusScreening.SETUJU) {
    return {
      bisa: false,
      pesan:
        `Jawabannya sudah masuk, jadi ${sebutan} ini tidak perlu dibuka lagi — kiriman kedua ` +
        'memang ditolak. Kalau kandidat harus mengisi ulang, terbitkan tautan baru; jawaban ' +
        'lamanya tetap tersimpan.',
    };
  }

  if (tautan.status === StatusScreening.TIDAK_BERSEDIA) {
    return {
      bisa: false,
      pesan:
        'Kandidat sudah menyatakan tidak bersedia melanjutkan. Membuka kembali tautannya tidak ' +
        'menarik pernyataan itu. Kalau dia berubah pikiran, terbitkan tautan baru supaya ' +
        'jawabannya yang sekarang tercatat sebagai keputusan yang baru.',
    };
  }

  // Belum kedaluwarsa BUKAN penolakan: memajukan tanggal pada tautan yang masih
  // hidup adalah cara HRD memperpanjang tenggat yang terlanjur terlalu pendek,
  // dan menolaknya berarti menyuruh dia menunggu tautannya mati dulu.
  return { bisa: true };
}

/**
 * Apakah tautan ini sudah lewat masa berlakunya.
 *
 * Dihitung, tidak disimpan — sejalan dengan `keadaanScreening()` dan
 * `tahap.ts`. Kolom turunan akan menyimpang dari sumbernya begitu ada satu
 * jalur yang lupa memperbaruinya, dan penyimpangan itu tidak menimbulkan error.
 */
export function tautanKedaluwarsa(tautan: TautanUntukBuka, sekarang: Date): boolean {
  return (
    tautan.status === StatusScreening.MENUNGGU &&
    tautan.expiresAt.getTime() <= sekarang.getTime()
  );
}
