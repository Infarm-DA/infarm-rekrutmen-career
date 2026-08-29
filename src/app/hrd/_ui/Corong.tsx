import { TAB_PERJALANAN, TAB_TERTUTUP, type TabLamaran } from '@/lib/tahap';
import { tabLamaranLabel } from '@/lib/labels';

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
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-bold text-slate-900">Corong rekrutmen</h2>
        <p className="text-xs text-slate-500">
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
                  isi ? 'border-brand-300 bg-brand-50' : 'border-slate-200 bg-white'
                }`}
              >
                <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  {i + 1}
                </span>
                <span
                  className={`mt-0.5 text-xs font-semibold ${
                    isi ? 'text-brand-900' : 'text-slate-600'
                  }`}
                >
                  {tabLamaranLabel[k].text}
                </span>
                <span
                  className={`mt-1.5 text-2xl font-bold tabular-nums ${
                    isi ? 'text-brand-700' : 'text-slate-300'
                  }`}
                >
                  {n}
                </span>
              </div>

              {i < TAB_PERJALANAN.length - 1 && (
                <span aria-hidden className="text-slate-300">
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
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-3 text-xs">
        <span className="font-semibold text-slate-500">Sudah tertutup</span>
        {TAB_TERTUTUP.map((k) => (
          <span key={k} className="text-slate-500">
            {tabLamaranLabel[k].text}{' '}
            <span className="font-semibold tabular-nums text-slate-700">{jumlah[k] ?? 0}</span>
          </span>
        ))}
        <span className="ml-auto tabular-nums text-slate-400">{totalTertutup} orang</span>
      </div>
    </section>
  );
}
