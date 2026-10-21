import { ScoringMethod, TestType } from '@prisma/client';
import {
  BELBIN_POINTS_PER_ITEM,
  belbinAnswerSchema,
  discAnswerSchema,
  papiAnswerSchema,
} from './validation';

/**
 * Boleh tidak kandidat MENEKAN KIRIM pada satu attempt (21 Oktober 2026,
 * temuan I2).
 *
 * Murni — tanpa database, tanpa env — supaya `npm run cek:sesi` bisa mengujinya.
 * Dipakai route `submit`. Status attempt dan batas waktu luarnya sudah
 * diperiksa route lebih dulu; yang dijaga di sini aturan per tes yang selama
 * ini HANYA ada di layar:
 *
 * | Tes | Tombol kirim di layar | Yang diperiksa |
 * |---|---|---|
 * | DISC · PAPI · Belbin | hanya kalau semua soal lengkap (`AksiKirim`, keputusan HRD 14 Agustus 2026) | setiap soal yang tampil punya jawaban yang sah DAN lengkap |
 * | Kraepelin kotak | hanya setelah soal terakhir (8 September 2026) | soal terakhir sudah dijawab, ATAU lamanya tes sudah lewat menurut server |
 * | CFIT | hanya di bagian terakhir (14 September 2026) | bagian terakhir sudah dimulai |
 *
 * **Penutupan karena waktu habis TIDAK lewat sini** — ia lewat
 * `assertAttemptOpen()`/`closeAttempt(…, 'TIMEOUT')`, dan jawaban yang belum
 * lengkap tetap terkirim apa adanya. Yang ditolak cuma menutup tes LEBIH AWAL
 * sebelum syaratnya terpenuhi, yang hanya mungkin lewat panggilan langsung ke API.
 *
 * Simulasi rekam video dikecualikan untuk Kraepelin: tombol "Selesai latihan"
 * memang ada di sana kapan saja. Untuk DISC/PAPI/Belbin syaratnya tetap berlaku,
 * dihitung atas soal yang SUDAH DIPOTONG — pemanggil menyerahkan daftar yang sama
 * dengan halaman tes.
 */

export type BahanKirim = {
  jenis: TestType;
  metode: ScoringMethod;
  /** Simulasi mode rekam video (`simulasiRekamVideo()`). */
  rekamVideo: boolean;
  /** Soal yang TAMPIL di layar — sudah dipotong untuk simulasi, urut nomor. */
  soal: { id: string; itemNumber: number }[];
  jawaban: { testItemId: string; answer: unknown }[];
  /** Jam server saat "Mulai" ditekan. */
  mulaiPada: Date | null;
  sekarang: Date;
  /** Kraepelin kotak: lamanya tes sungguhan (config), bukan batas luar attempt. */
  durasiTesDetik: number | null;
  /** CFIT: nomor bagian menurut config. */
  bagianCfit: number[];
  /** CFIT: nomor bagian yang sudah punya baris `attempt_sections`. */
  bagianDimulai: number[];
};

export type IzinKirim = { boleh: true } | { boleh: false; sebab: string };

/**
 * Kelonggaran jam untuk "lamanya tes sudah lewat" pada Kraepelin kotak, detik.
 * Runner menghitung delapan menitnya dari jam server yang dikirim saat halaman
 * dibuka, jadi ia selalu sedikit TERLAMBAT dari server, tidak pernah lebih cepat;
 * lima detik cuma jaring pengaman. Tidak ada yang bisa dikerjakan dalam lima
 * detik yang mengubah skala 1–7.
 */
export const KELONGGARAN_KIRIM_DETIK = 5;

/** Satu jawaban DISC/PAPI/Belbin sah DAN lengkap — definisi yang sama dengan `allDone` di runner. */
export function jawabanLengkap(jenis: TestType, answer: unknown): boolean {
  if (jenis === TestType.DISC) {
    const d = discAnswerSchema.safeParse(answer);
    return d.success && !!d.data.most && !!d.data.least;
  }
  if (jenis === TestType.PAPI_KOSTICK) {
    const p = papiAnswerSchema.safeParse(answer);
    return p.success && p.data.choice !== null;
  }
  if (jenis === TestType.BELBIN) {
    const b = belbinAnswerSchema.safeParse(answer);
    if (!b.success) return false;
    const total = Object.values(b.data.allocations).reduce((n, v) => n + v, 0);
    return total === BELBIN_POINTS_PER_ITEM;
  }
  return true;
}

const HARUS_LENGKAP: TestType[] = [TestType.DISC, TestType.PAPI_KOSTICK, TestType.BELBIN];

export function bolehKirimAttempt(b: BahanKirim): IzinKirim {
  const perSoal = new Map(b.jawaban.map((j) => [j.testItemId, j.answer]));

  if (HARUS_LENGKAP.includes(b.jenis)) {
    if (b.soal.length === 0) return { boleh: false, sebab: 'BANK_SOAL_KOSONG' };
    const kurang = b.soal.filter((s) => !perSoal.has(s.id) || !jawabanLengkap(b.jenis, perSoal.get(s.id)));
    return kurang.length === 0
      ? { boleh: true }
      : { boleh: false, sebab: `BELUM_LENGKAP:${kurang.length}` };
  }

  if (b.metode === ScoringMethod.KRAEPELIN_GRID_ACCURACY) {
    if (b.rekamVideo) return { boleh: true };
    const terakhir = b.soal[b.soal.length - 1];
    if (terakhir && perSoal.has(terakhir.id)) return { boleh: true };
    if (b.mulaiPada && b.durasiTesDetik !== null) {
      const berjalanDetik = (b.sekarang.getTime() - b.mulaiPada.getTime()) / 1000;
      if (berjalanDetik + KELONGGARAN_KIRIM_DETIK >= b.durasiTesDetik) return { boleh: true };
    }
    return { boleh: false, sebab: 'MASIH_ADA_SOAL' };
  }

  if (b.jenis === TestType.CFIT) {
    if (b.bagianCfit.length === 0) return { boleh: false, sebab: 'TANPA_BAGIAN' };
    const terakhir = Math.max(...b.bagianCfit);
    return b.bagianDimulai.includes(terakhir)
      ? { boleh: true }
      : { boleh: false, sebab: 'BELUM_BAGIAN_TERAKHIR' };
  }

  // Kraepelin bentuk kolom (tidak aktif) dan jenis lain: cukup status & waktu.
  return { boleh: true };
}
