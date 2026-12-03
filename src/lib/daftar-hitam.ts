import { kunciEmail, kunciNomorPendek } from './lamaran-ganda';

/**
 * Daftar hitam & "Perlu dicek" (putaran 4, 3 Desember 2026 — keputusan pemilik 10.09
 * & 10.21, mockup `mockup-fitur-berikutnya` halaman 8). MURNI: dipakai route, layar,
 * dan `cek:daftar-hitam`.
 *
 * Semuanya PERINGATAN: tidak ada lamaran yang ditolak otomatis, Lolos CV tetap bisa,
 * kandidat tidak diberi tahu, kabar ke HRD hanya di aplikasi.
 *
 * Dicocokkan lewat email (kunci `kunciEmail`, termasuk pengecualian kotak HRD),
 * nomor HP (9 digit terakhir, `kunciNomorPendek` — pola lamaran ganda), atau NIK
 * (16 digit). NAMA SAJA TIDAK PERNAH dicocokkan: nama sama bukan orang sama.
 */

export const ALASAN_DAFTAR_HITAM = [
  { kode: 'MANTAN_KARYAWAN', label: 'Mantan karyawan diberhentikan' },
  { kode: 'KECURANGAN', label: 'Kecurangan saat tes' },
  { kode: 'TIDAK_HADIR', label: 'Tidak hadir berulang tanpa kabar' },
  { kode: 'LAINNYA', label: 'Lainnya' },
] as const;
export type AlasanDaftarHitam = (typeof ALASAN_DAFTAR_HITAM)[number]['kode'];

export function labelAlasanDaftarHitam(kode: string): string {
  return ALASAN_DAFTAR_HITAM.find((a) => a.kode === kode)?.label ?? kode;
}

/** Masa berlaku — WAJIB, bawaan 1 tahun. "Tanpa batas" hanya untuk mantan karyawan. */
export const BERLAKU_DAFTAR_HITAM = [
  { kode: '6B', label: '6 bulan', bulan: 6 },
  { kode: '1T', label: '1 tahun', bulan: 12 },
  { kode: '2T', label: '2 tahun', bulan: 24 },
  { kode: 'TANPA', label: 'Tanpa batas', bulan: null },
] as const;
export type BerlakuDaftarHitam = (typeof BERLAKU_DAFTAR_HITAM)[number]['kode'];
export const BERLAKU_BAWAAN: BerlakuDaftarHitam = '1T';

export const KALIMAT_TANPA_BATAS = '"Tanpa batas" hanya untuk alasan Mantan karyawan diberhentikan.';
export const KALIMAT_MINIMAL_IDENTITAS = 'Isi minimal satu dari email, nomor HP, atau NIK. Nama saja tidak dipakai untuk mencocokkan.';

/** NIK = tepat 16 digit (pemisah diabaikan). Selain itu tidak dicocokkan. */
export function kunciNik(nik: string | null | undefined): string | null {
  const d = (nik ?? '').replace(/[^0-9]/g, '');
  return d.length === 16 ? d : null;
}

/**
 * Pertanyaan formulir data diri yang memuat NIK — disusun HRD, jadi dikenali dari
 * LABEL-nya: memuat kata "NIK", "Nomor KTP", atau "Nomor Induk Kependudukan". Isinya
 * baru dipakai kalau 16 digit (`kunciNik`). Label "Alamat KTP" dkk. tidak cocok.
 */
export function pertanyaanNik(label: string): boolean {
  return /\bNIK\b/i.test(label) || /nomor\s+(ktp|induk\s+kependudukan)/i.test(label);
}

/**
 * NIK dari jawaban formulir data diri (disalin saat dikirim): jawaban pertama atas
 * pertanyaan berlabel NIK / Nomor KTP yang isinya 16 digit. `jawaban` = larik
 * `{ questionId, nilai }` (bentuk `JawabanKandidat`).
 */
export function nikDariJawaban(pertanyaan: readonly { id: string; label: string }[], jawaban: readonly { questionId: string; nilai: unknown }[]): string | null {
  for (const q of pertanyaan) {
    if (!pertanyaanNik(q.label)) continue;
    const v = jawaban.find((j) => j.questionId === q.id)?.nilai;
    const k = kunciNik(typeof v === 'string' || typeof v === 'number' ? String(v) : null);
    if (k) return k;
  }
  return null;
}

/** Tanggal berakhir: tanggal tambah N bulan (jam ikut `dari`). Tanpa batas = null. */
export function hitungBerlakuSampai(pilihan: BerlakuDaftarHitam, dari: Date): Date | null {
  const b = BERLAKU_DAFTAR_HITAM.find((x) => x.kode === pilihan);
  if (!b || b.bulan === null) return null;
  const d = new Date(dari.getTime());
  d.setUTCMonth(d.getUTCMonth() + b.bulan);
  return d;
}

