/**
 * Ikon garis, ditulis langsung sebagai SVG.
 *
 * Sengaja tanpa pustaka ikon: proyek ini memang tidak memakai component library,
 * dan enam ikon tidak sebanding dengan menambah dependensi yang ikut terkirim ke
 * browser. Semuanya server component murni — tidak ada JavaScript yang dikirim.
 *
 * Semua memakai `currentColor`, jadi warnanya mengikuti teks di sekitarnya.
 * Garisnya 2px sejak mockup Oktober 2026 (bagian 8.4), dan tanpa emoji.
 */

type Props = { className?: string };

function Svg({ children, className }: Props & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className ?? 'h-5 w-5'}
    >
      {children}
    </svg>
  );
}

export function IconKandidat(p: Props) {
  return (
    <Svg {...p}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 19.5a6.5 6.5 0 0 1 13 0" />
      <path d="M16.5 5.2a3.5 3.5 0 0 1 0 6.6" />
      <path d="M17.8 13.6a6 6 0 0 1 3.7 5.9" />
    </Svg>
  );
}

export function IconLamaran(p: Props) {
  return (
    <Svg {...p}>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m3.5 7.5 8.5 5.5 8.5-5.5" />
    </Svg>
  );
}

/** Amplop dengan tanda seru — surat yang tidak sampai, bukan surat biasa. */
export function IconSurat(p: Props) {
  return (
    <Svg {...p}>
      <path d="M3 5.5h12.5v13H3z" />
      <path d="m3.5 7 6 4 6-4" />
      <path d="M19 8.5v5" />
      <path d="M19 17v.5" />
    </Svg>
  );
}

/** Tas kerja — lowongan, bukan berkas. */
export function IconLowongan(p: Props) {
  return (
    <Svg {...p}>
      <rect x="3" y="7.5" width="18" height="12" rx="2.5" />
      <path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5" />
      <path d="M3 12.5h18" />
    </Svg>
  );
}

/** Lembar bertanda centang — perjanjian yang disetujui, bukan tes. */
export function IconPerjanjian(p: Props) {
  return (
    <Svg {...p}>
      <path d="M6 3.5h9l4 4v13a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20.5v-15A2 2 0 0 1 6 3.5Z" />
      <path d="M14.5 3.5V8h4.5" />
      <path d="M8.5 14.5l2 2 4-4.5" />
    </Svg>
  );
}

/** Balon percakapan berisi centang — jawaban yang masuk dari kandidat. */
export function IconJawaban(p: Props) {
  return (
    <Svg {...p}>
      <path d="M4 6a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 6v7a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4H6.5A2.5 2.5 0 0 1 4 13V6Z" />
      <path d="M8.5 9.5l2 2 4-4" />
    </Svg>
  );
}

/** Ujian tulis: lembar bergaris beserta penanya. */
export function IconUjian(p: Props) {
  return (
    <Svg {...p}>
      <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3h7L19 8.5V13" />
      <path d="M13 3v5.5h5.5" />
      <path d="M5 4.5V19A1.5 1.5 0 0 0 6.5 20.5H11" />
      <path d="M8.5 9.5h2M8.5 13h4" />
      <path d="m19.5 15.5-4.5 4.5-2.5.5.5-2.5 4.5-4.5a1.4 1.4 0 0 1 2 2Z" />
    </Svg>
  );
}

export function IconTes(p: Props) {
  return (
    <Svg {...p}>
      <rect x="4" y="3.5" width="16" height="17" rx="2.5" />
      <path d="M8.5 9h7M8.5 13h7M8.5 17h4" />
    </Svg>
  );
}

export function IconPengguna(p: Props) {
  return (
    <Svg {...p}>
      <path d="M12 3.5 19.5 6v5.5c0 4.2-3 7.4-7.5 9-4.5-1.6-7.5-4.8-7.5-9V6z" />
      <circle cx="12" cy="10.5" r="2.2" />
      <path d="M8.6 16.4a4 4 0 0 1 6.8 0" />
    </Svg>
  );
}

export function IconAkun(p: Props) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="10" r="2.8" />
      <path d="M6.8 18.4a6.2 6.2 0 0 1 10.4 0" />
    </Svg>
  );
}

