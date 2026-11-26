/**
 * Petunjuk TAMPILAN satu isian formulir data diri (26 November 2026) — kolom
 * `screening_questions.tata`. Murni, tanpa database.
 *
 * Gunanya: halaman kandidat mengikuti mockup (lebar kolom, kotak pengelompok,
 * label pendek, tombol/kotak pilihan/centang, ringkasan Periksa ulang) dari
 * DATA, bukan dari tebakan bunyi pertanyaan — jadi HRD tetap bisa
 * menyuntingnya, dan formulir lama (tata kosong) tampil dengan bawaan.
 *
 * Rujukan ke isian lain di sini memakai LABEL TERSIMPAN (bukan nomor urut),
 * supaya menggeser urutan di penyunting tidak memindahkan rujukannya. Label
 * yang tidak ditemukan = bagian itu dilewati, tanpa galat.
 */

export type Lebar = 'penuh' | 'setengah' | 'sepertiga';
export type BentukTampil = 'tombol' | 'pilihan' | 'centang' | 'tahun';
export type KolomTes = 'birthDate' | 'gender' | 'lastEducation' | 'major';
export type KunciBaku = 'nama' | 'email' | 'telepon';

/** Satu baris ringkasan Periksa ulang: bagian-bagian bertoken, dipisah `pisah`. */
export type BarisRingkas = {
  label: string;
  pisah?: string;
  bagian: string[];
  kosong?: string;
  sensitif?: boolean;
  /** HRD: baris ini SUB-JUDUL ("Orang tua") — `bagian` diabaikan. */
  sub?: boolean;
  /** HRD: tempatkan kartu kelompok berulang berkode ini DI SINI; nol baris → `kosong` (kalau ada). */
  kelompok?: string;
};
/** Rangkaian bertoken tanpa label (kepala bagian HRD, judul kartu). */
export type Rangkai = { pisah?: string; bagian: string[]; kosong?: string };

/** Kode tetap isian: huruf kecil, angka, garis bawah; diawali huruf. */
export const POLA_KODE = /^[a-z][a-z0-9_]{0,47}$/;

