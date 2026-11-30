import { prisma } from '@/lib/prisma';
import { formatDateTime } from '@/lib/labels';
import { judulVideo, letakVideo, videoBolehUntuk, type KunciVideo } from '@/lib/video-instruksi';
import { videoTersediaRinci } from '@/lib/video-storage';
import { daftarTautanVideo } from '@/lib/video-tautan';
import { idYoutubeDari, pilihSumberVideo } from '@/lib/video-youtube';
import { KotakPeringatan } from '../_ui/KotakPeringatan';
import VideoManager, { type BarisVideo } from './VideoManager';
import { BagianHalaman } from '../_ui/PolaHalaman';

/**
 * Psikotes → Video instruksi (Tahap H4, 25 Oktober 2026; mockup `PS-Video`).
 *
 * Enam tautan YouTube, disimpan di database (`video_youtube`) dan berlaku
 * seketika untuk kandidat berikutnya. Urutan pemutarannya TIDAK berubah:
 * YouTube → berkas Supabase → tanpa video.
 *
 * Kolom "Yang diputar sekarang" dihitung dengan `pilihSumberVideo()` yang SAMA
 * dengan halaman tes kandidat — bukan tebakan layar. Yang tidak bisa diketahui
 * (Supabase tidak menjawab) disebut tidak terbaca.
 */

const TEMPAT: Record<KunciVideo, string> = {
  'cfit-pembuka': 'halaman petunjuk Tes Kerja B (CFIT)',
  'cfit-bagian-1': 'layar sebelum bagian 1',
  'cfit-bagian-2': 'layar sebelum bagian 2',
  'cfit-bagian-3': 'layar sebelum bagian 3',
  'cfit-bagian-4': 'layar sebelum bagian 4',
  kraepelin: 'halaman petunjuk Tes Kerja A (Kraepelin kotak)',
};

export default async function IsiVideo({ bolehUbah }: { bolehUbah: boolean }) {
  const [{ baris, terbaca }, supabase, aktif] = await Promise.all([
    daftarTautanVideo(),
    videoTersediaRinci(),
    prisma.testDefinition.findMany({ where: { isActive: true }, select: { type: true, scoringMethod: true } }),
  ]);

  const data: BarisVideo[] = baris.map((b) => {
    const id = idYoutubeDari(b.tautan);
    const sumber = pilihSumberVideo(id, supabase.tersedia.has(b.kunci) ? 'berkas' : null);
    let diputar: BarisVideo['diputar'];
    if (sumber?.jenis === 'YOUTUBE') diputar = { nada: 'hijau', teks: '✓ YouTube · terbaca' };
    else if (sumber?.jenis === 'BERKAS') diputar = { nada: 'amber', teks: 'berkas Supabase · memakan kuota' };
    else if (supabase.keadaan === 'GAGAL') diputar = { nada: 'merah', teks: 'Supabase tidak terbaca — mungkin tanpa video' };
    else diputar = { nada: 'merah', teks: 'tanpa video' };
    return {
      kunci: b.kunci,
      judul: judulVideo(b.kunci),
      tempat: TEMPAT[b.kunci],
      letak: letakVideo(b.kunci),
      tautan: b.tautan ?? '',
      diputar,
      dipakai: aktif.some((t) => videoBolehUntuk(b.kunci, t)),
      diubah: b.diubahOleh && b.diubahPada ? `${b.diubahOleh} · ${formatDateTime(b.diubahPada)}` : null,
    };
  });

  return (
    <div className="space-y-3">
      {!terbaca && (
        <KotakPeringatan>
          Link video belum bisa dibaca dari database — kemungkinan migrasi Tahap H4 belum dijalankan
          (<code>npm run db:deploy</code>). Kandidat tetap bisa mengerjakan tes; videonya diputar dari berkas Supabase
          kalau ada.
        </KotakPeringatan>
      )}
      {supabase.keadaan === 'TANPA_ENV' && (
        <p className="max-w-baca text-meta text-tinta-redup">
          Penyimpanan Supabase belum diatur di server ini, jadi video tanpa link YouTube tampil tanpa video.
        </p>
      )}
      {/* Pola halaman (mockup H-14, 30 November 2026): judul bagian skala S-05. */}
      <BagianHalaman skala="s05" className="" judul="Link video">
        <VideoManager baris={data} bolehUbah={bolehUbah && terbaca} />
      </BagianHalaman>
    </div>
  );
}
