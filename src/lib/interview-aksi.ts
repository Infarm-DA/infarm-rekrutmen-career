import type { TabLamaran } from './tahap';

/**
 * Aksi baru di tab Interview (9j, Tahap 4 rencana 9j) — SATU aturan untuk
 * tombol baris, aksi massal, dan server. Murni (tanpa database, jam sekarang
 * diterima sebagai argumen), dikunci `npm run cek:tahap`.
 *
 * - **Tandai tidak hadir** hanya SESUDAH jam mulai interview (jawaban benturan
 *   7): sebelum jam itu tidak ada yang bisa "tidak hadir".
 * - **Hapus tanda** hanya kalau bertanda — dari HRD maupun dari penilai
 *   (jawaban benturan 5: HRD boleh menghapus, tercatat di riwayat).
 * - **Pindahkan ke Offering** hanya kalau jadwalnya SUDAH DIMULAI (jawaban
 *   benturan 9), dan tidak untuk yang bertanda tidak hadir: orang yang tidak
 *   datang belum diwawancarai — jadwalkan ulang, atau hapus tandanya dulu kalau
 *   tanda itu keliru.
 *
 * Sebabnya selalu kalimat yang bisa dibaca HRD: aksi massal melewati yang tidak
 * memenuhi syarat beserta sebabnya (pola 9g), dan server mengembalikannya
 * sebagai 409 — yang dihitung "dilewati", bukan "gagal".
 */

export type DasarAksiInterview = {
  tab: TabLamaran;
  interviewAt: Date | null;
  /** Bertanda tidak hadir — HRD atau penilai (`tandaTidakHadir()`). */
  tidakHadir: boolean;
};

export type BolehAksi = { boleh: true } | { boleh: false; sebab: string };

/** Jam mulai interview sudah lewat (atau tepat sekarang). */
export function interviewSudahMulai(interviewAt: Date | null, sekarang: Date): boolean {
  return interviewAt !== null && interviewAt.getTime() <= sekarang.getTime();
}

function dasarJadwal(d: DasarAksiInterview, sekarang: Date): BolehAksi {
  if (d.tab !== 'INTERVIEW') return { boleh: false, sebab: 'Hanya untuk kandidat di tab Interview.' };
  if (!d.interviewAt) return { boleh: false, sebab: 'Belum ada jadwal interview.' };
  if (!interviewSudahMulai(d.interviewAt, sekarang)) {
    return { boleh: false, sebab: 'Interviewnya belum dimulai.' };
  }
  return { boleh: true };
}

export function bolehTandaiTidakHadir(d: DasarAksiInterview, sekarang: Date): BolehAksi {
  const j = dasarJadwal(d, sekarang);
  if (!j.boleh) return j;
  if (d.tidakHadir) return { boleh: false, sebab: 'Sudah bertanda tidak hadir.' };
  return { boleh: true };
}

export function bolehHapusTidakHadir(d: DasarAksiInterview): BolehAksi {
  if (d.tab !== 'INTERVIEW') return { boleh: false, sebab: 'Hanya untuk kandidat di tab Interview.' };
  if (!d.tidakHadir) return { boleh: false, sebab: 'Kandidat ini tidak bertanda tidak hadir.' };
  return { boleh: true };
}

export function bolehPindahOffering(d: DasarAksiInterview, sekarang: Date): BolehAksi {
  const j = dasarJadwal(d, sekarang);
  if (!j.boleh) return j;
  if (d.tidakHadir) {
    return {
      boleh: false,
      sebab: 'Bertanda tidak hadir. Pilih “Jadwalkan ulang”, atau “Hapus tanda tidak hadir” kalau tandanya keliru.',
    };
  }
  return { boleh: true };
}

/**
 * Hasil interview yang menyatakan interview SUDAH TERJADI — Lolos (= ke
 * Offering), Lanjut putaran berikutnya, Tidak hadir — hanya sesudah jam mulai
 * (T087, keputusan pemilik 16 November 2026). Dulu yang dijaga hanya tombol
 * "Pindahkan ke Offering"; `INTERVIEW_OUTCOME` di route sesi tidak memeriksa jam
 * sama sekali, jadi panggilan langsung bisa melewatinya. "Tidak lolos" tidak
 * dijaga: keputusan menolak boleh diambil sebelum interview.
 */
export function bolehHasilInterview(
  hasil: 'PASSED' | 'NEXT_ROUND' | 'NO_SHOW' | 'FAILED' | null,
  interviewAt: Date | null,
  sekarang: Date,
): BolehAksi {
  if (hasil !== 'PASSED' && hasil !== 'NEXT_ROUND' && hasil !== 'NO_SHOW') return { boleh: true };
  if (!interviewAt) return { boleh: false, sebab: 'Belum ada jadwal interview.' };
  if (!interviewSudahMulai(interviewAt, sekarang)) return { boleh: false, sebab: 'Interviewnya belum dimulai.' };
  return { boleh: true };
}

// ============================================================
// Offering: satu jalan untuk kandidat yang menolak (T065, keputusan pemilik
// 16 November 2026). Penawaran SUDAH DIKIRIM → "Kandidat menolak tawaran"
// (alasan penolakan penawaran). Belum dikirim → "Mengundurkan diri" seperti
// tahap lain. Dulu keduanya tersedia di Offering dengan daftar alasan berbeda,
// jadi alasan "gaji" bisa tercatat di dua tempat yang tidak dijumlahkan.
// ============================================================

type StatusTawaran = 'PREPARED' | 'SENT' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN' | null;

export const PESAN_TAWARAN_BELUM_DIKIRIM = 'Penawaran belum dikirim. Catat lewat Mengundurkan diri.';
export const PESAN_MUNDUR_DI_OFFERING = 'Kandidat di Offering dicatat lewat "Kandidat menolak tawaran".';

/** Status penawaran boleh dijadikan DECLINED? Hanya dari SENT (atau menyunting yang sudah DECLINED). */
export function bolehTolakTawaran(statusBaru: StatusTawaran, statusLama: StatusTawaran): boolean {
  if (statusBaru !== 'DECLINED') return true;
  return statusLama === 'SENT' || statusLama === 'DECLINED';
}

/** Di tab ini, menolak dicatat lewat "Kandidat menolak tawaran", bukan "Mengundurkan diri"? */
export function mundurLewatTolakTawaran(tab: string, statusTawaran: StatusTawaran): boolean {
  return tab === 'OFFERING' && statusTawaran === 'SENT';
}
