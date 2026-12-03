import type { Prisma } from '@prisma/client';
import { BUKAN_GANDA } from './ganda-saring';
import { prisma } from './prisma';
import { bacaTabBanyakLamaran } from './hitung-tab';
import { riwayatLamaran } from './ringkasan-kandidat';
import { dataUji } from './data-uji';
import { sebutanLowongan } from './lowongan';
import { tabLamaranLabel } from './labels';
import { LABEL_SUMBER, type SumberLamaran } from './sumber-lamaran';
import { cariAlasan, kodeTidakLolos, labelAlasan } from './alasan-aturan';
import { muatAlasan } from './alasan-db';
import type { TabLamaran } from './tahap';
import { buatXlsx, type SelXlsx } from './xlsx-sederhana';
import { jamKerjaAntara } from './kalender-kerja';
import { kalimatPerPengaturan, muatKalender } from './kalender-db';
import { jamPerHariDari, kalimatHitungJamKerja, type JamKerja } from './pengaturan-aturan';

/**
 * Laporan lama proses per kandidat (23 November 2026, permintaan pemilik):
 * tabel di Kandidat → Laporan dan berkas Excel (unduh: admin saja). SATU
 * pembaca untuk keduanya, jadi layar dan berkas tidak bisa berselisih.
 *
 * Lama per tahap = dari kandidat MASUK ke tab sampai PINDAH ke tab lain
 * (riwayat `tahap_tujuan`), dalam JAM KERJA (review HRD 1 Desember 2026, #7 —
 * dulu menit kalender) menurut Pengaturan → Jam kerja (bawaan Senin–Jumat
 * 08.00–17.00 WIB, istirahat 12.00–13.00) dan hari libur di daftar aplikasi
 * (`hari_libur`, cadangan `kalender-kerja.json` — `muatKalender()`) tidak dihitung;
 * 1 hari kerja = jam kerja sehari menurut Pengaturan (bawaan 8). Dihitung ulang setiap
 * dibuka (keputusan pemilik 2 Desember 2026), dengan kalimat "per {tanggal}".
 * Aturannya satu tempat, `kalender-kerja.ts` (`jamKerjaAntara`). Bukan penjumlahan bagian
 * "Waktu per tahap" (`selangLamaran`): bagian-bagian itu bisa tumpang tindih,
 * dan jumlahnya pernah melebihi total proses (uji contoh 23 November 2026).
 * Dengan cara ini jumlah kolom tahap = total proses, kecuali waktu di Cadangan.
 *
 * BACA SAJA. Tidak memuat email, nomor HP, maupun gaji.
 */

export const TAHAP_LAPORAN = ['BELUM_SCREENING', 'LOLOS_CV', 'PSIKOTES', 'INTERVIEW', 'OFFERING'] as const;
export const JUDUL_TAHAP_LAPORAN = ['Inbox', 'Lolos CV', 'Psikotes & tes teknis', 'Interview', 'Offering'];

export type BarisLamaProses = {
  id: string;
  nama: string;
  lowongan: string;
  departemen: string;
  sumber: string;
  masuk: Date;
  /** Jam kerja per tahap (1 desimal), urut `TAHAP_LAPORAN`; null = tidak melewati tahap itu. */
  jam: (number | null)[];
  /** Jam kerja total proses (1 desimal). */
  total: number | null;
  tahapSekarang: string;
  keluarDi: string;
  alasan: string;
  hasil: 'Berjalan' | 'Keluar' | 'Bergabung';
  riwayatJam: 'Tercatat' | 'Perkiraan' | 'Tidak ada riwayat';
  uji: boolean;
};

/** Jam kerja dibulatkan 1 desimal — angka yang sama di layar dan Excel. */
const satuDesimal = (x: number) => Math.round(x * 10) / 10;
const peta = (t: string) => (t === 'TES_TEKNIS' ? 'PSIKOTES' : t === 'HASIL_INTERVIEW' ? 'INTERVIEW' : t);

