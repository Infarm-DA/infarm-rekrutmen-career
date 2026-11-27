/**
 * Penulis riwayat tahap — SATU-SATUNYA tempat yang menulis `riwayat_tahap`
 * (M2a, 23 Oktober 2026), kecuali isi awal (`scripts/riwayat-isi-awal.ts`).
 *
 * Polanya selalu sama, dan urutannya jangan dibalik:
 *
 *   1. buka transaksi (batas waktu eksplisit, `TRANSAKSI_RIWAYAT`);
 *   2. kunci baris lamaran (`FOR UPDATE`) lalu baca tab SEBELUM aksi;
 *   3. jalankan aksi — SEMUA penulisannya lewat `tx`;
 *   4. baca tab SESUDAH aksi (masih di `tx`, jadi perubahan yang belum
 *      di-commit terlihat) lalu tulis barisnya.
 *
 * Kalau langkah 4 gagal, seluruh aksi batal (syarat C) — `RiwayatGagalError`.
 *
 * ⚠ Di dalam transaksi ini, JANGAN menulis ke `applications` lewat `prisma`
 * global. Baris itu terkunci oleh `tx`; penulisan lewat koneksi lain menunggu
 * sampai transaksinya habis waktu, lalu aksinya gagal.
 */
import { KALIMAT_SUDAH_BERPINDAH, kalimatSudahDiputuskan } from './sudah-diputuskan';
import { galatSibuk, PESAN_SERVER_SIBUK } from './galat-klien';
import { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { bacaCorongRingkas, bacaTabSatuLamaran, untukTab } from './hitung-tab';
import { paketTahapLowongan } from './screening-paket';
import { keadaanBaris, tahapLamaran, type KeadaanBaris, type PaketTahap, type TabLamaran } from './tahap';
import {
  PESAN_RIWAYAT_GAGAL,
  TRANSAKSI_RIWAYAT,
  TRANSAKSI_RIWAYAT_LOWONGAN,
  type KeadaanRiwayat,
} from './riwayat-aturan';

export type Tx = Prisma.TransactionClient;

/** Riwayat gagal ditulis — aksinya ikut dibatalkan. Pesannya aman dibaca HRD. */
export class RiwayatGagalError extends Error {
  constructor(public readonly sebab: unknown) {
    // B1 (audit 18 November 2026): transaksi yang kehabisan waktu bukan riwayat
    // yang gagal — HRD cukup mencoba lagi.
    super(galatSibuk(sebab) ? PESAN_SERVER_SIBUK : PESAN_RIWAYAT_GAGAL);
    this.name = 'RiwayatGagalError';
    // Sebab aslinya dicatat di log server di satu tempat. Route cukup
    // meneruskan `message` — kalimat yang aman dibaca HRD — tanpa nama tabel.
    console.error('[riwayat-tahap] gagal mencatat; aksi dibatalkan:', sebab);
  }
}

/** Siapa yang dicatat: satu lamaran, atau semua lamaran yang memegang satu sesi. */
export type SasaranRiwayat = { lamaranId: string } | { sessionId: string } | { lamaranIds: string[] };

export type CatatanRiwayat = {
  keadaan: KeadaanRiwayat;
  /** Kosong = kejadian dari kandidat atau sistem. */
  olehId: string | null;
  /** Bawaan: sekarang. Diisi untuk jam yang diketik HRD (jawaban WA). */
  terjadiPada?: Date;
  jadwalPada?: Date | null;
  testSessionId?: string | null;
  /**
   * Tulis hanya kalau tab ATAU keadaan baris berubah. Untuk aksi yang kadang
   * memindahkan orang dan kadang tidak (menyunting lowongan lamaran).
   */
  hanyaJikaBerubah?: boolean;
  /**
   * Kejadian yang terjadi SEBELUM aksinya, di tab asal — jam jawaban WA yang
   * dicatat HRD bersama keputusannya (butir 3). Tujuan = asal; tidak membaca
   * tab sesudah, dan boleh dipanggil di samping satu `catat()` biasa.
   */
  diAsal?: boolean;
  /**
   * Lamaran GANDA (27 November 2026) tidak punya tab. Tanpa pilihan ini baris riwayat
   * dilewati kalau tab sebelum ATAU sesudah tidak ada; dengan pilihan ini barisnya tetap
   * ditulis, sisi yang tidak punya tab berisi NULL (`ditandai_ganda`: tujuan NULL;
   * `batal_ganda`: asal NULL).
   */
  tanpaTab?: boolean;
};

type Posisi = { tab: TabLamaran; keadaan: KeadaanBaris };

export type Pencatat = {
  /** Tab sebelum aksi, per lamaran. */
  readonly sebelum: ReadonlyMap<string, Posisi>;
  catat(c: CatatanRiwayat): Promise<void>;
};

async function idSasaran(tx: Tx, s: SasaranRiwayat): Promise<string[]> {
  if ('lamaranId' in s) return [s.lamaranId];
  if ('lamaranIds' in s) return [...new Set(s.lamaranIds)];
  // Sesi tanpa lamaran (link dibuat dari halaman Kandidat, simulasi) tidak
  // punya perjalanan rekrutmen — hasilnya daftar kosong, tidak ada yang dicatat.
  const baris = await tx.application.findMany({ where: { testSessionId: s.sessionId }, select: { id: true } });
  return baris.map((b) => b.id);
}

/**
 * Langkah 2: kunci + baca tab sebelum. Dipanggil di AWAL transaksi.
 *
 * Kuncinya membuat dua aksi atas lamaran yang sama berurutan, jadi
 * `tahap_asal` baris kedua selalu tab sesudah aksi pertama.
 */
export async function bukaRiwayat(tx: Tx, sasaran: SasaranRiwayat): Promise<Pencatat> {
  const sebelum = new Map<string, Posisi>();
  let ids: string[] = [];
  try {
    ids = (await idSasaran(tx, sasaran)).sort();
    if (ids.length > 0) {
      await tx.$queryRaw`SELECT id FROM applications WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;
    }
    const sekarang = new Date();
    for (const id of ids) {
      const p = await bacaTabSatuLamaran(id, sekarang, tx);
      if (p) sebelum.set(id, { tab: p.tab, keadaan: p.keadaan });
    }
  } catch (e) {
    throw new RiwayatGagalError(e);
  }

  let sudah = false;
  return {
    sebelum,
    async catat(c) {
      // Satu aksi = satu baris per lamaran. Dua kali catat di transaksi yang
      // sama menandakan aksi yang belum dipikirkan riwayatnya.
      if (!c.diAsal) {
        if (sudah) throw new RiwayatGagalError(new Error('catat() dipanggil dua kali dalam satu transaksi'));
        sudah = true;
      }
      try {
        const sekarang = new Date();
        for (const id of ids) {
          const asal = sebelum.get(id) ?? null;
          if (!asal && !c.tanpaTab) continue;
          const sesudah = c.diAsal ? asal : await bacaTabSatuLamaran(id, sekarang, tx);
          if (!sesudah && !c.tanpaTab) continue;
          if (c.hanyaJikaBerubah && asal && sesudah && sesudah.tab === asal.tab && sesudah.keadaan === asal.keadaan) continue;
          await tx.riwayatTahap.create({
            data: {
              applicationId: id,
              tahapAsal: asal?.tab ?? null,
              tahapTujuan: sesudah?.tab ?? null,
              keadaan: c.keadaan,
              terjadiPada: c.terjadiPada ?? sekarang,
              jadwalPada: c.jadwalPada ?? null,
              olehId: c.olehId,
              sumber: 'aksi',
              testSessionId: c.testSessionId ?? null,
            },
          });
        }
      } catch (e) {
        throw new RiwayatGagalError(e);
      }
    },
  };
}

/**
 * Langkah 1–4 untuk aksi SATU sasaran. `fn` menerima `tx` dan pencatatnya,
 * lalu memanggil `p.catat()` sendiri — kejadiannya sering bergantung pada
 * hasil aksi (lolos ke mana, keputusan apa).
 */
export async function denganRiwayat<T>(
  sasaran: SasaranRiwayat,
  fn: (tx: Tx, p: Pencatat) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => fn(tx, await bukaRiwayat(tx, sasaran)), TRANSAKSI_RIWAYAT);
}

/**
 * Data riwayat pertama untuk lamaran yang BARU dibuat — dipasang sebagai
 * `riwayat: { create: … }` di `application.create`, jadi tercatat di perintah
 * tulis yang sama (atomik tanpa transaksi terpisah).
 *
 * Tabnya DITULIS, bukan dihitung: lamaran baru tanpa sesi, tanpa tautan, dan
 * berstatus `NEW` pasti di Inbox — jaminan yang dikunci `cek:tahap`.
 */
export function riwayatDiterima(a: { terjadiPada: Date; olehId: string | null }) {
  // Tanggal surat dari jam pengirim yang maju tidak boleh jadi kejadian di masa
  // depan — selangnya akan negatif. Yang dipakai jam yang lebih awal.
  const sekarang = new Date();
  return {
    create: {
      tahapAsal: null,
      tahapTujuan: 'BELUM_SCREENING' satisfies TabLamaran,
      keadaan: 'diterima' satisfies KeadaanRiwayat,
      terjadiPada: a.terjadiPada.getTime() > sekarang.getTime() ? sekarang : a.terjadiPada,
      olehId: a.olehId,
      sumber: 'aksi',
    },
  } satisfies Prisma.RiwayatTahapCreateNestedManyWithoutApplicationInput;
}

// ============================================================
// AKSI LOWONGAN — banyak lamaran, satu transaksi pendek
// ============================================================

/**
 * Aksi atas LOWONGAN yang bisa memindahkan kandidat tanpa jejak (paket tes,
 * mode/form prescreening, template prescreening WA, gabung) — syarat A.
 *
 * Tidak ada kunci baris dan tidak ada perulangan kueri per lamaran: di dalam
 * transaksi aksinya cukup
 *
 *   1 kueri  baris corong lowongan itu (`bacaCorongRingkas`, kolom ringkas)
 *   n kueri  paket tiap lowongan yang disentuh, SEBELUM (biasanya 1–2)
 *   …        penulisan aksinya sendiri
 *   1 kueri  baris yang sama SESUDAH (untuk gabung: lowongannya berpindah)
 *   n kueri  paket SESUDAH
 *   1        `createMany` untuk yang tab/keadaannya berubah
 *
 * Tab dihitung di memori dengan `tahapLamaran()` — aturan yang sama dengan
 * layar. Jumlah kuerinya tidak tumbuh bersama jumlah kandidat; 300 lamaran
 * cuma membuat dua kueri itu sedikit lebih besar. Kotak masuk `NEW` tidak ikut
 * dibaca: tabnya Inbox apa pun paket lowongannya.
 *
 * Tanpa kunci baris, aksi atas satu kandidat yang terjadi BERSAMAAN bisa
 * membuat `tahap_asal` satu baris basi; `cek:konsistensi` membandingkan baris
 * terakhir dengan tab hitungan, jadi selisihnya tetap terlihat.
 */
export async function denganRiwayatLowongan<T>(
  positionIds: string[],
  olehId: string | null,
  fn: (tx: Tx) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    const ids = [...new Set(positionIds)];
    const posisiDari = async (barisIds?: string[]) => {
      const baris = await bacaCorongRingkas(barisIds ? { id: { in: barisIds } } : { positionId: { in: ids } }, tx);
      const paketPer = new Map<string, PaketTahap>();
      for (const pid of new Set(baris.map((b) => b.positionId).filter((x): x is string => x !== null))) {
        const p = await paketTahapLowongan(pid, tx);
        if (p) paketPer.set(pid, p);
      }
      const sekarang = new Date();
      return new Map(
        baris.map((b) => {
          const l = untukTab(b, paketPer);
          return [b.id, { tab: tahapLamaran(l, sekarang), keadaan: keadaanBaris(l, sekarang) }] as const;
        }),
      );
    };

    let sebelum: Map<string, Posisi>;
    try {
      sebelum = await posisiDari();
    } catch (e) {
      throw new RiwayatGagalError(e);
    }
    const hasil = await fn(tx);
    try {
      const sesudah = sebelum.size ? await posisiDari([...sebelum.keys()]) : new Map<string, Posisi>();
      const sekarang = new Date();
      const data: Prisma.RiwayatTahapCreateManyInput[] = [];
      for (const [id, a] of sebelum) {
        const b = sesudah.get(id);
        if (!b || (b.tab === a.tab && b.keadaan === a.keadaan)) continue;
        data.push({
          applicationId: id,
          tahapAsal: a.tab,
          tahapTujuan: b.tab,
          keadaan: 'pemetaan_berubah',
          terjadiPada: sekarang,
          olehId,
          sumber: 'aksi',
        });
      }
      if (data.length) await tx.riwayatTahap.createMany({ data });
    } catch (e) {
      throw new RiwayatGagalError(e);
    }
    return hasil;
  }, TRANSAKSI_RIWAYAT_LOWONGAN);
}

/**
 * Siapa yang memindahkan kandidat keluar dari tab Interview, dan kapan — dibaca dari
 * baris riwayat terakhir. Dipanggil di bawah kunci baris lamaran, jadi jawabannya
 * sudah memuat keputusan HRD pertama.
 */
export async function pesanSudahDiputuskan(db: Tx, lamaranId: string): Promise<string> {
  const b = await db.riwayatTahap.findFirst({
    where: { applicationId: lamaranId, tahapAsal: 'INTERVIEW', NOT: { tahapTujuan: 'INTERVIEW' } },
    orderBy: { terjadiPada: 'desc' },
    select: { tahapTujuan: true, olehId: true, terjadiPada: true },
  });
  if (!b?.tahapTujuan) return KALIMAT_SUDAH_BERPINDAH;
  const u = b.olehId ? await db.hrdUser.findUnique({ where: { id: b.olehId }, select: { name: true } }) : null;
  return kalimatSudahDiputuskan({ tujuan: b.tahapTujuan as TabLamaran, nama: u?.name ?? null, pada: b.terjadiPada });
}
