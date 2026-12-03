import data from '../../prisma/data/kalender-kerja.json';

/**
 * Pengaturan → Jam kerja · Batas waktu · Batas "diam" (3 Desember 2026, mockup
 * `kajian-pengaturan-2026-12-02/mockup-jam-kerja`). MURNI: nilai bawaan, rentang,
 * pemeriksa, dan kalimat ringkasan "sebelum → sesudah" — dipakai layar DAN route
 * (`/api/hrd/pengaturan`), diuji `npm run cek:durasi`.
 *
 * Tabel `pengaturan` menyimpan satu baris per KUNCI. Tidak ada baris, atau isinya
 * tidak lolos pemeriksa (database disunting tangan) → NILAI BAWAAN di sini, yang
 * sama persis dengan angka sebelum fitur ini. Halaman tidak pernah mati karena
 * pengaturan.
 *
 * Bawaan jam kerja & batas "diam" Kandidat DIBACA dari `kalender-kerja.json`, bukan
 * ditulis ulang: berkas itu tetap cadangan, dan dua salinan angka yang sama pasti
 * menyimpang suatu hari.
 */

export const KUNCI_PENGATURAN = ['JAM_KERJA', 'BATAS_WAKTU', 'BATAS_DIAM'] as const;
export type KunciPengaturan = (typeof KUNCI_PENGATURAN)[number];

/** Jam disimpan "HH:MM" (sama dengan berkas), ditulis "HH.MM" di layar. Hari 0 = Minggu … 6 = Sabtu. */
export type JamKerja = {
  hari: number[];
  mulai: string;
  selesai: string;
  /** null = tanpa potongan istirahat. */
  istirahat: { mulai: string; selesai: string } | null;
};

export type BatasWaktu = {
  /** Link tes (psikotes & tes teknis) — jendela Kirim link tes, Buat link baru, Ketik manual. */
  linkTes: number;
  /** Link prescreening & tes teknis lewat aplikasi (`/s/`). */
  linkAplikasi: number;
  /** Formulir data diri yang ikut undangan interview. */
  formulir: number;
  /** Tautan hasil untuk user (`/u/`, Kirim hasil ke user). */
  tautanUser: number;
  /** Lembar kandidat sesudah keluar proses — DIHITUNG saat tautan dibuka, jadi ikut berlaku untuk tautan yang sudah ada. */
  lembarSesudahKeluar: number;
};

export type BatasDiam = {
  inbox: number;
  prescreeningWa: number;
  psikotesBelumMulai: number;
  hasilMenungguKeputusan: number;
  /** Lencana "diam N hari kerja" di baris Progress rekrutmen (dulu 7 hari kalender). */
  progress: number;
};

export type NilaiPengaturan = { JAM_KERJA: JamKerja; BATAS_WAKTU: BatasWaktu; BATAS_DIAM: BatasDiam };

export const BAWAAN: NilaiPengaturan = {
  JAM_KERJA: {
    hari: [...data.jamKerja.hari],
    mulai: data.jamKerja.mulai,
    selesai: data.jamKerja.selesai,
    istirahat: data.jamKerja.potonganIstirahat && data.jamKerja.istirahat ? { mulai: data.jamKerja.istirahat.mulai, selesai: data.jamKerja.istirahat.selesai } : null,
  },
  BATAS_WAKTU: { linkTes: 7, linkAplikasi: 7, formulir: 14, tautanUser: 30, lembarSesudahKeluar: 3 },
  BATAS_DIAM: {
    inbox: data.batasDiam.inbox,
    prescreeningWa: data.batasDiam.prescreeningWa,
    psikotesBelumMulai: data.batasDiam.psikotesBelumMulai,
    hasilMenungguKeputusan: data.batasDiam.hasilMenungguKeputusan,
    progress: 5,
  },
};

export const RENTANG_WAKTU: Record<keyof BatasWaktu, { min: number; max: number }> = {
  linkTes: { min: 1, max: 90 },
  linkAplikasi: { min: 1, max: 90 },
  formulir: { min: 1, max: 90 },
  tautanUser: { min: 1, max: 90 },
  lembarSesudahKeluar: { min: 0, max: 30 },
};
export const RENTANG_DIAM = { min: 1, max: 30 };

export const URUTAN_WAKTU: (keyof BatasWaktu)[] = ['linkTes', 'linkAplikasi', 'formulir', 'tautanUser', 'lembarSesudahKeluar'];
export const URUTAN_DIAM: (keyof BatasDiam)[] = ['inbox', 'prescreeningWa', 'psikotesBelumMulai', 'hasilMenungguKeputusan', 'progress'];

