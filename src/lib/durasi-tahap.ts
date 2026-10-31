/**
 * WAKTU PER TAHAP dari riwayat tahap (M2b, 24 Oktober 2026) — MURNI, tanpa
 * database. SATU aturan pemasangan selang untuk tabel "Waktu per tahap",
 * "Perjalanan kandidat" di rincian, dan `npm run cek:durasi`.
 *
 * Cara membacanya mengikuti CLAUDE.md "Riwayat tahap → Cara membaca angka
 * waktu":
 *
 *  - selang = dua baris riwayat lamaran yang sama; baris `aksi` dan `perkiraan`
 *    boleh bercampur; diurutkan menurut `terjadi_pada` (bukan `dicatat_pada`);
 *  - kejadian di Cadangan (masuk Cadangan → keluar Cadangan) BUKAN waktu tahap
 *    mana pun — dipotong dari selang yang melingkupinya;
 *  - link yang diganti tidak memulai selang baru — dihitung dari `link_terbit`
 *    PERTAMA (pencocoknya memang hanya `link_terbit`);
 *  - yang memakai jam jadwal (`jadwal_pada`) dihitung sampai jam itu.
 *
 * Pihak tiap bagian menentukan cara menghitung jamnya: **HRD dalam jam kerja**
 * (`kalender-kerja.ts`), **kandidat & jadwal dalam jam kalender**. "Bercampur"
 * = prescreening WA yang jam jawaban kandidatnya tidak dicatat HRD — waktu HRD
 * dan kandidat tidak bisa dipisah, dihitung jam kalender dan ditandai.
 *
 * Yang SENGAJA tidak ada: kunjungan kedua ke tahap yang sama (dibuka lagi,
 * batal mundur) — yang dihitung kunjungan PERTAMA saja; tahap yang dilewati
 * (tidak ada barisnya → tidak ada selang, BUKAN nol); jam terbalik (dilaporkan,
 * tidak jadi angka negatif).
 */
import { jamKalenderAntara, jamKerjaAntara, jamPerHari, KALENDER_BAWAAN, type KalenderKerja } from './kalender-kerja';

export type BarisRiwayat = {
  keadaan: string;
  tahapAsal: string | null;
  tahapTujuan: string | null;
  terjadiPada: Date;
  jadwalPada: Date | null;
};

export type Pihak = 'HRD' | 'KANDIDAT' | 'JADWAL' | 'BERCAMPUR';

/** Tahap yang punya baris di tabel "Waktu per tahap". */
export const TAHAP_WAKTU = ['BELUM_SCREENING', 'LOLOS_CV', 'PSIKOTES', 'TES_TEKNIS', 'INTERVIEW', 'OFFERING'] as const;
export type TahapWaktu = (typeof TAHAP_WAKTU)[number];

type Pencocok = (b: BarisRiwayat) => boolean;

export type DefinisiBagian = {
  kunci: string;
  tahap: TahapWaktu;
  label: string;
  pihak: Pihak;
  awal: Pencocok;
  akhir: Pencocok;
  /** Ujung akhir = `jadwal_pada` baris akhirnya (hari interview / bergabung). */
  akhirJadwal?: boolean;
  /** Ujung awal = `jadwal_pada` baris awalnya. */
  awalJadwal?: boolean;
  /** Selang dibuang kalau ada baris ini di antara kedua ujungnya. */
  kecuali?: Pencocok;
  /**
   * Alur gabung LOWONGAN TES TEKNIS SAJA (9i Tahap 10): sesi tanpa satu pun tes
   * psikotes tidak pernah punya baris `mulai`. `'TEKNIS_SAJA'` = bagian ini hanya
   * untuk sesi itu; `'BUKAN_TEKNIS_SAJA'` = hanya untuk sesi lain. Ditentukan dari
   * SESINYA (`OpsiSelang.tesTeknisSaja`), tidak ditebak dari baris riwayat — data
   * lama (alur NULL) selalu "bukan", jadi angkanya tidak bergeser.
   */
  khusus?: 'TEKNIS_SAJA' | 'BUKAN_TEKNIS_SAJA';
};

/** Keterangan per lamaran yang tidak terbaca dari baris riwayatnya. */
export type OpsiSelang = {
  /** Sesi alur gabung (`alur = 'GABUNG'`) tanpa attempt psikotes. */
  tesTeknisSaja?: boolean;
};

/** Sesi gabung lowongan tes teknis saja — dipakai pemanggil `selangLamaran()`. */
export function sesiTesTeknisSaja(sesi: { alur: string | null; jumlahTes: number } | null): boolean {
  return sesi !== null && sesi.alur === 'GABUNG' && sesi.jumlahTes === 0;
}

