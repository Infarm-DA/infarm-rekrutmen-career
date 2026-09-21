/**
 * Logo "infarm.id Career" di halaman kandidat (21 September 2026, masukan uji
 * coba no. 13).
 *
 * Berkasnya `public/logo-karier.png` — salinan berlatar TRANSPARAN dari
 * `public/logo-baru.jpg` kiriman HRD, yang latarnya abu-abu muda dan akan
 * tampil sebagai kotak di atas latar brand-50. Kalau HRD mengirim versi baru,
 * yang diganti berkas PNG-nya; aslinya disimpan supaya bisa diolah ulang.
 *
 * `<img>` biasa, bukan `next/image`: berkasnya kecil dan tetap, dan halaman
 * kandidat tidak perlu route pengoptimal gambar tambahan. `logo.png` (lambang
 * tanpa tulisan) tetap dipakai layar HRD.
 */
export function LogoKandidat({ className = '' }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/logo-karier.png"
      alt="infarm.id Career"
      width={809}
      height={388}
      className={`h-12 w-auto ${className}`}
    />
  );
}
