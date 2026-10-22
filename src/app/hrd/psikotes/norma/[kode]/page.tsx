import Link from 'next/link';
import { notFound } from 'next/navigation';
import { UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { formatDateTime } from '@/lib/labels';
import { bacaCatatan, namaPengguna } from '@/lib/catatan-pengaturan';
import { SPEK_NORMA, dariBand, kodeNormaDariSlug, sebutanAsal } from '@/lib/norma';
import { cariDefinisiNorma, sidikBerkasRepo, sidikTersimpan } from '@/lib/norma-simpan';
import { jalanTerbuka, ringkasHitungUlang } from '@/lib/hitung-ulang';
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

  const [versi, catatan, hitung, jalan] = await Promise.all([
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
    bacaCatatan(['NORMA', 'HITUNG_ULANG_NORMA', 'HITUNG_ULANG_NORMA_SELESAI'], 80),
    ringkasHitungUlang(kode),
    // Jalan hitung ulang yang belum selesai (21 Oktober 2026) — dasar
    // "Lanjutkan", dibaca dari catatan jalannya, bukan dari catatan simpan.
    jalanTerbuka(kode),
  ]);
  const aktif = versi.find((v) => v.isActive) ?? null;
  const nama = await namaPengguna(versi.map((v) => v.dibuatOlehId));
  const sidikRepo = sidikBerkasRepo(kode);
  const sidikOf = (v: (typeof versi)[number]) => v.sidik ?? sidikTersimpan(v.bands);
  const sidikAktif = aktif ? sidikOf(aktif) : null;
  // Riwayat hitung ulang: siapa, kapan, versi asal → baru, rentang, jumlah, dan
  // apakah salinan user ikut diperbarui (keputusan HRD 21 Oktober 2026).
  const riwayatJalan = catatan
    .filter((c) => c.sasaran === kode && c.jenis === 'HITUNG_ULANG_NORMA')
    .map((c) => {
      const isi = c.sesudah as {
        versi?: number; dari?: string; sampai?: string; perbaruiTerkirim?: boolean; sasaran?: number; terkirim?: number;
      } | null;
      const asal = (c.sebelum as { asal?: { versi: number | null; jumlah: number }[] } | null)?.asal ?? [];
      const selesai = catatan.find(
        (x) => x.jenis === 'HITUNG_ULANG_NORMA_SELESAI' && (x.sebelum as { jalanId?: string } | null)?.jalanId === c.id,
      );
      const hasil = selesai?.sesudah as { dihitungUlang?: number; gagalTersisa?: number; salinanUserDiperbarui?: number } | null;
      return { c, isi, asal, selesai, hasil };
    });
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
              {SPEK_NORMA[kode].berkas.map((b) => b.path).join(' + ')}).{' '}
              {bolehUbah
                ? 'Unduh CSV versi ini lalu commit ke repo'
                : 'Minta admin mengunduh CSV versi ini lalu meng-commit-nya ke repo'}
              , supaya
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
        hitung={{ sisa: hitung.sisa, rumusLain: hitung.rumusLain, semuaRumusIni: hitung.semuaRumusIni }}
        jalan={
          jalan && jalan.sisa > 0
            ? {
                id: jalan.id,
                dari: jalan.dari,
                sampai: jalan.sampai,
                perbaruiTerkirim: jalan.perbaruiTerkirim,
                sisa: jalan.sisa,
                oleh: (await namaPengguna([jalan.olehId])).get(jalan.olehId ?? '') ?? 'akun lain',
              }
            : null
        }
      />

      {riwayatJalan.length > 0 && (
        <Kartu className="overflow-x-auto">
          <table className={`${KELAS_TABEL.tabel} min-w-[900px]`}>
            <thead>
              <tr>
                {['Hitung ulang', 'Oleh · kapan', 'Versi asal → baru', 'Rentang selesai dikerjakan', 'Jumlah', 'Hasil yang sudah dikirim ke user'].map((k) => (
                  <th key={k} className={KELAS_TABEL.kepala}>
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
                    {asal.length > 0
                      ? asal.map((a) => `${a.versi === null ? 'tanpa norma' : `v${a.versi}`} (${a.jumlah})`).join(', ')
                      : '—'}{' '}
                    → v{isi?.versi ?? '?'}
                  </td>
                  <td className={KELAS_TABEL.sel}>
                    {isi?.dari ?? '—'} s.d. {isi?.sampai ?? '—'}
                  </td>
                  <td className={`${KELAS_TABEL.sel} tabular-nums`}>
                    {hasil ? `${hasil.dihitungUlang ?? 0} dari ${isi?.sasaran ?? '?'}` : `sasaran ${isi?.sasaran ?? '?'}`}
                    {(hasil?.gagalTersisa ?? 0) > 0 && (
                      <div className="text-meta text-rose-700">{hasil!.gagalTersisa} gagal / tersisa</div>
                    )}
                  </td>
                  <td className={KELAS_TABEL.sel}>
                    {isi?.terkirim ?? 0} hasil ·{' '}
                    {isi?.perbaruiTerkirim ? (
                      <strong>ikut diperbarui</strong>
                    ) : (
                      'tidak diubah — user tetap melihat versi saat dikirim'
                    )}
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
              {/* Kolom Unduh hanya untuk admin (K5, 22 Oktober 2026) — route-nya juga. */}
              {[
                'Versi',
                'Asal',
                'Oleh · kapan',
                'Alasan',
                'Dipakai hasil',
                'Berkas repo',
                ...(bolehUbah ? ['Unduh'] : []),
              ].map((k) => (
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
                  {bolehUbah && (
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
                  )}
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
