/**
 * Menghapus data "UJI-OTOMATIS —" yang dibuat spek uji f1f2 di STAGING.
 *
 *   npx tsx uji/f1f2/bersihkan.ts          lihat saja (jumlah per tabel)
 *   npx tsx uji/f1f2/bersihkan.ts --hapus  hapus, satu transaksi
 *   tambah --izin                          ikut membuang data uji/alur/05-izin.spec.ts
 *
 * Sasaran HANYA yang bertanda uji: lowongan berposisi "UJI-OTOMATIS — …",
 * lamaran bernama "UJI-OTOMATIS — …", form berjudul "UJI-OTOMATIS — …",
 * candidate & surat beralamat `uji-otomatis.*`, beserta turunannya. Psikotes
 * dan data lain di staging tidak disentuh — dibuktikan dengan snapshot
 * (`snapshot.ts`) sebelum = sesudah.
 *
 * Impor pertama `../bantu/db` memuat `scripts/_staging-env` (menolak ref
 * produksi); penanda staging diperiksa sebelum apa pun.
 */
import { existsSync, readFileSync } from 'node:fs';
import { prisma } from '../bantu/db';
import { pastikanPenanda } from '../../scripts/_staging';
import { AWALAN, EMAIL_UJI, ambilSnapshot } from './snapshot';

const HAPUS = process.argv.includes('--hapus');
const EMAIL = EMAIL_UJI;

/**
 * `--izin`: ikut membuang data uji/alur/05-izin.spec.ts. Spek itu tidak memakai
 * awalan UJI-…, melainkan `buatLowonganUji()` (posisi "Uji <nama> <kode>") dan
 * `buatKandidat()` (pelamar "Contoh <label> <kode>", kandidat.<kode>@contoh.test).
 * Daftarnya ditulis persis menurut nama di spek, supaya lowongan & pelamar
 * contoh dari seed (mis. lowongan C) tidak ikut terhapus. Ubah spek = ubah ini.
 */
const IZIN = process.argv.includes('--izin');
const POSISI_IZIN = ['Uji Izin ', 'Uji Izin Gabung ', 'Uji Dua HRD ', 'Uji Peringatan Dua HRD ', 'Uji Surat '];
const PELAMAR_IZIN = ['Contoh Dua HRD WA ', 'Contoh Peringatan Dua HRD ', 'Contoh Surat '];

async function sasaran() {
  const awalanPosisi = [AWALAN, ...(IZIN ? POSISI_IZIN : [])];
  const awalanPelamar = [AWALAN, ...(IZIN ? PELAMAR_IZIN : [])];
  const pos = (
    await prisma.position.findMany({ where: { OR: awalanPosisi.map((a) => ({ posisi: { startsWith: a } })) }, select: { id: true } })
  ).map((p) => p.id);
  const lamaran = await prisma.application.findMany({
    // Lamaran di lowongan uji ikut — lowongannya sudah dipilih lewat awalan, jadi isinya
    // pasti data uji (spek yang memakai buatKandidat() menamai pelamarnya "Contoh …").
    where: { OR: [...awalanPelamar.map((a) => ({ applicantName: { startsWith: a } })), { positionId: { in: pos } }] },
    select: { id: true, testSessionId: true, applicantEmail: true },
  });
  const lam = lamaran.map((l) => l.id);
  // Alamat pelamar 05-izin (kandidat.<kode>@contoh.test) — dipakai PERSIS, bukan awalan:
  // awalan "kandidat." juga mengenai pelamar contoh dari seed.
  const emailIzin = IZIN
    ? lamaran.map((l) => l.applicantEmail).filter((e): e is string => Boolean(e?.endsWith('@contoh.test')))
    : [];
  const sesi = [
    ...new Set([
      ...lamaran.map((l) => l.testSessionId).filter((x): x is string => Boolean(x)),
      ...(
        await prisma.testSession.findMany({
          where: { OR: [{ positionId: { in: pos } }, { candidate: { email: { startsWith: EMAIL } } }, { invitedEmail: { startsWith: EMAIL } }, { invitedEmail: { in: emailIzin } }] },
          select: { id: true },
        })
      ).map((s) => s.id),
    ]),
  ];
  const akarForm = (await prisma.screeningForm.findMany({ where: { judul: { startsWith: AWALAN }, akarId: null }, select: { id: true } })).map((f) => f.id);
  const form = (
    await prisma.screeningForm.findMany({ where: { OR: [{ id: { in: akarForm } }, { akarId: { in: akarForm } }] }, select: { id: true } })
  ).map((f) => f.id);
  const userPeminta = (await prisma.positionUser.findMany({ where: { positionId: { in: pos } }, select: { id: true } })).map((u) => u.id);
  return { pos, lam, sesi, akarForm, form, userPeminta, emailIzin };
}

