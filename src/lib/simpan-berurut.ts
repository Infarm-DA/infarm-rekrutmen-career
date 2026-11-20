/**
 * Penyimpanan jawaban BERURUT per soal (BUG-008, audit 28 Oktober 2026) yang
 * MENGULANG kiriman gagal (BUG-035, 29 Oktober 2026).
 *
 * Murni dan tanpa impor — dipakai runner DISC, PAPI, Belbin, dan CFIT di
 * browser, diuji `npm run cek:sesi` dengan pengirim tiruan.
 *
 * Masalah pertama (BUG-008): tiap pilihan langsung dikirim, dan route `answer`
 * menyimpan apa pun yang tiba TERAKHIR. Dua permintaan untuk soal yang sama
 * bisa selesai tidak berurutan, lalu yang LEBIH LAMA menimpa yang lebih baru.
 * Karena itu selama satu soal masih menunggu jawaban server, pilihan berikutnya
 * untuk soal ITU ditahan, dan hanya yang TERAKHIR yang dikirim sesudahnya.
 * Soal lain tetap serentak.
 *
 * Masalah kedua (BUG-035): jawaban yang dipilih SELAMA koneksi putus dikirim
 * sekali, gagal, lalu dilupakan — layar tetap menampilkan pilihannya, server
 * tidak pernah menerimanya. Terbukti di E2E staging: tiga jawaban CFIT yang
 * dipilih saat offline hilang (47/50), dan IQ dihitung dari jumlah benar.
 * Sekarang kiriman yang gagal karena jaringan / server (`ulang`, atau pengirim
 * yang melempar) diulang berjeda sampai berhasil — dengan nilai TERBARU soal
 * itu, kalau kandidat sempat mengubahnya selama menunggu. `lewati` = server
 * sudah memutuskan (mis. bagian CFIT sudah lewat): tidak ada gunanya diulang.
 * `berhenti` = attempt tertutup; seluruh antrean dihentikan.
 *
 * Pengulangannya tidak punya batas jumlah, dengan sengaja: batasnya waktu tes
 * itu sendiri. Begitu tenggat server lewat, route menjawab TIME_UP/CLOSED dan
 * pengirim mengembalikan `berhenti`.
 */
export type HasilSimpan = 'ok' | 'ulang' | 'lewati' | 'berhenti';

/** Bunyi yang sama dengan Kraepelin kotak — kandidat tidak perlu memilih ulang. */
// T054 (18 November 2026): satu bunyi untuk semua runner, dan menyebut waktu tes tetap berjalan.
export const PESAN_SIMPAN_ULANG = 'Koneksi terputus. Waktu tes tetap berjalan. Jawaban Anda dikirim ulang otomatis.';

/** Tombol kirim ditahan kalau masih ada jawaban yang belum sampai ke server. */
export const PESAN_BELUM_TERSIMPAN =
  'Sebagian jawaban belum tersimpan karena koneksi. Tunggu sampai tersambung, lalu tekan kirim lagi.';
/**
 * Status route `answer` selain 409 (yang dibaca runner sendiri, karena kodenya
 * berbeda per tes). 5xx, 429, 408 = sementara; 4xx lain = keputusan server.
 */
export function bacaStatusSimpan(status: number): Exclude<HasilSimpan, 'berhenti'> {
  if (status >= 200 && status < 300) return 'ok';
  return status >= 500 || status === 429 || status === 408 ? 'ulang' : 'lewati';
}

export function antreanSimpan<T>(
  kirim: (kunci: string, nilai: T) => Promise<HasilSimpan>,
  opsi: {
    tunggu: (ms: number) => Promise<void>;
    jeda: (gagalBerturut: number) => number;
    /** Dipanggil tiap kegagalan, dengan jumlah gagal berturut-turut soal itu. */
    padaGagal?: (gagalBerturut: number) => void;
    /** Dipanggil saat kiriman berhasil sesudah ada yang gagal. */
    padaPulih?: () => void;
  },
) {
  const berjalan = new Map<string, Promise<void>>();
  const tertunda = new Map<string, T>();
  let dihentikan = false;

  function simpan(kunci: string, nilai: T): Promise<void> {
    if (dihentikan) return Promise.resolve();
    const ada = berjalan.get(kunci);
    if (ada) {
      // Yang ditahan selalu diganti yang terbaru — yang di antaranya tidak
      // perlu dikirim sama sekali.
      tertunda.set(kunci, nilai);
      return ada;
    }
    const jalan = (async () => {
      let n: T = nilai;
      let gagal = 0;
      while (!dihentikan) {
        let hasil: HasilSimpan;
        try {
          hasil = await kirim(kunci, n);
        } catch {
          // Pengirim yang melempar = jaringan putus: diulang, bukan dibuang.
          hasil = 'ulang';
        }
        if (hasil === 'berhenti') {
          dihentikan = true;
          tertunda.clear();
          break;
        }
        if (hasil === 'ulang') {
          gagal++;
          opsi.padaGagal?.(gagal);
          await opsi.tunggu(opsi.jeda(gagal));
          // Pilihan yang lebih baru selama menunggu menggantikan yang gagal.
          if (tertunda.has(kunci)) {
            n = tertunda.get(kunci) as T;
            tertunda.delete(kunci);
          }
          continue;
        }
        if (gagal > 0) opsi.padaPulih?.();
        gagal = 0;
        if (!tertunda.has(kunci)) break;
        n = tertunda.get(kunci) as T;
        tertunda.delete(kunci);
      }
    })().finally(() => berjalan.delete(kunci));
    berjalan.set(kunci, jalan);
    return jalan;
  }

  return Object.assign(simpan, {
    /** Jumlah soal yang masih menunggu tersimpan. */
    sisa: () => berjalan.size,
    /**
     * Menunggu semua kiriman selesai, paling lama `batasMs` — dipakai sebelum
     * tombol kirim, supaya jawaban terakhir tidak tertinggal di jalan.
     * `true` = semuanya sudah selesai.
     */
    async selesai(batasMs: number): Promise<boolean> {
      const habis = new Promise<'habis'>((ok) => setTimeout(() => ok('habis'), batasMs));
      const r = await Promise.race([Promise.allSettled([...berjalan.values()]).then(() => 'beres' as const), habis]);
      return r === 'beres';
    },
  });
}

