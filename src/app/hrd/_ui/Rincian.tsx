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
      className={`group rounded-2xl border border-slate-200 bg-white shadow-sm ${className ?? ''}`}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:text-slate-900">
        <span
          aria-hidden
          className="text-xs text-slate-400 transition group-open:rotate-90"
        >
          ▶
        </span>
        {judul}
      </summary>
      <div className="space-y-2 border-t border-slate-100 px-4 py-3 text-sm text-slate-600">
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
  if (!children) {
    return (
      <p className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
        {ringkas}
      </p>
    );
  }

  return (
    <details className="group rounded-2xl border border-amber-300 bg-amber-50">
      <summary className="flex cursor-pointer list-none items-start gap-2 px-4 py-2.5 text-sm text-amber-900">
        <span aria-hidden className="mt-0.5 text-xs text-amber-600 transition group-open:rotate-90">
          ▶
        </span>
        <span className="min-w-0">{ringkas}</span>
      </summary>
      <div className="border-t border-amber-200 px-4 py-3 pl-9 text-sm text-amber-900">
        {children}
      </div>
    </details>
  );
}
