import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { susunPaket } from './lowongan';
import { KODE_CONTOH } from './simulasi-soal';
import { URUTAN_TES_BAKU } from './sesi-buka';
import { bentrokTautan, pesanBentrok, rencanaGabungUser, rencanaTemplate } from './gabung-lowongan';
import { kunciSasaran, type JenisKiriman } from './template-kiriman';

/**
 * Daftar lowongan sebagai data.
 *
 * Masalah yang diselesaikan di sini kecil kelihatannya tapi merusak semua
 * laporan: selama posisi hanya berupa ketikan bebas, "AI Specialist",
 * "Ai specialist", dan "AI  Specialist" terhitung tiga lowongan berbeda.
 * Angka per lowongan jadi salah, dan tidak ada di layar mana pun yang
 * memberi tahu bahwa angkanya salah.
 *
 * Cara mengatasinya sengaja BUKAN dengan melarang ketikan bebas. Lowongan baru
 * memang muncul kapan saja, dan memaksa HRD membuat lowongan dulu sebelum bisa
 * menangani satu lamaran akan membuat halaman lamaran macet di saat paling
 * sibuk. Yang dipakai: ketikan tetap diterima, lalu dicocokkan ke bentuk baku
 * lewat `slugPosisi()`. Ejaan yang berbeda jatuh ke baris yang sama dengan
 * sendirinya.
 */

/**
 * Bentuk baku satu nama lowongan.
 *
 * Yang disamakan hanya hal yang jelas-jelas bukan perbedaan makna: besar-kecil
 * huruf, spasi berlebih, dan tanda baca di ujung. Yang TIDAK disamakan: salah
 * ketik, singkatan, dan sinonim — "Staff IT" dan "IT Support" tetap dua
 * lowongan, dan memang seharusnya begitu. Untuk kasus seperti itu ada
 * penggabungan manual di halaman lowongan, yang dilakukan orang karena hanya
 * orang yang tahu keduanya memang satu.
 */
export function slugPosisi(nama: string): string {
  return nama
    .trim()
    .toLowerCase()
    .replace(/[.,;:]+$/g, '')
    .replace(/\s+/g, ' ');
}

/** Rapikan tampilan nama: buang spasi ganda, biarkan huruf besar-kecilnya. */
export function rapikanNama(nama: string): string {
  return nama.trim().replace(/\s+/g, ' ');
}

/**
 * Cari lowongan yang cocok. **TIDAK PERNAH membuat yang baru.**
 *
 * Menggantikan `pastikanPosisi()` yang meng-upsert (31 Agustus 2026, keputusan
 * HRD). Yang lama membuat baris lowongan diam-diam setiap kali ada ketikan yang
 * tidak cocok — dari subjek email, dari CSV Glints, dari kotak posisi di panel
 * pembuatan link. Akibatnya daftar lowongan perlahan penuh baris yang **tidak
 * punya masa buka, tidak punya jumlah dicari, tidak punya paket tes, dan tidak
 * pernah diputuskan siapa pun** — padahal daftar itulah yang dipakai memilih
 * paket tes, naskah, dan ujian satu kandidat.
 *
 * Tidak ada error yang muncul saat itu terjadi. Yang terjadi: "12 pelamar"
 * terhitung ke lowongan hantu "Data Analyst" sementara lowongan sungguhannya
 * "Internship Data Analyst" berbunyi 0 — dan tidak ada layar yang bisa
 * menerangkan selisihnya.
 *
 * **Lowongan baru sekarang HANYA lahir di halaman Lowongan.** Ketikan yang tidak
 * cocok tidak hilang: ia tetap tersimpan di `Application.positionApplied`, dan
 * lamarannya tampil sebagai **belum dipetakan** sampai HRD memilih lowongannya —
 * yang memang sudah ditanyakan saat menandai lolos CV.
 *
 * `tx` diterima supaya pemanggilnya bisa memasukkan ini ke dalam transaksi yang
 * sudah berjalan.
 */
export async function cocokkanPosisi(
  nama: string | null | undefined,
  tx: Prisma.TransactionClient = prisma,
): Promise<string | null> {
  const bersih = rapikanNama(nama ?? '');
  if (!bersih) return null;

  const slug = slugPosisi(bersih);
  if (!slug) return null;

  const posisi = await tx.position.findUnique({ where: { slug }, select: { id: true } });
  return posisi?.id ?? null;
}

export type PosisiRingkas = { id: string; name: string; isActive: boolean };

