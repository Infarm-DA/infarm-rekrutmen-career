/**
 * "Tampil hanya jika…" — isian bersyarat formulir data diri (26 November 2026,
 * keputusan pemilik). SATU aturan, murni (tanpa database), dipakai:
 *
 *   - halaman kandidat `/s/[token]` (apa yang digambar, apa yang diperiksa);
 *   - server (`periksaIsianKandidat()` & penyimpanan — jawaban tersembunyi dibuang);
 *   - "Coba isi seperti kandidat" di penyunting;
 *   - Tinjau hasil HRD (pertanyaan tersembunyi tidak ditampilkan).
 *
 * Aturan yang ditulis ulang di empat tempat pasti menyimpang, dan yang
 * menyimpang di sini tidak memunculkan error: kandidat tidak bisa mengirim
 * karena pertanyaan yang tidak terlihat dianggap wajib.
 *
 * Pertanyaan TANPA syarat selalu tampil — seluruh formulir lama, prescreening,
 * dan tes teknis tidak berubah perilakunya (`cek:screening` menguncinya).
 */

import type { NilaiJawaban } from './screening';

export type CaraSyarat = 'SAMA' | 'TIDAK_SAMA';

/**
 * Bentuk yang TERSIMPAN di `screening_questions.syarat`. `pemicu` = nomor urut
 * (`sequence`, mulai 1) pertanyaan pemicu di form yang SAMA — bukan id, karena
 * versi baru disalin dengan id baru sedangkan nomor urutnya ikut.
 */
export type SyaratTersimpan = { pemicu: number; cara: CaraSyarat; nilai: string[] };

/** Bentuk yang dipakai saat menilai: pemicunya sudah jadi id pertanyaan. */
export type SyaratTampil = { pemicuId: string; cara: CaraSyarat; nilai: string[] };

/** Nilai pemicu yang bisa dipilih untuk Ya/Tidak — sama dengan yang tersimpan. */
export const NILAI_YA_TIDAK = ['YA', 'TIDAK'] as const;

/** Bentuk yang boleh jadi pemicu: jawabannya dipilih, bukan diketik. */
export function bisaJadiPemicu(bentuk: string): boolean {
  return bentuk === 'YA_TIDAK' || bentuk === 'PILIHAN_SATU' || bentuk === 'PILIHAN_BANYAK';
}

/** Membaca JSON tersimpan; yang bentuknya tidak dikenal = tanpa syarat (null). */
export function bacaSyarat(json: unknown): SyaratTersimpan | null {
  if (json === null || json === undefined || typeof json !== 'object' || Array.isArray(json)) return null;
  const o = json as Record<string, unknown>;
  const pemicu = o.pemicu;
  const cara = o.cara;
  const nilai = o.nilai;
  if (typeof pemicu !== 'number' || !Number.isInteger(pemicu) || pemicu < 1) return null;
  if (cara !== 'SAMA' && cara !== 'TIDAK_SAMA') return null;
  if (!Array.isArray(nilai) || nilai.length === 0 || !nilai.every((x) => typeof x === 'string' && x.trim() !== '')) {
    return null;
  }
  return { pemicu, cara, nilai: nilai.map((x) => (x as string).trim()) };
}

/**
 * Syarat SATU form, nomor urut → id. Pemicu yang tidak ada di form itu dibuang
 * (= selalu tampil): pertanyaan yang tidak pernah bisa muncul lebih buruk
 * daripada pertanyaan yang tampil tanpa syarat.
 */
export function syaratPerId(
  pertanyaanForm: { id: string; sequence: number; syarat?: unknown }[],
): Map<string, SyaratTampil> {
  const idPer = new Map(pertanyaanForm.map((p) => [p.sequence, p.id]));
  const hasil = new Map<string, SyaratTampil>();
  for (const p of pertanyaanForm) {
    const s = bacaSyarat(p.syarat);
    if (!s) continue;
    const pemicuId = idPer.get(s.pemicu);
    if (!pemicuId || pemicuId === p.id) continue;
    hasil.set(p.id, { pemicuId, cara: s.cara, nilai: s.nilai });
  }
  return hasil;
}

/** Apakah jawaban pemicu memenuhi syarat. Pemicu yang belum dijawab = belum tampil. */
export function cocokSyarat(s: SyaratTampil, nilai: NilaiJawaban | undefined): boolean {
  if (nilai === null || nilai === undefined) return false;
  const daftar = (Array.isArray(nilai) ? nilai : [nilai]).map((x) => x.trim()).filter((x) => x !== '');
  if (daftar.length === 0) return false;
  const kena = daftar.some((x) => s.nilai.includes(x));
  return s.cara === 'SAMA' ? kena : !kena;
}