const di = (tahap: string | string[], keadaan: string[]): Pencocok => {
  const t = Array.isArray(tahap) ? tahap : [tahap];
  return (b) => b.tahapAsal !== null && t.includes(b.tahapAsal) && keadaan.includes(b.keadaan);
};
/** Masuk ke tab: tujuan = tab, asal bukan tab itu. */
const masuk = (tahap: string | string[]): Pencocok => {
  const t = Array.isArray(tahap) ? tahap : [tahap];
  return (b) => b.tahapTujuan !== null && t.includes(b.tahapTujuan) && (b.tahapAsal === null || !t.includes(b.tahapAsal));
};
const keadaan = (...k: string[]): Pencocok => (b) => k.includes(b.keadaan);
const KEPUTUSAN = ['diputuskan', 'tidak_lolos', 'cadangan'];
const INTERVIEW = ['INTERVIEW', 'HASIL_INTERVIEW'];

/**
 * Bagian tiap tahap. Urutannya urutan tampil; pihaknya menentukan kolom.
 * Selaras dengan `SELANG` isi awal M2a (yang sekarang memakai daftar ini).
 */
export const DEFINISI_BAGIAN: readonly DefinisiBagian[] = [
  {
    kunci: 'INBOX_KEPUTUSAN',
    tahap: 'BELUM_SCREENING',
    label: 'Masuk → keputusan CV',
    pihak: 'HRD',
    awal: keadaan('diterima'),
    akhir: (b) => b.keadaan === 'lolos_cv' || di('BELUM_SCREENING', ['tidak_lolos', 'cadangan'])(b),
  },
  {
    kunci: 'LOLOSCV_KIRIM',
    tahap: 'LOLOS_CV',
    label: 'Masuk tab → prescreening dikirim',
    pihak: 'HRD',
    awal: (b) => b.keadaan === 'lolos_cv' || masuk('LOLOS_CV')(b),
    akhir: di('LOLOS_CV', ['link_terbit', 'wa_dibuka']),
  },
  {
    kunci: 'LOLOSCV_JAWAB',
    tahap: 'LOLOS_CV',
    label: 'Dikirim → kandidat menjawab',
    pihak: 'KANDIDAT',
    awal: di('LOLOS_CV', ['link_terbit', 'wa_dibuka']),
    akhir: di('LOLOS_CV', ['menjawab']),
  },
  {
    kunci: 'LOLOSCV_PUTUS',
    tahap: 'LOLOS_CV',
    label: 'Menjawab → keputusan',
    pihak: 'HRD',
    awal: di('LOLOS_CV', ['menjawab']),
    akhir: di('LOLOS_CV', KEPUTUSAN),
  },
  {
    kunci: 'LOLOSCV_BERCAMPUR',
    tahap: 'LOLOS_CV',
    label: 'WA dibuka → keputusan (jam jawaban tidak dicatat)',
    pihak: 'BERCAMPUR',
    awal: di('LOLOS_CV', ['wa_dibuka']),
    akhir: di('LOLOS_CV', KEPUTUSAN),
    kecuali: di('LOLOS_CV', ['menjawab']),
  },
  {
    kunci: 'PSIKOTES_TERBIT',
    tahap: 'PSIKOTES',
    label: 'Masuk tab → link terbit',
    pihak: 'HRD',
    awal: masuk('PSIKOTES'),
    akhir: di('PSIKOTES', ['link_terbit']),
  },
  // Alur gabung (9i butir 11): satu tahap "Psikotes & Tes teknis" — `selesai`
  // ditulis saat psikotes DAN tes teknis selesai, jadi "Mulai → semua tes selesai"
  // ikut mencakup tes teknis. Sesi alur lama: psikotes saja, seperti dulu.
  {
    kunci: 'PSIKOTES_MULAI',
    tahap: 'PSIKOTES',
    label: 'Link terbit → mulai mengerjakan',
    pihak: 'KANDIDAT',
    awal: di('PSIKOTES', ['link_terbit']),
    akhir: keadaan('mulai'),
    khusus: 'BUKAN_TEKNIS_SAJA',
  },
  {
    kunci: 'PSIKOTES_SELESAI',
    tahap: 'PSIKOTES',
    label: 'Mulai → semua tes selesai',
    pihak: 'KANDIDAT',
    awal: keadaan('mulai'),
    akhir: keadaan('selesai'),
    khusus: 'BUKAN_TEKNIS_SAJA',
  },
  {
    kunci: 'PSIKOTES_TEKNIS_SAJA',
    tahap: 'PSIKOTES',
    label: 'Link terbit → tes teknis dikirim (tanpa psikotes)',
    pihak: 'KANDIDAT',
    awal: di('PSIKOTES', ['link_terbit']),
    akhir: keadaan('selesai'),
    khusus: 'TEKNIS_SAJA',
  },
  {
    kunci: 'PSIKOTES_TINJAU',
    tahap: 'PSIKOTES',
    label: 'Selesai → hasil ditinjau',
    pihak: 'HRD',
    awal: keadaan('selesai'),
    akhir: di('PSIKOTES', KEPUTUSAN),
  },
  {
    kunci: 'TEKNIS_TERBIT',
    tahap: 'TES_TEKNIS',
    label: 'Masuk tab → tautan terbit',
    pihak: 'HRD',
    awal: masuk('TES_TEKNIS'),
    akhir: di('TES_TEKNIS', ['link_terbit']),
  },
  {
    kunci: 'TEKNIS_JAWAB',
    tahap: 'TES_TEKNIS',
    label: 'Tautan terbit → kandidat menjawab',
    pihak: 'KANDIDAT',
    awal: di('TES_TEKNIS', ['link_terbit']),
    akhir: di('TES_TEKNIS', ['menjawab']),
  },
  {
    kunci: 'TEKNIS_PUTUS',
    tahap: 'TES_TEKNIS',
    label: 'Menjawab → keputusan',
    pihak: 'HRD',
    awal: di('TES_TEKNIS', ['menjawab']),
    akhir: di('TES_TEKNIS', KEPUTUSAN),
  },
  {
    kunci: 'INTERVIEW_JADWAL',
    tahap: 'INTERVIEW',
    label: 'Masuk tab → dijadwalkan',
    pihak: 'HRD',
    awal: masuk(INTERVIEW),
    akhir: keadaan('dijadwalkan'),
  },
  {
    kunci: 'INTERVIEW_TUNGGU',
    tahap: 'INTERVIEW',
    label: 'Dijadwalkan → hari interview',
    pihak: 'JADWAL',
    awal: keadaan('dijadwalkan'),
    akhir: (b) => b.keadaan === 'dijadwalkan' && b.jadwalPada !== null,
    akhirJadwal: true,
  },
  {
    kunci: 'INTERVIEW_PUTUS',
    tahap: 'INTERVIEW',
    label: 'Interview → hasil diputuskan',
    pihak: 'HRD',
    awal: (b) => b.keadaan === 'dijadwalkan' && b.jadwalPada !== null,
    awalJadwal: true,
    akhir: di(INTERVIEW, KEPUTUSAN),
  },
  {
    kunci: 'OFFERING_KIRIM',
    tahap: 'OFFERING',
    label: 'Masuk tab → penawaran dikirim',
    pihak: 'HRD',
    awal: masuk('OFFERING'),
    akhir: keadaan('penawaran_dikirim'),
  },
  {
    kunci: 'OFFERING_JAWAB',
    tahap: 'OFFERING',
    label: 'Penawaran dikirim → dijawab',
    pihak: 'KANDIDAT',
    awal: keadaan('penawaran_dikirim'),
    akhir: keadaan('penawaran_dijawab'),
  },
];

