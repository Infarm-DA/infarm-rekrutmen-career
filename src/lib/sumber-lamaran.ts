/**
 * Dari mana kandidat ini datang.
 *
 * MURNI — tanpa database, tanpa env. Diuji `npm run cek:masuk`.
 *
 * ## Yang berubah 31 Agustus 2026
 *
 * Dulu `ApplicationSource` cuma tiga nilai — `EMAIL`, `GLINTS`, `MANUAL` — dan
 * ketiganya mencampur dua pertanyaan yang berbeda:
 *
 *   BAGAIMANA lamarannya masuk ke aplikasi   (ditarik / diimpor / diketik)
 *   DARI MANA  kandidatnya datang            (Glints / LinkedIn / referensi / …)
 *
 * Yang dijawab kolom ini sekarang **hanya yang kedua**. "Diketik manual" bukan
 * sumber — itu cara masuknya, dan sudah terbaca dari jejak lain (`importedById`,
 * `imapUid`, awalan `manual:` pada `externalId`). Menyimpannya sebagai sumber
 * berarti seluruh lamaran ketikan tercatat berasal dari tempat yang sama,
 * padahal justru merekalah yang paling beragam asalnya.
 *
 * `MANUAL` **tidak dihapus** dari enum — baris lama masih memakainya, dan
 * menghapus nilai enum Postgres menuntut seluruh kolom yang memakainya dibuat
 * ulang. Ia cuma berhenti ditawarkan di layar, dan tulisannya di layar
 * mengatakan apa adanya: "Diketik manual (lama)".
 */

export type SumberLamaran =
  | 'EMAIL'
  | 'REFERENSI'
  | 'GLINTS'
  | 'JOBSTREET'
  | 'PINTARNYA'
  | 'LINKEDIN'
  | 'LAINNYA'
  /** Nilai lama, tidak ditawarkan lagi. Lihat catatan di kepala berkas. */
  | 'MANUAL';

/**
 * Yang boleh DIPILIH HRD di formulir ketik manual.
 *
 * `EMAIL` sengaja **tidak** ada di sini: ia ditetapkan sendiri saat lamarannya
 * ditarik dari mailbox. Menawarkannya sebagai pilihan berarti lamaran ketikan
 * bisa tercatat "dari email" padahal tidak ada satu pun email yang pernah
 * ditarik — dan sesudah itu tombol "buka di sumbernya" menunjuk pesan yang tidak
 * ada.
 *
 * `MANUAL` juga tidak: lihat catatan di kepala berkas.
 */
export type SumberPilihan = Exclude<SumberLamaran, 'EMAIL' | 'MANUAL'>;

export const SUMBER_PILIHAN: readonly { kunci: SumberPilihan; label: string }[] = [
  { kunci: 'REFERENSI', label: 'Referensi' },
  { kunci: 'GLINTS', label: 'Glints' },
  { kunci: 'JOBSTREET', label: 'Jobstreet' },
  { kunci: 'PINTARNYA', label: 'Pintarnya' },
  { kunci: 'LINKEDIN', label: 'LinkedIn' },
  { kunci: 'LAINNYA', label: 'Lainnya' },
];

/** Tulisan di layar untuk SEMUA nilai, termasuk yang tidak bisa dipilih lagi. */
export const LABEL_SUMBER: Record<SumberLamaran, string> = {
  EMAIL: 'Email',
  REFERENSI: 'Referensi',
  GLINTS: 'Glints',
  JOBSTREET: 'Jobstreet',
  PINTARNYA: 'Pintarnya',
  LINKEDIN: 'LinkedIn',
  LAINNYA: 'Lainnya',
  MANUAL: 'Diketik manual (lama)',
};

/**
 * Sumber yang menuntut keterangan tambahan.
 *
 * Hanya `LAINNYA`. "Lainnya" tanpa menyebutkan apa tidak lebih berguna daripada
 * tidak diisi sama sekali — dan pertanyaan "dari mana sebenarnya orang ini"
 * datang justru saat HRD hendak menakar saluran mana yang layak dibayar.
 */
export function perluKeterangan(sumber: SumberLamaran): boolean {
  return sumber === 'LAINNYA';
}

/**
 * Sebutan lengkap satu sumber, siap ditampilkan.
 *
 * Keterangan "lainnya" ditulis di dalam kurung, bukan menggantikan labelnya:
 * kalau menggantikan, saluran karangan HRD berjajar di kolom yang sama dengan
 * nama-nama baku dan tidak ada cara membedakan mana yang termasuk daftar resmi.
 */
export function sebutanSumber(
  sumber: SumberLamaran,
  keterangan: string | null | undefined,
): string {
  const teks = (keterangan ?? '').trim().replace(/\s+/g, ' ');
  if (!perluKeterangan(sumber) || !teks) return LABEL_SUMBER[sumber];
  return `${LABEL_SUMBER[sumber]} — ${teks}`;
}

/**
 * Memeriksa pasangan sumber + keterangannya.
 *
 * Dipakai layar DAN server. Mengembalikan pesan yang bisa dibaca orang, atau
 * `null` kalau tidak ada masalah — bentuk yang sama dengan pemeriksa lain di
 * repo ini.
 */
export function periksaSumber(
  sumber: SumberLamaran,
  keterangan: string | null | undefined,
): string | null {
  if (!perluKeterangan(sumber)) return null;
  const teks = (keterangan ?? '').trim();
  if (teks.length < 2) {
    return 'Sumber “Lainnya” harus disebutkan — tulis dari mana kandidat ini datang.';
  }
  return null;
}