/**
 * T041 (18 November 2026): "N jawaban masih dikirim. Tes dikirim otomatis
 * begitu semuanya tersimpan." — pengganti PESAN_BELUM_TERSIMPAN di tombol kirim
 * DISC/PAPI/Belbin. Kalimat lama menyalahkan koneksi padahal sebabnya sering
 * server yang lambat, dan kandidat harus menekan kirim lagi sendiri.
 */
export function pesanMasihDikirim(n: number): string {
  return `${n} jawaban masih dikirim. Tes dikirim otomatis begitu semuanya tersimpan.`;
}

/**
 * Tombol "Selesai & kirim" DISC/PAPI/Belbin (T041). Menunggu antrean jawaban
 * sampai KOSONG sambil menyebut jumlahnya — tanpa batas tunggu: batasnya waktu
 * tes itu sendiri (server menutup attempt, runner pindah ke halaman selesai).
 * Lalu mengirim; galat sementara (jaringan, 5xx, 429, 408) diulang berjeda.
 * 409 = sudah tertutup = selesai.
 *
 * A6 (uji manual 20 November 2026, menutup T041): sesudah tiga percobaan yang
 * gagal sementara, TIDAK lagi berhenti dengan "Gagal mengirim…" — kandidat yang
 * tidak menekan lagi menunggu di layar yang diam. Sekarang satu kalimat
 * (`PESAN_KIRIM_MENUNGGU_KONEKSI`) lalu mencoba lagi begitu koneksi kembali
 * (`tungguKoneksi`: peristiwa `online` atau 10 detik), sampai berhasil. Yang
 * tetap `gagal` hanya keputusan server (4xx selain 408/429).
 */
export async function kirimSesudahAntrean(o: {
  antrean: { selesai(batasMs: number): Promise<boolean>; sisa(): number };
  kirim: () => Promise<Response>;
  kabar: (pesan: string | null) => void;
  tunggu: (ms: number) => Promise<void>;
  jeda: (gagalBerturut: number) => number;
  /** Menunggu koneksi kembali, paling lama `ms`. Tidak disebut = `tunggu(ms)`. */
  tungguKoneksi?: (ms: number) => Promise<void>;
  /** Halaman sudah pindah (mis. waktu habis lewat /time) — hentikan pengulangan. */
  berhenti?: () => boolean;
}): Promise<'ok' | 'gagal' | 'berhenti'> {
  while (!(await o.antrean.selesai(5_000))) o.kabar(pesanMasihDikirim(Math.max(1, o.antrean.sisa())));
  o.kabar(null);
  for (let n = 1; ; n++) {
    if (o.berhenti?.()) return 'berhenti';
    let res: Response | null = null;
    try {
      res = await o.kirim();
    } catch {
      res = null;
    }
    if (res && (res.ok || res.status === 409)) return 'ok';
    const sementara = !res || res.status >= 500 || res.status === 429 || res.status === 408;
    if (!sementara) {
      o.kabar('Jawaban belum terkirim. Tekan Selesai & kirim lagi.');
      return 'gagal';
    }
    if (n >= 3) {
      o.kabar(PESAN_KIRIM_MENUNGGU_KONEKSI);
      await (o.tungguKoneksi ?? o.tunggu)(JEDA_KIRIM_MENUNGGU_MS);
      continue;
    }
    await o.tunggu(o.jeda(n));
  }
}

/** A6: kalimat selama tombol kirim menunggu koneksi — tanpa menyalahkan siapa pun. */
export const PESAN_KIRIM_MENUNGGU_KONEKSI = 'Jawaban dikirim otomatis begitu koneksi kembali — jangan tutup halaman.';
/** A6: jeda antar percobaan selama menunggu koneksi (selain peristiwa `online`). */
export const JEDA_KIRIM_MENUNGGU_MS = 10_000;
