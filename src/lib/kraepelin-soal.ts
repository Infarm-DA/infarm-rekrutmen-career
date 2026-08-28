/**
 * Penyusun kotak soal Kraepelin bentuk KOTAK — MURNI dan deterministik.
 *
 * Ada karena sejak 28 Agustus 2026 **tiap kandidat mendapat kotak angkanya
 * sendiri**. Sebelumnya seluruh kandidat mengerjakan 130 kotak yang sama persis
 * dari bank soal bersama; kotak yang sama untuk semua orang berarti jawabannya
 * bisa dihafal dan diedarkan, dan tidak ada satu pun tanda saat itu terjadi.
 *
 * **Yang disimpan cuma BENIH-nya**, satu angka per attempt
 * (`TestAttempt.soalSeed`) — bukan 130 baris soal per kandidat. Kotaknya
 * disusun ulang dari benih itu setiap kali dibutuhkan, dan karena penyusunnya
 * deterministik, hasilnya selalu sama persis: layar kandidat dan engine
 * penilaian membaca kotak yang identik tanpa pernah saling berkirim data.
 *
 * Menyimpan 130 baris per kandidat akan mengotori bank soal — `TestItem`
 * menempel pada `TestDefinition`, bukan pada attempt — dan membuat "bank soal
 * berversi" kehilangan artinya.
 *
 * **Modul ini tidak menyentuh database dan tidak menyentuh env**, jadi
 * `verify:kraepelin-grid` bisa mengujinya. Ia juga dipakai
 * `scripts/buat-soal-kraepelin-grid.ts` — satu penyusun, bukan dua: dua
 * penyusun untuk bentuk soal yang sama pasti menyimpang, dan yang menyimpang
 * tidak memunculkan error, hanya kunci jawaban yang berbeda dari kotaknya.
 */

/** Satu kotak soal, bentuknya sama persis dengan isi `TestItem.payload`. */
export type KotakSoal = {
  /** Angka per baris, mis. `[[4,9,7,7,3],[7,3,4,8,2],…]`. */
  kotak: number[][];
  /** Tanda tiap sel: `"B"` garis bawah, `"A"` garis atas, `"."` polos. */
  tanda: string[][];
};

export const BARIS_KOTAK = 5;
export const KOLOM_KOTAK = 5;

/**
 * Angka yang dijumlahkan. Aturannya TEPAT dua, tidak kurang tidak lebih —
 * engine menolak kotak yang melanggarnya sebagai cacat data, bukan sebagai
 * jawaban yang salah.
 */
export const GARIS_BAWAH = 2;

/** Pengecoh. Justru inilah yang membuat soal ini menguji ketelitian membaca. */
export const GARIS_ATAS = 4;

/**
 * xorshift32 — pendek, tanpa dependensi, dan hasilnya sama di mesin mana pun.
 *
 * "Sama di mesin mana pun" itu syarat, bukan kebetulan: kotak yang disusun di
 * server saat kandidat mengerjakan harus identik dengan kotak yang disusun
 * berbulan-bulan kemudian saat hasilnya dihitung ulang. `Math.random()` tidak
 * bisa dipakai di sini sama sekali.
 */
function acak(benih: number) {
  let s = benih >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 0x1_0000_0000;
  };
}

/**
 * Menyusun `jumlah` kotak dari satu benih.
 *
 * Benih yang sama SELALU menghasilkan kotak yang sama, dalam urutan yang sama.
 * Itulah yang membuat benihnya cukup disimpan sendirian.
 */
export function soalKraepelinGrid(benih: number, jumlah: number): KotakSoal[] {
  const rnd = acak(benih);
  const hasil: KotakSoal[] = [];

  for (let n = 0; n < jumlah; n++) {
    const kotak: number[][] = [];
    for (let b = 0; b < BARIS_KOTAK; b++) {
      // 1..9, bukan 0..9: nol di lembar aslinya tidak pernah muncul, dan dua nol
      // bergaris bawah menghasilkan soal yang jawabannya selalu 0.
      kotak.push(Array.from({ length: KOLOM_KOTAK }, () => 1 + Math.floor(rnd() * 9)));
    }

    // Posisi tanda diacak tanpa pengulangan supaya tidak ada sel yang mendapat
    // dua tanda sekaligus — sel seperti itu tidak punya arti yang jelas.
    const semuaSel = Array.from({ length: BARIS_KOTAK * KOLOM_KOTAK }, (_, i) => i);
    for (let i = semuaSel.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [semuaSel[i], semuaSel[j]] = [semuaSel[j], semuaSel[i]];
    }

    const tanda: string[][] = Array.from({ length: BARIS_KOTAK }, () =>
      Array(KOLOM_KOTAK).fill('.'),
    );
    semuaSel.slice(0, GARIS_BAWAH).forEach((sel) => {
      tanda[Math.floor(sel / KOLOM_KOTAK)][sel % KOLOM_KOTAK] = 'B';
    });
    semuaSel.slice(GARIS_BAWAH, GARIS_BAWAH + GARIS_ATAS).forEach((sel) => {
      tanda[Math.floor(sel / KOLOM_KOTAK)][sel % KOLOM_KOTAK] = 'A';
    });

    hasil.push({ kotak, tanda });
  }

  return hasil;
}

/**
 * Benih baru untuk satu attempt.
 *
 * Sengaja `Math.random()` di SINI, dan hanya di sini: yang perlu tidak
 * ditebak adalah benihnya, sedangkan penyusun kotaknya justru wajib
 * deterministik. Rentangnya 1..2^31-1 supaya muat di kolom `Int` Postgres dan
 * tidak pernah nol (xorshift dengan benih nol berhenti bergerak).
 */
export function benihBaru(): number {
  return 1 + Math.floor(Math.random() * 2_147_483_646);
}

/**
 * Mengganti `payload` tiap item dengan kotak yang disusun dari benih attempt.
 *
 * Dipakai DUA tempat, dan keduanya wajib memakai fungsi yang sama: halaman yang
 * menampilkan soal ke kandidat, dan `run.ts` yang menyiapkan masukan engine
 * penilaian. Kalau salah satunya menyusun sendiri, kandidat mengerjakan kotak
 * yang berbeda dari yang dinilai — dan itu tidak memunculkan error, hanya skor
 * yang salah untuk semua orang.
 *
 * **Benih `null` berarti pakai payload apa adanya.** Itu jalur attempt lama
 * yang dikerjakan sebelum pengacakan ada; hasilnya harus tetap bisa dihitung
 * ulang persis seperti saat pertama dinilai.
 *
 * Item yang jumlahnya melebihi kotak yang disusun dibiarkan memakai payload
 * aslinya. Itu tidak seharusnya terjadi — jumlahnya diambil dari panjang daftar
 * itu sendiri — tapi diam-diam mengosongkan payload akan membuat engine
 * menganggapnya soal rusak tanpa ada yang bisa menerangkan kenapa.
 */
export function terapkanSoalAcak<T extends { payload?: unknown }>(
  items: T[],
  benih: number | null,
): T[] {
  if (benih === null) return items;
  const kotak = soalKraepelinGrid(benih, items.length);
  return items.map((item, i) => (kotak[i] ? { ...item, payload: kotak[i] } : item));
}
