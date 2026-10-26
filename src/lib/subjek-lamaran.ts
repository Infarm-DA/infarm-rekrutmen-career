/**
 * Membaca subjek email lamaran — MURNI, tanpa database dan tanpa mailbox,
 * supaya `npm run cek:subjek` bisa mengujinya. Dipakai penarikan email
 * (`mailbox.ts`) dan `cek:mail`.
 *
 * ## Dua pertanyaan yang berbeda, dan jangan disatukan
 *
 * ```
 * DIKENALI   subjeknya berbentuk lamaran → ikut ditarik walau tidak bertanda
 * SESUAI     tepat tiga bagian: "Lamaran", posisi, nama → nama & posisi dipakai
 * ```
 *
 * "Dikenali" adalah aturan penarikan yang sudah berlaku sejak 8 September 2026
 * (empat pola di bawah) dan **tidak diubah**: kalau ikut diperketat, email yang
 * selama ini ditarik berhenti masuk tanpa satu pun error.
 *
 * "Sesuai" (26 Oktober 2026, keputusan HRD) lebih ketat: subjek yang terpecah
 * jadi EMPAT bagian atau lebih — "Lamaran_Data_Analyst_Ainur" — tidak ditebak
 * dan bagiannya tidak digabung. Di sana tidak ada bacaan yang pasti benar
 * ("Data" + "Analyst_Ainur"? "Data_Analyst" + "Ainur"?), dan posisi yang salah
 * baca menentukan paket tes pelamar berikutnya.
 */

const rapikan = (v: string) => v.replace(/\s+/g, ' ').trim();

/** Balasan dan penerusan bukan lamaran baru — menariknya membuat kartu ganda. */
function balasan(teks: string): boolean {
  return /^\s*(re|fwd|fw|balasan|bls)\s*:/i.test(teks);
}

/**
 * Subjek berbentuk lamaran — aturan penarikan lama, APA ADANYA.
 *
 * Pemisahnya tanda hubung atau garis bawah, berspasi maupun rapat; pemisah yang
 * dicampur ditolak. Yang dikenali di sini belum tentu "sesuai" — lihat
 * `bacaSubjekLamaran()`.
 */
export function subjekLamaranDikenali(subject?: string | null): boolean {
  const teks = (subject ?? '').trim();
  if (!teks || balasan(teks)) return false;
  const cocok =
    teks.match(/^lamaran\s+[-–—]\s+(.+?)\s+[-–—]\s+(.+)$/i) ??
    teks.match(/^lamaran\s+_\s+(.+?)\s+_\s+(.+)$/i) ??
    teks.match(/^lamaran\s*[-–—]\s*([^-–—]+?)\s*[-–—]\s*(.+)$/i) ??
    teks.match(/^lamaran\s*_\s*([^_]+?)\s*_\s*(.+)$/i);
  if (!cocok) return false;
  const posisi = rapikan(cocok[1]);
  const nama = rapikan(cocok[2]);
  return posisi.length >= 2 && posisi.length <= 120 && nama.length >= 2 && nama.length <= 120;
}

/**
 * Pemisah yang dicoba, dan URUTANNYA menentukan hasil — jangan ditukar.
 *
 * Yang BERSPASI didahulukan: pada "Lamaran - Data_Analyst - Ainur" dan
 * "Lamaran - Front-End Developer - Ainur", pemisah sesungguhnya dikenali dari
 * spasi di kedua sisinya, jadi garis bawah/tanda hubung di dalam posisi tidak
 * ikut memotong.
 */
const PEMISAH: readonly RegExp[] = [/\s+[-–—]\s+/, /\s+_\s+/, /\s*[-–—]\s*/, /\s*_\s*/];

/**
 * Nama & posisi dari subjek yang SESUAI aturan — tepat tiga bagian, bagian
 * pertama "Lamaran" (besar-kecil huruf diabaikan). Selain itu null.
 *
 * Spasi berlebih dirapikan; besar-kecil huruf TIDAK diubah.
 */
export function bacaSubjekLamaran(subject?: string | null): { posisi: string; nama: string } | null {
  const teks = (subject ?? '').trim();
  if (!teks || balasan(teks)) return null;

  for (const pemisah of PEMISAH) {
    const bagian = teks.split(pemisah);
    if (bagian.length < 3 || !/^lamaran$/i.test(bagian[0].trim())) continue;
    // Empat bagian atau lebih = TIDAK sesuai — bagiannya tidak digabung, dan
    // tidak dicoba ditebak lewat pemisah lain. Dua bagian dibiarkan lanjut ke
    // pemisah berikutnya: "Lamaran - Data Analyst-Ainur" (spasi tidak rata)
    // sudah dikenali sejak dulu dan memang tiga bagian bertanda hubung.
    if (bagian.length > 3) return null;
    const posisi = rapikan(bagian[1]);
    const nama = rapikan(bagian[2]);
    // Potongan satu-dua huruf hampir pasti salah baca, bukan isi sungguhan.
    if (posisi.length < 2 || posisi.length > 120) return null;
    if (nama.length < 2 || nama.length > 120) return null;
    return { posisi, nama };
  }
  return null;
}

/** Panjang ketikan posisi yang disimpan saat subjeknya tidak sesuai. */
export const BATAS_KETIKAN_SUBJEK = 200;

/** Ketikan posisi untuk email yang subjeknya KOSONG sama sekali (keputusan HRD). */
export const TANPA_SUBJEK = '(tanpa subjek)';

/**
 * Isi kolom lamaran dari subjek + nama pengirim.
 *
 * | Subjek | PELAMAR | ketikan posisi | dicocokkan ke lowongan |
 * |---|---|---|---|
 * | sesuai | nama dari subjek | posisi dari subjek | ya |
 * | tidak sesuai | nama pengirim | SUBJEK UTUH | **tidak** — HRD memetakan sendiri |
 *
 * Subjek utuh disimpan sebagai ketikan supaya HRD membaca apa yang ditulis
 * pelamar di kolom Posisi, beserta penanda "belum dipetakan". Subjek kosong
 * tertulis `(tanpa subjek)` — kolom kosong terbaca seperti data yang hilang.
 */
export function isiDariSubjek(
  subject: string | null | undefined,
  namaPengirim: string | null,
): { applicantName: string | null; positionApplied: string | null; posisiDicocokkan: string | null } {
  const sesuai = bacaSubjekLamaran(subject);
  if (sesuai) return { applicantName: sesuai.nama, positionApplied: sesuai.posisi, posisiDicocokkan: sesuai.posisi };
  const utuh = rapikan(subject ?? '');
  return {
    applicantName: namaPengirim,
    positionApplied: utuh ? utuh.slice(0, BATAS_KETIKAN_SUBJEK) : TANPA_SUBJEK,
    posisiDicocokkan: null,
  };
}