export type Tata = {
  /**
   * KODE TETAP (26 Nov 2026, putaran akhir): diisi skrip, unik per formulir,
   * TIDAK berubah walau HRD mengganti bunyi label. Ringkasan Periksa ulang,
   * ringkasan HRD, dan rujukan antarisian memakai kode ini, bukan label.
   * Penyunting menampilkannya terkunci.
   */
  kode?: string;
  /** Label singkat di layar HRD (mis. "Sedang seleksi di perusahaan lain"). */
  labelHrd?: string;
  // ---- isian ----
  lebar?: Lebar;
  /** Judul kotak pengelompok; isian berurutan dengan judul sama = satu kotak. */
  kotak?: string;
  /** Tanda kecil di judul kotak, mis. "opsional". */
  kotakCatatan?: string;
  /** Kotak bergaya "muncul" (hijau muda) — mis. Suami / istri. */
  kotakMuncul?: boolean;
  /** Label yang dibaca kandidat; label tersimpan tetap untuk HRD. */
  labelPendek?: string;
  tampil?: BentukTampil;
  /** Centang untuk Ya/Tidak: teks, nilai saat dicentang, nilai saat dilepas. */
  teksCentang?: string;
  nilaiCentang?: string;
  nilaiLepas?: string;
  /** Nilai awal (mis. centang "Sama seperti KTP" sudah tercentang). */
  bawaan?: string;
  /** Contoh di dalam kotak isian (placeholder). */
  contoh?: string;
  /** Menempel ke isian SEBELUMNYA dalam satu baris: "Anak ke- [ ] dari [ ] bersaudara". */
  sebaris?: { sebelum?: string; antara?: string; sesudah?: string };
  /** Terisi dari formulir tes (`Candidate`), bertanda "dari formulir tes". */
  dariTes?: KolomTes;
  /** Pemeriksaan khusus — `ktp`: 16 angka. */
  format?: 'ktp';
  /** Ditandai "sensitif" di layar HRD. */
  sensitif?: boolean;
  /** Isian baku yang digambar tepat SEBELUM / SESUDAH isian ini (langkah 1). */
  bakuSebelum?: KunciBaku[];
  bakuSesudah?: KunciBaku[];
  /** Centang "sama seperti KTP": kotak ringkas saat dicentang. `bagian` bertoken {Label}. */
  ringkasCentang?: { judul: string; tag?: string; bagian: string[]; pisah?: string; keterangan?: string };

  // ---- judul bagian ----
  /** `judul` (bawaan), `label` (kecil, mis. "Saudara kandung — 2 dari maks. 5"), `kosong` (tidak digambar). */
  gayaJudul?: 'judul' | 'label' | 'kosong';
  /** Tanda "muncul karena …" — `{nilai}` diganti jawaban pemicu. */
  labelSyarat?: string;
  /** Nama tiap baris kelompok berulang ("Saudara", "Bahasa asing"). */
  namaBaris?: string;
  /** Tambahan nama baris pertama ("paling akhir"). */
  catatanBaris1?: string;
  /** Kelompok berulang boleh NOL baris walau isiannya wajib (Saudara, Anak, Pelatihan): mulai 0 kartu. */
  bolehKosong?: boolean;
  /** HRD: judul kartu tiap baris ("PT … (Feb 2022 – Okt 2026)"). */
  hrdJudulBaris?: Rangkai;
  /** HRD (judul langkah): ringkasan kecil di kepala bagian yang terlipat. */
  hrdRingkas?: Rangkai;
  /** HRD: baris gabungan ("Tinggi / berat"). Kosong = semua isian satu per satu. */
  hrdBaris?: BarisRingkas[];
  /** HRD: bagian ini terbuka sejak awal. */
  hrdTerbuka?: boolean;
  /** HRD (judul langkah tanpa hrdBaris): sub-judul di dalam langkah tidak digambar. */
  hrdTanpaSub?: boolean;
  /** Kelompok tanpa isian wajib tetap menampilkan satu baris kosong sejak awal. */
  barisAwal?: boolean;
  /** Kata pada tombol tambah ("bahasa" → "+ Tambah bahasa"); bawaan = nama baris. */
  kataTambah?: string;
  /** Tanda di judul tiap baris ("opsional"). */
  tagBaris?: string;
  /** Teks sesudah tombol "+ Tambah": `maks` ("maks. N"), `sisa` ("bisa N lagi"), `tidak`. */
  teksTambah?: 'maks' | 'sisa' | 'tidak';
  /** Ringkasan satu baris kartu yang sudah lengkap. */
  ringkasBaris?: BarisRingkas;
  /** Judul langkah: "Ya" ditandai amber di layar HRD. */
  tandaiYa?: boolean;
  /** Judul langkah: baris ringkasan Periksa ulang. */
  ringkas?: BarisRingkas[];
};

const teks = (v: unknown, maks = 400) => (typeof v === 'string' && v.trim() !== '' ? v.slice(0, maks) : undefined);
const daftarBaku = (v: unknown) =>
  Array.isArray(v) ? (v.filter((x) => x === 'nama' || x === 'email' || x === 'telepon') as KunciBaku[]) : undefined;
function barisRingkas(v: unknown): BarisRingkas | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>;
  const label = teks(o.label, 80);
  const bagian = Array.isArray(o.bagian) ? o.bagian.filter((x): x is string => typeof x === 'string').slice(0, 10) : [];
  const sub = o.sub === true ? true : undefined;
  const kelompok = typeof o.kelompok === 'string' && POLA_KODE.test(o.kelompok) ? o.kelompok : undefined;
  if (!label || (bagian.length === 0 && !sub && !kelompok)) return undefined;
  return { label, pisah: typeof o.pisah === 'string' ? o.pisah.slice(0, 10) : undefined, bagian, kosong: teks(o.kosong, 120), sensitif: o.sensitif === true ? true : undefined, sub, kelompok };
}
function rangkai(v: unknown): Rangkai | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>;
  const bagian = Array.isArray(o.bagian) ? o.bagian.filter((x): x is string => typeof x === 'string').slice(0, 10) : [];
  if (bagian.length === 0) return undefined;
  return { bagian, pisah: typeof o.pisah === 'string' ? o.pisah.slice(0, 10) : undefined, kosong: teks(o.kosong, 120) };
}

