/**
 * Jam interview yang sudah lewat (review HRD 1 Desember 2026, #2).
 *
 * HRD yang mewawancara kandidat walk-in pagi itu tidak bisa mencatatnya: jam
 * yang sudah lewat ditolak, dan "Pindahkan ke Offering" baru terbuka saat jam
 * interview tiba. Sekarang jam LAMPAU boleh, tapi HANYA kalau pilihan kabarnya
 * "Sudah dikabari di luar aplikasi" — di situ aplikasi tidak mengirim undangan
 * ke kandidat untuk interview yang sudah terjadi. Pilihan lain tetap menolak.
 *
 * Murni (tanpa database), dipakai layar DAN server — `cek:jadwal`.
 */

/** Kalimat di jendela jadwal. Satu sumber, dikunci `cek:jadwal`. */
export const KALIMAT_JAM_LAMPAU =
  "Interview sudah terjadi? Pilih 'Sudah dikabari di luar aplikasi' untuk mencatat jam yang sudah lewat.";

/** Penolakan untuk pilihan kabar selain "di luar aplikasi" — bunyinya sama dengan layar lama. */
export const PESAN_JAM_LEWAT = 'Jam itu sudah lewat.';

/** Kabar yang boleh dipakai untuk jam lampau. */
export const KABAR_LAMPAU = 'LUAR';

const WIB_MS = 7 * 60 * 60 * 1000;

/** "YYYY-MM-DD" menurut WIB. */
export function tanggalWib(d: Date): string {
  return new Date(d.getTime() + WIB_MS).toISOString().slice(0, 10);
}

/** "1 Des 2026" — untuk pesan penolakan. */
function tulisTanggal(d: Date): string {
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
}

export function jamLampau(mulai: Date, sekarang: Date): boolean {
  return mulai.getTime() <= sekarang.getTime();
}

/**
 * - jam lampau + kabar selain `LUAR` (termasuk tanpa kabar) → ditolak, `PESAN_JAM_LEWAT`;
 * - jam lampau + `LUAR` → boleh, asal TANGGALNYA (hari WIB) tidak sebelum tanggal
 *   lamaran masuk — yang diminta pemilik tanggal, bukan jam;
 * - jam yang akan datang → selalu boleh (aturan lama, tidak berubah).
 */
/** Jam lampau tidak mengirim email ke kandidat — link formulir hanya lewat antrean WhatsApp. */
export const PESAN_LAMPAU_TANPA_EMAIL =
  'Untuk interview yang sudah terjadi, aplikasi tidak mengirim email ke kandidat. Kirim link formulir lewat WhatsApp.';

export function periksaJamInterview(a: {
  mulai: Date;
  sekarang: Date;
  kabar: string | null | undefined;
  diterima: Date | null | undefined;
}): { ok: true } | { ok: false; sebab: string } {
  if (!jamLampau(a.mulai, a.sekarang)) return { ok: true };
  if (a.kabar !== KABAR_LAMPAU) return { ok: false, sebab: PESAN_JAM_LEWAT };
  if (a.diterima && tanggalWib(a.mulai) < tanggalWib(a.diterima)) {
    return { ok: false, sebab: `Tanggal interview tidak boleh sebelum lamaran masuk (${tulisTanggal(a.diterima)}).` };
  }
  return { ok: true };
}
