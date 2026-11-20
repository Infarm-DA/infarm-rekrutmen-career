/**
 * Norma baru di tengah jalan & hasil yang sudah dikirim ke user
 * (peta-dampak §7, keputusan 9b): tanpa hitung ulang hasil tetap; hitung ulang
 * rentang dengan "jangan ubah yang terkirim" membiarkan /u beku; "perbarui
 * juga" ikut memperbaruinya.
 */
import {
  test,
  expect,
  prisma,
  aksiLowongan,
  buatKandidat,
  buatLinkTes,
  buatLowonganUji,
  hasilSesi,
  kerjakanTes,
  kirim,
  lolosCv,
  sesiDari,
  tautanTerakhir,
  type Hrd,
} from '../bantu/uji';
import { bacaNormaAktif } from '../../src/lib/norma-simpan';
import { sebutanVersiNorma, type IsiNorma } from '../../src/lib/norma';

const hariIniWib = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());

/** Versi norma PAPI baru dari layar "ubah sel": satu deskripsi diganti, angkanya tidak. */
async function normaPapiBaru(admin: Hrd, tanda: string): Promise<string> {
  const aktif = await bacaNormaAktif('PAPI');
  if (!aktif?.tabel || !aktif.isi || aktif.isi.bentuk !== 'RENTANG') throw new Error('norma PAPI aktif tidak ada');
  const isi: IsiNorma = {
    bentuk: 'RENTANG',
    baris: aktif.isi.baris.map((b, i) => (i === 0 ? { ...b, deskripsi: `${b.deskripsi ?? ''} [uji ${tanda}]`.trim() } : b)),
  };
  await kirim(admin.api, '/api/hrd/psikotes/norma', {
    aksi: 'SIMPAN',
    kode: 'PAPI',
    asal: 'UBAH_SEL',
    dariVersiId: aktif.tabel.id,
    isi,
    alasan: `Uji alur — norma baru ${tanda}`,
    hitungUlang: false,
  });
  const baru = await bacaNormaAktif('PAPI');
  expect(baru?.tabel?.id).not.toBe(aktif.tabel.id);
  return baru!.tabel!.id;
}

async function hitungUlangHariIni(admin: Hrd, perbaruiTerkirim: boolean) {
  const hari = hariIniWib();
  const pratinjau = await kirim(admin.api, '/api/hrd/psikotes/norma', { aksi: 'PRATINJAU_HITUNG_ULANG', kode: 'PAPI', dari: hari, sampai: hari });
  expect(pratinjau).toBeTruthy();
  const { jalanId } = await kirim<{ jalanId: string }>(admin.api, '/api/hrd/psikotes/norma', {
    aksi: 'MULAI_HITUNG_ULANG',
    kode: 'PAPI',
    dari: hari,
    sampai: hari,
    perbaruiTerkirim,
  });
  let setelahId: string | null = null;
  for (let i = 0; i < 100; i++) {
    const r: { selesai: boolean; setelahId: string | null } = await kirim(admin.api, '/api/hrd/psikotes/norma', {
      aksi: 'HITUNG_ULANG',
      kode: 'PAPI',
      jalanId,
      setelahId,
    });
    setelahId = r.setelahId;
    if (r.selesai) return;
  }
  throw new Error('hitung ulang tidak selesai dalam 100 batch');
}

async function versiDiU(anon: Parameters<typeof kerjakanTes>[0], tautanU: string) {
  const html = await (await anon.get(new URL(tautanU).pathname)).text();
  return html;
}

async function sebutan(normTableId: string) {
  const n = await prisma.normTable.findUniqueOrThrow({
    where: { id: normTableId },
    select: { name: true, version: true, effectiveFrom: true, createdAt: true },
  });
  return sebutanVersiNorma(n);
}

/**
 * Norma PAPI yang berlaku SEBELUM skenario (20 November 2026). Skenario ini
 * menyimpan dua versi norma PAPI baru dan membiarkannya berlaku; putaran
 * berikutnya — dan seluruh hasil PAPI sesudahnya — lalu memakai norma
 * bertanda "[uji …]", dan sidiknya tidak lagi sama dengan berkas repo
 * (dulu dipulihkan tangan). Yang dicatat id-nya, bukan nomor versinya:
 * nomor versi berikutnya tidak bisa ditebak.
 *
 * Dipulihkan di `afterAll`, jadi tetap jalan walau skenarionya gagal di
 * tengah. Versi buatan skenario hanya DINONAKTIFKAN, tidak dihapus —
 * hasil uji yang sudah dihitung ulang merujuknya lewat `norm_table_id`.
 * `prisma` di sini dari `uji/bantu/db.ts`, yang memuat `_staging-env` lebih
 * dulu: proses uji yang menunjuk produksi berhenti sebelum sampai ke sini.
 */