async function hitung(s: Awaited<ReturnType<typeof sasaran>>) {
  return {
    lowongan: s.pos.length,
    lamaran: s.lam.length,
    sesiTes: s.sesi.length,
    attempt: await prisma.testAttempt.count({ where: { testSessionId: { in: s.sesi } } }),
    hasilTes: await prisma.testResult.count({ where: { testAttempt: { testSessionId: { in: s.sesi } } } }),
    tautanHasil: await prisma.resultLink.count({ where: { OR: [{ testSessionId: { in: s.sesi } }, { positionUserId: { in: s.userPeminta } }] } }),
    hasilTerkirim: await prisma.hasilTerkirim.count({ where: { resultLink: { testSessionId: { in: s.sesi } } } }),
    userPeminta: s.userPeminta.length,
    template: await prisma.templateKiriman.count({ where: { positionId: { in: s.pos } } }),
    form: s.form.length,
    screeningSubmission: await prisma.screeningSubmission.count({
      where: { OR: [{ applicationId: { in: s.lam } }, { positionId: { in: s.pos } }, { testSessionId: { in: s.sesi } }] },
    }),
    kirimanKandidat: await prisma.kirimanKandidat.count({ where: { applicationId: { in: s.lam } } }),
    suratTercatat: await prisma.mailDelivery.count({
      where: { OR: [{ applicationId: { in: s.lam } }, { testSessionId: { in: s.sesi } }, { tujuan: { startsWith: EMAIL } }, { tujuan: { in: s.emailIzin } }] },
    }),
    candidate: await prisma.candidate.count({ where: { OR: [{ email: { startsWith: EMAIL } }, { email: { in: s.emailIzin } }] } }),
  };
}