export async function bacaLamaProses(opsi: {
  where: Prisma.ApplicationWhereInput;
  dari: Date;
  sertakanUji: boolean;
  sekarang?: Date;
}): Promise<{ baris: BarisLamaProses[]; ujiDisaring: number; kalimatLibur: string; jamKerja: JamKerja }> {
  const sekarang = opsi.sekarang ?? new Date();
  // Daftar libur yang BERLAKU (database menang, berkas cadangan) — dihitung ulang
  // setiap dibuka; kalimat "per {tanggal}" menyebut versi daftarnya.
  const [kal, daftarAlasan] = await Promise.all([muatKalender(), muatAlasan()]);
  const k = kal.k;
  const apps = await prisma.application.findMany({
    // Lamaran GANDA tidak masuk laporan maupun Excel (27 Nov 2026).
    where: { AND: [opsi.where, BUKAN_GANDA, { receivedAt: { gte: opsi.dari } }] },
    orderBy: { receivedAt: 'desc' },
    select: {
      id: true, applicantName: true, applicantEmail: true, source: true, receivedAt: true,
      tahapKeluar: true, keluarPada: true, alasanTidakLolos: true, alasanTidakLolosKode: true, alasanMundur: true,
      position: { select: { name: true, jabatan: true, posisi: true, departemen: { select: { nama: true } } } },
      testSession: { select: { progress: { select: { onboardingJoinedOn: true } } } },
      riwayat: { where: { sumber: 'perkiraan' }, select: { id: true }, take: 1 },
    },
  });
  const ids = apps.map((a) => a.id);
  const [tabPer, riwayat] = await Promise.all([bacaTabBanyakLamaran(ids, sekarang), riwayatLamaran(ids)]);

  let ujiDisaring = 0;
  const baris: BarisLamaProses[] = [];
  for (const a of apps) {
    const uji = dataUji({ nama: a.applicantName, email: a.applicantEmail, lowongan: a.position?.name ?? null });
    if (uji && !opsi.sertakanUji) {
      ujiDisaring++;
      continue;
    }
    const tab = (tabPer.get(a.id)?.tab ?? 'BELUM_SCREENING') as TabLamaran;
    const rw = [...(riwayat.get(a.id) ?? [])].sort((x, y) => x.terjadiPada.getTime() - y.terjadiPada.getTime());
    const hasil: BarisLamaProses['hasil'] =
      tab === 'BERGABUNG' ? 'Bergabung' : tab === 'TIDAK_LOLOS' || tab === 'MENGUNDURKAN_DIRI' ? 'Keluar' : 'Berjalan';

    const jamTahap: Record<string, number> = {};
    let cur: string | null = null;
    let mulai: Date | null = null;
    const tambah = (t: string, awal: Date, akhir: Date) => {
      jamTahap[t] = (jamTahap[t] ?? 0) + jamKerjaAntara(awal, akhir, k);
    };
    for (const r of rw) {
      const tuju = r.tahapTujuan ? peta(r.tahapTujuan) : null;
      if (!tuju || tuju === cur) continue;
      if (cur && mulai) tambah(cur, mulai, r.terjadiPada);
      cur = tuju;
      // Inbox dimulai saat lamaran masuk (email bisa ditarik belakangan).
      mulai = cur === 'BELUM_SCREENING' && a.receivedAt < r.terjadiPada ? a.receivedAt : r.terjadiPada;
    }
    if (cur && mulai && hasil === 'Berjalan') tambah(cur, mulai, sekarang);

    const akhir =
      hasil === 'Bergabung'
        ? // Jam kejadian 'bergabung' lebih dulu: tanggal masuk kerja tersimpan tanpa jam (00.00), bisa lebih awal dari jejaknya.
          (rw.filter((r) => r.keadaan === 'bergabung').at(-1)?.terjadiPada ?? a.testSession?.progress?.onboardingJoinedOn ?? null)
        : hasil === 'Keluar'
          ? (rw.at(-1)?.terjadiPada ?? a.keluarPada ?? null)
          : sekarang;
    const tahapSekarang = tab === 'TES_TEKNIS' || tab === 'PSIKOTES' ? 'Psikotes & tes teknis' : tabLamaranLabel[tab].text;
    baris.push({
      id: a.id,
      nama: a.applicantName ?? a.applicantEmail,
      lowongan: a.position ? sebutanLowongan(a.position) : '(belum dipetakan)',
      departemen: a.position?.departemen?.nama ?? '',
      sumber: LABEL_SUMBER[a.source as SumberLamaran] ?? a.source,
      masuk: a.receivedAt,
      jam: TAHAP_LAPORAN.map((t) => (jamTahap[t] === undefined ? null : satuDesimal(jamTahap[t]))),
      total: akhir ? satuDesimal(jamKerjaAntara(a.receivedAt, akhir, k)) : null,
      tahapSekarang,
      keluarDi: hasil === 'Keluar' && a.tahapKeluar ? (tabLamaranLabel[a.tahapKeluar as TabLamaran]?.text ?? a.tahapKeluar) : '',
      alasan: hasil === 'Keluar' ? (kodeTidakLolos(a) ? (labelAlasan(daftarAlasan, 'TIDAK_LOLOS', kodeTidakLolos(a)) ?? '') : (cariAlasan(daftarAlasan, 'MUNDUR', a.alasanMundur)?.label ?? a.alasanMundur ?? '')) : '',
      hasil,
      riwayatJam: rw.length === 0 ? 'Tidak ada riwayat' : a.riwayat.length > 0 ? 'Perkiraan' : 'Tercatat',
      uji,
    });
  }
  return { baris, ujiDisaring, kalimatLibur: kalimatPerPengaturan(kal), jamKerja: kal.jamKerja };
}

