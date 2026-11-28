import { NormBandType } from '@prisma/client';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { hasScoringEngine } from '@/lib/scoring/registry';
import { formatDateTime } from '@/lib/labels';
import { namaUntukKandidat, punyaNamaKandidat } from '@/lib/nama-tes';
import { bacaBagianCfit } from '@/lib/cfit';
import { detikPengerjaanTes, menitPengerjaan, teksMenit } from '@/lib/lama-tes';
import { KODE_CONTOH, KODE_CFIT_CONTOH } from '@/lib/simulasi-soal';
import { bacaTautanVideo } from '@/lib/video-tautan';
import { kodeNormaUntukDef } from '@/lib/norma';
import { kodeTafsirUntukDef, masukanEngine, sebutanTinjauan, slugTafsir, type IsiTafsir } from '@/lib/tafsir';
import { sidikBerkasRepoTafsir } from '@/lib/tafsir-simpan';
import { nilaiTakDitemukan } from '@/lib/norma-cakupan';
import { sidikBerkasRepo, sidikTersimpan } from '@/lib/norma-simpan';
import { bacaCatatan, namaPengguna } from '@/lib/catatan-pengaturan';
import { toLookup } from '@/lib/scoring/norm-lookup';
import { interpretasiKraepelin } from '@/lib/kraepelin-interpretasi';
import { bacaKategoriCfit } from '@/lib/cfit-kategori';
import {
  butirDiscTanpaRumus,
  butirNormaBerbedaBerkas,
  butirTafsirBerbedaBerkas,
  normaDiubahLewatLayar,
  butirNormaTakTerbaca,
  butirTafsirKosong,
  butirTangan,
  butirTes,
  butirVideo,
  polaDiscTanpaRumus,
  tafsirKosong,
  videoKosong,
  type ButirKelengkapan,
  type TafsirUntukKelengkapan,
} from '@/lib/kelengkapan-psikotes';
import { Kartu } from '../_ui/Kartu';
import { Lencana } from '../_ui/Lencana';
import { BagianHalaman, KELAS_KARTU_HALAMAN, KosongHalaman } from '../_ui/PolaHalaman';
import InfoTekan from '../_ui/InfoTekan';
import LipatTombol from '../_ui/LipatTombol';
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
          // Lengkap, bukan cuma jenis & deskripsi: panel Kelengkapan menjalankan
          // pencari aplikasi (`toLookup`) atas norma aktif.
          bands: {
            select: {
              id: true, bandType: true, basis: true, dimension: true, scoreSet: true, rawMin: true, rawMax: true,
              category: true, label: true, description: true, normedScore: true, percentile: true,
            },
          },
        },
      },
      profileRules: { select: { ruleNumber: true, expression: true } },
      profiles: { select: { profileNumber: true, personality: true, description: true } },
      dimensions: { select: { dimension: true, name: true, description: true, strengths: true, weaknesses: true } },
      // Tafsir berlaku (1 November 2026) — sumber kalimat & aturan yang
      // diperiksa Kelengkapan; tabel lama hanya kalau belum ada versi.
      tafsirVersi: {
        where: { aktif: true },
        select: { id: true, versi: true, isi: true, asal: true, sidik: true, dibuatOlehId: true, createdAt: true, ditinjauPsikologNama: true, ditinjauPsikologPada: true },
      },
    },
  });
  const tests = semua
    .filter((t) => !KODE_CONTOH.includes(t.code))
    .sort((a, b) => urutTes(a.code) - urutTes(b.code) || a.code.localeCompare(b.code));
  const contohCfit = semua.find((t) => t.code === KODE_CFIT_CONTOH)?._count.items ?? 0;

  const [tautan, dimensiSoal, catatan, dibukaPerTes] = await Promise.all([
    bacaTautanVideo(),
    // Dimensi yang muncul di bank soal PAPI & Belbin — tiap satunya harus
    // punya rujukan kalimat (nama faktor, kelebihan/kekurangan peran).
    Promise.all(
      tests
        .filter((t) => DIMENSI_WAJIB[t.code])
        .map(async (t) => {
          const baris = await prisma.testItemOption.findMany({
            where: { testItem: { testDefinitionId: t.id } },
            distinct: ['dimension'],
            select: { dimension: true },
          });
          return [t.id, baris.map((b) => b.dimension)] as const;
        }),
    ).then((x) => new Map(x)),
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
    // Norma aktif harus terbaca pencari aplikasi — pemeriksa yang sama dengan
    // `cek:norma`/`periksa:norma`. Sel kosong DISC memang tanpa baris.
    const kodeN = kodeNormaUntukDef(t);
    for (const n of aktif) {
      if (kodeN) {
        const b = butirNormaBerbedaBerkas({
          kode: t.code,
          nama: t.name,
          versi: n.version,
          asal: n.asal,
          sidikAktif: n.sidik ?? sidikTersimpan(n.bands),
          sidikBerkas: sidikBerkasRepo(kodeN),
        });
        if (b) butir.push(b);
      }
      const { salah } = nilaiTakDitemukan(toLookup(n), n.bands, t.code === 'DISC');
      const b = butirNormaTakTerbaca(t.code, t.name, salah);
      if (b) butir.push(b);
    }
    const tafsir = (t.tafsirVersi[0]?.isi ?? null) as IsiTafsir | null;
    const bTafsir = butirTafsirKosong(t.code, t.name, tafsirKosong(bahanTafsir(t, aktif, dimensiSoal.get(t.id), tafsir)));
    if (bTafsir) butir.push(bTafsir);
    const kodeT = kodeTafsirUntukDef(t);
    if (kodeT && t.tafsirVersi[0]) {
      const b = butirTafsirBerbedaBerkas({
        kode: t.code,
        nama: t.name,
        versi: t.tafsirVersi[0].versi,
        asal: t.tafsirVersi[0].asal,
        sidikAktif: t.tafsirVersi[0].sidik,
        sidikBerkas: sidikBerkasRepoTafsir(kodeT),
      });
      if (b) butir.push(b);
    }
    const rumusDisc =
      tafsir?.kode === 'DISC'
        ? tafsir.aturan.map((a) => ({ signs: a.signs }))
        : t.profileRules.map((r) => ({ signs: ((r.expression as { signs?: Record<string, string> } | null)?.signs ?? {}) }));
    if (t.code === 'DISC' && rumusDisc.length > 0) {
      const b = butirDiscTanpaRumus(t.code, t.name, polaDiscTanpaRumus(rumusDisc));
      if (b) butir.push(b);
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

  const namaPembuat = await namaPengguna(
    tests.flatMap((t) => [
      ...t.normTables.filter((n) => n.isActive && normaDiubahLewatLayar(n.asal)).map((n) => n.dibuatOlehId),
      ...t.tafsirVersi.map((v) => v.dibuatOlehId),
    ]),
  );

  const terakhirPer = new Map<string, (typeof catatan)[number]>();
  for (const c of catatan) if (!terakhirPer.has(c.sasaran)) terakhirPer.set(c.sasaran, c);

  if (tests.length === 0) {
    return (
      <Kartu className="p-10 text-center text-isi text-tinta-redup">
        Belum ada definisi tes. Jalankan <code>npm run db:seed</code>.
      </Kartu>
    );
  }

  // Kepala kolom huruf biasa 12/600 abu, sel 13px (mockup H-11, 28 November 2026).
  const kepala = 'whitespace-nowrap border-b border-jendela-garis-kepala px-3.5 py-3 text-left text-meta font-semibold text-jendela-abu';
  const sel = 'border-b border-jendela-garis-bagian px-3.5 py-3.5 align-top text-isi text-jendela-teks';
  const namaPendek = (nama: string) => nama.replace(/^Tes\s+/, '');

  return (
    <div>
      {/* Kelengkapan: kartu bergaris jingga, satu baris per butir + tautan tindaknya.
          Kalimat panjangnya dipindah ke ⓘ di barisnya (keputusan pemilik 28 November 2026). */}
      <BagianHalaman
        skala="s05"
        className="mt-0"
        judul="Kelengkapan"
        kanan={
          <span>
            <b className={`font-bold ${panel.length > 0 ? 'text-jendela-kurang' : 'text-jendela-teks'}`}>{panel.length}</b> perlu
            dibenahi
          </span>
        }
      >
        {panel.length === 0 ? (
          <div className={KELAS_KARTU_HALAMAN}>
            <KosongHalaman>Tidak ada yang menunggu HRD atau psikolog.</KosongHalaman>
          </div>
        ) : (
          <div className={`${KELAS_KARTU_HALAMAN} border-l-[3px] border-l-jendela-kurang px-6 py-5`}>
            <ul className="m-0 list-none space-y-2 p-0 text-isi text-jendela-teks">
              {panel.map((b, i) => {
                const def = b.kode ? tests.find((x) => x.code === b.kode) : undefined;
                const kodeT = def ? kodeTafsirUntukDef(def) : null;
                return (
                  <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <span>
                      {def ? `${namaPendek(def.name)} — ` : ''}
                      {b.ringkas}
                      {b.asal === 'TANGAN' && <span className="ml-1.5 text-meta text-jendela-abu">(dicatat tangan)</span>}
                      <InfoTekan label="Rincian">{b.teks}</InfoTekan>
                    </span>
                    {b.benahi ? (
                      <Link href={b.benahi} className="text-jendela-hijau hover:text-jendela-hijau-sentuh">
                        Benahi
                      </Link>
                    ) : b.ke === 'video' ? (
                      <Link href="/hrd/psikotes?tab=video" className="text-jendela-hijau hover:text-jendela-hijau-sentuh">
                        Video instruksi
                      </Link>
                    ) : kodeT ? (
                      <Link href={`/hrd/psikotes/norma/${slugTafsir(kodeT)}`} className="text-jendela-hijau hover:text-jendela-hijau-sentuh">
                        Norma & tafsir
                      </Link>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </BagianHalaman>

      <BagianHalaman skala="s05" judul="Tes">
        <div className={`${KELAS_KARTU_HALAMAN} overflow-x-auto`}>
          {/* Lebar kolom tetap (mockup H-11): lencana Kelengkapan yang panjang membungkus
              di selnya sendiri, tidak merampas lebar kolom Tes. */}
          <table className="w-full min-w-[960px] table-fixed border-collapse">
            <colgroup>
              <col className="w-[20%]" />
              <col className="w-[6%]" />
              <col className="w-[18%]" />
              <col className="w-[21%]" />
              <col className="w-[15%]" />
              <col className="w-[20%]" />
            </colgroup>
            <thead>
              <tr>
                {['Tes', 'Aktif', 'Soal & waktu', 'Norma berlaku', 'Kelengkapan', 'Tindakan'].map((k) => (
                  <th key={k} className={kepala}>
                    {k}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tests.map((t, iBaris) => {
                const normaAktif = t.normTables.filter((n) => n.isActive);
                const butir = perKode.get(t.code) ?? [];
                const ubah = terakhirPer.get(t.code);
                const kodeTafsir = kodeTafsirUntukDef(t);
                const tafsirAktif = t.tafsirVersi[0] ?? null;
                const akhir = iBaris === tests.length - 1 ? ' border-b-0' : '';
                const samaran = punyaNamaKandidat(t.code) ? namaUntukKandidat(t.code, 0) : null;
                const teksNorma = normaAktif.map((n) => `${n.name} v${n.version}`).join(' · ');
                return (
                  <tr key={t.id}>
                    <td className={`${sel}${akhir}`}>
                      <span className="text-dasar font-semibold">{t.name}</span>{' '}
                      <span className="text-meta font-semibold text-jendela-abu">({samaran ?? 'belum punya nama samaran'})</span>
                      <InfoTekan label={`Rincian ${t.name}`}>
                        {samaran ? `Kandidat melihat "${samaran}"` : 'Belum punya nama samaran'}
                        {bentukKraepelin(t.scoringMethod)} · kode {t.code} v{t.version}
                      </InfoTekan>
                    </td>
                    <td className={`${sel}${akhir}`}>
                      <span className="inline-flex items-center">
                        <SaklarTes
                          kode={t.code}
                          nama={t.name}
                          aktif={t.isActive}
                          bolehUbah={bolehUbah}
                          lowonganDibuka={dibukaPerTes.get(t.code) ?? []}
                        />
                        {ubah && (
                          <InfoTekan label="Perubahan terakhir">
                            Diubah {ubah.oleh} · {formatDateTime(ubah.pada)}
                          </InfoTekan>
                        )}
                      </span>
                    </td>
                    <td className={`${sel}${akhir}`}>
                      <SoalWaktu t={t} contohCfit={contohCfit} />
                    </td>
                    <td className={`${sel}${akhir}`}>
                      {/* Satu baris; asal, tanggal, tinjauan psikolog, dan tafsir ke ⓘ. */}
                      <span className="flex items-baseline">
                        {normaAktif.length === 0 ? (
                          <span className="text-jendela-samar">
                            {t.normTables.length === 0 ? 'tanpa tabel norma' : 'tidak ada versi aktif'}
                          </span>
                        ) : (
                          <span className="truncate" title={teksNorma}>
                            {teksNorma}
                          </span>
                        )}
                        {(normaAktif.length > 0 || tafsirAktif) && (
                          <InfoTekan label="Rincian norma & tafsir">
                            {normaAktif.map((n) => (
                              <span key={n.id} className="block">
                                {n.name} v{n.version}
                                {normaDiubahLewatLayar(n.asal) &&
                                  ` — diubah lewat layar oleh ${(n.dibuatOlehId && namaPembuat.get(n.dibuatOlehId)) || '—'}, ${tanggalWib(n.createdAt)}`}
                              </span>
                            ))}
                            {normaAktif.length > 0 && (
                              <span className="block">
                                {tanggalWib(normaAktif.map((n) => n.effectiveFrom ?? n.createdAt).reduce((x, y) => (x > y ? x : y)))}
                                {normaAktif[0] && ` · ${sebutanTinjauan(normaAktif[0])}`}
                              </span>
                            )}
                            {tafsirAktif && (
                              <span className="block">
                                tafsir v{tafsirAktif.versi} · {tanggalWib(tafsirAktif.createdAt)}
                                {tafsirAktif.asal !== 'BERKAS_REPO' &&
                                  ` · diubah lewat layar oleh ${(tafsirAktif.dibuatOlehId && namaPembuat.get(tafsirAktif.dibuatOlehId)) || '—'}`}
                                {` · ${sebutanTinjauan(tafsirAktif)}`}
                              </span>
                            )}
                          </InfoTekan>
                        )}
                      </span>
                    </td>
                    <td className={`${sel}${akhir}`}>
                      {butir.length === 0 ? (
                        <Lencana nada="hijau">lengkap</Lencana>
                      ) : (
                        <div className="flex flex-wrap gap-1 [&_span]:whitespace-normal">
                          {butir.map((b, i) =>
                            b.benahi ? (
                              // Lencana yang bisa dibenahi menaut langsung ke tempatnya.
                              <Link key={i} href={b.benahi} className="no-underline" title={`${b.teks}. Klik untuk membenahi.`}>
                                <Lencana nada={b.nada ?? 'amber'}>{b.ringkas} · Benahi →</Lencana>
                              </Link>
                            ) : (
                              <Lencana key={i} nada={b.nada ?? 'amber'} title={b.teks}>
                                {b.ringkas}
                              </Lencana>
                            ),
                          )}
                        </div>
                      )}
                    </td>
                    {/* "Lihat soal" untuk tes lain belum ada halamannya, jadi tidak digambar. */}
                    <td className={`${sel}${akhir} whitespace-nowrap`}>
                      <div className="flex flex-wrap gap-1">
                        {t.scoringMethod === 'CFIT_IQ' && (
                          <Link href="/hrd/psikotes/cfit" className={kelasTombol('sekunder', 'kecil')}>
                            Bank soal
                          </Link>
                        )}
                        {kodeTafsir && (
                          <Link
                            href={`/hrd/psikotes/norma/${slugTafsir(kodeTafsir)}`}
                            className={kelasTombol('sekunder', 'kecil')}
                            title={bolehUbah ? 'Lihat atau ubah norma, kalimat tafsir, dan aturan profil' : 'Lihat norma & tafsir'}
                          >
                            Norma & tafsir
                          </Link>
                        )}
                        {!kodeTafsir && t.scoringMethod !== 'CFIT_IQ' && <span className="text-jendela-abu">—</span>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </BagianHalaman>

      {/* "Mematikan tes tidak mengubah link…" pindah ke Cara kerja halaman Psikotes. */}
      <BagianHalaman skala="s05" judul="Riwayat">
        <div className={`${KELAS_KARTU_HALAMAN} px-6 py-5`}>
          <LipatTombol
            butir={[
              {
                judul: `Riwayat perubahan (${catatan.length})`,
                isi:
                  catatan.length === 0 ? (
                    <p className="m-0">Belum ada perubahan yang tercatat.</p>
                  ) : (
                    <ul className="m-0 list-none space-y-1 p-0">
                      {catatan.map((c) => {
                        const nama = tests.find((x) => x.code === c.sasaran)?.name ?? c.sasaran;
                        const jadi = (c.sesudah as { aktif?: unknown } | null)?.aktif === true;
                        return (
                          <li key={c.id}>
                            <span className="tabular-nums text-jendela-abu">{formatDateTime(c.pada)}</span> · {c.oleh} · {nama}{' '}
                            {jadi ? 'dinyalakan' : 'dimatikan'}
                          </li>
                        );
                      })}
                    </ul>
                  ),
              },
              {
                judul: 'Riwayat norma per tes',
                isi: tests
                  .filter((x) => x.normTables.length > 0)
                  .map((x) => (
                    <div key={x.id} className="pt-2">
                      <p className="m-0 font-semibold text-jendela-teks">{x.name}</p>
                      <div className="mt-1 overflow-x-auto">
                        <table className={KELAS_TABEL.tabel}>
                          <thead>
                            <tr>
                              {['Nama', 'Versi', 'Status', 'Baris', 'Jenis baris', 'Dipakai hasil'].map((k) => (
                                <th key={k} className={kepala}>
                                  {k}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {x.normTables.map((n) => {
                              const jenis = [
                                n.bands.some((bd) => bd.bandType === NormBandType.SCALE_CONVERSION) ? 'konversi skala' : null,
                                n.bands.some((bd) => bd.bandType === NormBandType.CATEGORY) ? 'kategori' : null,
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
                  )),
              },
            ]}
          />
        </div>
      </BagianHalaman>
    </div>
  );
}

/** Isian rujukan yang wajib ada per dimensi — test lain tidak memakai `dimension_references`. */
const DIMENSI_WAJIB: Record<string, ('nama' | 'keterangan' | 'kekuatan' | 'kelemahan')[]> = {
  PAPI: ['nama', 'keterangan'],
  BELBIN: ['nama', 'kekuatan', 'kelemahan'],
};

/**
 * Bahan `tafsirKosong()` untuk satu test, dari data yang sudah dimuat. Tiap
 * test hanya memeriksa tempat kalimat yang memang dipakai layarnya.
 */
function bahanTafsir(
  t: {
    code: string;
    scoringMethod: string;
    profileRules: { ruleNumber: number }[];
    profiles: { profileNumber: number; personality: string; description: string | null }[];
    dimensions: { dimension: string; name: string; description: string | null; strengths: string[]; weaknesses: string[] }[];
  },
  aktif: { bands: { label: string | null; normedScore: number | null }[] }[],
  soal: readonly string[] | undefined,
  /** Tafsir berlaku (1 November 2026); kosong = tabel lama / berkas bawaan. */
  tafsir: IsiTafsir | null,
): TafsirUntukKelengkapan {
  const wajib = DIMENSI_WAJIB[t.code];
  const dariTafsir = tafsir ? masukanEngine(tafsir) : null;
  if (wajib) return { dimensi: { soal: soal ?? [], rujukan: dariTafsir?.dimensionRefs ?? t.dimensions, wajib } };
  if (t.code === 'DISC') {
    if (tafsir?.kode === 'DISC') {
      return { profil: { rumus: tafsir.aturan.map((a) => a.nomor), rujukan: dariTafsir?.profiles ?? [] } };
    }
    return { profil: { rumus: t.profileRules.map((r) => r.ruleNumber), rujukan: t.profiles } };
  }
  if (t.scoringMethod === 'KRAEPELIN_GRID_ACCURACY' && aktif.length > 0) {
    // Skala tertinggi dibaca dari norma aktif, bukan ditulis 7.
    const maks = Math.max(0, ...aktif.flatMap((n) => n.bands.map((b) => b.normedScore ?? 0)));
    const isi = tafsir?.kode === 'KRAEPELIN' ? tafsir : undefined;
    return { kombinasi: { maks, ada: (k, c) => Boolean(interpretasiKraepelin(k, c, isi)?.judul.trim()) } };
  }
  if (t.scoringMethod === 'CFIT_IQ' && aktif.length > 0) {
    const hasil = aktif.flatMap((n) => n.bands.map((b) => ({ iq: b.normedScore, iqTeks: b.normedScore === null ? b.label : null })));
    const isi = tafsir?.kode === 'CFIT' ? tafsir : undefined;
    return { kategoriIq: { hasil, ada: (h) => Boolean(bacaKategoriCfit(h, isi)?.kategori) } };
  }
  return {};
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
      {keterangan.length > 0 && <InfoTekan label="Rincian soal & waktu">{keterangan.join(' · ')}</InfoTekan>}
    </>
  );
}

function tanggalWib(d: Date): string {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(d);
}