/** JSON tersimpan → Tata yang sah. Kunci asing dibuang; yang rusak = kosong. */
export function bacaTata(json: unknown): Tata | null {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
  const o = json as Record<string, unknown>;
  const t: Tata = {};
  if (o.lebar === 'penuh' || o.lebar === 'setengah' || o.lebar === 'sepertiga') t.lebar = o.lebar;
  if (o.tampil === 'tombol' || o.tampil === 'pilihan' || o.tampil === 'centang' || o.tampil === 'tahun') t.tampil = o.tampil;
  if (o.dariTes === 'birthDate' || o.dariTes === 'gender' || o.dariTes === 'lastEducation' || o.dariTes === 'major') t.dariTes = o.dariTes;
  if (o.format === 'ktp') t.format = 'ktp';
  if (o.gayaJudul === 'judul' || o.gayaJudul === 'label' || o.gayaJudul === 'kosong') t.gayaJudul = o.gayaJudul;
  if (o.teksTambah === 'maks' || o.teksTambah === 'sisa' || o.teksTambah === 'tidak') t.teksTambah = o.teksTambah;
  for (const k of ['kotak', 'kotakCatatan', 'labelPendek', 'teksCentang', 'nilaiCentang', 'nilaiLepas', 'bawaan', 'contoh', 'labelSyarat', 'namaBaris', 'catatanBaris1', 'tagBaris', 'kataTambah', 'labelHrd'] as const) {
    const v = teks(o[k]);
    if (v) t[k] = v;
  }
  if (typeof o.kode === 'string' && POLA_KODE.test(o.kode)) t.kode = o.kode;
  for (const k of ['kotakMuncul', 'sensitif', 'tandaiYa', 'barisAwal', 'bolehKosong', 'hrdTerbuka', 'hrdTanpaSub'] as const) if (o[k] === true) t[k] = true;
  const bs = daftarBaku(o.bakuSebelum);
  if (bs?.length) t.bakuSebelum = bs;
  const bd = daftarBaku(o.bakuSesudah);
  if (bd?.length) t.bakuSesudah = bd;
  if (o.sebaris && typeof o.sebaris === 'object') {
    const s = o.sebaris as Record<string, unknown>;
    t.sebaris = { sebelum: teks(s.sebelum, 40), antara: teks(s.antara, 40), sesudah: teks(s.sesudah, 40) };
  }
  if (o.ringkasCentang && typeof o.ringkasCentang === 'object') {
    const r = o.ringkasCentang as Record<string, unknown>;
    const judul = teks(r.judul, 80);
    const bagian = Array.isArray(r.bagian) ? r.bagian.filter((x): x is string => typeof x === 'string').slice(0, 10) : [];
    if (judul && bagian.length)
      t.ringkasCentang = { judul, bagian, pisah: typeof r.pisah === 'string' ? r.pisah.slice(0, 10) : undefined, tag: teks(r.tag, 60), keterangan: teks(r.keterangan, 300) };
  }
  const jb = rangkai(o.hrdJudulBaris);
  if (jb) t.hrdJudulBaris = jb;
  const hr = rangkai(o.hrdRingkas);
  if (hr) t.hrdRingkas = hr;
  if (Array.isArray(o.hrdBaris)) {
    const hb = o.hrdBaris.map(barisRingkas).filter((x): x is BarisRingkas => Boolean(x)).slice(0, 30);
    if (hb.length) t.hrdBaris = hb;
  }
  const rb = barisRingkas(o.ringkasBaris);
  if (rb) t.ringkasBaris = rb;
  if (Array.isArray(o.ringkas)) {
    const r = o.ringkas.map(barisRingkas).filter((x): x is BarisRingkas => Boolean(x)).slice(0, 12);
    if (r.length) t.ringkas = r;
  }
  return Object.keys(t).length ? t : null;
}

/** Label yang dibaca kandidat. */
export function labelTampil(p: { label: string; tata?: Tata | null }): string {
  return p.tata?.labelPendek ?? p.label;
}

