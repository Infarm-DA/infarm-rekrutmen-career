import { readVideoEnv } from './env';
import {
  BUCKET_VIDEO,
  FOLDER_VIDEO,
  KUNCI_VIDEO,
  gabungTautanTertanda,
  letakVideo,
  type KunciVideo,
} from './video-instruksi';

/**
 * Penghubung ke Supabase Storage untuk video instruksi — HANYA SERVER.
 *
 * Lewat REST API-nya langsung dengan `fetch`, bukan pustaka `@supabase/supabase-js`:
 * yang dipakai cuma dua panggilan, dan satu dependensi lagi untuk dua panggilan
 * tidak sepadan.
 *
 * **Kunci `service_role` tidak pernah keluar dari server.** Ia membuka seluruh
 * penyimpanan proyek; yang sampai ke browser hanya tautan tertanda untuk SATU
 * berkas yang berlaku sementara.
 *
 * **Kegagalan apa pun = tanpa video, bukan error.** Env belum diisi, bucket
 * belum dibuat, Supabase tidak menjawab — halaman tesnya tetap harus terbuka.
 * Tes tanpa video masih bisa dikerjakan; halaman tes yang gagal dibuka tidak.
 */

/** Batas tunggu tiap panggilan. Halaman tes tidak boleh tertahan karena video. */
const BATAS_TUNGGU_MS = 5000;

/**
 * Lama tautan tertanda berlaku: 3 jam.
 *
 * Pemutar meminta potongan video berkali-kali selama diputar, dan setiap
 * permintaan memakai tautan yang sama — jadi tautannya harus hidup lebih lama
 * daripada orang menonton, termasuk yang berhenti lalu melanjutkan. Batas luar
 * attempt CFIT 45 menit; tiga jam memberi ruang tanpa membuat tautannya abadi.
 */
const BERLAKU_DETIK = 3 * 60 * 60;

/** Video mana yang SUDAH diunggah. Kosong kalau env belum diisi atau gagal. */
export async function videoTersedia(): Promise<Set<KunciVideo>> {
  const cfg = readVideoEnv();
  if (!cfg) return new Set();

  const ada = new Set<string>();
  await Promise.all(
    FOLDER_VIDEO.map(async (folder) => {
      try {
        const res = await fetch(`${dasar(cfg.SUPABASE_URL)}/storage/v1/object/list/${BUCKET_VIDEO}`, {
          method: 'POST',
          headers: kepala(cfg.SUPABASE_SERVICE_ROLE_KEY),
          body: JSON.stringify({ prefix: folder, limit: 100, offset: 0 }),
          cache: 'no-store',
          signal: AbortSignal.timeout(BATAS_TUNGGU_MS),
        });
        if (!res.ok) return;
        const isi = (await res.json()) as unknown;
        if (!Array.isArray(isi)) return;
        for (const b of isi) {
          const nama = (b as { name?: unknown }).name;
          if (typeof nama === 'string') ada.add(`${folder}/${nama}`);
        }
      } catch {
        // Tanpa video untuk folder ini — lihat catatan di kepala berkas.
      }
    }),
  );

  return new Set(KUNCI_VIDEO.filter((k) => ada.has(letakVideo(k))));
}

/** Tautan tertanda sementara untuk satu video, atau `null` kalau tidak bisa. */
export async function tautanVideo(kunci: KunciVideo): Promise<string | null> {
  const cfg = readVideoEnv();
  if (!cfg) return null;
  try {
    const res = await fetch(
      `${dasar(cfg.SUPABASE_URL)}/storage/v1/object/sign/${BUCKET_VIDEO}/${letakVideo(kunci)}`,
      {
        method: 'POST',
        headers: kepala(cfg.SUPABASE_SERVICE_ROLE_KEY),
        body: JSON.stringify({ expiresIn: BERLAKU_DETIK }),
        cache: 'no-store',
        signal: AbortSignal.timeout(BATAS_TUNGGU_MS),
      },
    );
    if (!res.ok) return null;
    const isi = (await res.json()) as { signedURL?: unknown };
    return gabungTautanTertanda(cfg.SUPABASE_URL, isi.signedURL);
  } catch {
    return null;
  }
}

function dasar(url: string): string {
  return url.replace(/\/+$/, '');
}

function kepala(kunci: string): Record<string, string> {
  return { Authorization: `Bearer ${kunci}`, apikey: kunci, 'Content-Type': 'application/json' };
}