async function main() {
  await pastikanPenanda(prisma);
  const ref = /postgres\.([a-z0-9]+)/.exec(process.env.DATABASE_URL ?? '')?.[1];
  console.log(`\nBersihkan data ${AWALAN} — database ${ref} (${HAPUS ? 'HAPUS' : 'lihat saja'})\n`);

  // Snapshot SEBELUM uji (persiapan) — pembanding yang benar setelah versi
  // tafsir & catatan uji ikut dibuang.
  const berkasAwal = 'uji/hasil/f1f2-awal.json';
  const awalUji = existsSync(berkasAwal)
    ? (JSON.parse(readFileSync(berkasAwal, 'utf8')) as { mulai: string; snapshot: Awaited<ReturnType<typeof ambilSnapshot>> })
    : null;
  const mulaiUji = awalUji ? new Date(awalUji.mulai) : null;
  const snapAwal = awalUji?.snapshot ?? (await ambilSnapshot());
  const s = await sasaran();
  const sebelum = await hitung(s);
  console.log('Sebelum:', sebelum);
  console.log('Data user & psikotes (tidak boleh berubah):', JSON.stringify(snapAwal));

  if (!HAPUS) {
    console.log('\nBELUM ADA YANG DIHAPUS. Ulangi dengan --hapus.\n');
    return;
  }

  await prisma.$transaction(
    async (tx) => {
      // Urutan anak → induk. ResultLink → PositionUser `Restrict`; ScreeningSubmissionForm → form `Restrict`.
      await tx.resultLink.deleteMany({ where: { OR: [{ testSessionId: { in: s.sesi } }, { positionUserId: { in: s.userPeminta } }] } });
      await tx.mailDelivery.deleteMany({
        where: { OR: [{ applicationId: { in: s.lam } }, { testSessionId: { in: s.sesi } }, { tujuan: { startsWith: EMAIL } }, { tujuan: { in: s.emailIzin } }] },
      });
      await tx.screeningSubmission.deleteMany({ where: { OR: [{ applicationId: { in: s.lam } }, { positionId: { in: s.pos } }, { testSessionId: { in: s.sesi } }] } });
      await tx.application.deleteMany({ where: { id: { in: s.lam } } }); // kiriman, lamaran_dibuka, jendela_dibuka ikut (Cascade)
      await tx.testSession.deleteMany({ where: { id: { in: s.sesi } } }); // attempt, hasil, review_logs, hiring ikut (Cascade)
      await tx.position.deleteMany({ where: { id: { in: s.pos } } }); // paket tes, template, user peminta, pemetaan form ikut
      await tx.screeningForm.deleteMany({ where: { id: { in: s.form }, akarId: { not: null } } });
      await tx.screeningForm.deleteMany({ where: { id: { in: s.akarForm } } });
      await tx.candidate.deleteMany({ where: { OR: [{ email: { startsWith: EMAIL } }, { email: { in: s.emailIzin } }] } });

      // Tafsir berversi (1 November 2026): versi yang dibuat uji (alasan
      // berawalan AWALAN) dibuang — hasil yang merujuknya sudah ikut terhapus di
      // atas — lalu versi tertinggi yang tersisa diberlakukan lagi. Catatan
      // pengaturan uji (simpan tafsir, hitung ulang, tinjauan) sejak uji mulai
      // ikut dibuang, supaya staging kembali persis seperti sebelum uji.
      const ujiTafsir = await tx.tafsirVersi.findMany({ where: { alasan: { startsWith: AWALAN } }, select: { testDefinitionId: true } });
      await tx.tafsirVersi.deleteMany({ where: { alasan: { startsWith: AWALAN } } });
      for (const defId of new Set(ujiTafsir.map((t) => t.testDefinitionId))) {
        if (await tx.tafsirVersi.count({ where: { testDefinitionId: defId, aktif: true } })) continue;
        const atas = await tx.tafsirVersi.findFirst({ where: { testDefinitionId: defId }, orderBy: { versi: 'desc' }, select: { id: true } });
        if (atas) await tx.tafsirVersi.update({ where: { id: atas.id }, data: { aktif: true } });
      }
      if (mulaiUji) {
        await tx.catatanPengaturan.deleteMany({
          where: {
            createdAt: { gte: mulaiUji },
            jenis: { in: ['TAFSIR', 'HITUNG_ULANG_NORMA', 'HITUNG_ULANG_NORMA_SELESAI', 'DITINJAU_PSIKOLOG', 'HITUNG_ULANG_HASIL'] },
          },
        });
      }
    },
    { timeout: 120_000, maxWait: 30_000 },
  );

  const sesudah = await hitung(await sasaran());
  console.log('\nSesudah:', sesudah);
  const snapAkhir = await ambilSnapshot();
  const sama = JSON.stringify(snapAkhir) === JSON.stringify(snapAwal);
  console.log(`Data user & psikotes ${sama ? 'TETAP' : 'BERUBAH ✗'}:`, JSON.stringify(snapAkhir));

  const prasyarat = {
    sesiTes: await prisma.testSession.count(),
    attempt: await prisma.testAttempt.count(),
    hasilTes: await prisma.testResult.count(),
    paketTesLowongan: await prisma.positionTest.count(),
  };
  const siap = Object.values(prasyarat).every((n) => n === 0);
  console.log(`Prasyarat staging:salin-psikotes ${siap ? 'TERPENUHI' : 'BELUM'}:`, prasyarat);
  if (!sama || Object.values(sesudah).some((n) => n !== 0)) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
