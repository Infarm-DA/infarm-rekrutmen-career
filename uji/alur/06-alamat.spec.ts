/**
 * Alamat lama halaman HRD dialihkan PERMANEN (308) sejak 22 Oktober 2026.
 *
 * Yang dikunci: kodenya 308 (bukan 307 lagi), tujuannya tidak bergeser —
 * peramban menyimpan 308, jadi tujuan yang digeser tidak akan pernah sampai
 * ke peramban yang sudah menyimpannya — dan `?tab=` yang dibawa alamat lama
 * KALAH dari tab tujuan, sementara query lain ikut terbawa.
 *
 * Tanpa login: pengalihan `next.config.mjs` dijalankan sebelum middleware.
 */
import { test, expect } from '../bantu/uji';

const ALAMAT_LAMA: Array<[string, string, string]> = [
  ['/hrd/lowongan', '/hrd/pengaturan-lowongan', 'lowongan'],
  ['/hrd/screening', '/hrd/pengaturan-lowongan', 'dokumen'],
  ['/hrd/tes', '/hrd/psikotes', 'tes'],
  ['/hrd/simulasi', '/hrd/psikotes', 'simulasi'],
];

test.describe('11. Alamat lama halaman HRD dialihkan permanen', () => {
  test('keempat alamat lama 308 ke tab yang benar, query lain terbawa', async ({ anon }) => {
    for (const [lama, tujuan, tab] of ALAMAT_LAMA) {
      const r = await anon.get(`${lama}?tab=entah&posisi=x1`, { maxRedirects: 0 });
      expect(r.status(), lama).toBe(308);
      const ke = new URL(r.headers()['location'] ?? '', 'http://contoh.test');
      expect(ke.pathname, lama).toBe(tujuan);
      expect(ke.searchParams.getAll('tab'), lama).toEqual([tab]);
      expect(ke.searchParams.get('posisi'), lama).toBe('x1');

      const polos = await anon.get(lama, { maxRedirects: 0 });
      expect(polos.status(), `${lama} tanpa query`).toBe(308);
      const kePolos = new URL(polos.headers()['location'] ?? '', 'http://contoh.test');
      expect(kePolos.pathname + kePolos.search, `${lama} tanpa query`).toBe(`${tujuan}?tab=${tab}`);
    }
  });
});
