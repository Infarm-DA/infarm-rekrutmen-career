import { KODE_ALASAN_TIDAK_LOLOS, LABEL_ALASAN_TIDAK_LOLOS, LABEL_SARING_ALASAN, type KodeAlasanTidakLolos } from './alasan-tidak-lolos';
import { DAFTAR_ALASAN_MUNDUR } from './alasan-mundur';

/**
 * Pengaturan → Alasan (3 Desember 2026, mockup `mockup-fitur-berikutnya/Alasan`).
 * MURNI: daftar BAWAAN dari kode yang sudah ada (alasan-tidak-lolos.ts,
 * alasan-mundur.json, label OfferDeclineReason) + baris `alasan_pilihan`
 * (label diubah, alasan baru, nonaktif) → SATU daftar gabungan, dipakai layar
 * DAN server. Diuji `npm run cek:masuk`.
 *
 * - Kode TIDAK pernah dihapus atau diganti; tidak ada Hapus. Nonaktif = hilang
 *   dari pilihan, lamaran lama tetap tampil label.
 * - Kode yang tidak dikenal (baris lama berkode karangan) tampil apa adanya.
 * - Tidak lolos: kode bawaan tetap ditulis ke kolom enum `alasan_tidak_lolos`;
 *   kode BARU ke `alasan_tidak_lolos_kode` (keputusan pemilik 3 Desember 2026).
 * - Menolak tawaran: hanya label (enum `OfferDeclineReason` tetap).
 */
export const JENIS_ALASAN = ['TIDAK_LOLOS', 'MUNDUR', 'TOLAK_TAWARAN'] as const;
export type JenisAlasan = (typeof JENIS_ALASAN)[number];

export type Alasan = {
  kode: string;
  label: string;
  /** Tulisan chip saringan tab Tidak lolos (hanya Tidak lolos). */
  labelPendek: string | null;
  catatanWajib: boolean;
  aktif: boolean;
  /** Ada di daftar bawaan kode (bukan tambahan admin). */
  bawaan: boolean;
  urut: number;
};

export type DaftarAlasan = Record<JenisAlasan, Alasan[]>;

/** Label menolak tawaran — salinan `offerDeclineReasonLabel` (labels.ts) yang kini dibaca dari sini. */
export const LABEL_TOLAK_TAWARAN_BAWAAN: Record<string, string> = {
  SALARY: 'Gaji tidak sesuai',
  LOCATION: 'Lokasi kerja',
  OTHER_OFFER: 'Menerima tawaran lain',
  FAMILY: 'Alasan keluarga',
  ROLE_MISMATCH: 'Lingkup pekerjaan tidak sesuai',
  OTHER: 'Lainnya',
};

export const BAWAAN_ALASAN: DaftarAlasan = {
  TIDAK_LOLOS: KODE_ALASAN_TIDAK_LOLOS.map((kode, i) => ({
    kode,
    label: LABEL_ALASAN_TIDAK_LOLOS[kode],
    labelPendek: LABEL_SARING_ALASAN[kode],
    catatanWajib: false,
    aktif: true,
    bawaan: true,
    urut: i,
  })),
  MUNDUR: DAFTAR_ALASAN_MUNDUR.map((a, i) => ({ kode: a.kode, label: a.label, labelPendek: null, catatanWajib: a.catatanWajib, aktif: true, bawaan: true, urut: i })),
  TOLAK_TAWARAN: Object.entries(LABEL_TOLAK_TAWARAN_BAWAAN).map(([kode, label], i) => ({
    kode,
    label,
    labelPendek: null,
    catatanWajib: false,
    aktif: true,
    bawaan: true,
    urut: i,
  })),
};

export type BarisAlasan = {
  jenis: string;
  kode: string;
  label: string;
  labelPendek: string | null;
  catatanWajib: boolean;
  aktif: boolean;
  urut: number;
};

/**
 * Bawaan + baris database. Baris berkode bawaan MENIMPA label/catatan/aktif-nya
 * (urutan bawaan tetap); baris berkode baru ditambahkan sesudahnya menurut `urut`.
 * Menolak tawaran: hanya label yang dibaca dari baris (tidak ada alasan baru, tidak
 * ada nonaktif).
 */