/**
 * Menyimpan paket tes satu lowongan.
 *
 * Ditulis ulang seluruhnya, bukan ditambal: paket adalah satu kesatuan yang
 * urutannya bermakna, dan menambal baris per baris membuat nomor urut berlubang
 * begitu ada satu tes yang dikeluarkan. Nomornya disusun ulang rapat dari 1 oleh
 * `susunPaket()`.
 *
 * Kode yang tidak dikenal DITOLAK di sini, bukan dibiarkan lewat dan gagal nanti
 * saat link dibuat. Kalau lolos sampai ke sana, yang melihat kegagalannya adalah
 * orang yang sedang mengundang kandidat — bukan orang yang salah menyusun paket.
 */
export async function simpanPaketLowongan(
  positionId: string,
  kodeUrut: string[],
  /** Transaksi pemanggil — riwayat tahap aksi lowongan (M2a). */
  db?: Prisma.TransactionClient,
) {
  const paket = susunPaket(kodeUrut);

  /**
   * Bank soal CONTOH tidak pernah boleh masuk paket lowongan (15 September 2026).
   * Ia tidak punya kunci jawaban — kandidat yang menerimanya dihitung salah pada
   * setiap soal, tanpa satu pun error. Layar Pemetaan memang tidak menawarkannya
   * lagi, tapi layar bukan yang menjaga: panggilan langsung ke API tidak melewati
   * kartu mana pun.
   */
  const contoh = paket.filter((p) => KODE_CONTOH.includes(p.testCode)).map((p) => p.testCode);
  if (contoh.length > 0) {
    throw new PosisiError(
      `Bank soal contoh tidak bisa dipakai di paket lowongan: ${contoh.join(', ')}. ` +
        'Ia hanya untuk halaman Simulasi psikotes.',
    );
  }

  if (paket.length > 0) {
    const ada = await (db ?? prisma).testDefinition.findMany({
      where: { code: { in: paket.map((p) => p.testCode) } },
      select: { code: true },
    });
    const dikenal = new Set(ada.map((t) => t.code));
    const asing = paket.filter((p) => !dikenal.has(p.testCode)).map((p) => p.testCode);
    if (asing.length > 0) {
      throw new PosisiError(`Test tidak dikenal: ${asing.join(', ')}`);
    }
  }

  const tulis = async (tx: Prisma.TransactionClient) => {
    await tx.positionTest.deleteMany({ where: { positionId } });
    if (paket.length > 0) {
      await tx.positionTest.createMany({
        data: paket.map((p) => ({ positionId, testCode: p.testCode, sequence: p.sequence })),
      });
    }
  };
  if (db) await tulis(db);
  else await prisma.$transaction(tulis);

  return paket;
}

/**
 * Paket tes satu lowongan, urut sesuai urutan pengerjaan.
 *
 * Tes yang sudah dimatikan tetap dikembalikan, dengan penanda. Menyembunyikannya
 * akan membuat paket menyusut diam-diam — HRD menekan "buat link" dan mendapat
 * dua tes padahal paketnya berisi tiga, tanpa satu pun layar yang menyebutkan
 * yang ketiga ke mana.
 */
export async function paketLowongan(positionId: string) {
  const baris = await prisma.positionTest.findMany({
    where: { positionId },
    orderBy: { sequence: 'asc' },
    select: {
      testCode: true,
      sequence: true,
      test: { select: { name: true, isActive: true, durationSeconds: true } },
    },
  });

  return baris.map((b) => ({
    kode: b.testCode,
    urutan: b.sequence,
    nama: b.test.name,
    aktif: b.test.isActive,
    durasiDetik: b.test.durationSeconds,
  }));
}

/**
 * Tes psikotes yang boleh dipilih saat menyusun tes khusus satu kandidat
 * (12 November 2026): yang AKTIF, tanpa bank soal contoh (`KODE_CONTOH` —
 * tidak pernah boleh dikirim ke kandidat). Urut `URUTAN_TES_BAKU`.
 */
export async function tesBisaDikirim(): Promise<{ kode: string; nama: string }[]> {
  const defs = await prisma.testDefinition.findMany({
    where: { isActive: true, code: { notIn: KODE_CONTOH } },
    select: { code: true, name: true },
  });
  const urut = (k: string) => {
    const i = URUTAN_TES_BAKU.indexOf(k);
    return i === -1 ? URUTAN_TES_BAKU.length : i;
  };
  return defs.sort((a, b) => urut(a.code) - urut(b.code)).map((d) => ({ kode: d.code, nama: d.name }));
}

