import { KOTAK_HANYA_ADMIN } from '@/lib/hak-template';

/**
 * Template pesan untuk HRD BIASA pada jenis selain prescreening (putaran 3,
 * 3 Desember 2026 — mockup `mockup-fitur-berikutnya/TemplateHrdBiasa`).
 *
 * Kotak bergembok di atas, lalu perihal & isi tiap saluran apa adanya — tanpa
 * kotak isian, tanpa Simpan / Salin / Hapus versi / Ubah. Yang MENJAGA tetap
 * route-nya (403, `bolehUbahTemplate()`); layar ini cuma tidak menawarkan apa
 * yang akan ditolak. Tanpa `'use client'`: tidak ada yang bisa ditekan.
 */

export function KotakHanyaAdmin() {
  return (
    <div className="flex items-start gap-2.5 rounded-lg bg-zinc-100 px-4 py-3 text-isi text-zinc-700" role="note">
      <svg
        aria-hidden
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="mt-0.5 shrink-0 text-zinc-600"
      >
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </svg>
      <span>
        <strong className="font-semibold">{KOTAK_HANYA_ADMIN.tebal}</strong> {KOTAK_HANYA_ADMIN.sisa}
      </span>
    </div>
  );
}

export type BagianBacaSaja = {
  /** "Email" atau "WhatsApp · Versi A — …". */
  saluran: string;
  /** Hanya email. */
  perihal?: string | null;
  isi: string;
  /** Keterangan kecil di samping judul — mis. "bawaan aplikasi", "nonaktif". */
  catatan?: string | null;
};

const KOTAK_BACA = 'box-border w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-dasar leading-relaxed text-zinc-700';

export function TemplateBacaSaja({ judul, bagian }: { judul: string; bagian: BagianBacaSaja[] }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-jendela-garis-kepala bg-white px-6 py-5 shadow">
      <KotakHanyaAdmin />
      {bagian.map((b, i) => (
        <div key={`${b.saluran}-${i}`} className="flex flex-col gap-4">
          <h2 className="m-0 font-sans text-[16px] font-semibold text-jendela-teks">
            {judul} · {b.saluran}
            {b.catatan && <span className="ml-2 text-meta font-normal text-jendela-abu">{b.catatan}</span>}
          </h2>
          {b.perihal !== undefined && b.perihal !== null && (
            <div>
              <span className="mb-1.5 block text-meta text-jendela-abu">Perihal</span>
              <div className={KOTAK_BACA}>{b.perihal}</div>
            </div>
          )}
          <div>
            <span className="mb-1.5 block text-meta text-jendela-abu">Isi pesan</span>
            <div className={`${KOTAK_BACA} min-h-[220px] whitespace-pre-wrap break-words`}>{b.isi}</div>
          </div>
        </div>
      ))}
    </section>
  );
}
