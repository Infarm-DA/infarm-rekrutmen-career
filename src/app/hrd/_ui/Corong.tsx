import { TAB_PERJALANAN, TAB_TERTUTUP, type TabLamaran } from '@/lib/tahap';
import { tabLamaranLabel } from '@/lib/labels';
import { KELAS_KARTU } from './Kartu';

/**
 * Corong rekrutmen: berapa orang di tiap tahap, dibaca sekilas.
 *
 * Mengikuti `ui-reference/src/components/PipelineFlowchart.tsx`. Bedanya dua,
 * dan keduanya disengaja:
 *
 *  - **Tahapnya dari `TAB_PERJALANAN`**, bukan daftar yang ditulis ulang di
 *    sini. Corong yang menyimpan daftar tahapnya sendiri akan menyimpang dari
 *    tab di halaman Progress begitu ada satu tahap ditambah — dan yang terjadi
 *    bukan error, melainkan satu kolom yang diam-diam tidak pernah dihitung.
 *  - **Warnanya satu keluarga (`brand`)**, bukan sepuluh warna berbeda seperti
 *    mockup. Warna yang berganti tiap tahap terbaca sebagai penggolongan —
 *    seolah biru berarti sesuatu yang berbeda dari hijau — padahal yang
 *    dibedakan cuma urutannya. Yang menonjol cukup tahap yang ADA ISINYA.
 *
 * TANPA tautan ke mana pun: halaman Kandidat hanya memantau, dan tidak ada
 * satu pun jalan keluar dari sana — keputusan HRD, 29 Agustus 2026. Yang
 * membuka tabnya adalah halaman Progress rekrutmen sendiri.
 */
export function Corong({ jumlah }: { jumlah: Record<TabLamaran, number> }) {
  const totalTertutup = TAB_TERTUTUP.reduce((n, k) => n + (jumlah[k] ?? 0), 0);

  return (
    <section className={`${KELAS_KARTU} p-5`}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 text-label font-semibold uppercase tracking-label text-soil">Corong rekrutmen</h2>
        <p className="m-0 text-meta text-tinta-redup">
          Berapa orang di tiap tahap. Angkanya sama persis dengan tab di halaman Progress rekrutmen.
        </p>
      </div>

      {/* Bergulir mendatar di layar sempit, bukan membungkus: corong yang
          patah jadi dua baris berhenti terbaca sebagai urutan. */}
      <div className="flex items-stretch gap-1.5 overflow-x-auto pb-1">
        {TAB_PERJALANAN.map((k, i) => {
          const n = jumlah[k] ?? 0;
          const isi = n > 0;
          return (
            <div key={k} className="flex shrink-0 items-center gap-1.5">
              <div
                className={`flex min-w-[8.5rem] flex-col justify-between rounded-xl border p-3 ${
                  isi ? 'border-brand-200 bg-brand-25' : 'border-zinc-200 bg-white'
                }`}
              >
                <span className="text-label font-semibold tabular-nums text-tinta-redup">
                  {i + 1}
                </span>
                <span
                  className={`mt-0.5 text-isi font-semibold ${
                    isi ? 'text-brand-800' : 'text-zinc-600'
                  }`}
                >
                  {tabLamaranLabel[k].text}
                </span>
                <span
                  className={`mt-1.5 text-judul font-semibold tabular-nums ${
                    isi ? 'text-brand-600' : 'text-zinc-300'
                  }`}
                >
                  {n}
                </span>
              </div>

              {i < TAB_PERJALANAN.length - 1 && (
                <span aria-hidden className="text-zinc-300">
                  ›
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Yang sudah berhenti ditaruh terpisah, tidak di dalam deret corong.
          Menyambungnya di ujung membuatnya terbaca seolah tahap terakhir yang
          dituju semua orang. */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-zinc-100 pt-3 text-meta">
        <span className="text-label font-semibold uppercase tracking-label text-soil">Sudah tertutup</span>
        {TAB_TERTUTUP.map((k) => (
          <span key={k} className="text-tinta-redup">
            {tabLamaranLabel[k].text}{' '}
            <span className="font-semibold tabular-nums text-tinta">{jumlah[k] ?? 0}</span>
          </span>
        ))}
        <span className="ml-auto tabular-nums text-tinta-redup">{totalTertutup} orang</span>
      </div>
    </section>
  );
}
