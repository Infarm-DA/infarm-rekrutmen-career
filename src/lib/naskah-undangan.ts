import { naskahTesWa } from './whatsapp';

/**
 * Naskah undangan tes — yang dibaca kandidat, dan yang boleh disunting HRD
 * sebelum dikirim.
 *
 * MURNI — tanpa database, tanpa env. Diuji `npm run cek:profil`.
 *
 * ## Kenapa ada penanda `{{link}}`
 *
 * Tautan tesnya **belum ada** saat HRD meninjau naskahnya: ia baru diterbitkan
 * server setelah tombol Simpan ditekan, dan tanda tangannya tidak pernah
 * disimpan sehingga tidak bisa disusun lebih dulu di browser.
 *
 * Jadi yang disunting HRD adalah naskah yang memuat penanda, dan server
 * menggantinya dengan tautan sungguhan tepat sebelum mengirim. Itu juga yang
 * membuat tautannya **tidak singgah di browser** pada jalur email — yang
 * singgah di layar lebih mudah bocor.
 *
 * ## Penanda yang hilang DITOLAK, bukan ditambal
 *
 * Naskah tanpa `{{link}}` adalah undangan tes tanpa tesnya: kandidat menerima
 * surat yang menyuruhnya mengerjakan sesuatu tanpa satu pun cara membukanya,
 * dan tidak ada error yang muncul di mana pun. Menambalnya sendiri — misalnya
 * menempelkan tautan di ekor naskah — sama buruknya: HRD mengira ia menghapus
 * tautannya dengan sengaja, lalu kalimat penutupnya berbunyi ganjil.
 *
 * Diperiksa di layar DAN di server. Yang di layar menunjukkan masalahnya sebelum
 * tombol ditekan; yang di server yang benar-benar menjaga — panggilan langsung
 * ke API tidak melewati kotak isian mana pun.
 */

/** Ditulis dengan kurung kurawal ganda supaya tidak mungkin muncul tak sengaja. */
export const PENANDA_LINK = '{{link}}';

export const PERIHAL_UNDANGAN_TES = 'Undangan Mengerjakan Tes Rekrutmen — Infarm';

/**
 * Badan email undangan tes — SAMA PERSIS dengan naskah WhatsApp-nya
 * (14 September 2026, permintaan HRD).
 *
 * Sebelumnya dua naskah yang berbeda jauh: email berbahasa formal ("Yth.
 * Bapak/Ibu"), menyebut DAFTAR NAMA TES, dan menulis tanggal batas sebenarnya;
 * WhatsApp singkat, tanpa nama tes, dengan tenggat "24 jam". HRD meminta
 * keduanya satu bunyi.
 *
 * Dikerjakan dengan MEMANGGIL `naskahTesWa()`, bukan menyalin teksnya. Dua
 * salinan untuk satu bunyi pasti menyimpang suatu hari, dan yang menyimpang di
 * sini tidak memunculkan error — kandidat yang dikirimi lewat email membaca
 * aturan yang berbeda dari yang dikirimi lewat WhatsApp. Seluruh pengunci
 * `cek:whatsapp` (kalimat "mohon tidak diteruskan", tanpa nama tes, "24 jam"
 * yang tidak pernah diturunkan dari `validForDays`) sekarang ikut menjaga email.
 *
 * Tiga ikutan yang disengaja, dan ketiganya jangan dikembalikan tanpa membaca:
 *
 *  - **Nama asli tes BERHENTI bocor lewat email.** Kebocoran ini sudah lama
 *    tercatat "belum dibereskan": layar kandidat menyamarkannya jadi "Tes A" dan
 *    "Tes Kerja A" sejak 4 September 2026, sementara surat undangannya masih
 *    menulis "Tes PAPI Kostick" — nama yang dicari orang bersama kata "kunci
 *    jawaban".
 *  - **Tanggal batas sebenarnya tidak lagi ditulis.** Gantinya "24 jam", arah
 *    selisih yang aman: tautannya tetap hidup lebih lama daripada yang disebut,
 *    jadi yang terlambat masih bisa mengerjakan. Yang tidak pernah boleh adalah
 *    kebalikannya.
 *  - **Posisinya disebut**, dari `sebutanPosisi()` — sumber yang sama dengan
 *    kolom posisi di Progress rekrutmen, supaya surat dan layar tidak menyebut
 *    dua nama berbeda untuk satu lowongan.
 *
 * Perihal emailnya TIDAK ikut berubah: WhatsApp memang tidak punya perihal.
 *
 * SATU sumber untuk dua pemakai: pratinjau di layar HRD dan
 * `kirimUndanganTest()` di `mailer.ts`. Kalau keduanya menyusun sendiri, yang
 * ditinjau HRD berbeda dari yang benar-benar dikirim.
 */
