// PENGAMAN (22 Oktober 2026, temuan audit 10) — impor PERTAMA: memuat .env.staging
// dan berhenti sebelum satu sambungan pun dibuka kalau sasarannya bukan staging.
// Skrip ini tidak bisa lagi menyentuh produksi sama sekali.
import { tegaskanHapusStaging } from './_staging-env';
import { prisma } from '../src/lib/prisma';

/**
 * Mengembalikan SATU lamaran ke tab "Belum screening".
 *
 *   npm run reset:lamaran -- --cari "Ainur"          -> hanya menampilkan
 *   npm run reset:lamaran -- --id <idLamaran> --hapus -> benar-benar mereset
 *
 * Bedanya dengan `reset:data`: yang itu mengosongkan SELURUH data uji coba,
 * dan itu terlalu kasar kalau yang perlu diulang cuma satu orang — misalnya
 * saat menguji alur dari ujung ke ujung sementara data pelamar lain masih
 * dipakai.
 *
 * **Ini menghapus, bukan menyembunyikan.** Jawaban tes, hasil yang sudah
 * dihitung, dan tautan screening yang sudah dijawab benar-benar hilang, dan
 * tidak bisa dikembalikan. Karena itu:
 *
 *  - tanpa `--hapus` skrip ini TIDAK menyentuh apa pun, cuma menghitung;
 *  - `--id` wajib disebut, tidak boleh mereset "yang cocok dengan pencarian",
 *    karena satu nama bisa cocok dengan beberapa baris — dan yang salah
 *    terhapus tidak bisa dibatalkan.
 *
 * YANG TIDAK DISENTUH: berkas lampiran CV (dibaca ulang dari mailbox), bank
 * soal, tabel norma, dan akun HRD.
 */

function argumen(nama: string): string | null {
  const i = process.argv.indexOf(`--${nama}`);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}

function punya(nama: string): boolean {
  return process.argv.includes(`--${nama}`);
}

/** Isi satu lamaran, beserta jumlah baris yang menempel padanya. */
async function lihat(id: string) {
  const lamaran = await prisma.application.findUnique({
    where: { id },
    include: {
      screenings: { select: { id: true, status: true, hasilTinjauan: true } },
      testSession: {
        select: {
          id: true,
          status: true,
          candidateId: true,
          attempts: { select: { id: true } },
        },
      },
    },
  });
  if (!lamaran) return null;

  const sesiId = lamaran.testSession?.id ?? null;
  const [jawaban, hasil, tinjauan] = sesiId
    ? await prisma.$transaction([
        prisma.rawResponse.count({ where: { testAttempt: { testSessionId: sesiId } } }),
        prisma.testResult.count({ where: { testAttempt: { testSessionId: sesiId } } }),
        prisma.reviewLog.count({ where: { testSessionId: sesiId } }),
      ])
    : [0, 0, 0];

  return { lamaran, jawaban, hasil, tinjauan };
}

/**
 * Sesi tes yang tidak menempel pada lamaran mana pun.
 *
 * Terbentuk dari panel "buat link" — link tes yang dibuat langsung tanpa lewat
 * lamaran. Orang-orang ini TIDAK muncul di halaman Progress rekrutmen sama
 * sekali (halaman itu berangkat dari lamaran), jadi sisa uji coba di sini
 * menumpuk tanpa terlihat siapa pun kecuali di halaman Kandidat.
 */
async function sesiYatim() {
  const daftar = await prisma.testSession.findMany({
    where: { applications: { none: {} } },
    include: {
      candidate: { select: { id: true, fullName: true, email: true } },
      attempts: { select: { id: true, testDefinition: { select: { code: true } } } },
    },
    orderBy: { createdAt: 'asc' },
  });

  return Promise.all(
    daftar.map(async (s) => ({
      sesi: s,
      jawaban: await prisma.rawResponse.count({
        where: { testAttempt: { testSessionId: s.id } },
      }),
    })),
  );
}

