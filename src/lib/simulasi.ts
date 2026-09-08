import { prisma } from './prisma';
import { createTestSession } from './sessions';
import { KODE_CONTOH } from './simulasi-soal';

/**
 * Simulasi psikotes untuk HRD (7 September 2026).
 *
 * ## Kenapa sesi SUNGGUHAN, bukan halaman tiruan
 *
 * Gunanya HRD merasakan sendiri apa yang dialami kandidat: timer yang berjalan
 * sejak tombol Mulai, aba-aba "pindah" tiap 15 detik di Kraepelin, video dan
 * batas per bagian di CFIT, sampai tidak adanya tombol kirim. Halaman tiruan
 * pasti menyimpang dari yang asli suatu hari — dan yang menemukan selisihnya
 * HRD yang terlanjur menerangkan tesnya keliru kepada kandidat.
 *
 * Karena itu simulasi memakai **jalur kandidat yang sama persis**: sesi
 * sungguhan, attempt sungguhan, layar `/t/[token]` yang sama. Tidak ada satu
 * baris pun kode pengerjaan kandidat yang diubah demi fitur ini — dan itu
 * disengaja: berkas-berkas itu yang paling mahal kalau rusak, karena
 * kerusakannya baru terlihat dari kandidat yang sedang dinilai.
 *
 * ## Ongkosnya, dan bagaimana ditanggung
 *
 * Barisnya benar-benar ada di `test_sessions`. Yang membedakannya kolom
 * `simulasi`, dan **setiap tempat yang membaca sesi sebagai calon karyawan
 * wajib menyaringnya** — daftar kandidat, dan angka mana pun yang dibaca
 * sebagai jumlah pelamar. Simulasi yang ikut terhitung membuat angka rekrutmen
 * salah tanpa satu pun error.
 *
 * Halaman simulasi menyediakan tombol hapus supaya tidak menumpuk. Menghapus
 * simulasi aman — tidak ada lamaran, hasil, atau surat yang menunjuk ke sana.
 */

/** Berapa lama tautan simulasi berlaku. Pendek: ia tidak dikirim ke siapa pun. */
const BERLAKU_HARI = 7;

export class SimulasiError extends Error {}

/**
 * Membuat satu sesi latihan, lalu mengembalikan alamat yang tinggal dibuka.
 *
 * `invitedEmail` diisi alamat HRD-nya sendiri — bukan supaya ada surat yang
 * dikirim (tidak ada satu pun surat yang berangkat dari sini), melainkan supaya
 * baris ini bisa dikenali sebagai milik siapa saat dibaca berbulan-bulan
 * kemudian.
 */
export async function mulaiSimulasi(args: {
  testCodes: string[];
  olehId: string;
  email: string | null;
}) {
  if (args.testCodes.length === 0) {
    throw new SimulasiError('Pilih dulu test yang ingin dicoba.');
  }

  /**
   * Yang boleh dicoba: test yang AKTIF, ditambah bank soal CONTOH.
   *
   * Bank soal contoh (`KODE_CONTOH`) sengaja selamanya tidak aktif — ia tidak
   * punya kunci jawaban, jadi kandidat yang menerimanya dihitung salah pada
   * setiap soal. Di simulasi justru ia yang benar: tidak ada yang dinilai, dan
   * layar ini dipakai merekam video instruksi, jadi soal aslinya tidak boleh
   * ikut terekam.
   */
  const ada = await prisma.testDefinition.findMany({
    where: {
      code: { in: args.testCodes },
      OR: [{ isActive: true }, { code: { in: KODE_CONTOH } }],
    },
    select: { code: true },
  });
  const hilang = args.testCodes.filter((c) => !ada.some((a) => a.code === c));
  if (hilang.length > 0) {
    throw new SimulasiError(
      `Test berikut tidak aktif, jadi tidak bisa dicoba: ${hilang.join(', ')}. ` +
        'Nyalakan dulu di halaman Test & norma.',
    );
  }

  const { session, link } = await createTestSession({
    testCodes: args.testCodes,
    invitedEmail: args.email ?? undefined,
    validForDays: BERLAKU_HARI,
    createdById: args.olehId,
    simulasi: true,
  });

  return { sessionId: session.id, link };
}

/** Simulasi milik satu orang, terbaru dulu. */
export async function daftarSimulasi(olehId: string) {
  const baris = await prisma.testSession.findMany({
    where: { simulasi: true, createdById: olehId },
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: {
      id: true,
      tokenId: true,
      status: true,
      expiresAt: true,
      createdAt: true,
      candidate: { select: { fullName: true } },
      attempts: {
        orderBy: { sequence: 'asc' },
        select: { status: true, testDefinition: { select: { code: true, name: true } } },
      },
    },
  });

  return baris.map((s) => ({
    id: s.id,
    tokenId: s.tokenId,
    status: s.status,
    expiresAt: s.expiresAt.toISOString(),
    createdAt: s.createdAt.toISOString(),
    nama: s.candidate?.fullName ?? null,
    tes: s.attempts.map((a) => ({
      kode: a.testDefinition.code,
      nama: a.testDefinition.name,
      status: a.status,
    })),
  }));
}

/**
 * Menghapus satu simulasi beserta seluruh jejaknya.
 *
 * Dijaga DUA syarat, dan keduanya perlu: barisnya harus bertanda `simulasi`,
 * **dan** harus dibuat oleh orang yang menghapusnya. Tanpa syarat pertama, satu
 * id yang salah ketik bisa menghapus sesi kandidat sungguhan beserta hasil
 * tesnya — dan itu tidak bisa dibatalkan. Syarat kedua menjaga supaya latihan
 * orang lain tidak hilang di tengah ia mengerjakannya.
 *
 * Attempt, jawaban, dan hasilnya ikut terhapus lewat `onDelete: Cascade`.
 */
export async function hapusSimulasi(args: { sessionId: string; olehId: string }) {
  const sesi = await prisma.testSession.findUnique({
    where: { id: args.sessionId },
    select: { id: true, simulasi: true, createdById: true },
  });
  if (!sesi) throw new SimulasiError('Simulasinya tidak ditemukan.');

  if (!sesi.simulasi) {
    throw new SimulasiError(
      'Sesi ini bukan simulasi, jadi tidak bisa dihapus dari sini. Sesi kandidat sungguhan ' +
        'dibatalkan lewat halaman sesinya, bukan dihapus.',
    );
  }
  if (sesi.createdById !== args.olehId) {
    throw new SimulasiError('Simulasi ini dibuat orang lain — biarkan dia yang menghapusnya.');
  }

  await prisma.testSession.delete({ where: { id: args.sessionId } });
}