/** Lebar dalam enam kolom (penuh 6, setengah 3, sepertiga 2). */
export function rentangKolom(t: Tata | null | undefined, bawaan: Lebar): number {
  const l = t?.lebar ?? bawaan;
  return l === 'penuh' ? 6 : l === 'setengah' ? 3 : 2;
}

/**
 * Tanda "muncul karena …" — dari `labelSyarat` (dengan `{nilai}`), atau dibuat
 * dari label pendek pemicu + nilainya. Huruf besar-kecil apa adanya, tanpa "?".
 */
export function teksMunculKarena(
  judul: { tata?: Tata | null },
  pemicu: { label: string; tata?: Tata | null } | undefined,
  nilaiTulis: string,
): string {
  const t = judul.tata?.labelSyarat;
  if (t) return t.replace(/\{nilai\}/g, nilaiTulis);
  const lb = pemicu ? labelTampil(pemicu).replace(/[?:]+\s*$/, '').trim() : '';
  const awal = lb ? lb.charAt(0).toLowerCase() + lb.slice(1) : '';
  return awal ? `muncul karena ${awal}: ${nilaiTulis}` : `muncul karena: ${nilaiTulis}`;
}

/**
 * Isi templat bertoken. Token:
 *   {Label}              nilai isian berlabel itu (sudah ditulis rapi)
 *   {Label|kecil}        sama, huruf kecil
 *   {#nama} {#email} {#telepon}   isian baku
 *   {n:Label judul}      jumlah baris kelompok berulang (0 = kosong)
 *   {r1:Judul:Label}     nilai isian di baris PERTAMA kelompok
 *   {ya} {yt}            jumlah jawaban "Ya" / jumlah Ya-Tidak di langkah
 *   {terjawab} {total}   isian terjawab / tampil di langkah
 * Satu bagian DILEWATI kalau ada tokennya yang kosong.
 */
export function isiTemplat(templat: string, ambil: (token: string) => string | null): string | null {
  let kosong = false;
  const hasil = templat.replace(/\{([^{}]+)\}/g, (_, tok: string) => {
    const [inti, saring] = tok.split('|');
    const v = ambil(inti.trim());
    if (v === null || v.trim() === '' || v === '—') {
      kosong = true;
      return '';
    }
    if (saring === 'kecil') return v.toLowerCase();
    // "Februari 2022" → "Feb 2022" (judul kartu pekerjaan, mockup F-10).
    if (saring === 'pendek') return v.replace(/\b(Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des)[a-z]*/g, '$1');
    return v;
  });
  return kosong ? null : hasil;
}

/** Satu baris ringkasan: bagian yang lengkap dijahit; semua kosong → `kosong` atau null. */
export function isiBarisRingkas(b: BarisRingkas, ambil: (token: string) => string | null): string | null {
  const bagian = b.bagian.map((x) => isiTemplat(x, ambil)).filter((x): x is string => x !== null && x.trim() !== '');
  if (bagian.length === 0) return b.kosong ?? null;
  return bagian.join(b.pisah ?? ' · ');
}

/** Rangkaian tanpa label: bagian lengkap dijahit; semua kosong → `kosong` atau null. */
export function isiRangkai(r: Rangkai, ambil: (token: string) => string | null): string | null {
  return isiBarisRingkas({ label: '', pisah: r.pisah, bagian: r.bagian, kosong: r.kosong }, ambil);
}

/** Kode tetap yang dipakai lebih dari sekali dalam satu formulir — tiap kode harus unik. */
export function kodeGanda(daftar: { tata?: Tata | null }[]): string[] {
  const lihat = new Set<string>();
  const ganda = new Set<string>();
  for (const p of daftar) {
    const k = p.tata?.kode;
    if (!k) continue;
    if (lihat.has(k)) ganda.add(k);
    lihat.add(k);
  }
  return [...ganda];
}

/** Kode yang ada di versi berlaku tetapi hilang dari draf — rujukan ringkasannya akan kosong. */
export function kodeHilang(berlaku: { tata?: Tata | null }[], draf: { tata?: Tata | null }[]): string[] {
  const ada = new Set(draf.map((p) => p.tata?.kode).filter(Boolean));
  return berlaku.map((p) => p.tata?.kode).filter((k): k is string => Boolean(k) && !ada.has(k));
}
