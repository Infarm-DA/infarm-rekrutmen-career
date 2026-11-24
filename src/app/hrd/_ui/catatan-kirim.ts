/**
 * Catatan pengiriman berurutan yang SEDANG berjalan (H7b, 21 Oktober 2026 —
 * temuan S5), disimpan di `localStorage` peramban ini.
 *
 * Gunanya satu: kalau perulangannya terputus tanpa sengaja — tab ditutup,
 * peramban mati, koneksi putus — layar berikutnya bisa menyebut SIAPA yang
 * sudah dan belum dikirimi, alih-alih diam. Isinya cuma id & nama kandidat,
 * jenis kiriman, dan jam mulainya; tidak ada tautan, tidak ada isi pesan.
 *
 * Catatan ini BUKAN sumber kebenaran: yang menentukan sudah-tidaknya seseorang
 * diproses adalah server (`STATUS_KIRIM`), karena permintaan terakhir bisa
 * sampai ke server walau jawabannya tidak pernah kembali. Per peramban sudah
 * cukup — yang mengirim dan yang perlu diberi tahu orang yang sama.
 *
 * Setiap akses dibungkus try/catch: penyimpanan peramban bisa ditolak (mode
 * privat, kebijakan perangkat), dan itu tidak boleh menggagalkan pengirimannya.
 */

export type JenisCatatanKirim = 'PRESCREENING' | 'PSIKOTES' | 'PRESCREENING_WA' | 'PENOLAKAN' | 'UJIAN';

export type CatatanKirim = {
  jenis: JenisCatatanKirim;
  /** Tulisan untuk layar — "link psikotes lewat email", "kabar tidak lolos". */
  sebutan: string;
  mulai: string;
  kandidat: { id: string; nama: string }[];
  /** Id yang sudah dicoba (berhasil maupun gagal) menurut peramban ini. */
  selesai: string[];
};

const KUNCI = 'infarm.hrd.kirimBerjalan';

export function tulisCatatanKirim(c: Omit<CatatanKirim, 'selesai' | 'mulai'>): void {
  try {
    const isi: CatatanKirim = { ...c, mulai: new Date().toISOString(), selesai: [] };
    window.localStorage.setItem(KUNCI, JSON.stringify(isi));
  } catch {
    // Tanpa catatan, pengiriman tetap berjalan — hanya layar berikutnya yang
    // tidak bisa menyebut siapa yang tertinggal kalau terputus.
  }
}

export function tandaiCatatanKirim(id: string): void {
  try {
    const c = bacaCatatanKirim();
    if (!c) return;
    if (!c.selesai.includes(id)) c.selesai.push(id);
    window.localStorage.setItem(KUNCI, JSON.stringify(c));
  } catch {
    /* lihat tulisCatatanKirim() */
  }
}

export function hapusCatatanKirim(): void {
  try {
    window.localStorage.removeItem(KUNCI);
  } catch {
    /* lihat tulisCatatanKirim() */
  }
}

export function bacaCatatanKirim(): CatatanKirim | null {
  try {
    const mentah = window.localStorage.getItem(KUNCI);
    if (!mentah) return null;
    const c = JSON.parse(mentah) as CatatanKirim;
    if (!c || !Array.isArray(c.kandidat) || typeof c.mulai !== 'string') return null;
    return { ...c, selesai: Array.isArray(c.selesai) ? c.selesai : [] };
  } catch {
    return null;
  }
}