/** Kelonggaran jam yang diketik HRD (jam jawaban WA berkelipatan lima menit). */
const LONGGAR_MS = 5 * 60_000;

export type Selang = {
  kunci: string;
  tahap: TahapWaktu;
  label: string;
  pihak: Pihak;
  awal: Date;
  akhir: Date;
  /** HRD: jam kerja. Lainnya: jam kalender. Sudah dipotong waktu di Cadangan. */
  jam: number;
};

export type HasilSelang = {
  selang: Selang[];
  /** Bagian yang ujung akhirnya LEBIH AWAL dari ujung awalnya — dilaporkan, tidak dihitung. */
  terbalik: { kunci: string; awal: Date; akhir: Date }[];
  /** Bagian yang sudah mulai tapi belum selesai (dipakai "Perjalanan kandidat"). */
  berjalan: { kunci: string; tahap: TahapWaktu; label: string; pihak: Pihak; awal: Date }[];
};

/** Selang-selang di Cadangan: masuk Cadangan → keluar Cadangan. */
function selangCadangan(baris: BarisRiwayat[], sekarang: Date): [number, number][] {
  const hasil: [number, number][] = [];
  let mulai: number | null = null;
  for (const b of baris) {
    if (mulai === null && b.tahapTujuan === 'CADANGAN' && b.tahapAsal !== 'CADANGAN') mulai = b.terjadiPada.getTime();
    else if (mulai !== null && b.tahapAsal === 'CADANGAN' && b.tahapTujuan !== 'CADANGAN') {
      hasil.push([mulai, b.terjadiPada.getTime()]);
      mulai = null;
    }
  }
  if (mulai !== null) hasil.push([mulai, sekarang.getTime()]);
  return hasil;
}

