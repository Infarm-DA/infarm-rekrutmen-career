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
import { PESAN_PAKAI_TAMBAH_TES_TEKNIS, type KeadaanBaris, type TabLamaran } from './tahap';
import { PESAN_TES_TEKNIS_BELUM } from './alur-gabung';

/** Jalan yang ditempuh "Tidak lolos" untuk satu kandidat. */
export type JalurTidakLolos =
  /** Lamaran ditutup (IGNORED) — menang atas jejak apa pun. */
  | 'ABAIKAN'
  /** Link tes belum disentuh: sesinya dibatalkan. */
  | 'TOLAK_SEBELUM_TES'
  /** Jawaban prescreening sudah masuk: keputusan tinjauannya TIDAK_LOLOS. */
  | 'TOLAK_PRESCREENING'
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
  /**
   * Prescreening kandidat ini lewat WhatsApp — `modePrescreeningKandidat()`:
   * jejak terbaru menang atas mode lowongan (K3, 22 Oktober 2026).
   */
  modeWa: boolean;
  /** Lamaran sudah dipetakan ke lowongan (paket tahapnya terbaca). */
  dipetakan: boolean;
  /** Sesi alur gabung psikotes + tes teknis (9i). */
  alurGabung: boolean;
  /** Semua tes psikotes selesai (termasuk waktu habis); sesi tanpa psikotes = true. */
  psikotesSelesai: boolean;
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
 * Hasil APA yang sudah ada — kalimat untuk HRD (lamaran ganda, 28 November 2026).
 * Bahannya SAMA dengan `adaHasilDitinjau()`; null tepat saat fungsi itu false.
 * Contoh: "mengirim jawaban prescreening", "menyelesaikan 2 psikotes".
 */
export function sebutanHasil(d: DasarTidakLolos): string | null {
  const bagian: string[] = [];
  if (d.prescreeningDijawab) bagian.push('mengirim jawaban prescreening');
  else if (d.prescreeningWa) bagian.push('dikirimi prescreening WhatsApp (jawabannya mungkin sudah ada di WhatsApp HRD)');
  if (d.tesSelesai > 0) bagian.push(`menyelesaikan ${d.tesSelesai} psikotes`);
  if (d.ujianDijawab) bagian.push('mengirim jawaban tes teknis');
  return bagian.length ? bagian.join(' dan ') : null;
}

/** Tab sesudah psikotes — di sana hasil selalu sudah pernah dibaca orang. */
const SESUDAH_PSIKOTES: readonly TabLamaran[] = [
  'TES_TEKNIS',
  'INTERVIEW',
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
  // Prescreening lewat WhatsApp: jalur ABAIKAN biasa (keputusan 9g) — tidak ada
  // keputusan atau catatan yang ditulis ke baris PRESCREENING_WA. Alasannya tetap wajib.

  if (d.tab === 'PSIKOTES' && d.adaSesi) {
    // Aturan lama (22 September 2026) tetap: link yang belum disentuh boleh
    // dibatalkan, dan alasannya wajib — sesinya ikut dibatalkan.
    if (d.bolehTolakSebelumTes) return { boleh: true, jalur: 'TOLAK_SEBELUM_TES', alasanWajib: true };
    // Alur gabung (9i butir 17): tidak diputuskan sebelum tes teknis dijawab,
    // kecuali link kedaluwarsa.
    if (menungguTesTeknis(d)) return { boleh: false, sebab: PESAN_TES_TEKNIS_BELUM };
    // Kedaluwarsa sebelum selesai: Tidak lolos boleh walau belum ada tes yang selesai.
    if (d.alurGabung && d.keadaan === 'KEDALUWARSA') return { boleh: true, jalur: 'TOLAK_HASIL_TES', alasanWajib: true };
    if (d.keadaan === 'SIAP_DITINJAU' || (d.tesSelesai > 0 && d.keadaan === 'KEDALUWARSA')) {
      return { boleh: true, jalur: 'TOLAK_HASIL_TES', alasanWajib: true };
    }
    // Kedaluwarsa setelah formulir diisi / tes dimulai, tanpa satu pun tes
    // selesai (2 November 2026, permintaan HRD): linknya sudah mati, jadi tidak
    // ada orang yang dihentikan di tengah jalan — dan tanpa ini satu-satunya
    // pintu adalah Perpanjang link. Jalurnya sama dengan link yang belum
    // disentuh: sesinya dibatalkan, tidak ada hasil yang diputuskan.
    if (d.keadaan === 'KEDALUWARSA') return { boleh: true, jalur: 'TOLAK_SEBELUM_TES', alasanWajib: true };
    // Orang yang sudah mulai dan linknya masih hidup tidak dihentikan di
    // tengah jalan — tunggu tesnya selesai, lalu putuskan lewat "Tinjau hasil".
    return {
      boleh: false,
      sebab: 'Sedang mengerjakan psikotes. Tunggu selesai, lalu putuskan lewat "Tinjau hasil".',
    };
  }

  return { boleh: true, jalur: 'ABAIKAN', alasanWajib: wajib };
}

