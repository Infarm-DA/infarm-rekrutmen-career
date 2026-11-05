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
      sebab: 'Bertanda tidak hadir — pilih “Jadwalkan ulang”, atau “Hapus tanda tidak hadir” kalau tandanya keliru.',
    };
  }
  return { boleh: true };
}