/** Sebutan pendek untuk ringkasan & riwayat. */
export const SEBUTAN_WAKTU: Record<keyof BatasWaktu, string> = {
  linkTes: 'Link tes',
  linkAplikasi: 'Link prescreening & tes teknis',
  formulir: 'Formulir data diri',
  tautanUser: 'Tautan hasil untuk user',
  lembarSesudahKeluar: 'Lembar kandidat',
};
export const SEBUTAN_DIAM: Record<keyof BatasDiam, string> = {
  inbox: 'Inbox',
  prescreeningWa: 'Prescreening WA',
  psikotesBelumMulai: 'Psikotes belum dimulai',
  hasilMenungguKeputusan: 'Hasil menunggu keputusan',
  progress: 'Progress rekrutmen',
};

// ---------------------------------------------------------------- jam

/** "08.00" / "08:00" / "8.00" → menit sejak tengah malam; selain itu null. */
export function bacaJam(teks: string): number | null {
  const m = /^(\d{1,2})[.:](\d{2})$/.exec(teks.trim());
  if (!m) return null;
  const j = Number(m[1]);
  const n = Number(m[2]);
  if (j > 23 || n > 59) return null;
  return j * 60 + n;
}

/** Menit → "08.00" (tulisan layar). */
export function tulisJam(menit: number): string {
  return `${String(Math.floor(menit / 60)).padStart(2, '0')}.${String(menit % 60).padStart(2, '0')}`;
}

/** Menit → "08:00" (bentuk simpan). */
function simpanJam(menit: number): string {
  return `${String(Math.floor(menit / 60)).padStart(2, '0')}:${String(menit % 60).padStart(2, '0')}`;
}

/** "08:00" (simpan) → "08.00" (layar). */
export function jamLayar(simpan: string): string {
  const m = bacaJam(simpan);
  return m === null ? simpan : tulisJam(m);
}

const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
/** Urutan tombol di layar: Sen … Min. */
export const URUTAN_HARI = [1, 2, 3, 4, 5, 6, 0];
export const SINGKAT_HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

/** [1..5] → "Senin–Jumat"; tidak berurutan → "Senin, Rabu, Jumat". */
export function sebutanHari(hari: readonly number[]): string {
  const urut = URUTAN_HARI.filter((h) => hari.includes(h));
  if (urut.length === 0) return 'tanpa hari kerja';
  if (urut.length === 1) return NAMA_HARI[urut[0]];
  const idx = urut.map((h) => URUTAN_HARI.indexOf(h));
  const beruntun = idx.every((x, i) => i === 0 || x === idx[i - 1] + 1);
  return beruntun && urut.length > 2 ? `${NAMA_HARI[urut[0]]}–${NAMA_HARI[urut[urut.length - 1]]}` : urut.map((h) => NAMA_HARI[h]).join(', ');
}

/** Jam kerja per hari (desimal) — "1 hari kerja = N jam". */
export function jamPerHariDari(j: JamKerja): number {
  const m = bacaJam(j.mulai) ?? 0;
  const s = bacaJam(j.selesai) ?? 0;
  const r = j.istirahat ? (bacaJam(j.istirahat.selesai) ?? 0) - (bacaJam(j.istirahat.mulai) ?? 0) : 0;
  return (s - m - r) / 60;
}

/** 7 → "7", 7.5 → "7,5". */
export function tulisAngkaJam(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100).replace('.', ',');
}

/** 60 → "1 jam", 30 → "30 menit", 90 → "1 jam 30 menit". */
function tulisLama(menit: number): string {
  const j = Math.floor(menit / 60);
  const n = menit % 60;
  if (j && n) return `${j} jam ${n} menit`;
  return j ? `${j} jam` : `${n} menit`;
}

/** Isian layar (semua teks) — yang dikirim ke route juga bentuk ini. */
export type IsianJamKerja = { hari: number[]; mulai: string; selesai: string; istirahatMulai: string; istirahatSelesai: string };

export function isianDariJamKerja(j: JamKerja): IsianJamKerja {
  return {
    hari: [...j.hari],
    mulai: jamLayar(j.mulai),
    selesai: jamLayar(j.selesai),
    istirahatMulai: j.istirahat ? jamLayar(j.istirahat.mulai) : '',
    istirahatSelesai: j.istirahat ? jamLayar(j.istirahat.selesai) : '',
  };
}

