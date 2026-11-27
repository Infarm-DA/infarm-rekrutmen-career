/**
 * Skala huruf jendela HRD — LIMA tingkat (mockup S-05, 27 November 2026).
 *
 * Satu tempat, bukan angka per komponen: tiap tingkat beda UKURAN dan KETEBALAN,
 * bukan hanya warna, dan judul bagian selalu lebih besar daripada isinya. Huruf
 * kapital kecil hanya untuk penanda kecil (bulan di riwayat, "LINK TES", baris atas
 * kartu status) — tidak pernah sebagai judul bagian.
 *
 * Dipakai Detail kandidat, jendela Link tes, dan kepala Hasil kandidat. Jendela lain
 * tetap memakai pola jendela kerja (Geist 20/600) sampai pemilik memutuskan.
 * Warnanya token (`zinc`, `brand`, `soil`) — tanpa hex mentah.
 */
export const HURUF = {
  /** 1 · Nama / judul jendela — Montserrat 22/700. */
  judulJendela: 'm-0 font-judul text-[22px] font-bold leading-[1.25] text-zinc-900',
  /** 2 · Judul bagian — Montserrat 16/700, hitam. */
  judulBagian: 'm-0 font-judul text-[16px] font-bold leading-snug text-zinc-900',
  /** 3 · Judul baris / status — Geist 15/600. */
  judulBaris: 'm-0 text-[15px] font-semibold leading-snug text-zinc-900',
  /** 3 · versi 16px — judul di kartu status. */
  judulStatus: 'm-0 text-[16px] font-semibold leading-snug',
  /** 4 · Isi / nilai — Geist 14/500. */
  isi: 'm-0 text-[14px] font-medium text-zinc-900',
  /** 5 · Keterangan / tanggal — Geist 12,5/400 abu. */
  keterangan: 'm-0 text-[12.5px] font-normal text-zinc-500',
  /** 5 · Label isian (di atas nilai) — Geist 12/400 abu. */
  label: 'm-0 text-[12px] font-normal text-zinc-500',
  /** Penanda kecil berhuruf kapital (12/600, jarak .04em). Warnanya dari pemakai. */
  penanda: 'm-0 text-[12px] font-semibold uppercase tracking-[.04em]',
  /** Jumlah di samping judul bagian ("4 tersedia"). */
  jumlah: 'text-[13px] font-normal text-zinc-500',
} as const;

/** Pemisah antarbagian: jarak 24–28px + satu garis tipis (zinc-100). */
export const GARIS_BAGIAN = 'h-px bg-zinc-100';

/** Tombol sekunder kecil di baris (Lihat jawaban, Buka, Perpanjang). */
export const TOMBOL_BARIS =
  'inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-[9px] border border-zinc-300 bg-white px-[13px] py-[7px] text-[13px] font-semibold text-zinc-900 no-underline transition hover:bg-zinc-50 hover:text-zinc-900 disabled:cursor-not-allowed disabled:opacity-45';

/** Tombol utama di kartu status (Atur jadwal & kirim, Catat jawaban). */
export const TOMBOL_STATUS =
  'inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-[10px] border border-brand-600 bg-brand-600 px-4 py-2.5 text-[14px] font-semibold text-white no-underline transition hover:border-brand-700 hover:bg-brand-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-45';

/** Tombol sekunder di kartu status (Batalkan cadangan). */
export const TOMBOL_STATUS_SEKUNDER =
  'inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-[10px] border border-zinc-300 bg-white px-4 py-2.5 text-[14px] font-semibold text-zinc-900 no-underline transition hover:bg-zinc-50 hover:text-zinc-900 disabled:cursor-not-allowed disabled:opacity-45';

/** Nada kartu status (S-05): kuning = perlu tindakan, hijau = berjalan/menunggu, merah muda = tidak lolos. */
export const KARTU_STATUS = {
  kuning: { latar: 'bg-amber-100', ikon: 'text-amber-800', penanda: 'text-amber-800', judul: 'text-amber-900', isi: 'text-amber-800' },
  hijau: { latar: 'bg-brand-100', ikon: 'text-brand-800', penanda: 'text-brand-800', judul: 'text-brand-900', isi: 'text-brand-800' },
  merah: { latar: 'bg-rose-50', ikon: 'text-rose-700', penanda: 'text-rose-700', judul: 'text-rose-800', isi: 'text-rose-700' },
  cokelat: { latar: 'bg-soil-100', ikon: 'text-soil-700', penanda: 'text-soil-700', judul: 'text-soil-700', isi: 'text-soil-700' },
  abu: { latar: 'bg-zinc-100', ikon: 'text-zinc-600', penanda: 'text-zinc-600', judul: 'text-zinc-900', isi: 'text-zinc-600' },
} as const;
export type NadaKartuStatus = keyof typeof KARTU_STATUS;