export type RingkasTahapLaporan = { judul: string; n: number; median: number | null; rata: number | null; terlama: number | null };

export function ringkasPerTahap(baris: BarisLamaProses[]): RingkasTahapLaporan[] {
  const hitung = (judul: string, xs: number[]): RingkasTahapLaporan => {
    if (!xs.length) return { judul, n: 0, median: null, rata: null, terlama: null };
    const s = [...xs].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return {
      judul, n: s.length,
      median: satuDesimal(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2),
      rata: satuDesimal(s.reduce((a, x) => a + x, 0) / s.length),
      terlama: s[s.length - 1],
    };
  };
  return [
    ...JUDUL_TAHAP_LAPORAN.map((j, i) => hitung(j, baris.map((b) => b.jam[i]).filter((x): x is number => x !== null))),
    hitung('Total proses (sudah selesai)', baris.filter((b) => b.hasil !== 'Berjalan' && b.total !== null).map((b) => b.total as number)),
  ];
}

/**
 * Jam kerja → "2 hari 3 jam kerja" (1 hari kerja = jam kerja sehari menurut
 * Pengaturan, bawaan 8 — `jamKerja` dari `bacaLamaProses`). Di bawah satu jam:
 * "kurang dari 1 jam kerja". Jamnya dibulatkan ke jam terdekat; angka desimalnya
 * tetap ada di Excel.
 */
export function tulisJamKerja(j: number | null, jamKerja: JamKerja): string {
  if (j === null) return '—';
  if (j < 1) return 'kurang dari 1 jam kerja';
  const sehari = jamPerHariDari(jamKerja);
  const bulat = Math.round(j);
  const h = Math.floor(bulat / sehari);
  const sisa = bulat - h * sehari;
  return `${[h && `${h} hari`, sisa && `${sisa} jam`].filter(Boolean).join(' ')} kerja`;
}

/** Berkas Excel empat sheet. Ringkasan per lowongan & per tahap = RUMUS atas sheet Per kandidat. */
export function xlsxLamaProses(baris: BarisLamaProses[], keterangan: [string, string][]): Buffer {
  const n = baris.length + 1;
  const rng = (k: string) => `'Per kandidat'!$${k}$2:$${k}$${Math.max(n, 2)}`;
  const kolomTahap = ['F', 'G', 'H', 'I', 'J'];
  const rata = (xs: number[]) => (xs.length ? satuDesimal(xs.reduce((a, x) => a + x, 0) / xs.length) : '');
  const lowongan = [...new Set(baris.map((b) => b.lowongan))].sort();
  const per = ringkasPerTahap(baris);

  return buatXlsx([
    {
      nama: 'Per kandidat',
      kolom: [
        { judul: 'Kandidat', lebar: 30 }, { judul: 'Lowongan', lebar: 32 }, { judul: 'Departemen', lebar: 20 }, { judul: 'Sumber', lebar: 12 },
        { judul: 'Tanggal masuk', lebar: 13, format: 'tanggal' },
        // Jam kerja BERDESIMAL — tanpa format "angka bulat" supaya 2,5 tidak tampil 3.
        ...JUDUL_TAHAP_LAPORAN.map((t) => ({ judul: `${t} (jam kerja)`, lebar: 13 })),
        { judul: 'Total proses (jam kerja)', lebar: 13 }, { judul: 'Tahap sekarang', lebar: 20 }, { judul: 'Keluar di tahap', lebar: 16 },
        { judul: 'Alasan keluar', lebar: 28 }, { judul: 'Hasil', lebar: 11 }, { judul: 'Jam riwayat', lebar: 16 },
      ],
      baris: baris.map((b): SelXlsx[] => [
        b.nama, b.lowongan, b.departemen, b.sumber, { tanggal: b.masuk }, ...b.jam, b.total, b.tahapSekarang, b.keluarDi, b.alasan, b.hasil, b.riwayatJam,
      ]),
    },
    {
      nama: 'Per lowongan',
      kolom: [
        { judul: 'Lowongan', lebar: 34 }, { judul: 'Jumlah kandidat', lebar: 12 }, { judul: 'Bergabung', lebar: 11 }, { judul: 'Keluar', lebar: 10 },
        { judul: 'Masih berjalan', lebar: 11 }, { judul: 'Rata-rata total proses yang sudah selesai (jam kerja)', lebar: 18 },
        ...JUDUL_TAHAP_LAPORAN.map((t) => ({ judul: `Rata-rata ${t} (jam kerja)`, lebar: 15 })),
      ],
      baris: lowongan.map((l, i): SelXlsx[] => {
        const r = i + 2;
        const di = baris.filter((b) => b.lowongan === l);
        const jml = (h: string) => di.filter((b) => b.hasil === h).length;
        return [
          l,
          { rumus: `COUNTIFS(${rng('B')},A${r})`, hasil: di.length },
          { rumus: `COUNTIFS(${rng('B')},A${r},${rng('O')},"Bergabung")`, hasil: jml('Bergabung') },
          { rumus: `COUNTIFS(${rng('B')},A${r},${rng('O')},"Keluar")`, hasil: jml('Keluar') },
          { rumus: `COUNTIFS(${rng('B')},A${r},${rng('O')},"Berjalan")`, hasil: jml('Berjalan') },
          { rumus: `IFERROR(AVERAGEIFS(${rng('K')},${rng('B')},A${r},${rng('O')},"<>Berjalan"),"")`, hasil: rata(di.filter((b) => b.hasil !== 'Berjalan' && b.total !== null).map((b) => b.total as number)) },
          ...kolomTahap.map((k, t): SelXlsx => ({
            rumus: `IFERROR(AVERAGEIFS(${rng(k)},${rng('B')},A${r}),"")`,
            hasil: rata(di.map((b) => b.jam[t]).filter((x): x is number => x !== null)),
          })),
        ];
      }),
    },
    {
      nama: 'Per tahap',
      kolom: [
        { judul: 'Tahap', lebar: 28 }, { judul: 'Kandidat', lebar: 11 }, { judul: 'Median (jam kerja)', lebar: 14 },
        { judul: 'Rata-rata (jam kerja)', lebar: 14 }, { judul: 'Terlama (jam kerja)', lebar: 14 },
      ],
      baris: per.map((p, i): SelXlsx[] => {
        if (i === per.length - 1) return [p.judul, p.n, p.median, p.rata, p.terlama];
        const k = kolomTahap[i];
        return [
          p.judul,
          { rumus: `COUNT(${rng(k)})`, hasil: p.n },
          { rumus: `IFERROR(MEDIAN(${rng(k)}),"")`, hasil: p.median ?? '' },
          { rumus: `IFERROR(AVERAGE(${rng(k)}),"")`, hasil: p.rata ?? '' },
          { rumus: `IFERROR(MAX(${rng(k)}),"")`, hasil: p.terlama ?? '' },
        ];
      }),
    },
    { nama: 'Keterangan', tabel: false, kolom: [{ judul: 'Keterangan', lebar: 28 }, { judul: '', lebar: 110 }], baris: keterangan },
  ]);
}

