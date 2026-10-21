/**
 * Kerangka bersama halaman MASUK dan KELUAR (21 Oktober 2026).
 *
 * Halaman keluar sebelumnya halaman bawaan NextAuth — kartu gelap berbahasa
 * Inggris dengan tombol biru, satu-satunya layar aplikasi yang tidak memakai
 * wajah Infarm, dan justru dilihat setiap orang setiap hari. Keduanya sekarang
 * satu kerangka, jadi yang ditulis ulang di satu tempat tidak tertinggal di
 * tempat lain.
 *
 * Logonya "infarm.id Career" saja, di tengah.
 *
 * Tanpa hook — dipakai komponen klien (`FormMasuk`) maupun server component
 * (`/keluar`).
 */
export function KartuAkses({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-[420px] rounded-xl border border-zinc-100 bg-white p-8 shadow-kartu sm:p-10">
        <LogoKarier />
        {children}
      </div>
    </main>
  );
}

/**
 * Logo "infarm.id Career" (`logo-karier.png`, logo halaman kandidat) SAJA, di
 * tengah — keputusan HRD 21 Oktober 2026, menggantikan lambang Infarm + logo
 * Career berdampingan yang dipasang hari yang sama. `<img>` biasa: berkas
 * kecil yang tetap, dan halaman ini dibuka sebelum login, tanpa perlu route
 * pengoptimal gambar.
 */
function LogoKarier() {
  return (
    <div className="mb-6 flex justify-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-karier.png" alt="infarm.id Career" width={809} height={388} className="h-16 w-auto" />
    </div>
  );
}
