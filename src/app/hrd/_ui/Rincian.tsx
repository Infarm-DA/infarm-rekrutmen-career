import { KELAS_PERINGATAN } from './KotakPeringatan';

/**
 * Keterangan yang bisa dibuka-tutup.
 *
 * Memakai `<details>` bawaan peramban, bukan state React: ia bekerja di server
 * component, tidak menambah satu baris JavaScript pun ke halaman, dan tetap
 * bisa dibuka lewat papan ketik tanpa kode tambahan.
 *
 * ADA KARENA keterangan yang selalu benar berhenti dibaca setelah kali kedua,
 * tapi tetap memakan tempat yang sama besarnya setiap hari. Yang tergeser oleh
 * empat paragraf penjelasan adalah daftar naskah — hal yang sebenarnya dibuka
 * orang di halaman itu.
 *
 * JANGAN dipakai untuk peringatan yang menuntut tindakan. Peringatan yang
 * tertutup adalah peringatan yang tidak dibaca siapa pun; yang boleh ditutup
 * hanya ALASANNYA, bukan kalimat yang menyebutkan apa yang harus dikerjakan.
 */
export function Rincian({
  judul,
  children,
  className,
}: {
  judul: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <details
      className={`group rounded-xl border border-zinc-200 bg-white shadow-kartu ${className ?? ''}`}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-isi font-medium text-zinc-600 transition hover:text-tinta">
        <span
          aria-hidden
          className="text-meta text-zinc-400 transition group-open:rotate-90"
        >
          ▶
        </span>
        {judul}
      </summary>
      <div className="space-y-2 border-t border-zinc-100 px-4 py-3 text-isi text-zinc-600">
        {children}
      </div>
    </details>
  );
}

/**
 * Peringatan yang menuntut tindakan.
 *
 * Kalimat pertamanya SELALU terlihat — itu yang menyebutkan apa yang harus
 * dikerjakan. Yang bisa ditutup cuma alasannya, dan itu memang bagian yang
 * hanya perlu dibaca sekali.
 */
export function Peringatan({
  ringkas,
  children,
}: {
  ringkas: React.ReactNode;
  children?: React.ReactNode;
}) {
  // Kotaknya dari KotakPeringatan — satu bentuk peringatan di seluruh dashboard.
  if (!children) {
    return <p className={`${KELAS_PERINGATAN} px-3.5 py-3 text-isi`}>{ringkas}</p>;
  }

  return (
    <details className={`group ${KELAS_PERINGATAN}`}>
      <summary className="flex cursor-pointer list-none items-start gap-2 px-3.5 py-3 text-isi">
        <span aria-hidden className="mt-0.5 text-meta text-amber-600 transition group-open:rotate-90">
          ▶
        </span>
        <span className="min-w-0">{ringkas}</span>
      </summary>
      <div className="border-t border-amber-200 px-3.5 py-3 pl-9 text-isi">
        {children}
      </div>
    </details>
  );
}