export function IconJam(p: Props) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.2V12l3 2" />
    </Svg>
  );
}

export function IconPeriksa(p: Props) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.4 12.2 2.5 2.5 4.7-5" />
    </Svg>
  );
}

export function IconPeringatan(p: Props) {
  return (
    <Svg {...p}>
      <path d="M12 4.2 3 19.5h18z" />
      <path d="M12 10v4" />
      <path d="M12 17.2h.01" />
    </Svg>
  );
}

export function IconKeluar(p: Props) {
  return (
    <Svg {...p}>
      <path d="M14 4.5h3.5A2 2 0 0 1 19.5 6.5v11a2 2 0 0 1-2 2H14" />
      <path d="M10 8.5 6.5 12l3.5 3.5" />
      <path d="M6.5 12H15" />
    </Svg>
  );
}

export function IconCari(p: Props) {
  return (
    <Svg {...p}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </Svg>
  );
}

export function IconUnduh(p: Props) {
  return (
    <Svg {...p}>
      <path d="M12 4v10" />
      <path d="m8 10.5 4 4 4-4" />
      <path d="M5 18.5h14" />
    </Svg>
  );
}

/** Dua lembar bertumpuk — lamaran lain dari email yang sama. */
export function IconGanda(p: Props) {
  return (
    <Svg {...p}>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </Svg>
  );
}

/** Silang penutup pop-up. */
export function IconTutup(p: Props) {
  return (
    <Svg {...p}>
      <path d="M18 6 6 18M6 6l12 12" />
    </Svg>
  );
}

/**
 * Tiga titik untuk menu ⋯. Satu-satunya ikon berisi, bukan bergaris — mockup
 * menggambarnya begitu, dan titik bergaris 2px pada ukuran 16px terbaca sebagai
 * tiga cincin kecil.
 */
export function IconTitikTiga({ className }: Props) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className ?? 'h-4 w-4'}>
      <circle cx="5" cy="12" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="19" cy="12" r="1.8" />
    </svg>
  );
}

export function IconGembok(p: Props) {
  return (
    <Svg {...p}>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </Svg>
  );
}

export function IconCentang(p: Props) {
  return (
    <Svg {...p}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </Svg>
  );
}

/** Saring (corong) — penanda "buka Jawaban tersaring" di nama faktor PAPI (M3c). */
export function IconSaring(p: Props) {
  return (
    <Svg {...p}>
      <path d="M4 5h16l-6 7.5V18l-4 2v-7.5L4 5Z" />
    </Svg>
  );
}

export function IconPanahBawah(p: Props) {
  return (
    <Svg {...p}>
      <path d="m6 9 6 6 6-6" />
    </Svg>
  );
}

/** Lambang aplikasi: daun, mengikuti identitas Infarm. */
export function LogoInfarm({ className }: Props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className ?? 'h-6 w-6'}>
      <path
        d="M20 4c0 8.5-4.8 13.2-11 13.2H6.4C6.9 10.6 12 5.6 20 4Z"
        fill="currentColor"
        opacity="0.95"
      />
      <path
        d="M5 20.5c.6-3.6 2.1-6.4 4.4-8.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Catatan HRD pada baris kandidat (tabel pakem 9j) — kertas berlipat bergaris. */
export function IconCatatan(p: Props) {
  return (
    <Svg {...p}>
      <path d="M6 3h9l4 4v14H6z" />
      <path d="M15 3v4h4M9 12h7M9 16h5" />
    </Svg>
  );
}

/** Segitiga peringatan mockup Hari libur (3 Desember 2026) — kotak kuning jadwal. */
export function IconSegitigaPeringatan(p: Props) {
  return (
    <Svg {...p}>
      <path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
    </Svg>
  );
}

/** Kalender — pengingat Desember (mockup Hari libur). */
export function IconKalender(p: Props) {
  return (
    <Svg {...p}>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </Svg>
  );
}

/** Pengaturan — tiga penggeser (menu nama pengguna, 3 Desember 2026). */
export function IconPengaturan(p: Props) {
  return (
    <Svg {...p}>
      <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="10" cy="12" r="2" />
      <circle cx="18" cy="18" r="2" />
    </Svg>
  );
}