/** Kalimat sheet Keterangan — satu sumber untuk berkas dan (sebagian) layar. */
export function keteranganLamaProses(o: {
  periode: string;
  saringan: string;
  dibuat: Date;
  ujiDisaring: number;
  sertakanUji: boolean;
  /** "Jam kerja & hari libur menurut Pengaturan per …" (`kalimatPerPengaturan`). */
  kalimatLibur: string;
  /** Jam kerja yang berlaku (`bacaLamaProses`) — kalimat cara menghitung. */
  jamKerja: JamKerja;
}): [string, string][] {
  return [
    ['Laporan', 'Lama proses kandidat — Rekrutmen Infarm'],
    ['Dibuat', `${o.dibuat.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB`],
    ['Periode', o.periode],
    ['Saringan', o.saringan],
    ['Data uji', o.sertakanUji ? 'IKUT dihitung (dipilih saat mengunduh).' : `Tidak ikut (${o.ujiDisaring} lamaran uji/percobaan disaring).`],
    ['Kolom tahap (jam kerja)', `JAM KERJA kandidat berada di tab itu: dari masuk ke tab sampai pindah ke tab lain, menurut riwayat tahap. Jam kerja = ${kalimatHitungJamKerja(o.jamKerja, ';')}. Kosong = tidak melewati tahap itu. Tahap yang masih berjalan dihitung sampai laporan dibuat.`],
    ['Jam kerja & hari libur', o.kalimatLibur],
    ['Total proses (jam kerja)', 'Tanggal masuk sampai bergabung / keluar; yang masih berjalan sampai laporan dibuat. Bisa lebih panjang dari jumlah kolom tahap (waktu di Cadangan).'],
    ['Jam riwayat', '"Tercatat" = jam tiap aksi dicatat aplikasi (sejak 23/10/2026). "Perkiraan" = sebagian diisi dari data lama.'],
    ['Per lowongan & Per tahap', 'Rumus atas sheet Per kandidat. Per lowongan memakai rata-rata; Per tahap memuat median dan rata-rata.'],
    ['Tidak dimuat', 'Email, nomor HP, dan gaji tawaran.'],
  ];
}
