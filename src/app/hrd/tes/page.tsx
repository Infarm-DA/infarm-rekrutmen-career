import { NormBandType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { hasScoringEngine } from '@/lib/scoring/registry';
import { formatDateTime } from '@/lib/labels';
import { PageHeader } from '../_ui/StatTile';
import { Pil, TableHead } from '../_ui/Panel';
import { sebutanTesHrd } from '@/lib/nama-tes';
import { detikPengerjaanTes, menitPengerjaan, teksMenit } from '@/lib/lama-tes';

export const dynamic = 'force-dynamic';

/**
 * Katalog test: apa yang sebenarnya sudah masuk ke database, dan apa yang
 * masih kosong.
 *
 * Sebelum ada halaman ini, satu-satunya cara mengetahui bagian mana yang belum
 * terisi adalah membuka berkas CSV di dalam repo. Padahal yang paling
 * berkepentingan — psikolog dan HRD — justru tidak punya akses ke sana.
 *
 * Halaman ini hanya MEMBACA. Mengisi kekosongan tetap lewat berkas di
 * prisma/data/ lalu menjalankan importer, sesuai aturan "data adalah berkas,
 * bukan kode".
 */
export default async function TesPage() {
  await requireHrd();

  const tests = await prisma.testDefinition.findMany({
    orderBy: [{ code: 'asc' }, { version: 'desc' }],
    include: {
      _count: {
        select: { items: true, attempts: true, profiles: true, profileRules: true, dimensions: true },
      },
      normTables: {
        orderBy: [{ code: 'asc' }, { version: 'desc' }],
        include: {
          _count: { select: { bands: true, results: true } },
          bands: {
            select: { bandType: true, description: true },
          },
        },
      },
    },
  });

  return (
    <main className="mx-auto w-full max-w-[1240px] px-5 pb-10 pt-6">
      <PageHeader
        judul="Test & norma"
        keterangan="Isi bank soal dan tabel norma yang sedang dipakai aplikasi, apa adanya dari database. Halaman ini hanya menampilkan — mengubahnya lewat berkas data lalu menjalankan importer."
      />

      {tests.length === 0 && (
        <p className="mt-6 rounded-2xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500 shadow-sm">
          Belum ada definisi test. Jalankan <code>npm run db:seed</code>.
        </p>
      )}

      <div className="mt-6 space-y-4">
        {tests.map((t) => {
          const adaEngine = hasScoringEngine(t.scoringMethod, t.formulaVersion);
          const normaAktif = t.normTables.filter((n) => n.isActive);
          const punyaKategori = normaAktif.some((n) =>
            n.bands.some((b) => b.bandType === NormBandType.CATEGORY),
          );

          // Deskripsi kosong hanya bermakna pada baris CATEGORY — baris
          // konversi skala memang tidak punya teks.
          const bandKategori = normaAktif.flatMap((n) =>
            n.bands.filter((b) => b.bandType === NormBandType.CATEGORY),
          );
          const deskripsiKosong = bandKategori.filter((b) => !b.description?.trim()).length;

          const masalah: string[] = [];
          if (t._count.items === 0) {
            masalah.push('Bank soal masih kosong — jalankan importer test ini.');
          }
          if (!adaEngine) {
            masalah.push(
              `Belum ada engine scoring untuk ${t.scoringMethod} versi ${t.formulaVersion}. ` +
                'Hasil test ini tidak akan bisa dihitung.',
            );
          }
          if (t.normTables.length === 0) {
            masalah.push('Belum ada tabel norma sama sekali.');
          } else if (normaAktif.length === 0) {
            masalah.push('Ada tabel norma, tapi tidak satu pun yang berstatus aktif.');
          } else if (!punyaKategori) {
            masalah.push(
              'Norma aktif belum memuat baris kategori (tinggi/sedang/rendah), ' +
                'jadi kolom kategori di halaman hasil akan kosong.',
            );
          }
          if (deskripsiKosong > 0) {
            masalah.push(
              `${deskripsiKosong} dari ${bandKategori.length} rentang kategori belum punya teks ` +
                'deskripsi hasil. Halaman hasil memakai teks pengganti atau menulis apa adanya ' +
                'bahwa teksnya belum tersedia.',
            );
          }

          return (
            <section
              key={t.id}
              className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-semibold text-zinc-900">
                  {sebutanTesHrd(t.name, t.code)}{' '}
                  <span className="font-mono text-sm font-normal text-zinc-500">
                    {t.code} v{t.version}
                  </span>
                </h2>
                <Pil
                  text={t.isActive ? 'Aktif' : 'Tidak aktif'}
                  cls={t.isActive ? 'bg-brand-100 text-brand-700' : 'bg-zinc-200 text-zinc-600'}
                />
              </div>

              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                {/* Lama PENGERJAAN, dan batas server disebut terpisah kalau berbeda
                    (Kraepelin, CFIT) — lihat `src/lib/lama-tes.ts`. */}
                <Fakta
                  label="Lama pengerjaan"
                  nilai={(() => {
                    const menit = menitPengerjaan(detikPengerjaanTes(t));
                    const batas = menitPengerjaan(t.durationSeconds);
                    return `${teksMenit(menit)} menit${menit !== batas ? ` · batas server ${teksMenit(batas)} menit` : ''}`;
                  })()}
                />
                <Fakta label="Jumlah soal" nilai={String(t._count.items)} />
                <Fakta label="Sudah dikerjakan" nilai={`${t._count.attempts} kandidat`} />
                <Fakta
                  label="Metode scoring"
                  nilai={`${t.scoringMethod} · ${t.formulaVersion}`}
                  peringatan={!adaEngine}
                />
                <Fakta label="Keterangan dimensi" nilai={String(t._count.dimensions)} />
                {t._count.profiles + t._count.profileRules > 0 && (
                  <Fakta
                    label="Profil / rumus"
                    nilai={`${t._count.profiles} profil · ${t._count.profileRules} rumus`}
                  />
                )}
              </dl>

              {masalah.length > 0 && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="mb-1 text-sm font-semibold text-amber-900">Belum lengkap</p>
                  <ul className="list-disc space-y-1 pl-5 text-sm text-amber-800">
                    {masalah.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}

              <h3 className="mt-5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Tabel norma
              </h3>
              {t.normTables.length === 0 ? (
                <p className="mt-1 text-sm text-zinc-500">Belum ada.</p>
              ) : (
                <div className="mt-2 overflow-x-auto rounded-xl border border-zinc-200">
                  <table className="w-full text-sm">
                    <TableHead>
                      <tr>
                        <th className="px-3 py-2.5 font-bold">Nama</th>
                        <th className="px-3 py-2.5 font-bold">Versi</th>
                        <th className="px-3 py-2.5 font-bold">Status</th>
                        <th className="px-3 py-2.5 text-right font-bold">Baris</th>
                        <th className="px-3 py-2.5 font-bold">Jenis baris</th>
                        <th className="px-3 py-2.5 text-right font-bold">Dipakai hasil</th>
                      </tr>
                    </TableHead>
                    <tbody>
                      {t.normTables.map((n) => {
                        const jenis = [
                          n.bands.some((b) => b.bandType === NormBandType.SCALE_CONVERSION)
                            ? 'konversi skala'
                            : null,
                          n.bands.some((b) => b.bandType === NormBandType.CATEGORY)
                            ? 'kategori'
                            : null,
                        ].filter(Boolean);

                        return (
                          <tr
                            key={n.id}
                            className="border-b border-zinc-100 last:border-0 hover:bg-brand-50/60"
                          >
                            <td className="px-3 py-2.5">
                              {n.name}
                              <span className="ml-2 font-mono text-xs text-zinc-400">{n.code}</span>
                            </td>
                            <td className="px-3 py-2.5 tabular-nums">v{n.version}</td>
                            <td className="px-3 py-2.5">
                              {n.isActive ? (
                                <Pil text="Aktif" cls="bg-brand-100 text-brand-800" />
                              ) : (
                                <span className="text-xs text-zinc-400">lama</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums">{n._count.bands}</td>
                            <td className="px-3 py-2.5 text-zinc-600">
                              {jenis.length > 0 ? jenis.join(' + ') : '—'}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums text-zinc-500">
                              {n._count.results}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <p className="mt-3 text-xs text-zinc-400">
                Norma versi lama sengaja tidak dihapus — hasil kandidat yang sudah terlanjur
                dihitung merujuk ke versi yang dipakai saat itu.
                {t.updatedAt && ` Definisi test terakhir diubah ${formatDateTime(t.updatedAt)}.`}
              </p>
            </section>
          );
        })}
      </div>

      <p className="mt-6 text-xs text-zinc-400">
        Angka dan teks psikometri tidak pernah dikarang aplikasi. Bagian yang tertulis belum
        lengkap di atas memang belum ada di dokumen sumbernya — halaman hasil akan menampilkan
        “—” beserta peringatan, bukan angka hasil kira-kira.
      </p>
    </main>
  );
}

function Fakta({
  label,
  nilai,
  peringatan,
}: {
  label: string;
  nilai: string;
  peringatan?: boolean;
}) {
  // Tiap fakta diberi kotak sendiri: sebelumnya keenam angka ini berbaris rapat
  // dalam satu blok dan sulit dipisahkan mata saat dibaca sekilas.
  return (
    <div
      className={`rounded-xl border p-3 ${
        peringatan ? 'border-amber-200 bg-amber-50' : 'border-zinc-200 bg-zinc-50/70'
      }`}
    >
      <dt className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">{label}</dt>
      <dd className={`mt-0.5 font-medium ${peringatan ? 'text-amber-800' : 'text-zinc-800'}`}>
        {nilai}
      </dd>
    </div>
  );
}
