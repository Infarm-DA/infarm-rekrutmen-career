/**
 * "Tidak lolos" dan "Cadangan" di tab mana pun (21 Oktober 2026).
 *
 * Keputusan HRD bagian 7 (`docs/keputusan-alur-ui-2026-10.md`): keduanya ada di
 * menu ⋯ SETIAP tab. Yang dikerjakannya berbeda per keadaan — membatalkan link
 * tes yang belum disentuh, mencatat keputusan atas jawaban prescreening,
 * mencatat keputusan atas hasil psikotes, atau sekadar menutup lamarannya —
 * dan aturan memilihnya ada DI SINI, satu tempat, dipakai layar DAN server.
 *
 * MURNI: tanpa database, tanpa impor nilai (hanya tipe). Layar memanggilnya
 * dari data baris yang sudah dimuat; server memanggilnya dari baris yang
 * dibaca ulang saat tombolnya ditekan. Kalau keduanya punya aturannya sendiri,
 * tombol yang tampil di layar ditolak server — atau lebih buruk, server
 * menerima yang layar sembunyikan. Diuji `npm run cek:tahap`.
 */
import type { KeadaanBaris, TabLamaran } from './tahap';

/** Jalan yang ditempuh "Tidak lolos" untuk satu kandidat. */
export type JalurTidakLolos =
  /** Lamaran ditutup (IGNORED) — menang atas jejak apa pun. */
  | 'ABAIKAN'
  /** Link tes belum disentuh: sesinya dibatalkan. */
  | 'TOLAK_SEBELUM_TES'
  /** Jawaban prescreening sudah masuk: keputusan tinjauannya TIDAK_LOLOS. */
  | 'TOLAK_PRESCREENING'
  /**
   * Prescreening lewat WhatsApp (20 Oktober 2026, siang): keputusannya dicatat
   * HRD — jawabannya ada di WhatsApp — di baris PRESCREENING_WA, lewat pop-up
   * "Catat keputusan".
   */
  | 'TOLAK_PRESCREENING_WA'
  /** Ada tes yang selesai: keputusan hasil psikotesnya REJECTED. */
  | 'TOLAK_HASIL_TES';

export type DasarTidakLolos = {
  tab: TabLamaran;
  keadaan: KeadaanBaris;
  adaSesi: boolean;
  /** Formulir data diri belum diisi, tes belum dimulai, belum ada keputusan. */
  bolehTolakSebelumTes: boolean;
  /** Berapa tes psikotes yang sudah selesai. */
  tesSelesai: number;
  /** Tautan prescreening terakhir sudah dijawab (setuju ATAU tidak bersedia). */
  prescreeningDijawab: boolean;
  /** Prescreening terakhir lewat WhatsApp — WA sudah dibuka atau keputusannya dicatat. */
  prescreeningWa: boolean;
  /** Prescreening terakhir lewat APLIKASI (tautan `/s/`), dijawab atau belum. */
  prescreeningAplikasi: boolean;
  /** Tautan ujian/tes teknis terakhir sudah dijawab. */
  ujianDijawab: boolean;
};

export type PilihanTidakLolos =
  | { boleh: true; jalur: JalurTidakLolos; alasanWajib: boolean }
  | { boleh: false; sebab: string };

/**
 * Sudah ada hasil yang ditinjau — jawaban prescreening, tes yang selesai, atau
 * jawaban tes teknis. Inilah yang membuat alasan WAJIB (keputusan HRD bagian
 * 7): menggugurkan orang yang hasilnya sudah dibaca tanpa menyebut sebabnya
 * meninggalkan pertanyaan yang datang berbulan-bulan kemudian tanpa jawaban.
 */
export function adaHasilDitinjau(d: DasarTidakLolos): boolean {
  // Prescreening WhatsApp yang sudah dikirim dihitung punya hasil: jawabannya
  // mungkin sudah ada di WhatsApp HRD, dan aplikasi tidak bisa tahu sebaliknya.
  return d.prescreeningDijawab || d.prescreeningWa || d.tesSelesai > 0 || d.ujianDijawab;
}

/**
 * "Catat keputusan" prescreening WhatsApp boleh dibuka atau tidak (20 Oktober
 * 2026, siang). Di tab Lolos CV, untuk kandidat yang BELUM memegang tautan
 * prescreening aplikasi — termasuk yang belum dikirimi lewat aplikasi sama
 * sekali, karena HRD boleh mengirim dari ponselnya sendiri. Yang memegang
 * tautan `/s/` tetap mode aplikasi sampai keputusannya dicatat lewat "Tinjau
 * jawaban".
 */
export function bolehCatatKeputusanWa(d: DasarTidakLolos): boolean {
  return d.tab === 'LOLOS_CV' && !d.prescreeningAplikasi;
}

/** Tab sesudah psikotes — di sana hasil selalu sudah pernah dibaca orang. */
const SESUDAH_PSIKOTES: readonly TabLamaran[] = [
  'TES_TEKNIS',
  'INTERVIEW',
  'HASIL_INTERVIEW',
  'OFFERING',
  'BERGABUNG',
];

