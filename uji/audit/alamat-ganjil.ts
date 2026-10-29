/**
 * Reproduksi & pengunci BUG-016 — STAGING SAJA, surat DITAHAN, baca saja.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/alamat-ganjil.ts
 * Nomor halaman yang diketik orang di alamat tidak boleh membuat halaman
 * Progress rekrutmen galat. Keluar 1 kalau ada yang bukan 200.
 */
import { pastikanStaging } from './_pengaman';
import { BASE, masukHrd } from './_server';

async function main() {
  await pastikanStaging({ server: BASE });
  const hrd = await masukHrd();
  let gagal = 0;
  for (const tab of ['BELUM_SCREENING', 'TIDAK_LOLOS', 'LOLOS_CV'])
  for (const hal of ['Infinity', '1e309', '-5', 'abc', '99999999999', '2.7']) {
    const { status, html } = await hrd.buka(`/hrd/lamaran?tab=${tab}&hal=${hal}`);
    const galat = status !== 200 || /PrismaClientValidationError/.test(html);
    if (galat) gagal++;
    console.log(`  ${galat ? 'BUG    ' : 'sesuai '} tab=${tab} hal=${hal} — status ${status}${/PrismaClientValidationError/.test(html) ? ' (PrismaClientValidationError)' : ''}`);
  }
  process.exit(gagal ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(2);
});
