/** Uji 10 — database tidak bisa dibuka → nilai bawaan, tanpa melempar (tidak menyentuh database apa pun). */
process.env.DATABASE_URL = 'postgresql://bukan:bukan@127.0.0.1:1/bukan';
(async () => {
  const { muatPengaturan } = await import('../../src/lib/pengaturan-db');
  const { muatKalender } = await import('../../src/lib/kalender-db');
  const { BAWAAN } = await import('../../src/lib/pengaturan-aturan');
  const p = await muatPengaturan();
  const kal = await muatKalender();
  const sama = JSON.stringify([p.JAM_KERJA, p.BATAS_WAKTU, p.BATAS_DIAM]) === JSON.stringify([BAWAAN.JAM_KERJA, BAWAAN.BATAS_WAKTU, BAWAAN.BATAS_DIAM]);
  console.log('pengaturan = bawaan:', sama, '· kalender:', kal.sumber, `${kal.k.mulaiMenit}–${kal.k.selesaiMenit}`, '· jamKerja kalender = bawaan:', JSON.stringify(kal.jamKerja) === JSON.stringify(BAWAAN.JAM_KERJA));
  process.exit(sama && kal.sumber === 'BERKAS' ? 0 : 1);
})();