async function main() {
  const cari = argumen('cari');
  const id = argumen('id');
  const sungguhan = punya('hapus');

  // --- Membersihkan sesi tanpa lamaran ---
  if (punya('sesi-yatim')) {
    const daftar = await sesiYatim();
    if (daftar.length === 0) {
      console.log('\nTidak ada sesi tes yang tanpa lamaran.\n');
      return;
    }

    console.log(`\n${daftar.length} sesi tes TANPA lamaran:\n`);
    for (const { sesi, jawaban } of daftar) {
      console.log(`  ${sesi.id} · ${sesi.status}`);
      console.log(`    ${sesi.candidate?.fullName ?? '(tanpa nama)'} · ${sesi.candidate?.email}`);
      console.log(
        `    ${sesi.attempts.map((a) => a.testDefinition.code).join(', ')} · ${jawaban} jawaban\n`,
      );
    }

    if (!sungguhan) {
      console.log('Belum ada yang diubah. Tambahkan --hapus untuk menjalankannya.\n');
      return;
    }
    if (!(await tegaskanHapusStaging(`${daftar.length} sesi tes tanpa lamaran akan DIHAPUS`))) return;

    for (const { sesi } of daftar) {
      await prisma.$transaction(async (tx) => {
        await tx.reviewLog.deleteMany({ where: { testSessionId: sesi.id } });
        await tx.testSession.delete({ where: { id: sesi.id } });
        if (sesi.candidateId) {
          const sisa = await tx.testSession.count({ where: { candidateId: sesi.candidateId } });
          if (sisa === 0) await tx.candidate.delete({ where: { id: sesi.candidateId } });
        }
      });
    }
    console.log(`${daftar.length} sesi dihapus beserta kandidatnya.\n`);
    return;
  }

  // --- Mencari: hanya menampilkan, supaya id-nya bisa disalin ---
  if (cari) {
    const daftar = await prisma.application.findMany({
      where: {
        OR: [
          { applicantName: { contains: cari, mode: 'insensitive' } },
          { applicantEmail: { contains: cari, mode: 'insensitive' } },
        ],
      },
      select: {
        id: true,
        applicantName: true,
        applicantEmail: true,
        status: true,
        testSessionId: true,
        receivedAt: true,
      },
      orderBy: { receivedAt: 'asc' },
    });

    console.log(`\n${daftar.length} lamaran cocok dengan "${cari}":\n`);
    for (const a of daftar) {
      console.log(`  ${a.id}`);
      console.log(
        `    ${a.applicantName ?? '(tanpa nama)'} · ${a.applicantEmail} · ${a.status}` +
          `${a.testSessionId ? ' · punya sesi tes' : ''}`,
      );
      console.log(`    masuk ${a.receivedAt.toISOString().slice(0, 10)}\n`);
    }
    console.log('Reset salah satunya:');
    console.log('  npm run reset:lamaran -- --id <id>            (pratinjau)');
    console.log('  npm run reset:lamaran -- --id <id> --hapus    (sungguhan)\n');
    return;
  }

  if (!id) {
    console.log('Sebutkan --cari <kata> untuk mencari, atau --id <idLamaran> untuk mereset.');
    return;
  }

  const isi = await lihat(id);
  if (!isi) {
    console.log(`Lamaran ${id} tidak ditemukan.`);
    process.exitCode = 1;
    return;
  }

  const { lamaran, jawaban, hasil, tinjauan } = isi;

  console.log(`\nLamaran ${lamaran.id}`);
  console.log(`  ${lamaran.applicantName ?? '(tanpa nama)'} · ${lamaran.applicantEmail}`);
  console.log(`  status sekarang : ${lamaran.status}`);
  console.log('\nYang akan DIHAPUS:');
  console.log(`  tautan screening      : ${lamaran.screenings.length}`);
  console.log(`  sesi tes              : ${lamaran.testSession ? 1 : 0}`);
  console.log(`  pengerjaan tes        : ${lamaran.testSession?.attempts.length ?? 0}`);
  console.log(`  jawaban mentah        : ${jawaban}`);
  console.log(`  hasil terhitung       : ${hasil}`);
  console.log(`  catatan tinjauan      : ${tinjauan}`);
  console.log('\nYang akan DIKEMBALIKAN ke keadaan awal:');
  console.log('  status                -> NEW (tab "Belum screening")');
  console.log('  lowongan yang dipilih -> dikosongkan');
  console.log('  catatan & jejak HRD   -> dikosongkan');
  console.log('\nYang TIDAK disentuh: lampiran CV, bank soal, norma, akun HRD.');

  if (!sungguhan) {
    console.log('\nBelum ada yang diubah. Tambahkan --hapus untuk menjalankannya.\n');
    return;
  }
  if (!(await tegaskanHapusStaging(`Lamaran ${lamaran.id} akan DIRESET`))) return;

  const sesiId = lamaran.testSession?.id ?? null;
  const kandidatId = lamaran.testSession?.candidateId ?? null;

  await prisma.$transaction(async (tx) => {
    // Lamaran dilepaskan dari sesinya LEBIH DULU. Kalau tidak, penghapusan
    // sesi bisa tertahan foreign key-nya sendiri — dan yang muncul bukan
    // keterangan yang bisa dibaca, melainkan kode kesalahan Prisma.
    await tx.application.update({
      where: { id: lamaran.id },
      data: {
        status: 'NEW',
        testSessionId: null,
        positionId: null,
        handledAt: null,
        handledById: null,
        note: null,
      },
    });

    // Tautan screening dihapus sebelum naskah/formnya dilepas: barisnya yang
    // merujuk naskah, bukan sebaliknya.
    await tx.screeningSubmission.deleteMany({ where: { applicationId: lamaran.id } });

    if (sesiId) {
      // Sisanya ikut terhapus lewat cascade di skema: attempt -> jawaban,
      // hasil, skor, dan kontribusinya.
      await tx.reviewLog.deleteMany({ where: { testSessionId: sesiId } });
      await tx.testSession.delete({ where: { id: sesiId } });
    }

    // Baris kandidat hanya dihapus kalau tidak ada sesi lain yang memakainya.
    // Kandidat yang sama bisa dipanggil untuk lowongan lain, dan menghapusnya
    // akan menyeret sesi yang tidak ada hubungannya dengan uji coba ini.
    if (kandidatId) {
      const sisa = await tx.testSession.count({ where: { candidateId: kandidatId } });
      if (sisa === 0) await tx.candidate.delete({ where: { id: kandidatId } });
    }
  });

  console.log('\nSelesai. Lamaran ini sekarang ada di tab "Belum screening".\n');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
