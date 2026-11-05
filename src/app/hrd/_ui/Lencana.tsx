import { KELAS_LENCANA, type NadaLencana } from '@/lib/lencana';

/**
 * Lencana berbentuk pil: 12px tebal 600, padding 3×9, tinggi 22px, sudut penuh —
 * angka mockup tab Interview papan 1 (keputusan pemilik 5 November 2026; dulu 11px, 2×8).
 *
 * Satu-satunya bentuk lencana di dashboard — `Pil` di Panel.tsx cuma pembungkus
 * yang meneruskan ke sini, supaya status yang datang dari `labels.ts` (berupa
 * kelas) dan yang ditulis langsung di layar (berupa nada) tampil sama persis.
 *
 * Isi `nada` ATAU `kelas`. Nada dipakai di layar; kelas untuk status yang
 * warnanya sudah ditentukan `labels.ts` (nilainya juga dari `KELAS_LENCANA`).
 */
export function Lencana({
  nada = 'netral',
  kelas,
  titik = false,
  denyut = false,
  className = '',
  title,
  children,
}: {
  nada?: NadaLencana;
  kelas?: string;
  /** Titik 6px di depan tulisan, warnanya mengikuti teks. */
  titik?: boolean;
  /**
   * Titik yang berdenyut — hanya untuk keadaan yang benar-benar sedang
   * berjalan. Gerakan menarik mata, jadi pada status diam ia justru
   * mengalihkan perhatian dari baris yang perlu ditindak.
   */
  denyut?: boolean;
  className?: string;
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-[5px] whitespace-nowrap rounded-full px-[9px] py-[3px] text-meta font-semibold ${
        kelas ?? KELAS_LENCANA[nada]
      } ${className}`}
    >
      {(titik || denyut) && (
        <span className="relative flex h-1.5 w-1.5" aria-hidden>
          {denyut && (
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-75" />
          )}
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
        </span>
      )}
      {children}
    </span>
  );
}
