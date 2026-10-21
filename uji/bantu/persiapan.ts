import { request } from '@playwright/test';
import { prisma } from './db';
import { AKUN_UJI, pastikanPenanda } from '../../scripts/_staging';
import { masuk } from './uji';

/**
 * Dijalankan sekali sebelum seluruh skenario: database wajib bertanda staging,
 * dan servernya wajib sudah menjawab.
 */
export default async function persiapan() {
  await pastikanPenanda(prisma);
  const base = process.env.UJI_BASE_URL || 'http://localhost:3100';
  const r = await fetch(`${base}/hrd/login`).catch(() => null);
  if (!r || r.status >= 500) {
    throw new Error(`Server uji di ${base} tidak menjawab (${r?.status ?? 'tanpa jawaban'}). Jalankan lewat npm run uji:alur.`);
  }

  // Server yang diuji WAJIB lingkungan uji: masuk sebagai akun uji (yang hanya
  // ada di staging), lalu bilah atasnya harus memuat lencana STAGING. Server
  // produksi gagal di langkah pertama; server lokal yang lupa APP_LINGKUNGAN
  // gagal di langkah kedua.
  const req = await request.newContext({ baseURL: base });
  try {
    await masuk(req, AKUN_UJI.admin.email);
    const html = await (await req.get('/hrd')).text();
    if (!html.includes('>Staging<')) {
      throw new Error(`Server ${base} tidak menampilkan lencana STAGING — bukan lingkungan uji. Uji dihentikan.`);
    }
  } finally {
    await req.dispose();
  }
}
