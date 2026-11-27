import type { Prisma } from '@prisma/client';
import { BUKAN_GANDA } from './ganda-saring';
import { prisma } from './prisma';
import { bacaTabBanyakLamaran } from './hitung-tab';
import { riwayatLamaran } from './ringkasan-kandidat';
import { dataUji } from './data-uji';
import { sebutanLowongan } from './lowongan';
import { tabLamaranLabel } from './labels';
import { LABEL_SUMBER, type SumberLamaran } from './sumber-lamaran';
import { LABEL_ALASAN_TIDAK_LOLOS } from './alasan-tidak-lolos';
import { alasanMundur } from './alasan-mundur';
import type { TabLamaran } from './tahap';
import { buatXlsx, type SelXlsx } from './xlsx-sederhana';

/**
 * Laporan lama proses per kandidat (23 November 2026, permintaan pemilik):
 * tabel di Kandidat → Laporan dan berkas Excel (unduh: admin saja). SATU
 * pembaca untuk keduanya, jadi layar dan berkas tidak bisa berselisih.
 *
 * Lama per tahap = dari kandidat MASUK ke tab sampai PINDAH ke tab lain
 * (riwayat `tahap_tujuan`), dalam MENIT kalender. Bukan penjumlahan bagian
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
  /** Menit per tahap, urut `TAHAP_LAPORAN`; null = tidak melewati tahap itu. */
  menit: (number | null)[];
  total: number | null;
  tahapSekarang: string;
  keluarDi: string;
  alasan: string;
  hasil: 'Berjalan' | 'Keluar' | 'Bergabung';
  jam: 'Tercatat' | 'Perkiraan' | 'Tidak ada riwayat';
  uji: boolean;
};

const MENIT = 60_000;
const peta = (t: string) => (t === 'TES_TEKNIS' ? 'PSIKOTES' : t === 'HASIL_INTERVIEW' ? 'INTERVIEW' : t);

export async function bacaLamaProses(opsi: {
  where: Prisma.ApplicationWhereInput;
  dari: Date;
  sertakanUji: boolean;
  sekarang?: Date;
}): Promise<{ baris: BarisLamaProses[]; ujiDisaring: number }> {
  const sekarang = opsi.sekarang ?? new Date();
  const apps = await prisma.application.findMany({
    // Lamaran GANDA tidak masuk laporan maupun Excel (27 Nov 2026).
    where: { AND: [opsi.where, BUKAN_GANDA, { receivedAt: { gte: opsi.dari } }] },
    orderBy: { receivedAt: 'desc' },
    select: {
      id: true, applicantName: true, applicantEmail: true, source: true, receivedAt: true,
      tahapKeluar: true, keluarPada: true, alasanTidakLolos: true, alasanMundur: true,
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

    const menit: Record<string, number> = {};
    let cur: string | null = null;
    let mulai: Date | null = null;
    const tambah = (t: string, awal: Date, akhir: Date) => {
      menit[t] = (menit[t] ?? 0) + Math.max(0, (akhir.getTime() - awal.getTime()) / MENIT);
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
      menit: TAHAP_LAPORAN.map((t) => (menit[t] === undefined ? null : Math.round(menit[t]))),
      total: akhir ? Math.max(0, Math.round((akhir.getTime() - a.receivedAt.getTime()) / MENIT)) : null,
      tahapSekarang,
      keluarDi: hasil === 'Keluar' && a.tahapKeluar ? (tabLamaranLabel[a.tahapKeluar as TabLamaran]?.text ?? a.tahapKeluar) : '',
      alasan: hasil === 'Keluar' ? (a.alasanTidakLolos ? LABEL_ALASAN_TIDAK_LOLOS[a.alasanTidakLolos] : (alasanMundur(a.alasanMundur)?.label ?? a.alasanMundur ?? '')) : '',
      hasil,
      jam: rw.length === 0 ? 'Tidak ada riwayat' : a.riwayat.length > 0 ? 'Perkiraan' : 'Tercatat',
      uji,
    });
  }
  return { baris, ujiDisaring };
}

export type RingkasTahapLaporan = { judul: string; n: number; median: number | null; rata: number | null; terlama: number | null };

export function ringkasPerTahap(baris: BarisLamaProses[]): RingkasTahapLaporan[] {
  const hitung = (judul: string, xs: number[]): RingkasTahapLaporan => {
    if (!xs.length) return { judul, n: 0, median: null, rata: null, terlama: null };
    const s = [...xs].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return {
      judul, n: s.length,
      median: Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2),
      rata: Math.round(s.reduce((a, x) => a + x, 0) / s.length),
      terlama: s[s.length - 1],
    };
  };
  return [
    ...JUDUL_TAHAP_LAPORAN.map((j, i) => hitung(j, baris.map((b) => b.menit[i]).filter((x): x is number => x !== null))),
    hitung('Total proses (sudah selesai)', baris.filter((b) => b.hasil !== 'Berjalan' && b.total !== null).map((b) => b.total as number)),
  ];
}