export function gabungAlasan(baris: readonly BarisAlasan[]): DaftarAlasan {
  const hasil = {} as DaftarAlasan;
  for (const jenis of JENIS_ALASAN) {
    const milik = baris.filter((b) => b.jenis === jenis);
    const per = new Map(milik.map((b) => [b.kode, b]));
    const dasar = BAWAAN_ALASAN[jenis].map((a): Alasan => {
      const b = per.get(a.kode);
      if (!b) return { ...a };
      if (jenis === 'TOLAK_TAWARAN') return { ...a, label: b.label };
      return { ...a, label: b.label, labelPendek: jenis === 'TIDAK_LOLOS' ? (b.labelPendek ?? a.labelPendek) : null, catatanWajib: b.catatanWajib, aktif: b.aktif };
    });
    const baru =
      jenis === 'TOLAK_TAWARAN'
        ? []
        : milik
            .filter((b) => !BAWAAN_ALASAN[jenis].some((a) => a.kode === b.kode))
            .sort((x, y) => x.urut - y.urut || x.kode.localeCompare(y.kode))
            .map(
              (b, i): Alasan => ({
                kode: b.kode,
                label: b.label,
                labelPendek: jenis === 'TIDAK_LOLOS' ? b.labelPendek : null,
                catatanWajib: b.catatanWajib,
                aktif: b.aktif,
                bawaan: false,
                urut: BAWAAN_ALASAN[jenis].length + i,
              }),
            );
    hasil[jenis] = [...dasar, ...baru];
  }
  return hasil;
}

export function cariAlasan(daftar: DaftarAlasan, jenis: JenisAlasan, kode: string | null | undefined): Alasan | null {
  return daftar[jenis].find((a) => a.kode === kode) ?? null;
}

/** Label untuk ditampilkan; kode tak dikenal → kode mentah (tidak pernah dikarang). */
export function labelAlasan(daftar: DaftarAlasan, jenis: JenisAlasan, kode: string | null | undefined): string | null {
  if (!kode) return null;
  return cariAlasan(daftar, jenis, kode)?.label ?? kode;
}

/** Pilihan dropdown: yang aktif saja, ditambah kode yang sedang terpilih (supaya tidak hilang dari kotak). */
export function pilihanAlasan(daftar: DaftarAlasan, jenis: JenisAlasan, terpilih?: string | null): Alasan[] {
  return daftar[jenis].filter((a) => a.aktif || a.kode === terpilih);
}

/**
 * Pemeriksa pilihan — SATU untuk layar & route: kode harus AKTIF di daftar,
 * catatan wajib kalau alasannya menandainya.
 */
export function periksaPilihAlasan(daftar: DaftarAlasan, jenis: JenisAlasan, kode: string | null | undefined, catatan: string | null | undefined): string | null {
  const a = cariAlasan(daftar, jenis, kode);
  const nama = jenis === 'MUNDUR' ? 'Alasan mengundurkan diri' : jenis === 'TIDAK_LOLOS' ? 'Alasan tidak lolos' : 'Alasan menolak tawaran';
  if (!a || !a.aktif) return `${nama} wajib dipilih.`;
  if (a.catatanWajib && !catatan?.trim()) return `Catatan wajib diisi untuk alasan "${a.label}".`;
  return null;
}

/** "Label — Catatan: …" (teks yang disimpan di keluarAlasan / catatan keputusan). */
export function teksAlasan(daftar: DaftarAlasan, jenis: JenisAlasan, kode: string, catatan?: string | null): string {
  const c = catatan?.trim();
  return (labelAlasan(daftar, jenis, kode) ?? kode) + (c ? ` — Catatan: ${c}` : '');
}

// ---------------------------------------------------------------- kolom Tidak lolos

const ENUM_TL = new Set<string>(KODE_ALASAN_TIDAK_LOLOS);

/** Kode → dua kolom: bawaan ke kolom enum lama, kode baru ke `alasan_tidak_lolos_kode`. */
export function kolomAlasanTidakLolos(kode: string | null): { alasanTidakLolos: KodeAlasanTidakLolos | null; alasanTidakLolosKode: string | null } {
  if (!kode) return { alasanTidakLolos: null, alasanTidakLolosKode: null };
  return ENUM_TL.has(kode) ? { alasanTidakLolos: kode as KodeAlasanTidakLolos, alasanTidakLolosKode: null } : { alasanTidakLolos: null, alasanTidakLolosKode: kode };
}

/** Kode Tidak lolos satu lamaran: kolom baru dulu, lalu kolom enum lama. */
export function kodeTidakLolos(a: { alasanTidakLolos: string | null; alasanTidakLolosKode?: string | null }): string | null {
  return a.alasanTidakLolosKode ?? a.alasanTidakLolos ?? null;
}

/** Saringan Prisma `?alasan=<kode>` atas dua kolom. */
export function saringKodeTidakLolos(kode: string): { alasanTidakLolos: KodeAlasanTidakLolos } | { alasanTidakLolosKode: string } {
  return ENUM_TL.has(kode) ? { alasanTidakLolos: kode as KodeAlasanTidakLolos } : { alasanTidakLolosKode: kode };
}

/** Golongan chip: kode, "SESI_DIBATALKAN", atau "TANPA" — pengganti `golonganAlasan` lama, kode apa pun. */
export function golonganTidakLolos(kode: string | null, statusSesi: string | null | undefined): string {
  if (kode) return kode;
  return statusSesi === 'CANCELLED' ? 'SESI_DIBATALKAN' : 'TANPA';
}

