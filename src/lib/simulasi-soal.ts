/**
 * Apa yang dilihat HRD di layar SIMULASI — MURNI, tanpa database dan tanpa env.
 *
 * Diuji `npm run cek:simulasi`.
 *
 * ## Yang dijawab berkas ini
 *
 * Simulasi memakai jalur kandidat yang sama persis: sesi sungguhan, attempt
 * sungguhan, layar `/t/[token]` yang sama. Itu memang gunanya — layar tiruan
 * pasti menyimpang dari yang asli suatu hari, dan yang menemukan selisihnya HRD
 * yang terlanjur menerangkan tesnya keliru kepada kandidat.
 *
 * Tapi HRD tidak sedang dinilai. Yang dicarinya *rasanya*, bukan angkanya, dan
 * mengerjakan 90 blok PAPI atau 50 soal CFIT hanya untuk mengetahui bentuk
 * layarnya adalah setengah jam yang tidak menghasilkan satu keterangan pun.
 * Karena itu dua penyimpangan, dan HANYA dua — keduanya ditetapkan HRD
 * 8 September 2026:
 *
 *   1. **Soalnya dipotong** — lihat `BATAS_SOAL`.
 *   2. **CFIT diganti bank soal CONTOH-nya sendiri** (`CFIT_CONTOH`), yang
 *      tidak punya kunci jawaban sama sekali.
 *
 * ## Kenapa hanya berlaku di sesi bertanda `simulasi`
 *
 * Pemotongan ini TIDAK pernah menyentuh kandidat. Fungsinya menerima `simulasi`
 * sebagai argumen pertama dan mengembalikan daftar apa adanya kalau `false` —
 * bukan karena rapi, melainkan karena kandidat yang mengerjakan 5 dari 90 blok
 * PAPI menghasilkan profil yang tampak sah padahal tidak diturunkan dari
 * tesnya. Tidak ada error yang muncul saat itu terjadi.
 */

/**
 * Berapa soal yang ditampilkan di simulasi, per KODE test.
 *
 * Kode yang tidak ada di sini tidak dipotong sama sekali.
 *
 * **Lima** untuk DISC, PAPI, dan Belbin: cukup untuk merasakan bentuk soal,
 * cara memilih, dan tombolnya, tapi masih di bawah ambang orang mulai
 * mengerjakannya sungguh-sungguh.
 *
 * **Dua puluh** untuk Kraepelin (ditetapkan HRD, 8 September 2026 sore).
 * Angkanya lebih besar karena yang diperagakan di sana bukan bentuk soalnya —
 * kotak angkanya seragam — melainkan RITMENYA: menjawab, menekan PINDAH,
 * menengok soal sebelumnya. Lima soal habis sebelum ritme itu terbentuk.
 *
 * Catatan lama di berkas ini menyebut Kraepelin "sengaja TIDAK dipotong",
 * dengan alasan ketiga angkanya saling mengikat (130 soal, 8 menit, pindah tiap
 * 15 detik). **Alasan itu sudah tidak berlaku di sini**, dan yang
 * membatalkannya bukan perubahan pikiran melainkan keputusan sebelumnya: sejak
 * waktunya tidak berjalan dan aba-abanya dimatikan di simulasi, tidak ada lagi
 * tempo yang bisa dirasakan dari mengerjakan seluruh 130 soal — yang tersisa
 * cuma seratus tiga puluh kotak yang sama. Yang mengikat ketiga angka itu tetap
 * berlaku penuh untuk KANDIDAT, dan di sanalah ia memang harus berlaku.
 */
/**
 * DUA MODE SIMULASI (14 September 2026, keputusan HRD).
 *
 * | | `SAMA_PERSIS` (bawaan) | `REKAM_VIDEO` |
 * |---|---|---|
 * | Soal | seluruhnya | dipotong (`BATAS_SOAL`) |
 * | CFIT | soal aslinya | bank soal contoh |
 * | Waktu | berjalan, sama dengan kandidat | tidak berjalan |
 * | Aba-aba Kraepelin | menyala | mati |
 * | Tombol tambahan | tidak ada | "Selesai latihan", "Lanjut ke bagian" |
 *
 * `SAMA_PERSIS` ada supaya HRD bisa meninjau apa yang BENAR-BENAR dilihat
 * kandidat — seluruh penyimpangan di bawah dibuat demi perekaman video, dan
 * layar yang menyimpang tidak bisa dipakai memeriksa layar yang asli.
 *
 * Yang SAMA di kedua mode: hasilnya tidak dihitung, dan sesinya tidak pernah
 * terhitung sebagai pelamar. Keduanya menempel pada `simulasi`, bukan pada
 * modenya.
 *
 * **Modenya TIDAK disimpan sebagai kolom.** Ia dibaca dari batas waktu tiap
 * attempt: `REKAM_VIDEO` memasang `DURASI_SIMULASI_DETIK`, dan batas sepanjang
 * itu memang arti "waktunya tidak berjalan". Kolom baru menuntut migrasi, dan
 * kode yang terbit sebelum migrasinya membuat SETIAP pembacaan sesi — termasuk
 * halaman kandidat sungguhan — gagal. Lihat `simulasiRekamVideo()`.
 */
