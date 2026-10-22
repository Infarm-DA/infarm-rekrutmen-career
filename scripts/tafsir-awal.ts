/**
 * VERSI AWAL tafsir per tes (1 November 2026) — sekali jalan sesudah migrasi
 * `20261101090000_tafsir_berversi`.
 *
 *   npm run tafsir:awal -- --staging            rencana saja, ke staging
 *   npm run tafsir:awal -- --staging --tulis    simpan versi 1, ke staging
 *   npm run tafsir:awal -- --produksi --tulis   ke produksi — hanya setelah disetujui
 *
 * Versi 1 = isi yang BENAR-BENAR dipakai hasil sebelum tafsir berversi:
 *   - PAPI, DISC, Belbin dari TABEL LAMA (`dimension_references`,
 *     `TestDefinition.config.groups`, `profile_rules`, `profile_references`) —
 *     bukan dari berkas repo, yang bisa saja sudah berbeda dari yang terimpor;
 *   - Kraepelin & CFIT dari berkas JSON yang selama ini dibaca layar.
 * Tabel lama yang kosong (database baru) diisi dari berkas repo.
 *
 * Hasil lama tetap `tafsir_versi_id = NULL`, yang dibaca sebagai versi 1.
 * Tes yang sudah punya versi DILEWATI — aman diulang. Kalimat kosong yang
 * ditemukan pemeriksa DISEBUT; versi awal tetap disimpan apa adanya dengan
 * `--terima-masalah`, karena ia mencatat keadaan yang sudah dipakai hasil.
 */
import { readFileSync } from 'node:fs';

async function main() {
  const arg = new Set(process.argv.slice(2));
  const staging = arg.has('--staging');
  const produksi = arg.has('--produksi');
  if (staging === produksi) {
    console.error('Sebut sasarannya: --staging atau --produksi (ke produksi hanya setelah disetujui).');
    process.exit(2);
  }
  // Env dimuat SEBELUM Prisma diimpor. Staging lewat pengamannya sendiri.
  if (staging) await import('./_staging-env');
  else {
    const { bacaBerkasEnv } = await import('./_baca-env');
    Object.assign(process.env, bacaBerkasEnv(readFileSync('.env', 'utf8')));
  }
  const TULIS = arg.has('--tulis');
  const TERIMA = arg.has('--terima-masalah');

  const { refSupabase } = await import('../src/lib/lingkungan');
  const { prisma } = await import('../src/lib/prisma');
  const { KODE_TAFSIR, isiDariTabel, periksaTafsir, bacaBerkasTafsir, SPEK_TAFSIR } = await import('../src/lib/tafsir');
  const { cariDefinisiTes, simpanVersiTafsir, sidikTafsir, sidikBerkasRepoTafsir } = await import('../src/lib/tafsir-simpan');

  console.log(`Sasaran: ${staging ? 'STAGING' : 'PRODUKSI'} (ref ${refSupabase(process.env.DATABASE_URL) ?? 'tak dikenal'})${TULIS ? '' : ' — rencana saja'}\n`);
  let adaMasalah = false;
  try {
    for (const kode of KODE_TAFSIR) {
      const def = await cariDefinisiTes(kode);
      if (!def) {
        console.log(`${kode.padEnd(10)} definisi tes belum ada — dilewati`);
        continue;
      }
      const sudah = await prisma.tafsirVersi.count({ where: { testDefinitionId: def.id } });
      if (sudah > 0) {
        console.log(`${kode.padEnd(10)} sudah punya ${sudah} versi — dilewati`);
        continue;
      }

      let sumber = 'berkas repo';
      let isi = null as ReturnType<typeof isiDariTabel>['isi'];
      let masalahBaca: string[] = [];
      if (kode === 'PAPI' || kode === 'DISC' || kode === 'BELBIN') {
        const [dimensi, rumus, profil] = await Promise.all([
          prisma.dimensionReference.findMany({ where: { testDefinitionId: def.id } }),
          prisma.profileRule.findMany({ where: { testDefinitionId: def.id } }),
          prisma.profileReference.findMany({ where: { testDefinitionId: def.id } }),
        ]);
        const groups = ((def.config as { groups?: { name: string; description: string }[] } | null)?.groups ?? []).filter(
          (g) => typeof g?.name === 'string',
        );
        const kosong = kode === 'DISC' ? rumus.length === 0 : dimensi.length === 0;
        if (!kosong) {
          const h = isiDariTabel(kode, { dimensions: dimensi, groups, profileRules: rumus, profiles: profil });
          isi = h.isi;
          masalahBaca = h.masalah;
          sumber = 'tabel lama';
        }
      }
      if (!isi) {
        const teks: Record<string, string> = {};
        for (const b of SPEK_TAFSIR[kode].berkas) teks[b.id] = readFileSync(b.path, 'utf8');
        const h = bacaBerkasTafsir(kode, teks);
        isi = h.isi;
        masalahBaca = h.masalah;
      }
      if (!isi) {
        console.log(`${kode.padEnd(10)} ✗ tidak terbaca: ${masalahBaca.join('; ')}`);
        adaMasalah = true;
        continue;
      }
      const { masalah } = periksaTafsir(isi);
      const semua = [...masalahBaca, ...masalah];
      const repo = sidikBerkasRepoTafsir(kode);
      console.log(
        `${kode.padEnd(10)} dari ${sumber} · ${repo === null ? 'berkas repo tidak terbaca' : repo === sidikTafsir(isi) ? 'SAMA dengan berkas repo' : 'BERBEDA dari berkas repo'}` +
          (semua.length ? ` · ${semua.length} masalah` : ''),
      );
      for (const m of semua.slice(0, 12)) console.log(`             - ${m}`);
      if (semua.length > 12) console.log(`             … dan ${semua.length - 12} lagi`);
      if (!TULIS) continue;
      if (semua.length > 0 && !TERIMA) {
        console.log('             BELUM disimpan — periksa masalahnya, atau ulangi dengan --terima-masalah.');
        adaMasalah = true;
        continue;
      }
      const { versi } = await simpanVersiTafsir({
        kode,
        isi,
        asal: 'BERKAS_REPO',
        alasan: `Versi awal — isi yang dipakai hasil sebelum tafsir berversi (${sumber}, npm run tafsir:awal).`,
        olehId: null,
        terimaMasalah: TERIMA,
      });
      console.log(`             ✓ tersimpan sebagai versi ${versi}`);
    }
  } finally {
    await prisma.$disconnect();
  }
  if (!TULIS) console.log('\nBELUM ADA YANG DITULIS. Ulangi dengan --tulis.');
  if (adaMasalah) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
