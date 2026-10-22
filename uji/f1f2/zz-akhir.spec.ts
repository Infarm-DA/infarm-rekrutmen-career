/** Pengaman SESUDAH: psikotes & data user tidak berubah; tidak ada surat ke luar @contoh.test / @example.invalid. */
import { readFileSync, existsSync } from 'node:fs';
import { test, expect, prisma } from '../bantu/uji';
import { ambilSnapshot } from './snapshot';

test('zz. pengaman akhir — staging tidak berubah di luar data UJI-OTOMATIS, surat hanya ke alamat uji', async () => {
  const awal = JSON.parse(readFileSync('uji/hasil/f1f2-awal.json', 'utf8')) as { mulai: string; snapshot: unknown };
  const sekarang = await ambilSnapshot();
  expect(sekarang, 'snapshot psikotes & data user').toEqual(awal.snapshot);

  const boleh = (t: string) => /@contoh\.test>?$/i.test(t.trim()) || /@example\.invalid>?$/i.test(t.trim());
  const surat = await prisma.mailDelivery.findMany({
    where: { terakhirDicoba: { gte: new Date(awal.mulai) } },
    select: { jenis: true, tujuan: true, status: true, alasan: true },
  });
  console.log(`mail_delivery selama uji (${surat.length}):`, JSON.stringify(surat));
  for (const s of surat) expect(boleh(s.tujuan), `tujuan ${s.tujuan}`).toBe(true);

  const berkas = process.env.SURAT_UJI_BERKAS ?? 'uji/hasil/surat-dev-staging.jsonl';
  if (existsSync(berkas)) {
    const baris = readFileSync(berkas, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((b) => JSON.parse(b) as { waktu: string; mode: string; tujuanAsli: string[]; dikirimKe: string | null; perihal: string })
      .filter((b) => b.waktu >= awal.mulai);
    console.log(`surat (JSONL) selama uji: ${baris.length}`, JSON.stringify(baris.map((b) => [b.mode, b.tujuanAsli.join(','), b.dikirimKe, b.perihal])));
    for (const b of baris) for (const t of b.tujuanAsli) expect(boleh(t), `tujuan JSONL ${t}`).toBe(true);
  }
});