function jamBersih(
  pihak: Pihak,
  a: Date,
  b: Date,
  cadangan: [number, number][],
  k: KalenderKerja,
): number {
  const hitung = (x: Date, y: Date) => (pihak === 'HRD' ? jamKerjaAntara(x, y, k) : jamKalenderAntara(x, y));
  let jam = hitung(a, b);
  for (const [c0, c1] of cadangan) {
    const x0 = Math.max(c0, a.getTime());
    const x1 = Math.min(c1, b.getTime());
    if (x1 > x0) jam -= hitung(new Date(x0), new Date(x1));
  }
  return Math.max(0, jam);
}

/**
 * Riwayat SATU lamaran → selang per bagian. Baris boleh datang dalam urutan
 * apa pun; diurutkan stabil menurut `terjadi_pada`.
 */
export function selangLamaran(
  masukan: BarisRiwayat[],
  sekarang: Date = new Date(),
  k: KalenderKerja = KALENDER_BAWAAN,
  opsi: OpsiSelang = {},
): HasilSelang {
  const baris = masukan
    .map((b, i) => ({ b, i }))
    .sort((x, y) => x.b.terjadiPada.getTime() - y.b.terjadiPada.getTime() || x.i - y.i)
    .map((x) => x.b);
  const cadangan = selangCadangan(baris, sekarang);
  const hasil: HasilSelang = { selang: [], terbalik: [], berjalan: [] };

  // Interview: hari interview = jadwal TERAKHIR (jadwal ulang menggeser harinya).
  const iJadwalTerakhir = baris.reduce((m, r, i) => (r.keadaan === 'dijadwalkan' && r.jadwalPada !== null ? i : m), -1);

  for (const d of DEFINISI_BAGIAN) {
    if (d.khusus === 'TEKNIS_SAJA' && !opsi.tesTeknisSaja) continue;
    if (d.khusus === 'BUKAN_TEKNIS_SAJA' && opsi.tesTeknisSaja) continue;
    const iAwal = d.awalJadwal ? iJadwalTerakhir : baris.findIndex(d.awal);
    if (iAwal < 0) continue;
    const rAwal = baris[iAwal];
    const tAwal = d.awalJadwal ? rAwal.jadwalPada : rAwal.terjadiPada;
    if (!tAwal) continue;
    // Ujung akhir: baris PERTAMA sesudah ujung awal (dengan kelonggaran untuk
    // jam yang diketik HRD), bukan baris awal itu sendiri.
    let rAkhir: BarisRiwayat | null = null;
    for (let j = 0; j < baris.length; j++) {
      if (j === iAwal) continue;
      const r = baris[j];
      if (r.terjadiPada.getTime() < rAwal.terjadiPada.getTime() - LONGGAR_MS) continue;
      if (!d.akhir(r)) continue;
      if (!rAkhir || r.terjadiPada.getTime() < rAkhir.terjadiPada.getTime()) rAkhir = r;
    }
    if (d.akhirJadwal) rAkhir = iJadwalTerakhir >= 0 ? baris[iJadwalTerakhir] : null;
    if (!rAkhir) {
      hasil.berjalan.push({ kunci: d.kunci, tahap: d.tahap, label: d.label, pihak: d.pihak, awal: tAwal });
      continue;
    }
    const tAkhir = d.akhirJadwal ? rAkhir.jadwalPada! : rAkhir.terjadiPada;
    if (tAkhir.getTime() < tAwal.getTime() - LONGGAR_MS) {
      hasil.terbalik.push({ kunci: d.kunci, awal: tAwal, akhir: tAkhir });
      continue;
    }
    if (d.akhirJadwal && tAkhir.getTime() > sekarang.getTime()) {
      // Hari interview belum tiba — bagiannya masih berjalan.
      hasil.berjalan.push({ kunci: d.kunci, tahap: d.tahap, label: d.label, pihak: d.pihak, awal: tAwal });
      continue;
    }
    if (d.kecuali) {
      const t0 = Math.min(tAwal.getTime(), tAkhir.getTime());
      const t1 = Math.max(tAwal.getTime(), tAkhir.getTime());
      if (baris.some((r) => d.kecuali!(r) && r.terjadiPada.getTime() >= t0 - LONGGAR_MS && r.terjadiPada.getTime() <= t1)) continue;
    }
    hasil.selang.push({
      kunci: d.kunci,
      tahap: d.tahap,
      label: d.label,
      pihak: d.pihak,
      awal: tAwal,
      akhir: tAkhir,
      jam: jamBersih(d.pihak, tAwal, tAkhir, cadangan, k),
    });
  }
  return hasil;
}

