/**
 * Salinan antrean jawaban Kraepelin kotak di localStorage — K8a (13 November
 * 2026).
 *
 * Antrean kirim (`antreanUrut`) hanya hidup di memori halaman. Kandidat yang
 * menjawab lebih cepat daripada server menyimpan (sinyal lemah) menumpuk
 * antrean, dan begitu halamannya dimuat ulang atau ditutup sistem, seluruh
 * antrean itu lenyap: tes melanjutkan dari jawaban terakhir yang sampai ke
 * server, dan puluhan jawaban hilang tanpa satu pun tanda (uji kendala K8:
 * 65 dari 130 tersimpan).
 *
 * Di sini setiap jawaban disalin SEBELUM masuk antrean dan dihapus setelah
 * server memutuskannya. Saat halaman dibuka lagi, yang tersisa dikirim lebih
 * dulu.
 *
 * Setiap baca/tulis dibungkus try/catch: penyimpanan bisa ditolak (mode
 * penyamaran, kuota penuh, WebView yang mematikannya). Kalau gagal, semua
 * fungsi di sini diam — perilakunya kembali seperti sebelum perbaikan ini,
 * tidak pernah membuat tes error.
 */

export type JawabanTersimpan = {
  /** Nomor soal. Unik per attempt, jadi cukup jadi kunci. */
  n: number;
  jawaban: { angka: number } | { pindah: true };
  dipakaiMs: number;
};

type Isi = {
  /** Jam (epoch ms, jam perangkat) setelah batas luar attempt lewat — dipakai membersihkan sisa. */
  batas: number;
  daftar: JawabanTersimpan[];
};

const AWALAN = 'kraepelin-antrean:';

function kunci(attemptId: string) {
  return AWALAN + attemptId;
}

function baca(attemptId: string): Isi | null {
  try {
    const mentah = window.localStorage.getItem(kunci(attemptId));
    if (!mentah) return null;
    const isi = JSON.parse(mentah) as Isi;
    if (!isi || !Array.isArray(isi.daftar)) return null;
    return isi;
  } catch {
    return null;
  }
}

function tulis(attemptId: string, isi: Isi) {
  try {
    if (isi.daftar.length === 0) window.localStorage.removeItem(kunci(attemptId));
    else window.localStorage.setItem(kunci(attemptId), JSON.stringify(isi));
  } catch {
    // Penyimpanan ditolak: antrean tetap berjalan di memori seperti dulu.
  }
}

/** Jawaban yang masih menunggu dikirim, urut nomor soal. Kosong kalau tidak ada / tidak terbaca. */
export function bacaTersimpan(attemptId: string): JawabanTersimpan[] {
  const isi = baca(attemptId);
  if (!isi) return [];
  return isi.daftar
    .filter((j) => j && typeof j.n === 'number' && j.jawaban && typeof j.jawaban === 'object')
    .sort((a, b) => a.n - b.n);
}

export function tambahTersimpan(attemptId: string, jawaban: JawabanTersimpan, batas: number) {
  const isi = baca(attemptId) ?? { batas, daftar: [] };
  isi.batas = batas;
  isi.daftar = isi.daftar.filter((j) => j.n !== jawaban.n);
  isi.daftar.push(jawaban);
  tulis(attemptId, isi);
}

export function hapusTersimpan(attemptId: string, n: number) {
  const isi = baca(attemptId);
  if (!isi) return;
  isi.daftar = isi.daftar.filter((j) => j.n !== n);
  tulis(attemptId, isi);
}

export function kosongkanTersimpan(attemptId: string) {
  try {
    window.localStorage.removeItem(kunci(attemptId));
  } catch {
    // diam
  }
}

/**
 * Buang simpanan attempt mana pun yang batas luarnya sudah lewat. Jawabannya
 * pasti ditolak server, dan attempt yang sudah ditutup tidak pernah membuka
 * halaman tesnya lagi — tanpa ini, sisanya tinggal di perangkat selamanya.
 */
export function bersihkanKedaluwarsa(sekarang = Date.now()) {
  try {
    const ls = window.localStorage;
    const buang: string[] = [];
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i);
      if (!k || !k.startsWith(AWALAN)) continue;
      try {
        const isi = JSON.parse(ls.getItem(k) ?? 'null') as Isi | null;
        if (!isi || typeof isi.batas !== 'number' || isi.batas < sekarang) buang.push(k);
      } catch {
        buang.push(k);
      }
    }
    for (const k of buang) ls.removeItem(k);
  } catch {
    // diam
  }
}
