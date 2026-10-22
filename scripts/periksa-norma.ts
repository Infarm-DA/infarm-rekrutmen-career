import { KODE_NORMA, SPEK_NORMA, sebutanAsal } from '../src/lib/norma';
import { cariDefinisiNorma, sidikBerkasRepo, sidikTersimpan } from '../src/lib/norma-simpan';
import { prisma } from '../src/lib/prisma';
import { toLookup } from '../src/lib/scoring/norm-lookup';
import { nilaiTakDitemukan } from './_norma-berkas';

/**
 * Apakah norma yang BERLAKU di database sama dengan berkas di prisma/data/?
 * HANYA MEMBACA (Tahap H5).
 *
 *   npm run periksa:norma
 *
 * Sejak norma bisa diubah dari layar, berkas di repo bisa tertinggal. Kalau
 * dibiarkan, import berikutnya dari terminal mengembalikan norma lama tanpa
 * ada yang menyadarinya. Yang dibandingkan SIDIK isinya (SHA-256 atas
 * `teksBaku()`), bukan teks berkasnya — komentar `#` tidak ikut.
 *
 * Sejak 22 Oktober 2026 juga: setiap nilai di setiap baris norma BERLAKU
 * harus ditemukan pencari APLIKASI (`toLookup`) — tafsir PAPI kosong sejak
 * 11 Agustus 2026 karena pencarinya menolak baris tanpa kategori, dan tidak
 * ada yang memeriksanya terhadap database. Tes aktif tanpa norma berlaku
 * juga dihitung masalah.
 *
 * Kalau berbeda: unduh CSV versi itu di Psikotes → Norma, timpa berkas di
 * prisma/data/, commit.
 */
async function main() {
  let beda = 0;
  for (const kode of KODE_NORMA) {
    const def = await cariDefinisiNorma(kode);
    const berkas = SPEK_NORMA[kode].berkas.map((b) => b.path).join(' + ');
    if (!def) {
      console.log(`${kode}: definisi test belum ada.`);
      continue;
    }
    const aktif = await prisma.normTable.findFirst({
      where: { testDefinitionId: def.id, isActive: true },
      orderBy: [{ version: 'desc' }],
      include: { bands: { orderBy: { sortOrder: 'asc' } } },
    });
    const repo = sidikBerkasRepo(kode);
    if (!aktif) {
      console.log(`${kode}: belum ada versi berlaku.${def.isActive ? ' Tes ini AKTIF — hasilnya akan tanpa norma.' : ''}`);
      if (def.isActive) beda++;
      continue;
    }
    const cakupan = nilaiTakDitemukan(toLookup(aktif), aktif.bands, kode === 'DISC');
    if (cakupan.salah.length > 0) {
      console.log(`${kode}: ${cakupan.salah.length} nilai TIDAK ditemukan pencari aplikasi: ${cakupan.salah.slice(0, 10).join(', ')}`);
      beda++;
    } else {
      console.log(`${kode}: ${cakupan.diperiksa} nilai ditemukan pencari aplikasi.`);
    }
    const sidik = aktif.sidik ?? sidikTersimpan(aktif.bands);
    const ket = `${aktif.name} v${aktif.version} — ${sebutanAsal(aktif.asal)}${aktif.alasan ? ` ("${aktif.alasan}")` : ''}`;
    if (repo === null) {
      console.log(`${kode}: berkas ${berkas} tidak terbaca atau tidak lolos pemeriksa.\n  berlaku: ${ket}`);
      beda++;
    } else if (repo === sidik) {
      console.log(`${kode}: SAMA — ${ket}`);
    } else {
      console.log(
        `${kode}: BERBEDA — versi berlaku tidak sama dengan ${berkas}.\n  berlaku: ${ket}\n` +
          '  Unduh CSV versi ini di Psikotes → Norma, timpa berkasnya, lalu commit.',
      );
      beda++;
    }
  }
  if (beda > 0) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