export function pilihTidakLolos(d: DasarTidakLolos): PilihanTidakLolos {
  if (d.tab === 'TIDAK_LOLOS') return { boleh: false, sebab: 'Kandidat ini sudah tidak lolos.' };
  if (d.tab === 'MENGUNDURKAN_DIRI') {
    return { boleh: false, sebab: 'Kandidat ini mengundurkan diri. Kalau keliru, pakai “Batalkan mengundurkan diri” dulu.' };
  }

  const wajib = adaHasilDitinjau(d) || SESUDAH_PSIKOTES.includes(d.tab);

  if (d.tab === 'LOLOS_CV' && d.prescreeningDijawab) {
    return { boleh: true, jalur: 'TOLAK_PRESCREENING', alasanWajib: true };
  }
  if (d.tab === 'LOLOS_CV' && d.prescreeningWa) {
    return { boleh: true, jalur: 'TOLAK_PRESCREENING_WA', alasanWajib: true };
  }

  if (d.tab === 'PSIKOTES' && d.adaSesi) {
    // Aturan lama (22 September 2026) tetap: link yang belum disentuh boleh
    // dibatalkan, dan alasannya wajib — sesinya ikut dibatalkan.
    if (d.bolehTolakSebelumTes) return { boleh: true, jalur: 'TOLAK_SEBELUM_TES', alasanWajib: true };
    if (d.keadaan === 'SIAP_DITINJAU' || (d.tesSelesai > 0 && d.keadaan === 'KEDALUWARSA')) {
      return { boleh: true, jalur: 'TOLAK_HASIL_TES', alasanWajib: true };
    }
    // Kedaluwarsa setelah formulir diisi / tes dimulai, tanpa satu pun tes
    // selesai (2 November 2026, permintaan HRD): linknya sudah mati, jadi tidak
    // ada orang yang dihentikan di tengah jalan — dan tanpa ini satu-satunya
    // pintu adalah "Buka kembali". Jalurnya sama dengan link yang belum
    // disentuh: sesinya dibatalkan, tidak ada hasil yang diputuskan.
    if (d.keadaan === 'KEDALUWARSA') return { boleh: true, jalur: 'TOLAK_SEBELUM_TES', alasanWajib: true };
    // Orang yang sudah mulai dan linknya masih hidup tidak dihentikan di
    // tengah jalan — tunggu tesnya selesai, lalu putuskan lewat "Tinjau hasil".
    return {
      boleh: false,
      sebab: 'Sedang mengerjakan psikotes — tunggu selesai, lalu putuskan lewat "Tinjau hasil".',
    };
  }

  return { boleh: true, jalur: 'ABAIKAN', alasanWajib: wajib };
}

/**
 * Tidak lolos MASSAL hanya untuk yang belum punya hasil untuk ditinjau
 * (keputusan HRD bagian 7): Inbox, Lolos CV yang belum menjawab, Psikotes yang
 * belum mulai. Meninjau borongan bukan meninjau.
 */
export function bolehTidakLolosMassal(d: DasarTidakLolos): boolean {
  const p = pilihTidakLolos(d);
  if (!p.boleh) return false;
  if (d.tab === 'BELUM_SCREENING') return true;
  if (d.tab === 'LOLOS_CV') return p.jalur === 'ABAIKAN' && !adaHasilDitinjau(d);
  if (d.tab === 'PSIKOTES') return p.jalur === 'ABAIKAN' || p.jalur === 'TOLAK_SEBELUM_TES';
  // Cadangan yang belum punya hasil (ditahan di tahap CV) — aturan lama tab
  // Cadangan, tetap.
  if (d.tab === 'CADANGAN') return p.jalur === 'ABAIKAN' && !adaHasilDitinjau(d);
  return false;
}

/**
 * Cadangan umum (21 Oktober 2026): boleh di setiap tab perjalanan. Yang sudah
 * cadangan, mundur, atau tidak lolos tidak bisa dicadangkan lagi — keluar dari
 * tab tertutup lewat tombol pembatalnya masing-masing.
 */
export function bolehCadangan(tab: TabLamaran): { boleh: true } | { boleh: false; sebab: string } {
  if (tab === 'CADANGAN') return { boleh: false, sebab: 'Kandidat ini sudah cadangan.' };
  if (tab === 'TIDAK_LOLOS') return { boleh: false, sebab: 'Kandidat ini sudah tidak lolos.' };
  if (tab === 'MENGUNDURKAN_DIRI') return { boleh: false, sebab: 'Kandidat ini mengundurkan diri.' };
  return { boleh: true };
}

/**
 * Jalan "Lolos, lanjut …" di Tinjau hasil, per tab (9i butir 13, 30 Oktober 2026).
 *
 *   Psikotes    keputusan sesi `INTERVIEW` (lolos psikotes)
 *   Tes teknis  keputusan atas JAWABAN tes teknis (`LANJUT`) — keputusan sesi
 *               `INTERVIEW` sudah tercatat sejak lolos psikotes, dan mengulanginya
 *               ditolak (BUG-005). Hanya setelah jawabannya masuk.
 *
 * Alur lama saja; alur gabung (9i) memakai aturannya sendiri. Dipakai layar DAN
 * kedua route (sesi `DECIDE`, jawaban screening).
 */
export type JalurLolosTes =
  | { boleh: true; jalur: 'KEPUTUSAN_SESI' | 'JAWABAN_UJIAN' }
  | { boleh: false; sebab: string };

export const PESAN_LOLOS_TES_TEKNIS =
  'Kandidat ini sudah lolos psikotes. Untuk meloloskan tes teknis, pakai “Lolos, lanjut interview” ' +
  'di Tinjau hasil — keputusannya dicatat atas jawaban tes teknisnya.';

export function jalurLolosTes(d: { tab: TabLamaran; ujianDijawab: boolean }): JalurLolosTes {
  if (d.tab === 'PSIKOTES') return { boleh: true, jalur: 'KEPUTUSAN_SESI' };
  if (d.tab === 'TES_TEKNIS') {
    return d.ujianDijawab
      ? { boleh: true, jalur: 'JAWABAN_UJIAN' }
      : { boleh: false, sebab: 'Jawaban tes teknis belum masuk. Kandidat bisa diloloskan setelah menjawab.' };
  }
  return { boleh: false, sebab: 'Keputusan lolos hanya di tab Psikotes atau Tes teknis.' };
}