export type ModeSimulasi = 'SAMA_PERSIS' | 'REKAM_VIDEO';

/**
 * Umur attempt simulasi REKAM VIDEO: 30 hari.
 *
 * Tinggal di sini, bukan di `sessions.ts`, karena ia sekarang juga PENANDA
 * modenya — dan pembacanya harus murni. `sessions.ts` mengekspornya kembali.
 *
 * Dikerjakan dengan MEMPERPANJANG batasnya, bukan dengan mematikan penjaganya.
 * `assertAttemptOpen()` adalah gerbang tunggal setiap request kandidat; menambah
 * cabang "kecuali simulasi" di sana berarti gerbang itu punya jalan pintas yang
 * suatu hari kena ke sesi yang bukan simulasi.
 */
export const DURASI_SIMULASI_DETIK = 30 * 24 * 60 * 60;

/**
 * Attempt ini simulasi REKAM VIDEO? Kalau ya: soal dipotong, waktu tidak
 * berjalan, aba-aba mati.
 *
 * `false` untuk kandidat — apa pun batas waktunya — dan `false` untuk simulasi
 * SAMA PERSIS. Kandidat tidak mungkin sampai ke `true`, karena syarat
 * pertamanya kolom `simulasi` yang hanya diisi halaman Simulasi psikotes.
 *
 * `>=`, bukan `===`: yang ditanyakan "batasnya sepanjang simulasi rekam atau
 * tidak". Kalau suatu hari angkanya dinaikkan, attempt lama tetap terbaca benar.
 */
export function simulasiRekamVideo(simulasi: boolean, durationSeconds: number): boolean {
  return simulasi && durationSeconds >= DURASI_SIMULASI_DETIK;
}

/**
 * Simulasi dihapus otomatis setelah sekian jam TIDAK DIPAKAI (21 Oktober 2026,
 * keputusan HRD: "jawaban simulasi harus terhapus otomatis dalam 24 jam").
 *
 * Dihitung dari jejak TERAKHIR, bukan dari waktu dibuat — dan itu yang membuat
 * kedua mode aman sekaligus. Simulasi sama persis selesai dalam satu–dua jam,
 * jadi tetap hilang sekitar sehari kemudian. Perekaman video yang masih
 * dikerjakan (batas waktunya sengaja 30 hari) tidak terhapus di tengah: setiap
 * kali halamannya dibuka atau dijawab, hitungannya mulai lagi.
 */
export const UMUR_SIMULASI_JAM = 24;

/**
 * Simulasi ini sudah lewat umurnya? `jejak` = semua cap waktu yang menandai ia
 * dipakai (dibuat, dibuka, mulai, jawaban, detak halaman, kirim); yang kosong
 * diabaikan. Tanpa satu jejak pun → tidak dihapus: tidak ada dasar untuk
 * menyimpulkan ia ditinggalkan.
 */
export function simulasiKedaluwarsa(jejak: (Date | null | undefined)[], sekarang: Date): boolean {
  const ada = jejak.filter((d): d is Date => d instanceof Date).map((d) => d.getTime());
  if (ada.length === 0) return false;
  return sekarang.getTime() - Math.max(...ada) > UMUR_SIMULASI_JAM * 3600 * 1000;
}

/**
 * Kode yang boleh dipilih untuk mode ini — `null` kalau boleh, atau kalimat
 * penolakannya.
 *
 * Diperiksa di layar DAN di server, karena di sini salah pilih tidak gagal di
 * mana pun — ia cuma menampilkan hal yang keliru:
 *
 *   - `SAMA_PERSIS` + bank soal CONTOH → HRD meninjau soal yang tidak akan
 *     pernah dilihat kandidat, padahal gunanya mode ini justru sebaliknya.
 *   - `REKAM_VIDEO` + CFIT asli → bank soal sungguhan ikut terekam di video
 *     instruksi yang ditonton semua kandidat.
 */