/**
 * Tidak lolos MASSAL. Aturan lama (keputusan HRD bagian 7): hanya untuk yang
 * belum punya hasil untuk ditinjau. Sejak keputusan 9g (30 Oktober 2026) HRD
 * meninjau satu per satu lalu menjalankan keputusannya secara massal — di Lolos
 * CV dan Psikotes termasuk yang sudah punya hasil. Tab lain mengikuti aturan lama.
 *
 * Dipakai layar DAN server: route lamaran memeriksanya untuk setiap permintaan
 * yang bertanda `massal`.
 */
export function bolehTidakLolosMassal(d: DasarTidakLolos): boolean {
  const p = pilihTidakLolos(d);
  if (!p.boleh) return false;
  if (d.tab === 'BELUM_SCREENING') return true;
  if (d.tab === 'LOLOS_CV') return true;
  // Psikotes (9g, Tahap 3 rencana 9i, 31 Oktober 2026): termasuk yang sudah punya
  // hasil. Yang sedang mengerjakan sudah ditolak `pilihTidakLolos()` di atas.
  if (d.tab === 'PSIKOTES') return true;
  // Interview (9j butir 3, jawaban benturan 10): pola tab Psikotes — satu alasan
  // untuk semua atau per kandidat, lewat konfirmasi akhir yang sama.
  if (d.tab === 'INTERVIEW') return true;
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
 * "Loloskan ke Psikotes" dari tab Lolos CV (keputusan 9g) —
 * satu aturan untuk tombol baris, aksi massal, dan server.
 *
 * - Mode WhatsApp: boleh tanpa keputusan "Lanjut" sebelumnya — perpindahannya
 *   sendiri yang mencatat keputusan itu (`putuskanPrescreeningWa()`), tanpa
 *   jawaban, sikap SoW, jam menjawab, maupun catatan. Yang belum dikirimi WA
 *   pun boleh: HRD bisa mengirim dari ponselnya sendiri.
 * - Mode aplikasi: TETAP memerlukan "Lanjut" atas jawaban yang sudah masuk —
 *   perpindahannya = keputusan "Lanjut" itu (`tinjauJawaban()`), jadi hanya
 *   boleh setelah kandidat menjawab. Yang belum menjawab tidak dipindahkan:
 *   memutuskan atas isian yang belum ada berarti jawaban yang datang
 *   belakangan tidak pernah dibaca siapa pun.
 *
 * Gerbang link psikotes (`bolehKirimPsikotes()`) tidak berubah: keduanya
 * meninggalkan keputusan LANJUT yang dibacanya.
 */
export type PilihanPindahPsikotes =
  | { boleh: true; jalur: 'WA' | 'APLIKASI' }
  | { boleh: false; sebab: string };

export function bolehPindahPsikotes(d: DasarTidakLolos): PilihanPindahPsikotes {
  if (d.tab !== 'LOLOS_CV') return { boleh: false, sebab: 'Kandidat ini sudah tidak di tab Lolos CV.' };
  if (!d.dipetakan) {
    return { boleh: false, sebab: 'Posisinya belum dipetakan. Petakan dulu lewat Detail kandidat → Edit.' };
  }
  if (d.prescreeningAplikasi) {
    if (!d.prescreeningDijawab) return { boleh: false, sebab: 'Belum menjawab prescreening. Tunggu jawabannya masuk.' };
    return { boleh: true, jalur: 'APLIKASI' };
  }
  if (d.modeWa) return { boleh: true, jalur: 'WA' };
  return { boleh: false, sebab: 'Prescreening lewat aplikasi belum dikirim. Kirim dulu, lalu tunggu jawabannya.' };
}

/** Cara mengabari yang dipilih di jendela Tidak lolos. */
export type KabarTidakLolos = 'EMAIL' | 'WHATSAPP' | 'TIDAK';

/**
 * Saluran yang BENAR-BENAR dipakai untuk SATU kandidat, atau null kalau ia
 * tidak dikabari. Email hanya berangkat kalau surat penolakan menyala dan
 * alamatnya ada; WhatsApp disiapkan untuk setiap kandidat (nomor yang tak
 * terbaca baru ketahuan di antrean).
 */
export function kabarTidakLolosUntuk(
  kabar: KabarTidakLolos,
  emailMenyala: boolean,
  punyaEmail: boolean,
): 'EMAIL' | 'WHATSAPP' | null {
  if (kabar === 'WHATSAPP') return 'WHATSAPP';
  if (kabar === 'EMAIL' && emailMenyala && punyaEmail) return 'EMAIL';
  return null;
}

export type KelompokPeringatanTidakLolos = {
  jenis: 'DIKABARI_EMAIL' | 'DIKABARI_WA' | 'TIDAK_BISA_DIBATALKAN';
  nama: string[];
  kalimat: string;
};

/**
 * Kalimat peringatan konfirmasi akhir Tidak lolos (keputusan HRD 30 Oktober
 * 2026, 9h) — dihitung dari KABAR, bukan status:
 *
 *   Email                          kabarnya langsung berangkat, tidak bisa ditarik
 *   WhatsApp                       disiapkan; setelah HRD kirim, tidak bisa ditarik
 *   tidak dikabari                 tidak bisa dibatalkan — di tahap mana pun, termasuk
 *                                  Inbox ("Buka lagi" lamaran sudah dibuang, 9i)
 *
 * Pilihan massal yang mencampurnya mendapat satu kalimat per kelompok, beserta
 * namanya. Urutannya tetap: Email, WhatsApp, lalu yang tidak dikabari.
 */
export function peringatanTidakLolos(args: {
  tahap: TabLamaran | null;
  kandidat: { nama: string; kabar: 'EMAIL' | 'WHATSAPP' | null }[];
}): KelompokPeringatanTidakLolos[] {
  const nama = (k: 'EMAIL' | 'WHATSAPP' | null) => args.kandidat.filter((x) => x.kabar === k).map((x) => x.nama);
  const email = nama('EMAIL');
  const wa = nama('WHATSAPP');
  const diam = nama(null);
  const hasil: KelompokPeringatanTidakLolos[] = [];
  if (email.length > 0) {
    hasil.push({
      jenis: 'DIKABARI_EMAIL',
      nama: email,
      kalimat: `Kabar penolakan akan langsung dikirim ke ${email.length} kandidat dan tidak bisa ditarik kembali.`,
    });
  }
  if (wa.length > 0) {
    hasil.push({
      jenis: 'DIKABARI_WA',
      nama: wa,
      kalimat: `Pesan penolakan WhatsApp disiapkan untuk ${wa.length} kandidat. Setelah Anda kirim, pesan tidak bisa ditarik kembali.`,
    });
  }
  if (diam.length > 0) {
    hasil.push({ jenis: 'TIDAK_BISA_DIBATALKAN', nama: diam, kalimat: 'Keputusan ini tidak bisa dibatalkan.' });
  }
  return hasil;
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
  'Kandidat ini sudah lolos psikotes. Untuk meloloskan tes teknis, pakai “Pindahkan ke Interview” ' +
  'di Tinjau hasil. Keputusannya dicatat atas jawaban tes teknisnya.';

export function jalurLolosTes(d: { tab: TabLamaran; ujianDijawab: boolean }): JalurLolosTes {
  if (d.tab === 'PSIKOTES') return { boleh: true, jalur: 'KEPUTUSAN_SESI' };
  if (d.tab === 'TES_TEKNIS') {
    return d.ujianDijawab
      ? { boleh: true, jalur: 'JAWABAN_UJIAN' }
      : { boleh: false, sebab: 'Jawaban tes teknis belum masuk. Kandidat bisa diloloskan setelah menjawab.' };
  }
  return { boleh: false, sebab: 'Keputusan lolos hanya di tab Psikotes atau Tes teknis.' };
}

/**
 * "Batalkan mengundurkan diri" (keputusan HRD 30 Oktober 2026, 9i): DITUTUP untuk
 * kandidat yang mundur dari tahap Psikotes / Tes teknis — sesudah alur gabung
 * dirilis, membatalkannya mengembalikan orang ke alur lama yang sudah tidak punya
 * jalan memprosesnya. Tahap lain tetap boleh. Dipakai layar DAN server.
 */
export function bolehBatalMundur(tahapKeluar: string | null): { boleh: true } | { boleh: false; sebab: string } {
  return tahapKeluar === 'PSIKOTES' || tahapKeluar === 'TES_TEKNIS'
    ? { boleh: false, sebab: 'Mundur dari tahap Psikotes / Tes teknis tidak bisa dibatalkan.' }
    : { boleh: true };
}

/**
 * Keputusan atas HASIL TES — "Pindahkan ke Interview" dan "Cadangkan" di kaki
 * Tinjau hasil dan aksi massal tab Psikotes (keputusan 9g, 30 Oktober 2026).
 * Satu aturan untuk tombol, aksi massal, dan route `DECIDE` — beda keduanya
 * hanya jumlah kandidat. "Tidak lolos" tetap lewat `pilihTidakLolos()`.
 *
 *   Psikotes   sedang dikerjakan (data diri sudah diisi / tes sudah dimulai, link
 *              hidup, belum semua selesai) → DIKUNCI sampai selesai; belum
 *              menyelesaikan satu tes pun → tidak bisa diputuskan (massal:
 *              dilewati beserta sebabnya). Kedaluwarsa dengan ≥1 tes selesai boleh.
 *   Tes teknis (alur lama) Pindahkan = keputusan atas jawaban tes teknis
 *              (`jalurLolosTes()`); Cadangkan = keputusan sesi, selalu boleh.
 *
 * Alur gabung 9i (Tahap 7) mengetatnya: setelah psikotes DAN tes teknis selesai,
 * kecuali link kedaluwarsa.
 */
export type BolehKeputusan = { boleh: true } | { boleh: false; sebab: string };

export function keputusanHasilTes(
  d: DasarTidakLolos,
  opsi: { tambahTesTeknis?: boolean } = {},
): { pindah: BolehKeputusan; cadangkan: BolehKeputusan } {
  const k = keputusanHasilTesDasar(d);
  // Kandidat sesi lama yang lowongannya memakai tes teknis (24 November 2026 sore,
  // `bolehTambahTesTeknisDiPsikotes()`): "Pindahkan ke Tes teknis" tidak ditawarkan
  // lagi — gantinya "Tambahkan tes teknis ke link", kandidat tetap di tab Psikotes.
  // Cadangkan tidak berubah.
  if (opsi.tambahTesTeknis && k.pindah.boleh) {
    return { ...k, pindah: { boleh: false, sebab: PESAN_PAKAI_TAMBAH_TES_TEKNIS } };
  }
  return k;
}

function keputusanHasilTesDasar(d: DasarTidakLolos): { pindah: BolehKeputusan; cadangkan: BolehKeputusan } {
  const tolak = (sebab: string): BolehKeputusan => ({ boleh: false, sebab });
  if (d.tab === 'TES_TEKNIS') {
    const j = jalurLolosTes({ tab: d.tab, ujianDijawab: d.ujianDijawab });
    return { pindah: j.boleh ? { boleh: true } : tolak(j.sebab), cadangkan: { boleh: true } };
  }
  if (d.tab !== 'PSIKOTES' || !d.adaSesi) {
    const s = tolak('Keputusan atas hasil tes hanya di tab Psikotes atau Tes teknis.');
    return { pindah: s, cadangkan: s };
  }
  const selesaiSemua = d.keadaan === 'SIAP_DITINJAU';
  const kedaluwarsa = d.keadaan === 'KEDALUWARSA';
  // Alur gabung (9i butir 17): psikotes selesai, tes teknis belum dijawab →
  // dikunci dengan kalimatnya sendiri. Kedaluwarsa sebelum selesai: Pindahkan
  // tidak boleh (yang boleh Tidak lolos / Cadangkan / Perpanjang link).
  if (menungguTesTeknis(d)) {
    const s = tolak(PESAN_TES_TEKNIS_BELUM);
    return { pindah: s, cadangkan: s };
  }
  const pindahGabungKedaluwarsa =
    d.alurGabung && kedaluwarsa && !selesaiSemua
      ? tolak('Link kedaluwarsa sebelum psikotes & tes teknis selesai. Pilih Tidak lolos, Cadangkan, atau Perpanjang link.')
      : null;
  const sedangMengerjakan = !selesaiSemua && !kedaluwarsa && !d.bolehTolakSebelumTes;
  // Alur gabung kedaluwarsa sebelum selesai (9i butir 2 & 17): Cadangkan boleh
  // walau belum ada tes yang selesai; Pindahkan tidak.
  if (pindahGabungKedaluwarsa) return { pindah: pindahGabungKedaluwarsa, cadangkan: { boleh: true } };
  if (sedangMengerjakan) {
    const s = tolak('Sedang mengerjakan psikotes. Tunggu selesai.');
    return { pindah: s, cadangkan: s };
  }
  // Lowongan tes teknis saja (sesi gabung tanpa psikotes): tes teknis yang
  // dijawab ADALAH hasilnya — sama dengan setHiringDecision(). Ditemukan uji
  // E2E 5 November 2026: kandidatnya tidak bisa dipindahkan ke Interview sama sekali.
  if (d.tesSelesai === 0 && !(d.alurGabung && d.ujianDijawab)) {
    const s = tolak('Belum menyelesaikan satu tes pun.');
    return { pindah: s, cadangkan: s };
  }
  return { pindah: pindahGabungKedaluwarsa ?? { boleh: true }, cadangkan: { boleh: true } };
}

/** Sesi gabung yang psikotesnya selesai tapi tes teknisnya belum dijawab, link masih hidup. */
function menungguTesTeknis(d: DasarTidakLolos): boolean {
  return d.alurGabung && d.psikotesSelesai && !d.ujianDijawab && d.keadaan !== 'KEDALUWARSA' && d.keadaan !== 'SIAP_DITINJAU';
}
