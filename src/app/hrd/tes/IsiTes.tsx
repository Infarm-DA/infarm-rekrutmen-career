import { NormBandType } from '@prisma/client';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { hasScoringEngine } from '@/lib/scoring/registry';
import { formatDateTime } from '@/lib/labels';
import { namaUntukKandidat, punyaNamaKandidat } from '@/lib/nama-tes';
import { bacaBagianCfit } from '@/lib/cfit';
import { detikPengerjaanTes, menitPengerjaan, teksMenit } from '@/lib/lama-tes';
import { KODE_CONTOH, KODE_CFIT_CONTOH } from '@/lib/simulasi-soal';
import { lebarGambarCfit } from '@/lib/cfit-gambar';
import { bacaTautanVideo } from '@/lib/video-tautan';
import { bacaCatatan } from '@/lib/catatan-pengaturan';
import { kodeNormaUntukDef, slugNorma } from '@/lib/norma';
import {
  butirGambarCfit,
  butirTangan,
  butirTes,
  butirVideo,
  videoKosong,
  type ButirKelengkapan,
} from '@/lib/kelengkapan-psikotes';
import { Kartu } from '../_ui/Kartu';
import { Lencana } from '../_ui/Lencana';
import { Rincian } from '../_ui/Rincian';
import { KELAS_TABEL } from '../_ui/Tabel';
import { KELAS_TAUTAN } from '../_ui/Isian';
import SaklarTes from '../psikotes/SaklarTes';
import { lowonganDibukaPerTes } from '@/lib/tes-aktif-simpan';
import { kelasTombol } from '../_ui/Tombol';

/**
 * Urutan baris mengikuti mockup PS-Tes (dan urutan tes di layar kandidat:
 * Tes A, B, C, Tes Kerja A, B) — bukan abjad kode. Kode yang tidak disebut
 * menyusul di belakang menurut abjad.
 */
const URUTAN_TES = ['PAPI', 'DISC', 'BELBIN', 'KRAEPELIN_KOTAK', 'KRAEPELIN', 'CFIT'];
function urutTes(kode: string): number {
  const i = URUTAN_TES.indexOf(kode);
  return i === -1 ? URUTAN_TES.length : i;
}

/**
 * Psikotes → Tes (Tahap H4, 25 Oktober 2026; mockup `PS-Tes`). Menggantikan
 * kartu per tes dari halaman lama "Test & norma".
 *
 * Satu baris per test: nama asli + samaran, saklar aktif (admin), soal &
 * waktu, norma yang berlaku, kelengkapan. **Semua angka DIBACA dari data**;
 * yang tidak ada ditulis "—". Halaman ini tidak mengubah soal maupun norma;
 * norma diubah di halamannya sendiri (`/hrd/psikotes/norma/[kode]`, Tahap H5),
 * yang ditautkan dari kolom "Norma berlaku".
 *
 * Bank soal CONTOH (`CFIT_CONTOH`) tidak punya baris sendiri: ia selalu mati
 * dan hanya dipakai Simulasi, jadi disebut di baris CFIT saja.
 */