export type GalatJamKerja = Partial<Record<'hari' | 'mulai' | 'selesai' | 'istirahat', string>>;

export const KALIMAT_JAM = {
  hariKosong: 'Pilih minimal satu hari kerja.',
  jamTakTerbaca: 'Tulis jam seperti 08.00.',
  selesaiSebelumMulai: 'Jam selesai harus sesudah jam mulai.',
  istirahatSeparuh: 'Isi kedua jam istirahat, atau kosongkan keduanya.',
  istirahatTerbalik: 'Istirahat selesai harus sesudah istirahat mulai.',
  istirahatDiLuar: (mulai: number, selesai: number) => `Istirahat harus di dalam jam kerja (${tulisJam(mulai)}–${tulisJam(selesai)}).`,
};

/**
 * Pemeriksa jam kerja — SATU untuk layar & route. Tiga jenis salah isi (mockup
 * JamKerjaUbah): tidak ada hari kerja, jam selesai ≤ jam mulai, istirahat di luar
 * jam kerja. Kalimatnya menempel di bawah kotaknya masing-masing.
 */
export function periksaJamKerja(x: IsianJamKerja): { ok: true; nilai: JamKerja } | { ok: false; galat: GalatJamKerja } {
  const galat: GalatJamKerja = {};
  const hari = [...new Set(x.hari)].filter((h) => Number.isInteger(h) && h >= 0 && h <= 6).sort((a, b) => a - b);
  if (hari.length === 0) galat.hari = KALIMAT_JAM.hariKosong;
  const m = bacaJam(x.mulai);
  const s = bacaJam(x.selesai);
  if (m === null) galat.mulai = KALIMAT_JAM.jamTakTerbaca;
  if (s === null) galat.selesai = KALIMAT_JAM.jamTakTerbaca;
  else if (m !== null && s <= m) galat.selesai = KALIMAT_JAM.selesaiSebelumMulai;

  let istirahat: JamKerja['istirahat'] = null;
  const im = x.istirahatMulai.trim();
  const is = x.istirahatSelesai.trim();
  if (im || is) {
    const a = bacaJam(im);
    const b = bacaJam(is);
    if (!im || !is) galat.istirahat = KALIMAT_JAM.istirahatSeparuh;
    else if (a === null || b === null) galat.istirahat = KALIMAT_JAM.jamTakTerbaca;
    else if (b <= a) galat.istirahat = KALIMAT_JAM.istirahatTerbalik;
    else if (m !== null && s !== null && s > m && (a < m || b > s)) galat.istirahat = KALIMAT_JAM.istirahatDiLuar(m, s);
    else istirahat = { mulai: simpanJam(a), selesai: simpanJam(b) };
  }
  if (Object.keys(galat).length > 0) return { ok: false, galat };
  return { ok: true, nilai: { hari, mulai: simpanJam(m as number), selesai: simpanJam(s as number), istirahat } };
}

// ---------------------------------------------------------------- angka

/** Teks isian → angka bulat di rentang; selain itu kalimat galat. */
export function periksaAngka(teks: string, r: { min: number; max: number }): { ok: true; nilai: number } | { ok: false; galat: string } {
  const t = teks.trim();
  if (!/^\d{1,3}$/.test(t)) return { ok: false, galat: `Isi angka bulat ${r.min}–${r.max}.` };
  const n = Number(t);
  if (n < r.min || n > r.max) return { ok: false, galat: `Harus ${r.min}–${r.max}.` };
  return { ok: true, nilai: n };
}

type HasilAngka<T> = { ok: true; nilai: T } | { ok: false; galat: Partial<Record<keyof T, string>> };

function periksaKumpulan<T extends object>(
  isian: Record<string, string>,
  urutan: (keyof T)[],
  rentang: (k: keyof T) => { min: number; max: number },
): HasilAngka<T> {
  const nilai = {} as Record<keyof T, number>;
  const galat: Partial<Record<keyof T, string>> = {};
  for (const k of urutan) {
    const p = periksaAngka(String(isian[k as string] ?? ''), rentang(k));
    if (p.ok) nilai[k] = p.nilai;
    else galat[k] = p.galat;
  }
  return Object.keys(galat).length ? { ok: false, galat } : { ok: true, nilai: nilai as unknown as T };
}

