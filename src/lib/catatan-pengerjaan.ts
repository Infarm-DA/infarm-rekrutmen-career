/**
 * Catatan pengerjaan (putaran 4, keputusan 2 Desember #2, mockup TinjauCatatan &
 * KandidatPrivasi). MURNI dan tanpa impor — dipakai pencatat di peramban, route kandidat,
 * dan Tinjau hasil HRD.
 *
 * KETERANGAN saja: tanpa skor kejanggalan, tanpa perbandingan dengan kandidat lain,
 * tidak mengubah skor, tidak menolak otomatis, TIDAK tampil di /u maupun ke kandidat.
 *
 * Penyimpanan = pola perangkat ganda (`catatan_pengaturan`, `olehId` kosong), TANPA
 * migrasi: kejadiannya jarang dan kecil, sudah ada penulis/pembaca per sasaran, dan
 * tabel baru hanya menambah satu migrasi lagi ke rilis gabungan.
 *   sasaran `attempt:<id>` (psikotes) · `tes-teknis:<id tautan>` (tes teknis)
 *   KELUAR_HALAMAN { ms }  satu baris per kejadian (halaman tersembunyi lalu kembali)
 *   TEMPEL_TEKS    { soal } sekali per soal — tes teknis saja
 *   MULAI_TES_TEKNIS {}    sekali, saat halaman tes teknis pertama dibuka (dasar "lama")
 */

/** Kejadian di bawah 1 detik tidak dicatat (notifikasi sekilas, bukan pindah tab). */
export const MS_MINIMAL_KELUAR = 1000;
/** Jaring pengaman per sasaran — peramban yang mengirim berulang tidak memenuhi tabel. */
export const BATAS_KELUAR = 200;
export const BATAS_TEMPEL = 100;
/** Satu kejadian paling lama dihitung 6 jam (tab yang ditinggal semalaman). */
export const MS_MAKS_KELUAR = 6 * 3600_000;

export const KALIMAT_PRIVASI = 'Kami mencatat data teknis selama pengerjaan tes untuk menjaga keabsahan hasil.';

/** Badan kiriman pencatat — dibaca route kandidat. */
export type KirimanCatat = { jenis: 'KELUAR'; ms: number } | { jenis: 'TEMPEL'; soal: number } | { jenis: 'MULAI' };

export function bacaKirimanCatat(x: unknown): KirimanCatat | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (o.jenis === 'KELUAR') {
    const ms = Math.round(Number(o.ms));
    return Number.isFinite(ms) && ms >= MS_MINIMAL_KELUAR ? { jenis: 'KELUAR', ms: Math.min(ms, MS_MAKS_KELUAR) } : null;
  }
  if (o.jenis === 'TEMPEL') {
    const soal = Number(o.soal);
    return Number.isInteger(soal) && soal > 0 && soal < 10_000 ? { jenis: 'TEMPEL', soal } : null;
  }
  if (o.jenis === 'MULAI') return { jenis: 'MULAI' };
  return null;
}

/** "40 dtk", "1 mnt 40 dtk", "21 mnt", "1 jam 5 mnt". */
export function tulisLama(ms: number, denganDetik = true): string {
  const detik = Math.max(0, Math.round(ms / 1000));
  const jam = Math.floor(detik / 3600);
  const mnt = Math.floor((detik % 3600) / 60);
  const dtk = detik % 60;
  if (jam > 0) return `${jam} jam${mnt ? ` ${mnt} mnt` : ''}`;
  if (mnt === 0) return `${dtk} dtk`;
  return denganDetik && dtk ? `${mnt} mnt ${dtk} dtk` : `${mnt} mnt`;
}

/** "soal 3 dan 5", "soal 1, 2, dan 4". */
function daftarSoal(soal: readonly number[]): string {
  const u = [...new Set(soal)].sort((a, b) => a - b);
  if (u.length <= 1) return `soal ${u[0] ?? ''}`.trim();
  if (u.length === 2) return `soal ${u[0]} dan ${u[1]}`;
  return `soal ${u.slice(0, -1).join(', ')}, dan ${u[u.length - 1]}`;
}

/**
 * Satu baris "Catatan pengerjaan:" (tanpa awalannya) — persis mockup TinjauCatatan:
 * "lama 21 mnt dari 26 mnt · keluar halaman 3× (total 1 mnt 40 dtk) · dikerjakan dari 1 perangkat"
 * "lama 38 mnt · keluar halaman 6× (total 9 mnt 12 dtk) · tempel teks 2× (soal 3 dan 5) · dikerjakan dari 2 perangkat"
 * "lama 9 mnt dari 10 mnt · tidak keluar halaman · dikerjakan dari 1 perangkat"
 * `lamaMs` null = belum bisa dihitung (belum mulai / belum selesai) — bagiannya dilewati.
 * `tempel` null = bukan tes teknis (tidak pernah disebut).
 */
export function kalimatCatatanPengerjaan(a: {
  lamaMs: number | null;
  batasMs: number | null;
  keluar: readonly number[];
  tempel: readonly number[] | null;
  /** null = tidak dilacak (tes teknis belum punya pelacak perangkat) — bagiannya dilewati. */
  perangkat: number | null;
}): string {
  const bagian: string[] = [];
  if (a.lamaMs !== null) bagian.push(`lama ${tulisLama(a.lamaMs, false)}${a.batasMs ? ` dari ${tulisLama(a.batasMs, false)}` : ''}`);
  if (a.keluar.length === 0) bagian.push('tidak keluar halaman');
  else bagian.push(`keluar halaman ${a.keluar.length}× (total ${tulisLama(a.keluar.reduce((x, y) => x + y, 0))})`);
  if (a.tempel && a.tempel.length > 0) bagian.push(`tempel teks ${new Set(a.tempel).size}× (${daftarSoal(a.tempel)})`);
  if (a.perangkat !== null) bagian.push(`dikerjakan dari ${Math.max(1, a.perangkat)} perangkat`);
  return bagian.join(' · ');
}

export const AWALAN_CATATAN = 'Catatan pengerjaan:';

export function msDariCatatan(sesudah: unknown): number | null {
  const n = Number((sesudah as { ms?: unknown } | null)?.ms);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function soalDariCatatan(sesudah: unknown): number | null {
  const n = Number((sesudah as { soal?: unknown } | null)?.soal);
  return Number.isInteger(n) && n > 0 ? n : null;
}