/** Bentuk minimum satu pertanyaan untuk menilai tampil-tidaknya. */
export type PertanyaanBersyarat = {
  id: string;
  bentuk: string;
  berulang?: boolean;
  syarat?: SyaratTampil | null;
};

/** Anggota kelompok berulang: id pertanyaan → id judul kelompoknya. */
function petaKelompok(daftar: PertanyaanBersyarat[]): Map<string, string> {
  const hasil = new Map<string, string>();
  let judulAktif: string | null = null;
  for (const p of daftar) {
    if (p.bentuk === 'JUDUL_BAGIAN') {
      judulAktif = p.berulang ? p.id : null;
      continue;
    }
    if (judulAktif) hasil.set(p.id, judulAktif);
  }
  return hasil;
}

/**
 * Pertanyaan yang TAMPIL di tingkat datar. Judul bagian yang tersembunyi
 * menyembunyikan seluruh isinya sampai judul berikutnya. Pertanyaan di dalam
 * kelompok berulang yang pemicunya di kelompok yang SAMA dinilai per baris
 * (`tampilBaris`) — di sini dianggap tampil.
 */
export function tampilDatar(
  daftar: PertanyaanBersyarat[],
  jawaban: Map<string, NilaiJawaban>,
): Set<string> {
  const kelompok = petaKelompok(daftar);
  const tampil = new Set<string>();
  let judulTersembunyi = false;
  const ok = (p: PertanyaanBersyarat) =>
    !p.syarat || (tampil.has(p.syarat.pemicuId) && cocokSyarat(p.syarat, jawaban.get(p.syarat.pemicuId)));
  for (const p of daftar) {
    if (p.bentuk === 'JUDUL_BAGIAN') {
      judulTersembunyi = !ok(p);
      if (!judulTersembunyi) tampil.add(p.id);
      continue;
    }
    if (judulTersembunyi) continue;
    const s = p.syarat;
    const dalam = kelompok.get(p.id);
    if (s && dalam && kelompok.get(s.pemicuId) === dalam) {
      tampil.add(p.id); // dinilai per baris
      continue;
    }
    if (ok(p)) tampil.add(p.id);
  }
  return tampil;
}

/** Anggota SATU baris kelompok berulang yang tampil. */
export function tampilBaris(
  anggota: PertanyaanBersyarat[],
  baris: Map<string, NilaiJawaban>,
  datar: Set<string>,
): Set<string> {
  const tampil = new Set<string>();
  const dalam = new Set(anggota.map((p) => p.id));
  for (const p of anggota) {
    if (!datar.has(p.id)) continue;
    const s = p.syarat;
    if (s && dalam.has(s.pemicuId)) {
      if (tampil.has(s.pemicuId) && cocokSyarat(s, baris.get(s.pemicuId))) tampil.add(p.id);
      continue;
    }
    tampil.add(p.id);
  }
  return tampil;
}

type Jawab = { questionId: string; nilai: NilaiJawaban; baris?: { questionId: string; nilai: NilaiJawaban }[][] };

/**
 * Membuang jawaban pertanyaan yang TERSEMBUNYI — dipanggil sebelum diperiksa
 * dan sebelum disimpan. Jawaban untuk id yang tidak dikenal TIDAK dibuang di
 * sini: pemeriksa yang menolaknya ("pertanyaan yang tidak ada di form ini").
 */
export function bersihkanTersembunyi<J extends Jawab>(daftar: PertanyaanBersyarat[], jawaban: J[]): J[] {
  if (!daftar.some((p) => p.syarat)) return jawaban;
  const datarNilai = new Map(jawaban.filter((j) => j.baris === undefined).map((j) => [j.questionId, j.nilai]));
  const tampil = tampilDatar(daftar, datarNilai);
  const dikenal = new Set(daftar.map((p) => p.id));
  const perId = new Map(daftar.map((p) => [p.id, p]));
  const kelompok = petaKelompok(daftar);
  return jawaban.flatMap((j): J[] => {
    if (!dikenal.has(j.questionId)) return [j];
    if (!tampil.has(j.questionId)) return [];
    if (j.baris === undefined) return [j];
    const anggota = daftar.filter((p) => kelompok.get(p.id) === j.questionId);
    const baris = j.baris.map((b) => {
      const vis = tampilBaris(anggota, new Map(b.map((x) => [x.questionId, x.nilai])), tampil);
      return b.filter((x) => !perId.has(x.questionId) || vis.has(x.questionId));
    });
    return [{ ...j, baris }];
  });
}
