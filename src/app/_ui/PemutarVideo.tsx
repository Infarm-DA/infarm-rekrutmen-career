import type { SumberVideo } from '@/lib/video-youtube';

/**
 * Pemutar video instruksi — YouTube (sematan) atau berkas Supabase (`<video>`).
 * Satu komponen untuk halaman petunjuk dan layar bagian CFIT, supaya aturan
 * sematannya tidak ditulis dua kali. Alasan tiap atribut: `src/lib/video-youtube.ts`.
 */
export function PemutarVideo({ video, className = '' }: { video: SumberVideo; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-lg border border-slate-200 bg-black ${className}`}>
      {video.jenis === 'YOUTUBE' ? (
        <iframe
          src={video.src}
          title="Video instruksi"
          className="aspect-video w-full"
          allow="encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin"
        />
      ) : (
        // eslint-disable-next-line jsx-a11y/media-has-caption
        <video src={video.src} controls playsInline preload="metadata" className="w-full" />
      )}
    </div>
  );
}