export type IsianDaftarHitam = {
  nama: string;
  email?: string | null;
  nomor?: string | null;
  nik?: string | null;
  alasan: string;
  catatan?: string | null;
  berlaku: string;
};

const EMAIL_SAH = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Masalah isian — satu pemeriksa untuk jendela & route. Kosong = boleh disimpan. */
export function periksaIsianDaftarHitam(x: IsianDaftarHitam): string[] {
  const m: string[] = [];
  if (!x.nama.trim()) m.push('Isi nama.');
  if (x.nama.trim().length > 200) m.push('Nama terlalu panjang.');
  const email = (x.email ?? '').trim();
  const nomor = (x.nomor ?? '').trim();
  const nik = (x.nik ?? '').trim();
  if (email && !EMAIL_SAH.test(email)) m.push('Email tidak terbaca.');
  if (nomor && !kunciNomorPendek(nomor)) m.push('Nomor HP terlalu pendek — minimal 9 angka.');
  if (nik && !kunciNik(nik)) m.push('NIK harus 16 angka.');
  if (!email && !nomor && !nik) m.push(KALIMAT_MINIMAL_IDENTITAS);
  if (!ALASAN_DAFTAR_HITAM.some((a) => a.kode === x.alasan)) m.push('Pilih alasan.');
  if (x.alasan === 'LAINNYA' && !(x.catatan ?? '').trim()) m.push('Catatan wajib untuk alasan Lainnya.');
  if ((x.catatan ?? '').length > 500) m.push('Catatan terlalu panjang.');
  if (!BERLAKU_DAFTAR_HITAM.some((b) => b.kode === x.berlaku)) m.push('Pilih masa berlaku.');
  if (x.berlaku === 'TANPA' && x.alasan !== 'MANTAN_KARYAWAN') m.push(KALIMAT_TANPA_BATAS);
  return m;
}

export type EntriDaftarHitam = {
  id: string;
  email: string | null;
  nomorKunci: string | null;
  nik: string | null;
  berlakuSampai: Date | null;
  dicabutPada: Date | null;
  updatedAt: Date;
};

export type StatusDaftarHitam = 'AKTIF' | 'KEDALUWARSA' | 'DICABUT';

export function statusEntri(e: Pick<EntriDaftarHitam, 'berlakuSampai' | 'dicabutPada'>, sekarang: Date): StatusDaftarHitam {
  if (e.dicabutPada) return 'DICABUT';
  if (e.berlakuSampai && e.berlakuSampai.getTime() <= sekarang.getTime()) return 'KEDALUWARSA';
  return 'AKTIF';
}

/** Kunci identitas satu lamaran. `nik` dari formulir data diri (boleh kosong). */
export type KunciOrang = { email: string | null; nomor: string[]; nik: string | null; nikSejak?: Date | null };

export function kunciOrang(a: { email?: string | null; nomor?: readonly (string | null | undefined)[]; nik?: string | null; nikSejak?: Date | null }): KunciOrang {
  return {
    email: kunciEmail(a.email),
    nomor: [...new Set((a.nomor ?? []).map((n) => kunciNomorPendek(n)).filter((k): k is string => k !== null))],
    nik: kunciNik(a.nik),
    nikSejak: a.nikSejak ?? null,
  };
}

export type JalurCocok = 'email' | 'nomor HP' | 'NIK';

export type CocokDaftarHitam = {
  id: string;
  lewat: JalurCocok[];
  /**
   * Sejak kapan kecocokan ini ada — entri diubah/ditambah, atau formulir ber-NIK dikirim.
   * "Sudah dicek" sebelum titik ini tidak menutupnya (chip bertambah lagi).
   */
  sejak: Date;
};

/** Entri AKTIF yang cocok dengan kunci lamaran. Kedaluwarsa & dicabut tidak pernah cocok. */
export function cocokkan(kunci: KunciOrang, entri: readonly EntriDaftarHitam[], sekarang: Date): CocokDaftarHitam[] {
  const hasil: CocokDaftarHitam[] = [];
  for (const e of entri) {
    if (statusEntri(e, sekarang) !== 'AKTIF') continue;
    const lewat: JalurCocok[] = [];
    if (kunci.email && e.email && kunci.email === e.email) lewat.push('email');
    if (e.nomorKunci && kunci.nomor.includes(e.nomorKunci)) lewat.push('nomor HP');
    if (kunci.nik && e.nik && kunci.nik === e.nik) lewat.push('NIK');
    if (lewat.length === 0) continue;
    const sejak = new Date(
      Math.max(e.updatedAt.getTime(), lewat.length === 1 && lewat[0] === 'NIK' && kunci.nikSejak ? kunci.nikSejak.getTime() : 0),
    );
    hasil.push({ id: e.id, lewat, sejak });
  }
  return hasil;
}

