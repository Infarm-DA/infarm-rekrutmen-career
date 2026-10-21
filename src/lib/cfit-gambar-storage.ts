import { readVideoEnv } from './env';
import { kepalaStorage } from './video-storage';
import { BUCKET_GAMBAR_CFIT } from './cfit-gambar-aturan';

/**
 * Penghubung ke bucket gambar soal CFIT — HANYA SERVER (Tahap H6).
 *
 * Env-nya SAMA dengan video instruksi (`SUPABASE_URL` +
 * `SUPABASE_SERVICE_ROLE_KEY`, lewat `readVideoEnv()`); bucket-nya berbeda.
 * REST lewat `fetch`, tanpa pustaka Supabase — alasan yang sama dengan
 * `video-storage.ts`.
 *
 * **Berkasnya DIALIRKAN lewat route aplikasi, tidak diarahkan ke tautan
 * tertanda.** Tautan tertanda bisa dibuka siapa pun selama berlaku, tanpa
 * token, dan bisa tersimpan di CDN; bank soal tidak boleh punya alamat yang
 * terbuka sesingkat apa pun. Kuota Supabase yang terpakai sama untuk kedua
 * cara — yang ditambah cuma kiriman Vercel, ±150 KB per gambar.
 */

/** Batas tunggu satu panggilan. Kandidat sedang dikejar waktu bagian. */
const BATAS_TUNGGU_MS = 5000;

export type StorageCfg = { url: string; kunci: string };

export function storageGambar(): StorageCfg | null {
  const cfg = readVideoEnv();
  return cfg ? { url: cfg.SUPABASE_URL.replace(/\/+$/, ''), kunci: cfg.SUPABASE_SERVICE_ROLE_KEY } : null;
}

/** Jalur dikodekan per potongan — `/` pemisahnya tetap. */
function jalur(letak: string): string {
  return letak.split('/').map(encodeURIComponent).join('/');
}

/**
 * Mengunduh satu berkas. Satu kali ULANG kalau yang pertama gagal: gambar yang
 * tidak tampil di tengah bagian CFIT memakan waktu yang tidak bisa dikembalikan.
 * `null` kalau tetap gagal — pemanggil yang memutuskan cadangannya.
 */
export async function unduhGambar(letak: string, cfg = storageGambar()): Promise<Buffer | null> {
  if (!cfg) return null;
  for (let coba = 0; coba < 2; coba++) {
    try {
      const res = await fetch(`${cfg.url}/storage/v1/object/authenticated/${BUCKET_GAMBAR_CFIT}/${jalur(letak)}`, {
        headers: kepalaStorage(cfg.kunci),
        cache: 'no-store',
        signal: AbortSignal.timeout(BATAS_TUNGGU_MS),
      });
      if (res.ok) return Buffer.from(await res.arrayBuffer());
      await catatGagal(`unduh "${letak}"`, res);
      if (res.status === 400 || res.status === 404) return null; // tidak ada — mengulang tidak menolong
    } catch (e) {
      console.warn(`[cfit-gambar-storage] unduh "${letak}": ${e instanceof Error ? e.message : e}`);
    }
  }
  return null;
}

/**
 * Mengunggah satu berkas BARU. `x-upsert: false`: jalurnya selalu baru, jadi
 * kalau sudah ada berarti ada yang salah — lebih baik gagal daripada menimpa
 * gambar yang mungkin sedang dibaca kandidat.
 */
export async function unggahGambar(letak: string, isi: Uint8Array, cfg = storageGambar()): Promise<string | null> {
  if (!cfg) return 'Penyimpanan Supabase belum diatur (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).';
  try {
    const res = await fetch(`${cfg.url}/storage/v1/object/${BUCKET_GAMBAR_CFIT}/${jalur(letak)}`, {
      method: 'POST',
      headers: { ...kepalaStorage(cfg.kunci), 'Content-Type': 'image/jpeg', 'x-upsert': 'false' },
      body: Buffer.from(isi),
      cache: 'no-store',
      signal: AbortSignal.timeout(30_000),
    });
    if (res.ok) return null;
    await catatGagal(`unggah "${letak}"`, res);
    return `Supabase menolak unggahan (HTTP ${res.status}).`;
  } catch (e) {
    return `Supabase tidak menjawab: ${e instanceof Error ? e.message : e}`;
  }
}

export type KeadaanBucket =
  | { ada: true; publik: boolean }
  | { ada: false; pesan: string };

/** Bucket-nya ada, dan privat? Dipakai skrip pindah & periksa. */
export async function bacaBucket(cfg: StorageCfg): Promise<KeadaanBucket> {
  try {
    const res = await fetch(`${cfg.url}/storage/v1/bucket/${BUCKET_GAMBAR_CFIT}`, {
      headers: kepalaStorage(cfg.kunci),
      cache: 'no-store',
      signal: AbortSignal.timeout(BATAS_TUNGGU_MS),
    });
    const isi = (await res.json().catch(() => null)) as { public?: unknown } | null;
    if (res.ok && isi && typeof isi.public === 'boolean') return { ada: true, publik: isi.public };
    return { ada: false, pesan: `HTTP ${res.status}` };
  } catch (e) {
    return { ada: false, pesan: e instanceof Error ? e.message : String(e) };
  }
}

/** Membuat bucket PRIVAT, hanya JPEG. Dipakai skrip pindah saja. */
export async function buatBucket(cfg: StorageCfg): Promise<string | null> {
  const res = await fetch(`${cfg.url}/storage/v1/bucket`, {
    method: 'POST',
    headers: kepalaStorage(cfg.kunci),
    body: JSON.stringify({
      id: BUCKET_GAMBAR_CFIT,
      name: BUCKET_GAMBAR_CFIT,
      public: false,
      allowed_mime_types: ['image/jpeg'],
      file_size_limit: 5 * 1024 * 1024,
    }),
    cache: 'no-store',
  });
  if (res.ok) return null;
  return `HTTP ${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}`;
}

async function catatGagal(tempat: string, res: Response) {
  const isi = await res.text().catch(() => '');
  console.warn(`[cfit-gambar-storage] ${tempat}: HTTP ${res.status} ${isi.slice(0, 300)}`);
}
