import Link from 'next/link';
import { notFound } from 'next/navigation';
import { UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { formatDateTime } from '@/lib/labels';
import { bacaCatatan, namaPengguna } from '@/lib/catatan-pengaturan';
import { KODE_NORMA, SPEK_NORMA, dariBand, sebutanAsal, type KodeNorma } from '@/lib/norma';
import { sidikBerkasRepo, sidikTersimpan } from '@/lib/norma-simpan';
import {
  SPEK_TAFSIR,
  kodeTafsirDariSlug,
  sebutanAsalTafsir,
  sebutanTinjauan,
  slugTafsir,
  type IsiTafsir,
} from '@/lib/tafsir';
import { cariDefinisiTes, daftarTafsir, sidikBerkasRepoTafsir } from '@/lib/tafsir-simpan';
import { jalanTerbuka } from '@/lib/hitung-ulang';
import { PageHeader } from '../../../_ui/StatTile';
import { Kartu } from '../../../_ui/Kartu';
import { Lencana } from '../../../_ui/Lencana';
import { ChipSaring } from '../../../_ui/Chip';
import { polaDiscTanpaRumus } from '@/lib/kelengkapan-psikotes';
import { KELAS_KEPALA_POLA, KELAS_TABEL } from '../../../_ui/Tabel';
import { KELAS_JUDUL_BAGIAN_S05 } from '../../../_ui/PolaHalaman';
import InfoTekan from '../../../_ui/InfoTekan';
import { KELAS_TAUTAN } from '../../../_ui/Isian';
import SubTabHalaman from '../../../_ui/SubTabHalaman';
import NormaPanel from './NormaPanel';
import TafsirPanel from './TafsirPanel';
import JalanHitungUlang from './JalanHitungUlang';
import TandaiDitinjau from './TandaiDitinjau';

export const dynamic = 'force-dynamic';

type Tab = 'norma' | 'tafsir' | 'aturan' | 'riwayat';

/**
 * Psikotes → Norma & tafsir satu tes (Tahap H5 + 1 November 2026).
 *
 * ANGKA norma (sejak H5) dan KALIMAT tafsir + ATURAN profil DISC (sejak
 * 1 November 2026) di satu halaman, masing-masing berversi: setiap perubahan =
 * versi baru dengan alasan, pembuat, sidik, penanda opsional "ditinjau
 * psikolog", dan pilihan penerapan pada hasil lama (lihat `PenerapanPanel`).
 *
 * Semua HRD MELIHAT; mengubah, mengunggah, mengunduh, dan menghitung ulang
 * hanya admin — route `/api/hrd/psikotes/norma` & `/tafsir` yang menjaga.
 *
 * Penelusuran dua sumber: sidik versi berlaku dibandingkan dengan berkas di
 * `prisma/data/` pada deploy ini. Versi dari impor berkas yang berbeda dari
 * repo = repo perlu disamakan (unduh berkas versi itu, lalu commit); versi
 * buatan layar memang boleh berbeda.
 */
export default async function NormaPage(
  props: {
    params: Promise<{ kode: string }>;
    searchParams?: Promise<{ tab?: string; saring?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const kode = kodeTafsirDariSlug(params.kode);
  if (!kode) notFound();
  const kodeNorma: KodeNorma | null = (KODE_NORMA as readonly string[]).includes(kode) ? (kode as KodeNorma) : null;
  const user = await requireHrd();
  const bolehUbah = user.role === UserRole.ADMIN;

  const def = await cariDefinisiTes(kode);
  if (!def) {
    return (
      <Kartu className="p-10 text-center text-isi text-tinta-redup">
        Definisi tes ini belum ada. Jalankan <code>npm run db:seed</code>.
      </Kartu>
    );
  }

  const daftarTab: Tab[] = [...(kodeNorma ? (['norma'] as const) : []), 'tafsir', ...(kode === 'DISC' ? (['aturan'] as const) : []), 'riwayat'];
  const tab: Tab = daftarTab.includes(searchParams?.tab as Tab) ? (searchParams!.tab as Tab) : daftarTab[0];
  const href = (t: Tab) => `/hrd/psikotes/norma/${slugTafsir(kode)}?tab=${t}`;

  const [versi, tafsir, catatan, jalan] = await Promise.all([
    kodeNorma
      ? prisma.normTable.findMany({
          where: { testDefinitionId: def.id },
          orderBy: [{ version: 'desc' }, { createdAt: 'desc' }],
          include: {
            _count: { select: { results: true } },
            bands: {
              orderBy: { sortOrder: 'asc' },
              select: { dimension: true, scoreSet: true, rawMin: true, rawMax: true, normedScore: true, label: true, description: true },
            },
          },
        })
      : Promise.resolve([]),
    daftarTafsir(def.id),
    bacaCatatan(['NORMA', 'TAFSIR', 'HITUNG_ULANG_NORMA', 'HITUNG_ULANG_NORMA_SELESAI'], 80),
    // Jalan hitung ulang yang belum selesai — dasar "Lanjutkan", dibaca dari
    // catatan jalannya, bukan dari catatan simpan.
    jalanTerbuka(kode),
  ]);
  const aktif = versi.find((v) => v.isActive) ?? null;
  const tafsirAktif = tafsir.find((v) => v.aktif) ?? null;
  // DISC: pola tanda tanpa aturan, dari versi tafsir BERLAKU — fungsi yang sama
  // dengan Kelengkapan di tab Tes.
  const isiAktif = (tafsirAktif?.isi ?? null) as IsiTafsir | null;
  const polaTanpaAturan =
    kode === 'DISC' && isiAktif?.kode === 'DISC' ? polaDiscTanpaRumus(isiAktif.aturan.map((a) => ({ signs: a.signs }))) : [];
  const saringTanpaAturan = searchParams?.saring === 'tanpa-aturan';
  const nama = await namaPengguna([...versi.map((v) => v.dibuatOlehId), ...tafsir.map((v) => v.dibuatOlehId), jalan?.olehId ?? null]);
  const sidikRepo = kodeNorma ? sidikBerkasRepo(kodeNorma) : null;
  const sidikOf = (v: (typeof versi)[number]) => v.sidik ?? sidikTersimpan(v.bands);
  const sidikAktif = aktif ? sidikOf(aktif) : null;
  const sidikRepoTafsir = sidikBerkasRepoTafsir(kode);
  const isiNormaAktif = kodeNorma && aktif ? dariBand(kodeNorma, aktif.bands) : null;
  const tes = { jenis: def.type, metodeScoring: def.scoringMethod };
  const oleh = (id: string | null, asal: string | null) => (id ? (nama.get(id) ?? 'akun yang sudah dihapus') : asal ? 'lewat terminal' : '—');

  // Riwayat hitung ulang: siapa, kapan, versi asal → baru, rentang, jumlah, dan
  // apakah salinan user ikut diperbarui (keputusan HRD 21 Oktober 2026).
  const riwayatJalan = catatan
    .filter((c) => c.sasaran === kode && c.jenis === 'HITUNG_ULANG_NORMA')
    .map((c) => {
      const isi = c.sesudah as {
        versi?: number | null; tafsirVersi?: number | null; dari?: string; sampai?: string; perbaruiTerkirim?: boolean; sasaran?: number; terkirim?: number;
      } | null;
      const asal = (c.sebelum as { asal?: { versi: number | null; jumlah: number }[] } | null)?.asal ?? [];
      const selesai = catatan.find(
        (x) => x.jenis === 'HITUNG_ULANG_NORMA_SELESAI' && (x.sebelum as { jalanId?: string } | null)?.jalanId === c.id,
      );
      const hasil = selesai?.sesudah as { dihitungUlang?: number; gagalTersisa?: number; salinanUserDiperbarui?: number } | null;
      return { c, isi, asal, selesai, hasil };
    });
  const jumlahBerkas = kodeNorma ? SPEK_NORMA[kodeNorma].berkas.length : 0;

  // Pola halaman (mockup H-12, 30 November 2026): baris "Berlaku" dipendekkan ke versi & tanggal;
  // asal versi dan status tinjauan psikolog pindah ke ⓘ — isinya sama, tidak ada yang dibuang.
  const keteranganVersi = [
    aktif
      ? `norma versi ${aktif.version} · ${formatDateTime(aktif.effectiveFrom ?? aktif.createdAt)} WIB`
      : kodeNorma
        ? 'belum ada norma berlaku'
        : 'tanpa tabel norma (ipsatif)',
    tafsirAktif ? `tafsir versi ${tafsirAktif.versi} · ${formatDateTime(tafsirAktif.createdAt)} WIB` : 'belum ada versi tafsir',
  ].join(' · ');
  const rincianVersi = [
    aktif ? `Norma versi ${aktif.version}: ${sebutanAsal(aktif.asal)} · ${sebutanTinjauan(aktif)}.` : null,
    tafsirAktif ? `Tafsir versi ${tafsirAktif.versi}: ${sebutanAsalTafsir(tafsirAktif.asal)} · ${sebutanTinjauan(tafsirAktif)}.` : null,
  ].filter((x): x is string => x !== null);

  return (
    <div className="space-y-4">
      <p className="text-meta text-tinta-redup">
        <Link href="/hrd/psikotes?tab=tes" className={KELAS_TAUTAN}>
          Psikotes
        </Link>{' '}
        / {def.name} / Norma & tafsir
      </p>
      <PageHeader
        judul={`Norma & tafsir ${def.name}`}
        keterangan={
          <>
            Berlaku: {keteranganVersi}
            {rincianVersi.length > 0 && (
              <InfoTekan label="Asal & tinjauan versi">
                {rincianVersi.map((r) => (
                  <span key={r} className="block">
                    {r}
                  </span>
                ))}
              </InfoTekan>
            )}
          </>
        }
      />

      {jalan && jalan.sisa > 0 && (
        <JalanHitungUlang
          kode={kode}
          bolehUbah={bolehUbah}
          jalan={{
            id: jalan.id,
            dari: jalan.dari,
            sampai: jalan.sampai,
            perbaruiTerkirim: jalan.perbaruiTerkirim,
            sisa: jalan.sisa,
            oleh: nama.get(jalan.olehId ?? '') ?? 'akun lain',
            versi: [jalan.versi ? `norma v${jalan.versi}` : null, jalan.tafsirVersi ? `tafsir v${jalan.tafsirVersi}` : null]
              .filter(Boolean)
              .join(' · '),
          }}
        />
      )}

      <SubTabHalaman<Tab>
        label="Bagian"
        aktif={tab}
        butir={daftarTab.map((t) => ({
          kunci: t,
          teks: { norma: 'Norma (angka)', tafsir: 'Tafsir (kalimat)', aturan: 'Aturan profil', riwayat: 'Riwayat versi' }[t],
          href: href(t),
        }))}
      />

      {tab === 'norma' && kodeNorma && (
        <>
          {aktif && (
            <BandingRepo
              sama={sidikRepo !== null && sidikRepo === sidikAktif}
              tidakTerbaca={sidikRepo === null}
              berkas={SPEK_NORMA[kodeNorma].berkas.map((b) => b.path)}
              versi={aktif.version}
              bolehUbah={bolehUbah}
              lewatLayar={aktif.asal === 'UBAH_SEL' || aktif.asal === 'UNGGAH'}
              jenis="CSV"
            />
          )}
          <NormaPanel
            key={aktif?.id ?? 'kosong'}
            kode={kodeNorma}
            aktif={aktif ? { id: aktif.id, versi: aktif.version } : null}
            isi={isiNormaAktif}
            bolehUbah={bolehUbah}
            tes={tes}
          />
        </>
      )}

      {(tab === 'tafsir' || tab === 'aturan') && (
        <>
          {tafsirAktif && (
            <BandingRepo
              sama={sidikRepoTafsir !== null && sidikRepoTafsir === tafsirAktif.sidik}
              tidakTerbaca={sidikRepoTafsir === null}
              berkas={SPEK_TAFSIR[kode].berkas.map((b) => b.path)}
              versi={tafsirAktif.versi}
              bolehUbah={bolehUbah}
              lewatLayar={tafsirAktif.asal !== 'BERKAS_REPO'}
              jenis="berkas"
            />
          )}
          {/* Kombinasi tanda DISC yang belum punya aturan (26 Oktober 2026) —
              fungsi hitung yang SAMA dengan kolom Kelengkapan tab Tes
              (`polaDiscTanpaRumus`). Aturan tidak pernah diisi aplikasi; pola
              ini menunggu psikolog. */}
          {tab === 'aturan' && kode === 'DISC' && (
            <section
              id="tanpa-aturan"
              className={`scroll-mt-20 ${
                polaTanpaAturan.length === 0
                  ? 'text-meta text-tinta-redup'
                  : 'rounded-xl border border-amber-200 bg-amber-50 p-4 text-isi text-amber-900'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <strong className={polaTanpaAturan.length === 0 ? 'font-normal' : 'font-semibold'}>
                  {polaTanpaAturan.length === 0
                    ? 'Semua kombinasi tanda sudah punya aturan.'
                    : `${polaTanpaAturan.length} kombinasi belum ada aturannya`}
                </strong>
                <span className="ml-auto flex gap-1.5">
                  <ChipSaring aktif={!saringTanpaAturan} href={`${href('aturan')}`}>
                    Semua aturan
                  </ChipSaring>
                  <ChipSaring aktif={saringTanpaAturan} href={`${href('aturan')}&saring=tanpa-aturan#tanpa-aturan`}>
                    Belum ada aturan {polaTanpaAturan.length}
                  </ChipSaring>
                </span>
              </div>
              {polaTanpaAturan.length > 0 && (
                <>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {polaTanpaAturan.map((p) => (
                      <li key={p}>
                        <Lencana nada="amber">{p} · belum ada aturan</Lencana>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 max-w-baca text-meta">
                    Line dengan pola ini tampil tanpa profil. Aturannya ditambahkan setelah psikolog menetapkannya.
                  </p>
                </>
              )}
            </section>
          )}
          {!(tab === 'aturan' && kode === 'DISC' && saringTanpaAturan) && (
          <TafsirPanel
            key={`${tafsirAktif?.id ?? 'kosong'}:${tab}`}
            kode={kode}
            bagian={tab === 'aturan' ? 'ATURAN' : 'KALIMAT'}
            aktif={tafsirAktif ? { id: tafsirAktif.id, versi: tafsirAktif.versi } : null}
            isi={(tafsirAktif?.isi ?? null) as IsiTafsir | null}
            norma={isiNormaAktif}
            bolehUbah={bolehUbah}
            tes={tes}
            tautanNorma={kodeNorma ? href('norma') : null}
          />
          )}
          <p className="max-w-baca text-meta text-tinta-redup">
            Kalimat dan aturan hanya dari dokumen HRD atau psikolog.{' '}
            {kode === 'PAPI' && 'Butir tafsir per rentang skor bagian dari norma (tab Norma), karena berversi bersama batasnya. '}
            {kode === 'DISC' && 'Aturan penentuan No Profil ada di tab Aturan profil. Jumlahnya tetap 40. '}
          </p>
        </>
      )}

      {tab === 'riwayat' && (
        <>
          {riwayatJalan.length > 0 && (
            <Kartu className="overflow-x-auto">
              <table className={`${KELAS_TABEL.tabel} min-w-[900px]`}>
                <thead>
                  <tr>
                    {['Hitung ulang', 'Oleh · kapan', 'Versi asal → baru', 'Rentang selesai dikerjakan', 'Jumlah', 'Hasil yang sudah dikirim ke user'].map((k) => (
                      <th key={k} className={`${KELAS_KEPALA_POLA} px-3`}>
                        {k}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {riwayatJalan.map(({ c, isi, asal, selesai, hasil }) => (
                    <tr key={c.id}>
                      <td className={KELAS_TABEL.sel}>
                        {selesai ? <Lencana nada="hijau">selesai</Lencana> : <Lencana nada="amber">belum selesai</Lencana>}
                        {selesai && <div className="text-meta text-tinta-redup">{formatDateTime(selesai.pada)}</div>}
                      </td>
                      <td className={KELAS_TABEL.sel}>
                        {c.oleh}
                        <div className="text-meta text-tinta-redup">{formatDateTime(c.pada)}</div>
                      </td>
                      <td className={KELAS_TABEL.sel}>
                        {asal.length > 0 ? asal.map((a) => `${a.versi === null ? 'tanpa norma' : `v${a.versi}`} (${a.jumlah})`).join(', ') : '—'} →{' '}
                        {[isi?.versi ? `norma v${isi.versi}` : null, isi?.tafsirVersi ? `tafsir v${isi.tafsirVersi}` : null].filter(Boolean).join(' · ') || '?'}
                      </td>
                      <td className={KELAS_TABEL.sel}>
                        {isi?.dari ?? '—'} s.d. {isi?.sampai ?? '—'}
                      </td>
                      <td className={`${KELAS_TABEL.sel} tabular-nums`}>
                        {hasil ? `${hasil.dihitungUlang ?? 0} dari ${isi?.sasaran ?? '?'}` : `sasaran ${isi?.sasaran ?? '?'}`}
                        {(hasil?.gagalTersisa ?? 0) > 0 && <div className="text-meta text-rose-700">{hasil!.gagalTersisa} gagal / tersisa</div>}
                      </td>
                      <td className={KELAS_TABEL.sel}>
                        {isi?.terkirim ?? 0} hasil ·{' '}
                        {isi?.perbaruiTerkirim ? <strong>ikut diperbarui</strong> : 'tidak diubah, user tetap melihat versi saat dikirim'}
                        {hasil && isi?.perbaruiTerkirim && (
                          <div className="text-meta text-tinta-redup">{hasil.salinanUserDiperbarui ?? 0} salinan user diperbarui</div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Kartu>
          )}

          <h2 className={KELAS_JUDUL_BAGIAN_S05}>Versi tafsir</h2>
          {tafsir.length === 0 ? (
            <Kartu className="p-4 text-isi text-tinta-redup">
              Belum ada versi tafsir. Jalankan <code>npm run tafsir:awal</code>.
            </Kartu>
          ) : (
            <Kartu className="overflow-x-auto">
              <table className={`${KELAS_TABEL.tabel} min-w-[900px]`}>
                <thead>
                  <tr>
                    {['Versi', 'Asal', 'Oleh · kapan', 'Alasan', 'Ditinjau psikolog', 'Dipakai hasil', 'Berkas repo', ...(bolehUbah ? ['Unduh'] : [])].map((k) => (
                      <th key={k} className={`${KELAS_KEPALA_POLA} px-3`}>
                        {k}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tafsir.map((v) => (
                    <tr key={v.id}>
                      <td className={KELAS_TABEL.sel}>
                        <span className="tabular-nums">v{v.versi}</span>{' '}
                        {v.aktif ? <Lencana nada="hijau">berlaku</Lencana> : <span className="text-meta text-tinta-redup">lama</span>}
                      </td>
                      <td className={KELAS_TABEL.sel}>
                        {sebutanAsalTafsir(v.asal)}
                        {v.dariVersiId && (
                          <div className="text-meta text-tinta-redup">menggantikan v{tafsir.find((x) => x.id === v.dariVersiId)?.versi ?? '?'}</div>
                        )}
                      </td>
                      <td className={KELAS_TABEL.sel}>
                        {oleh(v.dibuatOlehId, v.asal)}
                        <div className="text-meta text-tinta-redup">{formatDateTime(v.createdAt)}</div>
                      </td>
                      <td className={`${KELAS_TABEL.sel} max-w-[320px]`}>{v.alasan}</td>
                      <td className={KELAS_TABEL.sel}>
                        <span className={v.ditinjauPsikologNama ? '' : 'text-meta text-tinta-redup'}>{sebutanTinjauan(v)}</span>
                        {bolehUbah && !v.ditinjauPsikologNama && <TandaiDitinjau jenis="TAFSIR" versiId={v.id} />}
                      </td>
                      <td className={`${KELAS_TABEL.sel} tabular-nums`}>
                        {v._count.hasil}
                        {v.versi === 1 && <div className="text-meta text-tinta-redup">+ hasil sebelum versi tafsir</div>}
                      </td>
                      <td className={KELAS_TABEL.sel}>
                        {sidikRepoTafsir === null ? '—' : sidikRepoTafsir === v.sidik ? <Lencana nada="hijau">sama</Lencana> : <span className="text-meta">berbeda</span>}
                        <div className="font-mono text-meta text-zinc-400" title={v.sidik}>
                          {v.sidik.slice(0, 10)}
                        </div>
                      </td>
                      {bolehUbah && (
                        <td className={KELAS_TABEL.sel}>
                          {SPEK_TAFSIR[kode].berkas.map((b, i) => (
                            <a key={b.id} href={`/api/hrd/psikotes/tafsir/${v.id}/berkas?berkas=${i}`} download className={`${KELAS_TAUTAN} mr-2 whitespace-nowrap`}>
                              {b.path.split('/').pop()}
                            </a>
                          ))}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </Kartu>
          )}

          {kodeNorma && (
            <>
              <h2 className={KELAS_JUDUL_BAGIAN_S05}>Versi norma</h2>
              <Kartu className="overflow-x-auto">
                <table className={`${KELAS_TABEL.tabel} min-w-[900px]`}>
                  <thead>
                    <tr>
                      {/* Kolom Unduh hanya untuk admin (K5, 22 Oktober 2026) — route-nya juga. */}
                      {['Versi', 'Asal', 'Oleh · kapan', 'Alasan', 'Ditinjau psikolog', 'Dipakai hasil', 'Berkas repo', ...(bolehUbah ? ['Unduh'] : [])].map((k) => (
                        <th key={k} className={`${KELAS_KEPALA_POLA} px-3`}>
                          {k}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {versi.map((v) => {
                      const sama = sidikRepo !== null && sidikOf(v) === sidikRepo;
                      return (
                        <tr key={v.id}>
                          <td className={KELAS_TABEL.sel}>
                            <span className="tabular-nums">v{v.version}</span>{' '}
                            {v.isActive ? <Lencana nada="hijau">berlaku</Lencana> : <span className="text-meta text-tinta-redup">lama</span>}
                            <div className="font-mono text-meta text-zinc-400">{v.code}</div>
                          </td>
                          <td className={KELAS_TABEL.sel}>
                            {sebutanAsal(v.asal)}
                            {v.dariVersiId && (
                              <div className="text-meta text-tinta-redup">menggantikan v{versi.find((x) => x.id === v.dariVersiId)?.version ?? '?'}</div>
                            )}
                          </td>
                          <td className={KELAS_TABEL.sel}>
                            {oleh(v.dibuatOlehId, v.asal)}
                            <div className="text-meta text-tinta-redup">{formatDateTime(v.createdAt)}</div>
                          </td>
                          <td className={`${KELAS_TABEL.sel} max-w-[320px]`}>{v.alasan ?? <span className="text-tinta-redup">—</span>}</td>
                          <td className={KELAS_TABEL.sel}>
                            <span className={v.ditinjauPsikologNama ? '' : 'text-meta text-tinta-redup'}>{sebutanTinjauan(v)}</span>
                            {bolehUbah && !v.ditinjauPsikologNama && <TandaiDitinjau jenis="NORMA" versiId={v.id} />}
                          </td>
                          <td className={`${KELAS_TABEL.sel} tabular-nums`}>{v._count.results}</td>
                          <td className={KELAS_TABEL.sel}>
                            {sidikRepo === null ? '—' : sama ? <Lencana nada="hijau">sama</Lencana> : <span className="text-meta">berbeda</span>}
                            <div className="font-mono text-meta text-zinc-400" title={sidikOf(v)}>
                              {sidikOf(v).slice(0, 10)}
                            </div>
                          </td>
                          {bolehUbah && (
                            <td className={KELAS_TABEL.sel}>
                              {Array.from({ length: jumlahBerkas }, (_, i) => (
                                <a key={i} href={`/api/hrd/psikotes/norma/${v.id}/csv?berkas=${i}`} download className={`${KELAS_TAUTAN} mr-2 whitespace-nowrap`}>
                                  {jumlahBerkas > 1 ? (i === 0 ? 'CSV line 1&2' : 'CSV line 3') : 'Unduh CSV'}
                                </a>
                              ))}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Kartu>
            </>
          )}
          <p className="max-w-baca text-meta text-tinta-redup">
            Versi lama tidak pernah dihapus.
          </p>
        </>
      )}
    </div>
  );
}

/** Kotak "sama / berbeda dengan berkas repo" untuk versi berlaku. */
function BandingRepo({
  sama,
  tidakTerbaca,
  berkas,
  versi,
  bolehUbah,
  lewatLayar,
  jenis,
}: {
  sama: boolean;
  tidakTerbaca: boolean;
  berkas: string[];
  versi: number;
  bolehUbah: boolean;
  lewatLayar: boolean;
  jenis: 'CSV' | 'berkas';
}) {
  return (
    <p
      className={`m-0 text-meta ${sama || tidakTerbaca ? 'text-tinta-redup' : 'text-amber-800'}`}
      title={`Berkas repo: ${berkas.join(' + ')}. Versi berlaku: ${versi}${lewatLayar ? ', dibuat lewat layar' : ''}.`}
    >
      {tidakTerbaca
        ? 'Berkas di repo tidak terbaca di server ini, jadi kesamaannya belum bisa dipastikan.'
        : sama
          ? 'Sama dengan berkas di repo.'
          : bolehUbah
            ? 'Berbeda dari berkas di repo. Unduh versi ini di tab Riwayat versi untuk disamakan.'
            : 'Berbeda dari berkas di repo. Admin bisa mengunduh versi ini di tab Riwayat versi untuk disamakan.'}
    </p>
  );
}
