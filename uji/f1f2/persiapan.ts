import { request } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { prisma } from '../bantu/db';
import { AKUN_UJI, pastikanPenanda } from '../../scripts/_staging';
import { PRODUKSI_REF, refSupabase } from '../../src/lib/lingkungan';
import { masuk } from '../bantu/uji';
import { BERKAS_AWAL, ambilSnapshot } from './snapshot';

/** Pengaman SEBELUM skenario apa pun. Salah satu gagal = seluruh uji berhenti. */
export default async function persiapan() {
  const ref = refSupabase(process.env.DATABASE_URL);
  const refDirect = refSupabase(process.env.DIRECT_URL);
  console.log(`\n[pengaman] DATABASE_URL skrip uji → ${ref} · DIRECT_URL → ${refDirect} · STAGING_PROJECT_REF ${process.env.STAGING_PROJECT_REF}`);
  if (!ref || ref === PRODUKSI_REF || ref !== process.env.STAGING_PROJECT_REF) {
    throw new Error(`DATABASE_URL bukan staging (${ref}). Uji dihentikan.`);
  }
  await pastikanPenanda(prisma);
  console.log('[pengaman] penanda PENANDA_STAGING ada');

  const base = process.env.UJI_BASE_URL || 'http://127.0.0.1:3400';
  const req = await request.newContext({ baseURL: base });
  try {
    await masuk(req, AKUN_UJI.admin.email);
    const html = await (await req.get('/hrd')).text();
    if (!html.includes('>Staging<')) throw new Error(`Server ${base} tidak menampilkan lencana STAGING. Uji dihentikan.`);
    console.log(`[pengaman] server ${base}: login ${AKUN_UJI.admin.email} berhasil (akun hanya ada di staging) & lencana STAGING terpampang`);
  } finally {
    await req.dispose();
  }

  const awal = { mulai: new Date().toISOString(), snapshot: await ambilSnapshot() };
  mkdirSync(dirname(BERKAS_AWAL), { recursive: true });
  writeFileSync(BERKAS_AWAL, JSON.stringify(awal, null, 2));
  console.log(`[pengaman] snapshot awal ditulis ke ${BERKAS_AWAL}`);
  console.log('[pengaman] snapshot awal:', JSON.stringify(awal.snapshot));
}