/** Persentil linear — sama dengan `percentile_cont` Postgres. */
export function persentil(xs: number[], p: number): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const pos = p * (s.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

/** Minimal kandidat supaya median/P90 ditampilkan. */
export const MINIMAL_N = 5;

export type Statistik = { n: number; median: number | null; p90: number | null };

export function statistik(xs: number[]): Statistik {
  if (xs.length < MINIMAL_N) return { n: xs.length, median: null, p90: null };
  return { n: xs.length, median: persentil(xs, 0.5), p90: persentil(xs, 0.9) };
}

export type RingkasTahap = {
  tahap: TahapWaktu;
  /** Per lamaran: jumlah jam bagian HRD (jam kerja). */
  hrd: Statistik;
  /** Per lamaran: jumlah jam bagian kandidat/jadwal/bercampur (kalender). */
  kandidat: Statistik;
  /** Per lamaran: dari ujung awal pertama sampai ujung akhir terakhir (kalender, di luar Cadangan). */
  total: Statistik;
  adaBercampur: boolean;
  bagian: { kunci: string; label: string; pihak: Pihak; stat: Statistik }[];
};

/**
 * Ringkas banyak lamaran. Hanya selang yang SELESAI dalam periode
 * (`akhir` ∈ [dari, sekarang]) — yang masih berjalan tidak ikut dihitung.
 */
export function ringkasWaktu(per: HasilSelang[], dari: Date, sekarang: Date): RingkasTahap[] {
  const dalam = (s: Selang) => s.akhir.getTime() >= dari.getTime() && s.akhir.getTime() <= sekarang.getTime();
  return TAHAP_WAKTU.map((tahap) => {
    const hrd: number[] = [];
    const kandidat: number[] = [];
    const total: number[] = [];
    let adaBercampur = false;
    const perBagian = new Map<string, number[]>();
    for (const h of per) {
      const s = h.selang.filter((x) => x.tahap === tahap && dalam(x));
      if (s.length === 0) continue;
      for (const x of s) perBagian.set(x.kunci, [...(perBagian.get(x.kunci) ?? []), x.jam]);
      const jH = s.filter((x) => x.pihak === 'HRD').reduce((a, x) => a + x.jam, 0);
      const jK = s.filter((x) => x.pihak !== 'HRD').reduce((a, x) => a + x.jam, 0);
      if (s.some((x) => x.pihak === 'HRD')) hrd.push(jH);
      if (s.some((x) => x.pihak !== 'HRD')) kandidat.push(jK);
      if (s.some((x) => x.pihak === 'BERCAMPUR')) adaBercampur = true;
      const t0 = Math.min(...s.map((x) => x.awal.getTime()));
      const t1 = Math.max(...s.map((x) => x.akhir.getTime()));
      total.push(jamKalenderAntara(new Date(t0), new Date(t1)));
    }
    return {
      tahap,
      hrd: statistik(hrd),
      kandidat: statistik(kandidat),
      total: statistik(total),
      adaBercampur,
      bagian: DEFINISI_BAGIAN.filter((d) => d.tahap === tahap).map((d) => ({
        kunci: d.kunci,
        label: d.label,
        pihak: d.pihak,
        stat: statistik(perBagian.get(d.kunci) ?? []),
      })),
    };
  });
}

const koma = (x: number) => x.toFixed(1).replace('.', ',');

/**
 * Durasi untuk dibaca orang. Kalender: di bawah 24 jam → jam, selebihnya hari
 * satu desimal (koma). HRD (jam kerja): di bawah satu hari kerja → jam,
 * selebihnya "hari kerja" (1 hari kerja = jam kerja sehari, 9 jam).
 */
export function tulisDurasi(jam: number | null, pihak: Pihak, k: KalenderKerja = KALENDER_BAWAAN): string {
  if (jam === null) return '—';
  if (pihak === 'HRD') {
    const sehari = jamPerHari(k);
    if (jam < sehari) return jam < 1 ? '< 1 jam' : `${Math.round(jam)} jam`;
    return `${koma(jam / sehari)} hari kerja`;
  }
  if (jam < 24) return jam < 1 ? '< 1 jam' : `${Math.round(jam)} jam`;
  return `${koma(jam / 24)} hari`;
}