/** Daftar lowongan untuk kotak pilihan. Yang aktif didahulukan. */
export async function daftarPosisi(): Promise<PosisiRingkas[]> {
  return prisma.position.findMany({
    orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    select: { id: true, name: true, isActive: true },
  });
}

export class PosisiError extends Error {}

const USER_GABUNG = {
  id: true,
  nama: true,
  email: true,
  isActive: true,
  ikutInterview: true,
  terimaPrescreening: true,
  terimaPsikotes: true,
  terimaUjian: true,
} satisfies Prisma.PositionUserSelect;

/**
 * Bahan penggabungan — SATU pembaca untuk pratinjau dan pelaksanaan. Dipanggil
 * dengan `tx` di dalam transaksi penggabungan, supaya yang dilaksanakan adalah
 * keadaan saat itu, bukan keadaan saat pratinjau dibuka.
 */
async function bahanGabung(db: Prisma.TransactionClient, dariId: string, keId: string) {
  if (dariId === keId) throw new PosisiError('Lowongan asal dan tujuan sama.');
  const [dari, ke] = await Promise.all([
    db.position.findUnique({ where: { id: dariId }, select: { id: true, name: true } }),
    db.position.findUnique({ where: { id: keId }, select: { id: true, name: true } }),
  ]);
  if (!dari) throw new PosisiError('Lowongan yang akan digabung tidak ditemukan.');
  if (!ke) throw new PosisiError('Lowongan tujuan tidak ditemukan.');

  const [userAsal, userTujuan, templateAsal, templateTujuan, lamaran, sesi, prescreening] = await Promise.all([
    db.positionUser.findMany({ where: { positionId: dariId }, select: USER_GABUNG, orderBy: { createdAt: 'asc' } }),
    db.positionUser.findMany({ where: { positionId: keId }, select: USER_GABUNG }),
    db.templateKiriman.findMany({ where: { positionId: dariId }, select: { id: true, jenis: true, saluran: true, tahap: true, varian: true } }),
    db.templateKiriman.findMany({ where: { positionId: keId }, select: { id: true, jenis: true, saluran: true } }),
    db.application.count({ where: { positionId: dariId } }),
    db.testSession.count({ where: { positionId: dariId } }),
    db.screeningSubmission.count({ where: { positionId: dariId } }),
  ]);

  const langkahUser = rencanaGabungUser(userAsal, userTujuan);
  const idTerlibat = langkahUser.flatMap((l) => (l.jenis === 'GABUNG' ? [l.asal.id, l.tujuan.id] : []));
  const tautan =
    idTerlibat.length === 0
      ? []
      : await db.resultLink.findMany({
          where: { positionUserId: { in: idTerlibat } },
          select: {
            positionUserId: true,
            testSessionId: true,
            testSession: {
              select: {
                candidate: { select: { fullName: true } },
                applications: { select: { applicantName: true }, take: 1 },
              },
            },
          },
        });
  const bentrok = bentrokTautan(
    langkahUser,
    tautan.map((t) => ({
      positionUserId: t.positionUserId,
      testSessionId: t.testSessionId,
      kandidat: t.testSession.candidate?.fullName ?? t.testSession.applications[0]?.applicantName ?? 'Kandidat',
    })),
  );
  const tautanIkut = await db.resultLink.count({ where: { positionUser: { positionId: dariId } } });

  return {
    dari,
    ke,
    lamaran,
    sesi,
    prescreening,
    langkahUser,
    langkahTemplate: rencanaTemplate(templateAsal, templateTujuan),
    templateAsal,
    tautanIkut,
    bentrok,
  };
}

/** Ringkasan yang dibaca layar sebelum tombol Gabungkan ditekan. */
function ringkasGabung(b: Awaited<ReturnType<typeof bahanGabung>>) {
  return {
    dari: b.dari.name,
    ke: b.ke.name,
    lamaran: b.lamaran,
    sesi: b.sesi,
    prescreening: b.prescreening,
    userPindah: b.langkahUser.filter((l) => l.jenis === 'PINDAH').map((l) => `${l.asal.nama} <${l.asal.email}>`),
    userDigabung: b.langkahUser.filter((l) => l.jenis === 'GABUNG').map((l) => `${l.asal.nama} <${l.asal.email}>`),
    tautanHasil: b.tautanIkut,
    templatePindah: b.langkahTemplate.filter((l) => l.jenis === 'PINDAH').length,
    templateDibuang: b.langkahTemplate.filter((l) => l.jenis === 'BUANG').length,
    halangan: b.bentrok.length > 0 ? pesanBentrok(b.bentrok) : null,
  };
}

