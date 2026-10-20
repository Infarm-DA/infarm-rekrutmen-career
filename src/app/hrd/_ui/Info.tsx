/**
 * Keterangan yang muncul saat ditekan, TANPA memakan tempat di halaman.
 *
 * Saudara dekat `Rincian.tsx`, dan bedanya cuma satu: `Rincian` tetap memakan
 * satu baris penuh walau tertutup, sedangkan ini cuma satu ikon seukuran huruf.
 * Dipakai untuk keterangan yang **selalu benar dan jarang berubah** — aturan
 * penarikan email, keadaan saklar surat penolakan — yang berhenti dibaca setelah
 * kali kedua tapi tetap menggeser daftar lamaran ke bawah setiap hari.
 *
 * **Bukan untuk peringatan.** Yang menuntut tindakan harus terlihat tanpa
 * ditekan lebih dulu; keterangan yang tersembunyi adalah keterangan yang tidak
 * dibaca siapa pun. Aturan yang sama dengan `Peringatan` di `Rincian.tsx`.
 *
 * Memakai `<details>` bawaan peramban, bukan state React — jadi ia bekerja di
 * server component tanpa menambah satu baris JavaScript pun, dan tetap bisa
 * dibuka lewat papan ketik.
 *
 * **Ditekan, bukan disentuh tetikus.** Isinya beberapa kalimat, dan panel yang
 * hilang begitu tetikus bergeser tidak bisa dibaca sampai habis — apalagi di
 * layar sentuh, yang tidak punya "disentuh tetikus" sama sekali.
 */
export function Info({
  judul,
  children,
}: {
  /** Dibacakan pembaca layar, dan muncul saat tetikus diam di atas ikonnya. */
  judul: string;
  children: React.ReactNode;
}) {
  return (
    <details className="group relative inline-block align-middle">
      <summary
        title={judul}
        aria-label={judul}
        className="flex h-5 w-5 cursor-pointer list-none items-center justify-center rounded-full border border-zinc-300 text-label font-bold text-tinta-redup transition hover:border-brand-600 hover:text-brand-750 group-open:border-brand-600 group-open:bg-brand-100 group-open:text-brand-800 [&::-webkit-details-marker]:hidden"
      >
        i
      </summary>

      {/* `absolute` — inilah yang membuatnya tidak menggeser apa pun saat
          dibuka. Kalau panelnya ikut mengalir, membukanya mendorong seluruh
          daftar lamaran ke bawah, dan itu persis keluhan yang dijawab
          komponen ini. */}
      <div className="absolute left-0 top-7 z-20 w-[min(34rem,calc(100vw-3rem))] rounded-xl border border-zinc-200 bg-white p-4 text-isi leading-relaxed text-zinc-600 shadow-lg">
        <p className="mb-2 text-label font-semibold uppercase tracking-label text-soil">{judul}</p>
        {children}
      </div>
    </details>
  );
}
