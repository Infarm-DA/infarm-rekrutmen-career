/**
 * Lima nada lencana (mockup Oktober 2026, bagian 8.2 keputusan alur & UI).
 *
 * Murni dan tanpa impor, supaya `labels.ts` dan komponen `Lencana` memakai
 * kelas yang sama — `labels.ts` modul lib yang tidak boleh menarik komponen.
 *
 * Arti tiap nada mengikuti mockup, dan itu yang dipakai saat memetakan status:
 *   hijau   sudah beres atau siap ditinjau ("Selesai · perlu ditinjau", "cocok")
 *   netral  menunggu / sedang berjalan ("Belum dikirim", "Mengerjakan")
 *   amber   perlu perhatian ("belum dipetakan", "terkirim · belum dibuka")
 *   merah   bermasalah / mati ("Kedaluwarsa · belum mulai")
 *   cokelat Cadangan — sejak 23 November 2026 ORANYE (amber-300, lebih pekat dari
 *           lencana "amber" perhatian); satu hal, satu warna, di lencana dan tombolnya. Nama kuncinya tetap
 *   biru    menunggu KEPUTUSAN HRD ("Perlu keputusan", tab Interview)
 *   bata    tidak hadir interview
 *
 * Status selalu ditulis dengan kata; warnanya cuma penguat.
 */
export const KELAS_LENCANA = {
  hijau: 'bg-brand-100 text-brand-800',
  netral: 'bg-zinc-100 text-zinc-600',
  amber: 'bg-amber-100 text-amber-800',
  merah: 'bg-rose-100 text-rose-700',
  cokelat: 'bg-amber-300 text-amber-950',
  // Mockup tab Interview (9j, keputusan pemilik 5 November 2026): "Perlu
  // keputusan" biru (satu-satunya biru — lihat warna.ts) dan "Tidak hadir" bata.
  biru: 'bg-biru-100 text-biru-800',
  bata: 'bg-bata-100 text-bata-800',
  // "Terjadwal" tab Interview (hijau daun mockup) dan keterangan "Formulir diisi"
  // yang BERGARIS — di mockup keduanya satu warna; di sini dibedakan bentuknya.
  daun: 'bg-daun-100 text-daun-800',
  hijauGaris: 'bg-white text-brand-800 ring-1 ring-inset ring-brand-300',
} as const;

export type NadaLencana = keyof typeof KELAS_LENCANA;