/** Menit → "2 hari 3 jam 15 menit" untuk dibaca di layar (angka menitnya tetap ditampilkan). */
export function tulisMenit(m: number | null): string {
  if (m === null) return '—';
  const h = Math.floor(m / 1440);
  const j = Math.floor((m % 1440) / 60);
  const n = m % 60;
  return [h && `${h} hari`, j && `${j} jam`, (n || (!h && !j)) && `${n} menit`].filter(Boolean).join(' ');
}

/** Berkas Excel empat sheet. Ringkasan per lowongan & per tahap = RUMUS atas sheet Per kandidat. */
export function xlsxLamaProses(baris: BarisLamaProses[], keterangan: [string, string][]): Buffer {
  const n = baris.length + 1;
  const rng = (k: string) => `'Per kandidat'!$${k}$2:$${k}$${Math.max(n, 2)}`;
  const kolomTahap = ['F', 'G', 'H', 'I', 'J'];
  const rata = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, x) => a + x, 0) / xs.length) : '');
  const lowongan = [...new Set(baris.map((b) => b.lowongan))].sort();
  const per = ringkasPerTahap(baris);

  return buatXlsx([
    {
      nama: 'Per kandidat',
      kolom: [
        { judul: 'Kandidat', lebar: 30 }, { judul: 'Lowongan', lebar: 32 }, { judul: 'Departemen', lebar: 20 }, { judul: 'Sumber', lebar: 12 },
        { judul: 'Tanggal masuk', lebar: 13, format: 'tanggal' },
        ...JUDUL_TAHAP_LAPORAN.map((t) => ({ judul: `${t} (menit)`, lebar: 13, format: 'angka' as const })),
        { judul: 'Total proses (menit)', lebar: 13, format: 'angka' }, { judul: 'Tahap sekarang', lebar: 20 }, { judul: 'Keluar di tahap', lebar: 16 },
        { judul: 'Alasan keluar', lebar: 28 }, { judul: 'Hasil', lebar: 11 }, { judul: 'Jam riwayat', lebar: 16 },
      ],
      baris: baris.map((b): SelXlsx[] => [
        b.nama, b.lowongan, b.departemen, b.sumber, { tanggal: b.masuk }, ...b.menit, b.total, b.tahapSekarang, b.keluarDi, b.alasan, b.hasil, b.jam,
      ]),
    },
    {
      nama: 'Per lowongan',
      kolom: [
        { judul: 'Lowongan', lebar: 34 }, { judul: 'Jumlah kandidat', lebar: 12 }, { judul: 'Bergabung', lebar: 11 }, { judul: 'Keluar', lebar: 10 },
        { judul: 'Masih berjalan', lebar: 11 }, { judul: 'Rata-rata total proses yang sudah selesai (menit)', lebar: 18, format: 'angka' },
        ...JUDUL_TAHAP_LAPORAN.map((t) => ({ judul: `Rata-rata ${t} (menit)`, lebar: 15, format: 'angka' as const })),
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
            hasil: rata(di.map((b) => b.menit[t]).filter((x): x is number => x !== null)),
          })),
        ];
      }),
    },
    {
      nama: 'Per tahap',
      kolom: [
        { judul: 'Tahap', lebar: 28 }, { judul: 'Kandidat', lebar: 11 }, { judul: 'Median (menit)', lebar: 14, format: 'angka' },
        { judul: 'Rata-rata (menit)', lebar: 14, format: 'angka' }, { judul: 'Terlama (menit)', lebar: 14, format: 'angka' },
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
export function keteranganLamaProses(o: { periode: string; saringan: string; dibuat: Date; ujiDisaring: number; sertakanUji: boolean }): [string, string][] {
  return [
    ['Laporan', 'Lama proses kandidat — Rekrutmen Infarm'],
    ['Dibuat', `${o.dibuat.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB`],
    ['Periode', o.periode],
    ['Saringan', o.saringan],
    ['Data uji', o.sertakanUji ? 'IKUT dihitung (dipilih saat mengunduh).' : `Tidak ikut (${o.ujiDisaring} lamaran uji/percobaan disaring).`],
    ['Kolom tahap (menit)', 'Menit KALENDER kandidat berada di tab itu: dari masuk ke tab sampai pindah ke tab lain, menurut riwayat tahap. Kosong = tidak melewati tahap itu. Tahap yang masih berjalan dihitung sampai laporan dibuat. 1 jam = 60, 1 hari = 1.440 menit.'],
    ['Total proses (menit)', 'Tanggal masuk sampai bergabung / keluar; yang masih berjalan sampai laporan dibuat. Bisa lebih panjang dari jumlah kolom tahap (waktu di Cadangan).'],
    ['Jam riwayat', '"Tercatat" = jam tiap aksi dicatat aplikasi (sejak 23/10/2026). "Perkiraan" = sebagian diisi dari data lama.'],
    ['Per lowongan & Per tahap', 'Rumus atas sheet Per kandidat. Per lowongan memakai rata-rata; Per tahap memuat median dan rata-rata.'],
    ['Tidak dimuat', 'Email, nomor HP, dan gaji tawaran.'],
  ];
}