export function periksaBatasWaktu(isian: Record<string, string>): HasilAngka<BatasWaktu> {
  return periksaKumpulan<BatasWaktu>(isian, URUTAN_WAKTU, (k) => RENTANG_WAKTU[k]);
}

export function periksaBatasDiam(isian: Record<string, string>): HasilAngka<BatasDiam> {
  return periksaKumpulan<BatasDiam>(isian, URUTAN_DIAM, () => RENTANG_DIAM);
}

// ---------------------------------------------------------------- dari database

/**
 * Isi JSONB → nilai yang berlaku. Diperiksa ULANG dengan pemeriksa yang sama
 * (database bisa disunting tangan); yang tidak lolos → bawaan, beserta catatan di log.
 */
export function nilaiDariDb<K extends KunciPengaturan>(kunci: K, isi: unknown): NilaiPengaturan[K] {
  const o = (isi ?? {}) as Record<string, unknown>;
  if (kunci === 'JAM_KERJA') {
    const ist = o.istirahat as { mulai?: unknown; selesai?: unknown } | null | undefined;
    const p = periksaJamKerja({
      hari: Array.isArray(o.hari) ? (o.hari as unknown[]).filter((h): h is number => typeof h === 'number') : [],
      mulai: String(o.mulai ?? ''),
      selesai: String(o.selesai ?? ''),
      istirahatMulai: ist ? String(ist.mulai ?? '') : '',
      istirahatSelesai: ist ? String(ist.selesai ?? '') : '',
    });
    return (p.ok ? p.nilai : BAWAAN.JAM_KERJA) as NilaiPengaturan[K];
  }
  const teks = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? String(v) : '']));
  // Kunci yang belum ada di baris lama (mis. angka baru) → bawaannya, bukan menggagalkan semuanya.
  const bawaan = BAWAAN[kunci] as unknown as Record<string, number>;
  for (const k of Object.keys(bawaan)) if (!(k in teks) || teks[k] === '') teks[k] = String(bawaan[k]);
  const p = kunci === 'BATAS_WAKTU' ? periksaBatasWaktu(teks) : periksaBatasDiam(teks);
  return (p.ok ? p.nilai : BAWAAN[kunci]) as NilaiPengaturan[K];
}

// ---------------------------------------------------------------- ringkasan "sebelum → sesudah"

function rentangIstirahat(j: JamKerja): string {
  return j.istirahat ? `${jamLayar(j.istirahat.mulai)}–${jamLayar(j.istirahat.selesai)}` : 'tanpa istirahat';
}

/**
 * Ringkasan kuning di kaki kartu Jam kerja (mockup JamKerjaUbah):
 * **Jam selesai 17.00 → 16.00.** 1 hari kerja jadi 7 jam (sebelumnya 8).
 * Semua angka jam kerja dihitung ulang, termasuk periode lama di Laporan dan Excel.
 */
export function ringkasJamKerja(lama: JamKerja, baru: JamKerja): { tebal: string; baris1: string; baris2: string } | null {
  const ubah: string[] = [];
  if (sebutanHari(lama.hari) !== sebutanHari(baru.hari)) ubah.push(`Hari kerja ${sebutanHari(lama.hari)} → ${sebutanHari(baru.hari)}.`);
  if (jamLayar(lama.mulai) !== jamLayar(baru.mulai)) ubah.push(`Jam mulai ${jamLayar(lama.mulai)} → ${jamLayar(baru.mulai)}.`);
  if (jamLayar(lama.selesai) !== jamLayar(baru.selesai)) ubah.push(`Jam selesai ${jamLayar(lama.selesai)} → ${jamLayar(baru.selesai)}.`);
  if (rentangIstirahat(lama) !== rentangIstirahat(baru)) ubah.push(`Istirahat ${rentangIstirahat(lama)} → ${rentangIstirahat(baru)}.`);
  if (ubah.length === 0) return null;
  const a = jamPerHariDari(lama);
  const b = jamPerHariDari(baru);
  return {
    tebal: ubah.join(' '),
    baris1: a === b ? `1 hari kerja tetap ${tulisAngkaJam(b)} jam.` : `1 hari kerja jadi ${tulisAngkaJam(b)} jam (sebelumnya ${tulisAngkaJam(a)}).`,
    baris2: 'Semua angka jam kerja dihitung ulang, termasuk periode lama di Laporan dan Excel.',
  };
}