export type RingkasGabung = ReturnType<typeof ringkasGabung>;

/** Pratinjau penggabungan — BACA SAJA. */
export async function pratinjauGabungPosisi(dariId: string, keId: string): Promise<RingkasGabung> {
  return ringkasGabung(await bahanGabung(prisma, dariId, keId));
}

/**
 * Menggabungkan dua lowongan yang ternyata satu.
 *
 * Ini yang membereskan sisa-sisa masa sebelum daftar lowongan ada: "Staff IT"
 * dan "IT Support" yang sebenarnya sama, atau salah ketik yang terlanjur
 * tersimpan sebagai lowongan tersendiri.
 *
 * Semua yang menunjuk lowongan asal dipindahkan lebih dulu, baru barisnya
 * dihapus — kalau urutannya dibalik, `SetNull`/`Cascade` memutus atau
 * menghapusnya tanpa ada yang menyadari. Sejak 22 Oktober 2026 (temuan audit
 * 1) itu termasuk user peminta beserta tautan hasilnya, baris prescreening,
 * dan template per lowongan; aturannya di `gabung-lowongan.ts`.
 */
export async function gabungPosisi(
  dariId: string,
  keId: string,
  /** Transaksi pemanggil — riwayat tahap aksi lowongan (M2a). */
  db?: Prisma.TransactionClient,
) {
  // Di transaksi pemanggil, batas waktunya milik pemanggil (`TRANSAKSI_RIWAYAT_LOWONGAN`).
  const jalan = <T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
    opsi: { maxWait: number; timeout: number },
  ) => (db ? fn(db) : prisma.$transaction(fn, opsi));
  try {
    return await jalan(async (tx) => {
      const b = await bahanGabung(tx, dariId, keId);
      if (b.bentrok.length > 0) throw new PosisiError(pesanBentrok(b.bentrok));

      for (const l of b.langkahUser) {
        if (l.jenis === 'PINDAH') {
          // id tetap — tautan hasilnya ikut tanpa disentuh.
          await tx.positionUser.update({ where: { id: l.asal.id }, data: { positionId: keId } });
        } else {
          await tx.resultLink.updateMany({ where: { positionUserId: l.asal.id }, data: { positionUserId: l.tujuan.id } });
          await tx.positionUser.update({ where: { id: l.tujuan.id }, data: l.bendera });
          await tx.positionUser.delete({ where: { id: l.asal.id } });
        }
      }

      for (const l of b.langkahTemplate) {
        if (l.jenis === 'BUANG') {
          await tx.templateKiriman.delete({ where: { id: l.asal.id } });
        } else {
          const t = b.templateAsal.find((x) => x.id === l.asal.id)!;
          await tx.templateKiriman.update({
            where: { id: t.id },
            data: { positionId: keId, sasaran: kunciSasaran({ jenis: t.jenis as JenisKiriman, saluran: t.saluran, tahap: t.tahap, positionId: keId, varian: t.varian }) },
          });
        }
      }

      const lamaran = await tx.application.updateMany({ where: { positionId: dariId }, data: { positionId: keId } });
      const sesi = await tx.testSession.updateMany({ where: { positionId: dariId }, data: { positionId: keId } });
      const prescreening = await tx.screeningSubmission.updateMany({
        where: { positionId: dariId },
        data: { positionId: keId },
      });
      await tx.position.delete({ where: { id: dariId } });

      return {
        ...ringkasGabung(b),
        lamaran: lamaran.count,
        sesi: sesi.count,
        prescreening: prescreening.count,
      };
    }, { maxWait: 10_000, timeout: 30_000 }); // bawaan 5 detik terlalu sempit: satu perintah per user & template
  } catch (error) {
    if (error instanceof PosisiError) throw error;
    // Galat database di tengah transaksi — semuanya dibatalkan. Disebut dengan
    // kalimat, bukan galat mentah Prisma.
    console.error('[posisi] gabung gagal:', error);
    throw new PosisiError(
      'Penggabungan dibatalkan seluruhnya — tidak ada yang berubah. Kemungkinan lowongan ini baru saja diubah orang lain; muat ulang halaman lalu coba lagi.',
    );
  }
}