export function periksaKodeSimulasi(mode: ModeSimulasi, kode: string[]): string | null {
  if (mode === 'SAMA_PERSIS') {
    const contoh = kode.filter((k) => KODE_CONTOH.includes(k));
    if (contoh.length > 0) {
      return (
        'Mode "sama persis" memakai soal yang dikerjakan kandidat, bukan soal contoh. ' +
        'Pilih tes aslinya, atau pakai mode rekam video.'
      );
    }
    return null;
  }
  const asli = kode.filter((k) => GANTI_DI_SIMULASI[k]);
  if (asli.length > 0) {
    return (
      'Mode rekam video tidak boleh memakai soal CFIT yang asli — bank soalnya akan ikut ' +
      'terekam. Pilih soal contohnya, atau pakai mode "sama persis".'
    );
  }
  return null;
}

const BATAS_SOAL: Readonly<Record<string, number>> = {
  DISC: 5,
  PAPI: 5,
  BELBIN: 5,
  KRAEPELIN_KOTAK: 20,
};

/** Kode bank soal contoh CFIT — TIDAK punya kunci jawaban. */
export const KODE_CFIT_CONTOH = 'CFIT_CONTOH';

/**
 * Seluruh kode yang isinya soal CONTOH, bukan soal sungguhan.
 *
 * Dipakai importer tes aslinya untuk MENGHINDARI baris ini saat mencari
 * definisinya. `import:cfit` mencari lewat metode scoring (`CFIT_IQ`), dan bank
 * soal contoh memakai metode yang sama — tanpa pengecualian ini, satu kali
 * import bisa menimpa bank soal contoh dengan 50 soal sungguhan beserta
 * kuncinya, atau sebaliknya. Yang kedua itu yang berbahaya: kandidat
 * mengerjakan soal contoh, dan tidak ada error yang muncul.
 */
export const KODE_CONTOH: string[] = [KODE_CFIT_CONTOH];

/**
 * Tes yang di simulasi DIGANTI bank soal contohnya, bukan dipotong.
 *
 * CFIT satu-satunya, dan sebabnya bukan panjangnya melainkan isinya: soal CFIT
 * yang sungguhan adalah bank soal yang tidak boleh terlihat di luar pengerjaan
 * kandidat, sementara gunanya simulasi ini justru **merekam video instruksi**
 * yang akan ditonton semua kandidat. Merekam layar berisi soal aslinya sama
 * dengan menerbitkan bank soalnya, dan IQ CFIT satu-satunya angka di aplikasi
 * ini yang memang dibuat untuk dibandingkan antar orang.
 */
export const GANTI_DI_SIMULASI: Readonly<Record<string, string>> = {
  CFIT: KODE_CFIT_CONTOH,
};

/**
 * Berapa soal yang ditampilkan di simulasi untuk kode ini, atau `null` kalau
 * tidak dipotong sama sekali.
 *
 * CFIT tidak ada di `BATAS_SOAL` dengan sengaja: ia DIGANTI, bukan dipotong,
 * dan bank soal contohnya sendiri juga tidak boleh dipotong — tiap bagian cuma
 * punya beberapa contoh, dan memotongnya bisa menghabiskan seluruh contoh
 * bagian tiga dan empat.
 */
export function batasSoalSimulasi(kode: string): number | null {
  return BATAS_SOAL[kode] ?? null;
}

/**
 * Daftar soal yang benar-benar ditampilkan.
 *
 * Mengembalikan daftar yang SAMA (bukan salinan) kalau tidak ada yang dipotong,
 * supaya jalur kandidat tidak membayar apa pun untuk fitur yang bukan miliknya.
 */
export function batasiSoalSimulasi<T>(rekamVideo: boolean, kode: string, soal: T[]): T[] {
  if (!rekamVideo) return soal;
  const batas = batasSoalSimulasi(kode);
  if (batas === null) return soal;
  return soal.slice(0, batas);
}

/** Kode ini dipotong di simulasi? Dipakai layar untuk mengatakannya lebih dulu. */
export function dipotongDiSimulasi(kode: string): boolean {
  return batasSoalSimulasi(kode) !== null;
}

/**
 * Kode yang benar-benar dipakai saat HRD memilih `kode` di halaman simulasi.
 *
 * `CFIT` -> `CFIT_CONTOH`; sisanya apa adanya.
 */
export function kodeUntukSimulasi(kode: string): string {
  return GANTI_DI_SIMULASI[kode] ?? kode;
}