/** Tulisan chip / laporan untuk golongan. */
export function labelGolongan(daftar: DaftarAlasan, g: string): string {
  if (g === 'SESI_DIBATALKAN') return LABEL_SARING_ALASAN.SESI_DIBATALKAN;
  if (g === 'TANPA') return LABEL_SARING_ALASAN.TANPA;
  const a = cariAlasan(daftar, 'TIDAK_LOLOS', g);
  return a ? (a.labelPendek ?? a.label) : g;
}

/** Urutan chip: setiap kode di daftar, lalu Sesi dibatalkan, lalu Tanpa. */
export function golonganUrut(daftar: DaftarAlasan): string[] {
  return [...daftar.TIDAK_LOLOS.map((a) => a.kode), 'SESI_DIBATALKAN', 'TANPA'];
}

// ---------------------------------------------------------------- isian admin

export const BATAS_LABEL = 120;
export const BATAS_LABEL_PENDEK = 40;

export type IsianAlasan = { label: string; labelPendek: string; catatanWajib: boolean };
export type GalatAlasan = Partial<Record<'label' | 'labelPendek', string>>;

export function periksaIsianAlasan(
  jenis: JenisAlasan,
  x: IsianAlasan,
  lain: readonly Alasan[],
  kode: string | null,
): { ok: true; nilai: { label: string; labelPendek: string | null; catatanWajib: boolean } } | { ok: false; galat: GalatAlasan } {
  const galat: GalatAlasan = {};
  const label = x.label.trim().replace(/\s+/g, ' ');
  const pendek = x.labelPendek.trim().replace(/\s+/g, ' ');
  if (!label) galat.label = 'Alasan wajib diisi.';
  else if (label.length > BATAS_LABEL) galat.label = `Paling panjang ${BATAS_LABEL} huruf.`;
  else if (lain.some((a) => a.kode !== kode && a.label.toLowerCase() === label.toLowerCase())) galat.label = 'Alasan dengan tulisan yang sama sudah ada.';
  if (jenis === 'TIDAK_LOLOS') {
    if (!pendek) galat.labelPendek = 'Label pendek wajib diisi.';
    else if (pendek.length > BATAS_LABEL_PENDEK) galat.labelPendek = `Paling panjang ${BATAS_LABEL_PENDEK} huruf.`;
  }
  if (Object.keys(galat).length) return { ok: false, galat };
  return {
    ok: true,
    nilai: { label, labelPendek: jenis === 'TIDAK_LOLOS' ? pendek : null, catatanWajib: jenis === 'TOLAK_TAWARAN' ? false : x.catatanWajib },
  };
}

/**
 * Kode baru dibuat APLIKASI dari tulisannya ("Tidak sesuai budaya kerja" →
 * "TIDAK_SESUAI_BUDAYA_KERJA"), unik dalam jenisnya (akhiran _2, _3 …). Tidak
 * pernah sama dengan nilai enum lama maupun kode yang sudah ada.
 */
export function kodeBaru(label: string, ada: readonly string[]): string {
  const dasar =
    label
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || 'ALASAN';
  const pakai = new Set([...ada, ...KODE_ALASAN_TIDAK_LOLOS, 'SESI_DIBATALKAN', 'TANPA']);
  if (!pakai.has(dasar)) return dasar;
  for (let i = 2; ; i++) if (!pakai.has(`${dasar}_${i}`)) return `${dasar}_${i}`;
}

/** Ringkasan kuning jendela Ubah (mockup UbahAlasan). */
export function ringkasUbahAlasan(lama: string, baru: string, dipakai: number): string | null {
  if (lama === baru) return null;
  return `"${lama}" → "${baru}". ${dipakai} lamaran lama ikut tampil dengan label baru.`;
}

/**
 * Sebab tombol "Periksa sebelum menandai" (jendela Tidak lolos) MATI — SATU
 * urutan untuk layar, dikunci `cek:masuk`. Putaran 5 (keputusan pemilik
 * 3 Desember 2026): alasan bercatatan wajib tanpa catatan dulu cuma memerahkan
 * kotaknya, tombolnya tetap hidup lalu server menolak di ujung.
 */
export type KurangTidakLolos = 'POSISI' | 'ALASAN' | 'CATATAN' | null;
export function kurangTidakLolos(x: { belumDipetakan: number; tanpaAlasan: number; perluCatatan: boolean; catatan: string }): KurangTidakLolos {
  if (x.belumDipetakan > 0) return 'POSISI';
  if (x.tanpaAlasan > 0) return 'ALASAN';
  if (x.perluCatatan && !x.catatan.trim()) return 'CATATAN';
  return null;
}
