import { NormBandType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { hasScoringEngine } from '@/lib/scoring/registry';
import { formatDateTime } from '@/lib/labels';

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
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="text-2xl font-semibold">Test &amp; norma</h1>
      <p className="mt-1 text-sm text-slate-500">
        Isi bank soal dan tabel norma yang sedang dipakai aplikasi, apa adanya dari database.
        Halaman ini hanya menampilkan — mengubahnya lewat berkas data lalu menjalankan importer.
      </p>

      {tests.length === 0 && (
        <p className="mt-6 rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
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
            <section key={t.id} className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-semibold">
                  {t.name}{' '}
                  <span className="font-mono text-sm font-normal text-slate-500">
                    {t.code} v{t.version}
                  </span>
                </h2>
                <span
                  className={`rounded px-2 py-0.5 text-xs font-medium ${
                    t.isActive ? 'bg-brand-100 text-brand-700' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {t.isActive ? 'Aktif' : 'Tidak aktif'}
                </span>
              </div>

              <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
                <Fakta label="Durasi" nilai={`${Math.round(t.durationSeconds / 60)} menit`} />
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
                <div className="mt-3 rounded border border-amber-200 bg-amber-50 p-3">
                  <p className="mb-1 text-sm font-medium text-amber-900">Belum lengkap</p>
                  <ul className="list-disc space-y-1 pl-5 text-sm text-amber-800">
                    {masalah.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}

              <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Tabel norma
              </h3>
              {t.normTables.length === 0 ? (
                <p className="mt-1 text-sm text-slate-500">Belum ada.</p>
              ) : (
                <div className="mt-1 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="py-2 pr-3">Nama</th>
                        <th className="py-2 pr-3">Versi</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 pr-3 text-right">Baris</th>
                        <th className="py-2 pr-3">Jenis baris</th>
                        <th className="py-2 text-right">Dipakai hasil</th>
                      </tr>
                    </thead>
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
                          <tr key={n.id} className="border-b border-slate-100 last:border-0">
                            <td className="py-2 pr-3">
                              {n.name}
                              <span className="ml-2 font-mono text-xs text-slate-400">{n.code}</span>
                            </td>
                            <td className="py-2 pr-3 tabular-nums">v{n.version}</td>
                            <td className="py-2 pr-3">
                              {n.isActive ? (
                                <span className="rounded bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-700">
                                  Aktif
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400">lama</span>
                              )}
                            </td>
                            <td className="py-2 pr-3 text-right tabular-nums">{n._count.bands}</td>
                            <td className="py-2 pr-3 text-slate-600">
                              {jenis.length > 0 ? jenis.join(' + ') : '—'}
                            </td>
                            <td className="py-2 text-right tabular-nums text-slate-500">
                              {n._count.results}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <p className="mt-2 text-xs text-slate-400">
                Norma versi lama sengaja tidak dihapus — hasil kandidat yang sudah terlanjur
                dihitung merujuk ke versi yang dipakai saat itu.
                {t.updatedAt && ` Definisi test terakhir diubah ${formatDateTime(t.updatedAt)}.`}
              </p>
            </section>
          );
        })}
      </div>

      <p className="mt-6 text-xs text-slate-400">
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
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={`font-medium ${peringatan ? 'text-amber-700' : 'text-slate-800'}`}>{nilai}</dd>
    </div>
  );
}