export default async function IsiTes({ bolehUbah }: { bolehUbah: boolean }) {
  const semua = await prisma.testDefinition.findMany({
    orderBy: [{ code: 'asc' }, { version: 'desc' }],
    include: {
      _count: { select: { items: true, attempts: true, profileRules: true } },
      normTables: {
        orderBy: [{ code: 'asc' }, { version: 'desc' }],
        include: {
          _count: { select: { bands: true, results: true } },
          bands: { select: { bandType: true, description: true } },
        },
      },
    },
  });
  const tests = semua
    .filter((t) => !KODE_CONTOH.includes(t.code))
    .sort((a, b) => urutTes(a.code) - urutTes(b.code) || a.code.localeCompare(b.code));
  const contohCfit = semua.find((t) => t.code === KODE_CFIT_CONTOH)?._count.items ?? 0;

  const [tautan, lebar, catatan, dibukaPerTes] = await Promise.all([
    bacaTautanVideo(),
    tests.some((t) => t.scoringMethod === 'CFIT_IQ') ? lebarGambarCfit() : Promise.resolve([]),
    bacaCatatan(['TES_AKTIF']),
    // Lowongan masih dibuka yang paketnya memuat tiap tes — disebut saat
    // mematikannya (H7b, P3).
    lowonganDibukaPerTes(),
  ]);

  // Kelengkapan per test — dihitung, lalu tulisan tangan menurut kodenya.
  const tangan = butirTangan();
  const perKode = new Map<string, ButirKelengkapan[]>();
  for (const t of tests) {
    const aktif = t.normTables.filter((n) => n.isActive);
    const kategori = aktif.flatMap((n) => n.bands.filter((b) => b.bandType === NormBandType.CATEGORY));
    const butir = butirTes({
      kode: t.code,
      nama: t.name,
      jumlahSoal: t._count.items,
      adaEngine: hasScoringEngine(t.scoringMethod, t.formulaVersion),
      jumlahNorma: t.normTables.length,
      jumlahNormaAktif: aktif.length,
      kategori: kategori.length,
      kategoriTanpaDeskripsi: kategori.filter((b) => !b.description?.trim()).length,
    });
    if (t.scoringMethod === 'CFIT_IQ') {
      const g = butirGambarCfit(t.code, lebar);
      if (g) butir.push(g);
    }
    butir.push(...tangan.filter((b) => b.kode === t.code));
    perKode.set(t.code, butir);
  }
  const kosong = videoKosong(
    tautan,
    tests.filter((t) => t.isActive).map((t) => ({ type: t.type, scoringMethod: t.scoringMethod })),
  );
  const bVideo = butirVideo(kosong);
  const panel: ButirKelengkapan[] = [
    ...(bVideo ? [bVideo] : []),
    ...tests.flatMap((t) => perKode.get(t.code) ?? []),
    // Tulisan tangan untuk kode yang tidak punya baris tetap dibaca orang.
    ...tangan.filter((b) => !b.kode || !tests.some((t) => t.code === b.kode)),
  ];

  const terakhirPer = new Map<string, (typeof catatan)[number]>();
  for (const c of catatan) if (!terakhirPer.has(c.sasaran)) terakhirPer.set(c.sasaran, c);

  if (tests.length === 0) {
    return (
      <Kartu className="p-10 text-center text-isi text-tinta-redup">
        Belum ada definisi test. Jalankan <code>npm run db:seed</code>.
      </Kartu>
    );
  }

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-isi text-amber-900">
        <strong className="font-semibold">
          {panel.length === 0
            ? 'Kelengkapan — tidak ada yang menunggu HRD atau psikolog'
            : `Kelengkapan — ${panel.length} hal menunggu HRD atau psikolog`}
        </strong>
        {panel.length > 0 && (
          <ul className="mt-1.5 list-disc space-y-1 pl-5">
            {panel.map((b, i) => (
              <li key={i}>
                {b.teks}
                {b.ke === 'video' && (
                  <>
                    {' '}
                    — <Link href="/hrd/psikotes?tab=video" className={KELAS_TAUTAN}>isi di Video instruksi</Link>
                  </>
                )}
                {b.asal === 'TANGAN' && <span className="ml-1.5 text-meta text-amber-700">(dicatat tangan)</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <Kartu className="overflow-x-auto">
        <table className={`${KELAS_TABEL.tabel} min-w-[960px]`}>
          <thead>
            <tr>
              {['Tes', 'Aktif', 'Soal & waktu', 'Norma berlaku', 'Kelengkapan', 'Tindakan'].map((k) => (
                <th key={k} className={KELAS_TABEL.kepala}>
                  {k}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tests.map((t) => {
              const normaAktif = t.normTables.filter((n) => n.isActive);
              const butir = perKode.get(t.code) ?? [];
              const ubah = terakhirPer.get(t.code);
              const kodeNorma = kodeNormaUntukDef(t);
              return (
                <tr key={t.id}>
                  <td className={KELAS_TABEL.sel}>
                    <div className="font-semibold text-tinta">{t.name}</div>
                    <div className="text-meta text-tinta-redup">
                      {punyaNamaKandidat(t.code)
                        ? `kandidat melihat "${namaUntukKandidat(t.code, 0)}"`
                        : 'belum punya nama samaran'}
                      {bentukKraepelin(t.scoringMethod)}
                    </div>
                    <div className="font-mono text-meta text-zinc-400">
                      {t.code} v{t.version}
                    </div>
                  </td>
                  <td className={KELAS_TABEL.sel}>
                    <SaklarTes
                      kode={t.code}
                      nama={t.name}
                      aktif={t.isActive}
                      bolehUbah={bolehUbah}
                      lowonganDibuka={dibukaPerTes.get(t.code) ?? []}
                    />
                    {ubah && (
                      <div className="mt-1 text-meta text-tinta-redup">
                        diubah {ubah.oleh} · {formatDateTime(ubah.pada)}
                      </div>
                    )}
                  </td>
                  <td className={KELAS_TABEL.sel}>
                    <SoalWaktu t={t} contohCfit={contohCfit} />
                  </td>
                  <td className={KELAS_TABEL.sel}>
                    {normaAktif.length === 0 ? (
                      <>
                        —
                        <div className="text-meta text-tinta-redup">
                          {t.normTables.length === 0 ? 'tanpa tabel norma' : 'tidak ada versi aktif'}
                        </div>
                      </>
                    ) : (
                      <>
                        {normaAktif.map((n) => (
                          <div key={n.id}>
                            {n.name} v{n.version}
                          </div>
                        ))}
                        <div className="text-meta text-tinta-redup">
                          {tanggalWib(
                            normaAktif
                              .map((n) => n.effectiveFrom ?? n.createdAt)
                              .reduce((a, b) => (a > b ? a : b)),
                          )}
                          {t._count.profileRules > 0 && ` · ${t._count.profileRules} rumus profil`}
                          {t.scoringMethod === 'CFIT_IQ' && ' · kategori IQ dari berkas data'}
                        </div>
                      </>
                    )}
                  </td>
                  <td className={KELAS_TABEL.sel}>
                    {butir.length === 0 ? (
                      <Lencana nada="hijau">lengkap</Lencana>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {butir.map((b, i) => (
                          <Lencana key={i} nada="amber" title={b.teks}>
                            {b.ringkas}
                          </Lencana>
                        ))}
                      </div>
                    )}
                  </td>
                  {/* Kolom Tindakan mockup PS-Tes. "Lihat soal" untuk tes lain belum
                      ada halamannya, jadi tidak digambar — tombol tanpa tujuan cuma
                      mengajak orang menekan lalu tidak terjadi apa-apa. */}
                  <td className={`${KELAS_TABEL.sel} whitespace-nowrap`}>
                    <div className="flex flex-wrap gap-1.5">
                      {t.scoringMethod === 'CFIT_IQ' && (
                        <Link href="/hrd/psikotes/cfit" className={kelasTombol('sekunder', 'kecil')}>
                          Bank soal
                        </Link>
                      )}
                      {kodeNorma && (
                        <Link
                          href={`/hrd/psikotes/norma/${slugNorma(kodeNorma)}`}
                          className={kelasTombol('sekunder', 'kecil')}
                          title={bolehUbah ? 'Lihat atau ubah tabel norma' : 'Lihat tabel norma'}
                        >
                          Norma
                        </Link>
                      )}
                      {!kodeNorma && t.scoringMethod !== 'CFIT_IQ' && <span className="text-tinta-redup">—</span>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Kartu>

      <p className="max-w-baca text-meta text-tinta-redup">
        {bolehUbah
          ? 'Mematikan tes tidak mengubah link yang sudah dikirim. Setiap perubahan dicatat beserta siapa dan kapan.'
          : 'Hanya admin yang bisa menyalakan atau mematikan tes. Setiap perubahan dicatat beserta siapa dan kapan.'}{' '}
        Angka dan teks psikometri tidak pernah dikarang aplikasi — yang belum ada di dokumen sumbernya ditulis
        “—”.
      </p>

      <Rincian judul={`Riwayat perubahan (${catatan.length})`}>
        {catatan.length === 0 ? (
          <p>Belum ada perubahan yang tercatat.</p>
        ) : (
          <ul className="space-y-1">
            {catatan.map((c) => {
              const nama = tests.find((t) => t.code === c.sasaran)?.name ?? c.sasaran;
              const jadi = (c.sesudah as { aktif?: unknown } | null)?.aktif === true;
              return (
                <li key={c.id}>
                  <span className="tabular-nums text-tinta-redup">{formatDateTime(c.pada)}</span> · {c.oleh} ·{' '}
                  {nama} {jadi ? 'dinyalakan' : 'dimatikan'}
                </li>
              );
            })}
          </ul>
        )}
      </Rincian>

      <Rincian judul="Riwayat norma per tes">
        <p>
          Norma versi lama sengaja tidak dihapus — hasil kandidat yang sudah dihitung merujuk versi yang dipakai
          saat itu.
        </p>
        {tests
          .filter((t) => t.normTables.length > 0)
          .map((t) => (
            <div key={t.id} className="pt-2">
              <p className="font-semibold text-tinta">{t.name}</p>
              <div className="mt-1 overflow-x-auto">
                <table className={KELAS_TABEL.tabel}>
                  <thead>
                    <tr>
                      {['Nama', 'Versi', 'Status', 'Baris', 'Jenis baris', 'Dipakai hasil'].map((k) => (
                        <th key={k} className={KELAS_TABEL.kepala}>
                          {k}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {t.normTables.map((n) => {
                      const jenis = [
                        n.bands.some((b) => b.bandType === NormBandType.SCALE_CONVERSION) ? 'konversi skala' : null,
                        n.bands.some((b) => b.bandType === NormBandType.CATEGORY) ? 'kategori' : null,
                      ].filter(Boolean);
                      return (
                        <tr key={n.id}>
                          <td className={KELAS_TABEL.sel}>
                            {n.name}
                            <span className="ml-2 font-mono text-meta text-tinta-redup">{n.code}</span>
                          </td>
                          <td className={`${KELAS_TABEL.sel} tabular-nums`}>v{n.version}</td>
                          <td className={KELAS_TABEL.sel}>
                            {n.isActive ? <Lencana nada="hijau">Aktif</Lencana> : <span className="text-meta">lama</span>}
                          </td>
                          <td className={`${KELAS_TABEL.sel} tabular-nums`}>{n._count.bands}</td>
                          <td className={KELAS_TABEL.sel}>{jenis.length > 0 ? jenis.join(' + ') : '—'}</td>
                          <td className={`${KELAS_TABEL.sel} tabular-nums`}>{n._count.results}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
      </Rincian>
    </div>
  );
}

function bentukKraepelin(metode: string): string {
  if (metode === 'KRAEPELIN_GRID_ACCURACY') return ' · bentuk kotak';
  if (metode === 'KRAEPELIN_SPEED_ACCURACY') return ' · bentuk kolom';
  return '';
}

function SoalWaktu({
  t,
  contohCfit,
}: {
  t: { _count: { items: number }; durationSeconds: number; scoringMethod: string; config: unknown };
  contohCfit: number;
}) {
  const menit = menitPengerjaan(detikPengerjaanTes(t));
  const batas = menitPengerjaan(t.durationSeconds);
  const bagian = t.scoringMethod === 'CFIT_IQ' ? bacaBagianCfit(t.config).length : 0;
  const keterangan: string[] = [];
  if (t.scoringMethod === 'KRAEPELIN_GRID_ACCURACY') keterangan.push('soal diacak per kandidat');
  if (t.scoringMethod === 'CFIT_IQ' && contohCfit > 0) keterangan.push(`+ ${contohCfit} soal contoh untuk simulasi`);
  if (menit !== batas) keterangan.push(`batas server ${teksMenit(batas)} menit`);
  return (
    <>
      {t._count.items > 0 ? `${t._count.items} soal` : '—'}
      {bagian > 0 && ` · ${bagian} bagian`}
      {menit > 0 && ` · ${teksMenit(menit)} menit`}
      {keterangan.length > 0 && <div className="text-meta text-tinta-redup">{keterangan.join(' · ')}</div>}
    </>
  );
}

function tanggalWib(d: Date): string {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(d);
}