/** "1 hari kerja = 8 jam · 08.00–17.00 dikurangi istirahat 1 jam · Senin–Jumat · WIB." (kotak hijau). */
export function keteranganJamKerja(j: JamKerja): { tebal: string; sisa: string } {
  const rehat = j.istirahat ? (bacaJam(j.istirahat.selesai) ?? 0) - (bacaJam(j.istirahat.mulai) ?? 0) : 0;
  const rentang = `${jamLayar(j.mulai)}–${jamLayar(j.selesai)}`;
  return {
    tebal: `1 hari kerja = ${tulisAngkaJam(jamPerHariDari(j))} jam`,
    sisa: ` · ${rehat > 0 ? `${rentang} dikurangi istirahat ${tulisLama(rehat)}` : `${rentang} tanpa istirahat`} · ${sebutanHari(j.hari)} · WIB. Hari libur diatur di tab Hari libur.`,
  };
}

/**
 * Kalimat cara menghitung di Laporan lama proses & Excel — dulu tertulis mati
 * "Senin–Jumat 08.00–17.00 WIB; istirahat 12.00–13.00, akhir pekan, dan hari libur
 * di daftar aplikasi tidak dihitung; 1 hari kerja = 8 jam". Bawaan menghasilkan
 * kalimat yang SAMA PERSIS (`cek:durasi`). `pisah` = tanda sesudah "WIB".
 */
export function kalimatHitungJamKerja(j: JamKerja, pisah: ',' | ';'): string {
  const libur = j.hari.length === 5 && [1, 2, 3, 4, 5].every((h) => j.hari.includes(h)) ? 'akhir pekan' : 'hari di luar hari kerja';
  const bagian = [j.istirahat ? `istirahat ${jamLayar(j.istirahat.mulai)}–${jamLayar(j.istirahat.selesai)}` : null, libur, 'hari libur di daftar aplikasi'].filter(
    (x): x is string => x !== null,
  );
  const daftar = bagian.length > 2 ? `${bagian.slice(0, -1).join(', ')}, dan ${bagian[bagian.length - 1]}` : bagian.join(' dan ');
  return `${sebutanHari(j.hari)} ${jamLayar(j.mulai)}–${jamLayar(j.selesai)} WIB${pisah} ${daftar} tidak dihitung; 1 hari kerja = ${tulisAngkaJam(jamPerHariDari(j))} jam`;
}

/**
 * Ringkasan Batas waktu (mockup BatasWaktu): **Link tes 7 → 5 hari.** Berlaku untuk
 * kiriman berikutnya; link yang sudah terkirim tetap. Lembar kandidat DIHITUNG saat
 * tautan dibuka, jadi kalimatnya berbeda (keputusan pemilik 3 Desember 2026).
 */
export function ringkasBatasWaktu(lama: BatasWaktu, baru: BatasWaktu): { tebal: string; sisa: string } | null {
  const ubah = URUTAN_WAKTU.filter((k) => lama[k] !== baru[k]);
  if (ubah.length === 0) return null;
  const tebal = ubah.map((k) => `${SEBUTAN_WAKTU[k]} ${lama[k]} → ${baru[k]} hari.`).join(' ');
  const kiriman = ubah.some((k) => k !== 'lembarSesudahKeluar');
  const lembar = ubah.includes('lembarSesudahKeluar');
  const sisa = [
    kiriman ? 'Berlaku untuk kiriman berikutnya; link yang sudah terkirim tetap.' : null,
    lembar ? (kiriman ? 'Masa aktif Lembar berlaku juga untuk tautan Lembar yang sudah ada.' : 'Berlaku juga untuk tautan Lembar yang sudah ada.') : null,
  ]
    .filter(Boolean)
    .join(' ');
  return { tebal, sisa };
}

/** Ringkasan Batas "diam": **Inbox 3 → 4 hari kerja.** Kartu & lencana langsung mengikuti. */
export function ringkasBatasDiam(lama: BatasDiam, baru: BatasDiam): { tebal: string; sisa: string } | null {
  const ubah = URUTAN_DIAM.filter((k) => lama[k] !== baru[k]);
  if (ubah.length === 0) return null;
  return {
    tebal: ubah.map((k) => `${SEBUTAN_DIAM[k]} ${lama[k]} → ${baru[k]} hari kerja.`).join(' '),
    sisa: 'Kartu Perlu tindakan dan lencana Progress rekrutmen langsung mengikuti.',
  };
}

/** Sama atau tidak (untuk "tanpa perubahan" — simpan ulang tidak menulis catatan). */
export function samaNilai(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