/** "nomor HP", "email & nomor HP", "email, nomor HP & NIK". */
function daftarJalur(j: readonly JalurCocok[]): string {
  const u = (['email', 'nomor HP', 'NIK'] as const).filter((x) => j.includes(x));
  return u.length <= 1 ? (u[0] ?? '') : `${u.slice(0, -1).join(', ')} & ${u[u.length - 1]}`;
}

/** Kapsul merah: "Daftar hitam · cocok nomor HP" (mockup InboxPerluDicek). */
export function kapsulDaftarHitam(cocok: readonly CocokDaftarHitam[]): string | null {
  if (cocok.length === 0) return null;
  return `Daftar hitam · cocok ${daftarJalur(cocok.flatMap((c) => c.lewat))}`;
}

/** Sebab singkat untuk kotak kuning Lolos CV: "Daftar hitam (cocok nomor HP)". */
export function sebabDaftarHitam(cocok: readonly CocokDaftarHitam[]): string | null {
  if (cocok.length === 0) return null;
  return `Daftar hitam (cocok ${daftarJalur(cocok.flatMap((c) => c.lewat))})`;
}

/**
 * Perlu dicek? Lamaran ganda / pernah melamar: selama belum ditandai "Sudah dicek".
 * Daftar hitam: kalau belum dicek, ATAU kecocokannya lebih baru dari tanda dicek (entri
 * baru / NIK baru masuk lewat formulir) — supaya chip benar-benar bertambah.
 */
export function perluDicek(a: { dicekPada: Date | null; ganda: boolean; pernahMelamar: boolean; cocok: readonly CocokDaftarHitam[] }): boolean {
  if (a.cocok.some((c) => !a.dicekPada || c.sejak.getTime() > a.dicekPada.getTime())) return true;
  return !a.dicekPada && (a.ganda || a.pernahMelamar);
}

/** "3201********0012" — 4 depan, 4 belakang. */
export function samarkanNik(nik: string | null | undefined): string | null {
  const d = kunciNik(nik);
  return d ? `${d.slice(0, 4)}${'*'.repeat(8)}${d.slice(-4)}` : null;
}

/** "0812****7788" — dibaca sebagai nomor Indonesia berawalan 0. */
export function samarkanNomor(nomor: string | null | undefined): string | null {
  let d = (nomor ?? '').replace(/[^0-9]/g, '');
  if (d.startsWith('62')) d = `0${d.slice(2)}`;
  if (d.length < 9) return null;
  return `${d.slice(0, 4)}****${d.slice(-4)}`;
}

/**
 * Kaki jendela "Masukkan ke daftar hitam": "Lamaran dengan nomor HP atau NIK ini akan
 * diberi kapsul merah, tanpa batas waktu. Hanya peringatan — kandidat tidak diberi tahu."
 */
export function kalimatSimpanDaftarHitam(x: { email: boolean; nomor: boolean; nik: boolean; berlaku: string; sampai: string | null }): string | null {
  const id = [x.email && 'email', x.nomor && 'nomor HP', x.nik && 'NIK'].filter(Boolean) as string[];
  if (id.length === 0) return null;
  const jalur = id.length === 1 ? id[0] : `${id.slice(0, -1).join(', ')} atau ${id[id.length - 1]}`;
  const waktu = x.berlaku === 'TANPA' ? 'tanpa batas waktu' : x.sampai ? `sampai ${x.sampai}` : '';
  return `Lamaran dengan ${jalur} ini akan diberi kapsul merah${waktu ? `, ${waktu}` : ''}. Hanya peringatan — kandidat tidak diberi tahu.`;
}

/** Kotak kuning di jendela Pindahkan ke Lolos CV (mockup LolosCvPeringatan). */
export function kalimatBelumDicek(daftar: readonly { nama: string; sebab: string }[]): { tebal: string; sisa: string } | null {
  if (daftar.length === 0) return null;
  return {
    tebal: `${daftar.length} kandidat belum dicek:`,
    sisa: `${daftar.map((d) => `${d.nama} — ${d.sebab}`).join('; ')}. Anda tetap bisa melanjutkan.`,
  };
}

export const KETERANGAN_PERLU_DICEK = 'Lamaran ganda, cocok daftar hitam, atau pernah melamar — belum ditandai "Sudah dicek".';
