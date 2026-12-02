/** Uji 9 — database tidak bisa dibuka → berkas cadangan (tidak menyentuh database apa pun). */
process.env.DATABASE_URL = 'postgresql://bukan:bukan@127.0.0.1:1/bukan';
(async () => {
  const { muatKalender, tahunPunyaLibur } = await import('../../src/lib/kalender-db');
  const kal = await muatKalender();
  console.log('sumber:', kal.sumber, '· baris:', kal.daftar.length, '· tahun:', await tahunPunyaLibur());
  process.exit(kal.sumber === 'BERKAS' && kal.daftar.length === 51 ? 0 : 1);
})();