export function naskahUndanganTesEmail(args: {
  nama: string | null;
  posisi: string | null;
  /** Tautan sungguhan, atau `PENANDA_LINK` kalau ini pratinjau. */
  tautan: string;
}): string {
  return naskahTesWa(args);
}

/**
 * `KAKI_SURAT_OTOMATIS` DIBUANG (7 September 2026, permintaan HRD).
 *
 * Isinya "Email ini dikirim otomatis oleh sistem rekrutmen Infarm.", di bawah
 * satu garis pemisah. Alasan lamanya: yang membalas ke alamat pengirimnya perlu
 * tahu ia tidak sedang membalas orang.
 *
 * Alasan itu ternyata **tidak berlaku di sini**, dan sudah lama bertentangan
 * dengan surat-suratnya sendiri: `replyTo` diisi alamat sungguhan
 * (`SMTP_REPLY_TO`, atau alamat pengirimnya), dan hampir setiap surat justru
 * MENGAJAK membalas — "Apabila tautan tidak dapat dibuka, silakan balas email
 * ini", "Mohon balas email ini apabila waktu tersebut berhalangan". Kaki surat
 * yang menyatakan sebaliknya membuat sebagian orang tidak jadi membalas, lalu
 * kandidat yang tautannya rusak diam saja.
 *
 * Suratnya sekarang berhenti di "Tim Rekrutmen Infarm".
 */

/** Batas panjang naskah. Jaring pengaman terhadap salah tempel, bukan aturan isi. */
const BATAS_NASKAH = 8000;

/**
 * Apa yang salah dengan naskah suntingan HRD. `null` kalau tidak ada.
 *
 * Yang diperiksa cuma hal yang membuat suratnya **tidak berfungsi** — bukan gaya
 * bahasanya. Naskahnya memang milik HRD; yang bukan miliknya cuma tautan yang
 * belum ada saat ia mengetik.
 */
export function periksaNaskahUndangan(teks: string): string | null {
  const isi = teks.trim();
  if (isi === '') return 'Naskah pesannya kosong.';
  if (isi.length > BATAS_NASKAH) {
    return `Naskahnya terlalu panjang (${isi.length} huruf, maksimal ${BATAS_NASKAH}).`;
  }
  if (!isi.includes(PENANDA_LINK)) {
    return `Naskahnya harus memuat ${PENANDA_LINK} — itulah tempat tautan tesnya disisipkan. Tanpa penanda itu, kandidat menerima undangan tanpa satu pun cara membuka tesnya.`;
  }
  return null;
}

/** Perihal email. Kosong ditolak: surat tanpa perihal paling sering dilewati. */
export function periksaPerihalUndangan(teks: string): string | null {
  const isi = teks.trim();
  if (isi === '') return 'Perihal emailnya kosong.';
  if (isi.length > 200) return 'Perihalnya terlalu panjang (maksimal 200 huruf).';
  return null;
}

/**
 * Mengganti penanda dengan tautan sungguhan.
 *
 * SELURUH kemunculannya diganti, bukan yang pertama saja: HRD yang menyebut
 * tautannya dua kali — sekali di tengah, sekali di penutup — akan mengirimkan
 * satu tautan hidup dan satu tulisan `{{link}}` yang tidak bisa diklik.
 */
export function pasangTautan(teks: string, tautan: string): string {
  return teks.split(PENANDA_LINK).join(tautan);
}