let normaAwal: { testDefinitionId: string; ids: string[] } | null = null;

async function catatNormaPapiAwal() {
  const def = await prisma.testDefinition.findFirstOrThrow({ where: { code: 'PAPI' }, select: { id: true } });
  const aktif = await prisma.normTable.findMany({ where: { testDefinitionId: def.id, isActive: true }, select: { id: true } });
  return { testDefinitionId: def.id, ids: aktif.map((a) => a.id) };
}

async function pulihkanNormaPapi(awal: { testDefinitionId: string; ids: string[] }) {
  // Tanpa versi awal tidak ada yang bisa dikembalikan — skenarionya sendiri
  // sudah gagal di normaPapiBaru(); jangan sampai semuanya ikut dimatikan.
  if (awal.ids.length === 0) return;
  // Satu transaksi, nonaktifkan dulu baru aktifkan: pembaca lain tidak pernah
  // melihat dua versi (atau nol versi) berlaku sekaligus.
  await prisma.$transaction([
    prisma.normTable.updateMany({
      where: { testDefinitionId: awal.testDefinitionId, isActive: true, id: { notIn: awal.ids } },
      data: { isActive: false },
    }),
    prisma.normTable.updateMany({ where: { id: { in: awal.ids } }, data: { isActive: true } }),
  ]);
}

test.describe('7. Norma baru & hasil yang sudah dikirim ke user', () => {
  test.beforeAll(async () => {
    normaAwal = await catatNormaPapiAwal();
  });
  test.afterAll(async () => {
    if (normaAwal) await pulihkanNormaPapi(normaAwal);
  });

  test('tanpa hitung ulang · hitung ulang "jangan ubah terkirim" · "perbarui juga"', async ({ admin, anon }) => {
    const L = await buatLowonganUji(admin, { nama: 'Norma', tes: ['PAPI'] });
    const emailUser = `user.norma.${Date.now()}@contoh.test`;
    await aksiLowongan(admin.api, L.id, { action: 'USER_TAMBAH', nama: 'Contoh User Norma', email: emailUser });
    const user = await prisma.positionUser.findFirstOrThrow({ where: { positionId: L.id, email: emailUser }, select: { id: true } });

    const k = await buatKandidat(admin, L.id, 'Norma');
    await lolosCv(admin, k);
    const { link } = await buatLinkTes(admin, k);
    await kerjakanTes(anon, link!, { nama: k.nama, email: k.email });
    const sesiId = await sesiDari(k.id);
    const [hasil] = await hasilSesi(sesiId);
    const n1 = hasil.normTableId!;
    expect(n1).toBeTruthy();

    // Kirim hasil ke user → membeku.
    await kirim(admin.api, `/api/hrd/sessions/${sesiId}/kirim-hasil`, { userIds: [user.id] });
    const tautanU = tautanTerakhir(emailUser, '/u/');
    const beku = () => prisma.hasilTerkirim.findFirstOrThrow({ where: { testResultId: hasil.id }, select: { normTableId: true } });
    expect((await beku()).normTableId).toBe(n1);
    expect(await versiDiU(anon, tautanU)).toContain(await sebutan(n1));

    // (a) norma baru TANPA hitung ulang: hasil tetap memakai versi lama.
    const n2 = await normaPapiBaru(admin, 'v-a');
    expect((await prisma.testResult.findUniqueOrThrow({ where: { id: hasil.id } })).normTableId).toBe(n1);

    // (b) hitung ulang hari ini, "jangan ubah yang sudah dikirim": hasil pindah, /u tetap beku.
    await hitungUlangHariIni(admin, false);
    expect((await prisma.testResult.findUniqueOrThrow({ where: { id: hasil.id } })).normTableId).toBe(n2);
    expect((await beku()).normTableId).toBe(n1);
    expect(await versiDiU(anon, tautanU)).toContain(await sebutan(n1));

    // (c) norma baru lagi, hitung ulang "perbarui juga": /u ikut versi baru.
    const n3 = await normaPapiBaru(admin, 'v-c');
    await hitungUlangHariIni(admin, true);
    expect((await prisma.testResult.findUniqueOrThrow({ where: { id: hasil.id } })).normTableId).toBe(n3);
    expect((await beku()).normTableId).toBe(n3);
    expect(await versiDiU(anon, tautanU)).toContain(await sebutan(n3));

    // Setiap jalan tercatat mulai & selesainya.
    const jalan = await prisma.catatanPengaturan.count({ where: { jenis: 'HITUNG_ULANG_NORMA_SELESAI', sasaran: 'PAPI' } });
    expect(jalan).toBeGreaterThanOrEqual(2);
  });
});
