import Link from 'next/link';
import { notFound } from 'next/navigation';
import { UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { formatDateTime } from '@/lib/labels';
import { bacaCatatan, namaPengguna } from '@/lib/catatan-pengaturan';
import { SPEK_NORMA, dariBand, kodeNormaDariSlug, sebutanAsal } from '@/lib/norma';
import { cariDefinisiNorma, sidikBerkasRepo, sidikTersimpan } from '@/lib/norma-simpan';
import { ringkasHitungUlang } from '@/lib/hitung-ulang';
import { PageHeader } from '../../../_ui/StatTile';
import { Kartu } from '../../../_ui/Kartu';
import { Lencana } from '../../../_ui/Lencana';
import { KELAS_TABEL } from '../../../_ui/Tabel';
import { KELAS_TAUTAN } from '../../../_ui/Isian';
import NormaPanel from './NormaPanel';

export const dynamic = 'force-dynamic';

/**
 * Psikotes → Norma satu tes (Tahap H5, mockup `PS-Norma`).
 *
 * Semua HRD MELIHAT dan MENGUNDUH; mengubah (ubah sel, unggah berkas, hitung
 * ulang) hanya admin — route `/api/hrd/psikotes/norma` yang menjaga.
 *
 * Penelusuran dua sumber: setiap versi punya asal, alasan, pembuat, dan
 * SIDIK isi. Sidik versi berlaku dibandingkan dengan sidik berkas di
 * `prisma/data/` pada deploy ini — "berbeda" berarti berkas di repo perlu
 * disamakan (unduh CSV versi itu, lalu commit).
 */
export default async function NormaPage({ params }: { params: { kode: string } }) {
  const kode = kodeNormaDariSlug(params.kode);
  if (!kode) notFound();
  const user = await requireHrd();
  const bolehUbah = user.role === UserRole.ADMIN;

  const def = await cariDefinisiNorma(kode);
  if (!def) {
    return (
      <Kartu className="p-10 text-center text-isi text-tinta-redup">
        Definisi tes ini belum ada. Jalankan <code>npm run db:seed</code>.
      </Kartu>
    );
  }

  const [versi, catatan, hitung] = await Promise.all([
    prisma.normTable.findMany({
      where: { testDefinitionId: def.id },
      orderBy: [{ version: 'desc' }, { createdAt: 'desc' }],
      include: {
        _count: { select: { results: true } },
        bands: {
          orderBy: { sortOrder: 'asc' },
          select: {
            dimension: true,
            scoreSet: true,
            rawMin: true,
            rawMax: true,
            normedScore: true,
            label: true,
            description: true,
          },
        },
      },
    }),
    bacaCatatan(['NORMA'], 50),
    ringkasHitungUlang(kode),
  ]);
  const aktif = versi.find((v) => v.isActive) ?? null;
  const nama = await namaPengguna(versi.map((v) => v.dibuatOlehId));
  const sidikRepo = sidikBerkasRepo(kode);
  const sidikOf = (v: (typeof versi)[number]) => v.sidik ?? sidikTersimpan(v.bands);
  const sidikAktif = aktif ? sidikOf(aktif) : null;
  const catatanTerakhir = catatan.find((c) => c.sasaran === kode);
  const sesudah = catatanTerakhir?.sesudah as { versiId?: string; hitungUlang?: boolean } | null | undefined;
  const lanjutkan = !!aktif && sesudah?.versiId === aktif.id && sesudah?.hitungUlang === true;
  const jumlahBerkas = SPEK_NORMA[kode].berkas.length;

  return (
    <div className="space-y-4">
      <p className="text-meta text-tinta-redup">
        <Link href="/hrd/psikotes?tab=tes" className={KELAS_TAUTAN}>
          Psikotes
        </Link>{' '}
        / {def.name} / Norma
      </p>
      <PageHeader
        judul={`Norma ${def.name}`}
        keterangan={
          aktif
            ? `berlaku: ${aktif.name} versi ${aktif.version} · ${formatDateTime(aktif.effectiveFrom ?? aktif.createdAt)} WIB · ${sebutanAsal(aktif.asal)}`
            : 'Belum ada versi yang berlaku.'
        }
      />

      {aktif && (
        <div
          className={`rounded-xl border px-4 py-3 text-isi ${
            sidikRepo && sidikRepo === sidikAktif
              ? 'border-brand-200 bg-brand-50 text-brand-800'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          {sidikRepo === null ? (
            <>Berkas norma di repo tidak terbaca di server ini, jadi kesamaannya dengan versi berlaku tidak bisa dipastikan.</>
          ) : sidikRepo === sidikAktif ? (
            <>
              Berkas di repo ({SPEK_NORMA[kode].berkas.map((b) => b.path).join(' + ')}) sama persis dengan versi{' '}
              {aktif.version} yang berlaku.
            </>
          ) : (
            <>
              Versi {aktif.version} yang berlaku <strong>berbeda</strong> dari berkas di repo (
              {SPEK_NORMA[kode].berkas.map((b) => b.path).join(' + ')}). Unduh CSV versi ini lalu commit ke repo, supaya
              import berikutnya dari terminal tidak mengembalikan norma lama.
            </>
          )}
        </div>
      )}

      <NormaPanel
        key={aktif?.id ?? 'kosong'}
        kode={kode}
        aktif={aktif ? { id: aktif.id, versi: aktif.version } : null}
        isi={aktif ? dariBand(kode, aktif.bands) : null}
        bolehUbah={bolehUbah}
        hitung={{ sisa: hitung.sisa, rumusLain: hitung.rumusLain, semuaRumusIni: hitung.semuaRumusIni, lanjutkan }}
      />

      <p className="max-w-baca text-meta text-tinta-redup">
        Yang diubah di sini hanya tabel norma berversi.{' '}
        {kode === 'CFIT' && 'Kategori & interpretasi IQ (cfit-kategori.json) '}
        {kode === 'KRAEPELIN' && 'Interpretasi 49 kombinasi (kraepelin-interpretasi.json) '}
        {kode === 'DISC' && 'Rumus & deskripsi profil DISC '}
        {kode !== 'PAPI' && 'tetap berkas di repo dan berubah lewat deploy. '}
        Angka psikometri hanya dari dokumen HRD atau psikolog — sel yang kosong dibiarkan kosong.
      </p>

      <Kartu className="overflow-x-auto">
        <table className={`${KELAS_TABEL.tabel} min-w-[900px]`}>
          <thead>
            <tr>
              {['Versi', 'Asal', 'Oleh · kapan', 'Alasan', 'Dipakai hasil', 'Berkas repo', 'Unduh'].map((k) => (
                <th key={k} className={KELAS_TABEL.kepala}>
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
                      <div className="text-meta text-tinta-redup">
                        menggantikan v{versi.find((x) => x.id === v.dariVersiId)?.version ?? '?'}
                      </div>
                    )}
                  </td>
                  <td className={KELAS_TABEL.sel}>
                    {v.dibuatOlehId ? (nama.get(v.dibuatOlehId) ?? 'akun yang sudah dihapus') : v.asal ? 'lewat terminal' : '—'}
                    <div className="text-meta text-tinta-redup">{formatDateTime(v.createdAt)}</div>
                  </td>
                  <td className={`${KELAS_TABEL.sel} max-w-[320px]`}>
                    {v.alasan ?? <span className="text-tinta-redup">—</span>}
                  </td>
                  <td className={`${KELAS_TABEL.sel} tabular-nums`}>{v._count.results}</td>
                  <td className={KELAS_TABEL.sel}>
                    {sidikRepo === null ? '—' : sama ? <Lencana nada="hijau">sama</Lencana> : <span className="text-meta">berbeda</span>}
                    <div className="font-mono text-meta text-zinc-400" title={sidikOf(v)}>
                      {sidikOf(v).slice(0, 10)}
                    </div>
                  </td>
                  <td className={KELAS_TABEL.sel}>
                    {Array.from({ length: jumlahBerkas }, (_, i) => (
                      <a
                        key={i}
                        href={`/api/hrd/psikotes/norma/${v.id}/csv?berkas=${i}`}
                        download
                        className={`${KELAS_TAUTAN} mr-2 whitespace-nowrap`}
                      >
                        {jumlahBerkas > 1 ? (i === 0 ? 'CSV line 1&2' : 'CSV line 3') : 'Unduh CSV'}
                      </a>
                    ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Kartu>
      <p className="max-w-baca text-meta text-tinta-redup">
        Versi lama tidak pernah dihapus — hasil kandidat merujuk versi yang dipakai saat dihitung. Sidik adalah
        SHA-256 atas isi datanya; dua versi bersidik sama menghasilkan skor yang sama untuk setiap kandidat. Dari
        terminal: <code>npm run periksa:norma</code>.
      </p>
    </div>
  );
}
