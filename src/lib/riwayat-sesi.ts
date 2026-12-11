/**
 * Riwayat tindakan per sesi di Detail kandidat (9i butir 10, 31 Oktober 2026) —
 * siapa membuka link, memperpanjang, mengganti, memutuskan, kapan. Dibaca semua HRD.
 *
 * Sumbernya DUA catatan yang sudah ada, tidak ada tabel baru: `review_logs` sesi
 * (dan hasil tesnya) serta `catatan_pengaturan` jenis PERPANJANG_LINK (tautan
 * prescreening & tes teknis tidak punya sesi tempat review_logs menempel).
 *
 * MURNI — diuji `cek:sesi`.
 */

export type SumberRiwayat = 'TINDAKAN' | 'PERPANJANG';

export type ButirRiwayat = {
  pada: string;
  oleh: string;
  teks: string;
  sumber: SumberRiwayat;
};

const LABEL_AKSI: Record<string, string> = {
  CONFIRMED_CORRECT: 'Menandai hasil sudah benar.',
  FLAGGED_FOR_PSYCHOLOGIST: 'Menandai hasil untuk ditinjau psikolog.',
  UNFLAGGED: 'Melepas tanda tinjau psikolog.',
  RECALCULATED: 'Menghitung ulang hasil.',
};

function waktuWib(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })} WIB`;
}

/** Teks satu baris review_logs: catatannya apa adanya; tanpa catatan, label aksinya. */
export function teksLog(action: string, note: string | null): string {
  const n = note?.trim();
  if (n) return n;
  return LABEL_AKSI[action] ?? 'Tindakan tanpa catatan.';
}

/** Teks satu catatan PERPANJANG_LINK dari isi `sebelum`/`sesudah`-nya. */
export function teksPerpanjang(sasaran: string, sebelum: unknown, sesudah: unknown): string {
  const ambil = (o: unknown, k: string) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined);
  const jenis = sasaran.startsWith('tautan:') ? 'tautan' : 'link psikotes';
  const lama = ambil(sebelum, 'tenggat');
  const baru = ambil(sesudah, 'tenggat');
  const alasan = ambil(sesudah, 'alasan');
  let t = `Memperpanjang ${jenis}`;
  if (typeof lama === 'string') t += ` dari ${waktuWib(lama)}`;
  if (typeof baru === 'string') t += ` sampai ${waktuWib(baru)}`;
  t += '.';
  if (ambil(sesudah, 'linkDitampilkan') === true) t += ' Link ditampilkan di layar.';
  if (typeof alasan === 'string' && alasan.trim()) t += ` Alasan: ${alasan.trim()}`;
  return t;
}

/** Gabungan kedua sumber, TERBARU dulu. */
export function susunRiwayatSesi(d: {
  log: { pada: string; oleh: string; action: string; note: string | null }[];
  perpanjang: { pada: string; oleh: string; sasaran: string; sebelum: unknown; sesudah: unknown }[];
}): ButirRiwayat[] {
  const semua: ButirRiwayat[] = [
    ...d.log.map((l) => ({ pada: l.pada, oleh: l.oleh, teks: teksLog(l.action, l.note), sumber: 'TINDAKAN' as const })),
    ...d.perpanjang.map((p) => ({
      pada: p.pada,
      oleh: p.oleh,
      teks: teksPerpanjang(p.sasaran, p.sebelum, p.sesudah),
      sumber: 'PERPANJANG' as const,
    })),
  ];
  return semua.sort((a, b) => b.pada.localeCompare(a.pada));
}

/**
 * Kejadian link yang IKUT di garis waktu Detail kandidat (review HRD, 10 Desember
 * 2026): perpanjang link dan kirim ulang undangan. Keduanya tidak menggeser tab,
 * jadi tidak pernah masuk `riwayat_tahap` — dan tanpa ini, HRD yang membaca garis
 * waktu mengira kandidatnya tidak pernah dikabari ulang. Sumbernya catatan yang
 * sudah ada (PERPANJANG_LINK, review_logs sesi), bukan tabel baru; kalimatnya
 * pendek karena garis waktu menulis "oleh …" di baris sendiri.
 *
 * Hanya catatan kirim ulang yang DIKENALI dari awalan yang ditulis route sesi;
 * catatan lain di review_logs tetap hanya di "Riwayat link".
 */
export const AWALAN_KIRIM_ULANG = 'Mengirim ulang undangan tes ke ';
export const AWALAN_GAGAL_KIRIM_ULANG = 'Gagal mengirim ulang undangan tes ke ';

export function teksKejadianLink(
  d:
    | { jenis: 'PERPANJANG'; sasaran: string; sesudah: unknown }
    | { jenis: 'LOG'; note: string | null },
): string | null {
  if (d.jenis === 'PERPANJANG') {
    const baru = d.sesudah && typeof d.sesudah === 'object' ? (d.sesudah as Record<string, unknown>).tenggat : undefined;
    const apa = d.sasaran.startsWith('tautan:') ? 'Tautan' : 'Link psikotes';
    return typeof baru === 'string' ? `${apa} diperpanjang sampai ${waktuWib(baru)}` : `${apa} diperpanjang`;
  }
  const n = d.note?.trim() ?? '';
  if (n.startsWith(AWALAN_KIRIM_ULANG)) return 'Undangan psikotes dikirim ulang · Email';
  if (n.startsWith(AWALAN_GAGAL_KIRIM_ULANG)) return 'Undangan psikotes gagal dikirim ulang · Email';
  return null;
}
