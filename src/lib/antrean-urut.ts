/**
 * Antrean kirim BERURUTAN dengan pengulangan — runner Kraepelin kotak
 * (BUG-023, 29 Oktober 2026).
 *
 * Murni dan tanpa impor, diuji `npm run cek:sesi` dengan pengirim tiruan.
 *
 * Sejak server hanya menerima soal BERIKUTNYA (soal ke-n kalau tepat n−1
 * jawaban tersimpan), penyimpanan "kirim-dan-lupakan" yang serentak tidak
 * aman lagi bagi kandidat jujur: jawaban n+1 yang tiba lebih dulu ditolak, dan
 * satu jawaban yang gagal karena koneksi putus membuat SEMUA jawaban
 * sesudahnya ditolak — tanpa satu pesan pun di layar, karena kandidat tetap
 * maju satu soal.
 *
 * Di sini satu permintaan berjalan pada satu waktu, menurut urutan ditekan.
 * Yang gagal karena jaringan / server (`ulang`) diulang dengan jeda sampai
 * berhasil; antreannya menunggu, tidak melompatinya. `lewati` = server sudah
 * memutuskan (mis. jawaban terkunci) — tidak ada gunanya diulang. `berhenti` =
 * attempt tertutup; sisa antrean dibuang.
 */
export type HasilKirim = 'ok' | 'ulang' | 'lewati' | 'berhenti';

export function antreanUrut<T>(
  kirim: (nilai: T) => Promise<HasilKirim>,
  opsi: {
    tunggu: (ms: number) => Promise<void>;
    jeda: (gagalBerturut: number) => number;
    /** Dipanggil tiap kegagalan, dengan jumlah gagal berturut-turut. */
    padaGagal?: (gagalBerturut: number) => void;
    /** Dipanggil saat kiriman berhasil sesudah ada yang gagal. */
    padaPulih?: () => void;
  },
) {
  const antrean: T[] = [];
  let jalan: Promise<void> | null = null;
  let berhenti = false;

  async function kerja() {
    let gagal = 0;
    while (antrean.length > 0 && !berhenti) {
      let hasil: HasilKirim;
      try {
        hasil = await kirim(antrean[0]);
      } catch {
        // Pengirim yang melempar = jaringan putus: diulang, bukan dibuang.
        hasil = 'ulang';
      }
      if (hasil === 'berhenti') {
        berhenti = true;
        antrean.length = 0;
        break;
      }
      if (hasil === 'ulang') {
        gagal++;
        opsi.padaGagal?.(gagal);
        await opsi.tunggu(opsi.jeda(gagal));
        continue;
      }
      antrean.shift();
      if (gagal > 0) opsi.padaPulih?.();
      gagal = 0;
    }
  }

  return {
    tambah(nilai: T) {
      if (berhenti) return;
      antrean.push(nilai);
      if (!jalan) jalan = kerja().finally(() => (jalan = null));
    },
    /** Selesai saat antrean habis (atau dihentikan). */
    kosong(): Promise<void> {
      return jalan ?? Promise.resolve();
    },
    sisa: () => antrean.length,
  };
}
