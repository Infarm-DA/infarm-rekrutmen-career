import { NextResponse } from 'next/server';
import { galatKlien, PESAN_SESI_HABIS, PESAN_GALAT_SERVER, PESAN_GAGAL_MENYIMPAN, pesanIsian } from '@/lib/galat-klien';
import { Prisma, UserRole } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { cekApiAdmin, getApiHrdUser } from '@/lib/guards';
import { periksaUbahPaket, samaUrutan } from '@/lib/kunci-paket';
import { jumlahPenerimaLink, paketTersimpan } from '@/lib/kunci-paket-db';
import { catatPengaturan } from '@/lib/catatan-pengaturan';
import {
  PosisiError,
  gabungPosisi,
  pratinjauGabungPosisi,
  simpanPaketLowongan,
  slugPosisi,
} from '@/lib/posisi';
import { BATAS_ANGGARAN, namaLowongan, periksaRentang, rapikanJabatan } from '@/lib/lowongan';
import { bacaTautanSow } from '@/lib/sow';
import { simpanPaketScreening } from '@/lib/screening-paket';
import { denganRiwayatLowongan } from '@/lib/riwayat-tahap';
import { ScreeningError } from '@/lib/screening-store';
import { KirimanError } from '@/lib/kiriman';
import { aturUserPeminta, nonaktifkanUserPeminta } from '@/lib/hasil-link';
import { satukanTerima } from '@/lib/hasil-user';

export const dynamic = 'force-dynamic';

/**
 * Tanggal tanpa jam, bentuk `YYYY-MM-DD`.
 *
 * Sengaja tidak menerima waktu penuh dari browser. Kolomnya DATE, dan jam yang
 * ikut terkirim akan digeser zona waktu server — lowongan yang ditutup tanggal
 * 20 bisa tersimpan sebagai tanggal 19 tanpa ada yang menyadari.
 */
const tanggal = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal harus berbentuk YYYY-MM-DD.')
  .nullable();

/** Teks kosong dari kotak isian dianggap "tidak diisi", bukan string kosong. */
function atauNull(nilai: string | null): string | null {
  const bersih = (nilai ?? '').trim().replace(/\s+/g, ' ');
  return bersih === '' ? null : bersih;
}

/**
 * Kolom lowongan yang boleh dikembalikan ke browser.
 *
 * SEMPIT dengan sengaja (Tahap H2): `update`/`findUnique` tanpa `select`
 * membawa seluruh kolom, termasuk anggaran gaji — dan respons route ini
 * dibaca layar mana pun yang memanggilnya. Anggaran hanya boleh dibaca dari
 * kueri yang memang menampilkannya ke HRD.
 */
const RINGKAS = { id: true, name: true, isActive: true } satisfies Prisma.PositionSelect;

/** Angka anggaran: rupiah bulat, muat di kolom INTEGER. */
const anggaran = z.number().int().min(0).max(BATAS_ANGGARAN).nullish();

/** Pengaturan per user peminta (Tahap H2). Tidak disebut = jangan disentuh. */
const aturUser = {
  ikutInterview: z.boolean().optional(),
  terimaPrescreening: z.boolean().optional(),
  terimaPsikotes: z.boolean().optional(),
  terimaUjian: z.boolean().optional(),
};

/**
 * `RENAME` DIBUANG 31 Agustus 2026.
 *
 * Nama lowongan sekarang dihitung dari jenjang + posisi, jadi mengganti namanya
 * sendiri bukan cuma tidak konsisten — ia **tidak berfungsi**: penyimpanan
 * `RINCI` berikutnya menghitung ulang namanya dan menimpa apa pun yang diketik
 * di sini, tanpa ada layar yang menyebutkan kenapa. Yang mengganti nama sekarang
 * mengganti jenjang atau posisinya.
 */
const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('AKTIF'), aktif: z.boolean() }),
  /**
   * Menggabungkan lowongan yang ternyata satu. Yang di URL adalah lowongan yang
   * DIHAPUS; isinya pindah ke `keId`.
   *
   * Khusus admin. Menggabungkan tidak bisa dibatalkan — begitu dua lowongan
   * menyatu, tidak ada catatan yang bisa memisahkannya lagi. Membuat dan
   * menutup lowongan boleh siapa saja karena keduanya bisa diperbaiki.
   */
  z.object({ action: z.literal('GABUNG'), keId: z.string().min(1).max(100) }),
  /** Baca saja: apa yang akan ikut pindah kalau digabung ke `keId` (temuan audit 1). */
  z.object({ action: z.literal('PRATINJAU_GABUNG'), keId: z.string().min(1).max(100) }),
  /**
   * Rincian lowongan: jenjang jabatan, nama posisi, masa buka, jumlah yang
   * dicari. Semuanya boleh dikosongkan — mengosongkan adalah tindakan yang sah,
   * jadi field-nya `.nullable()` dan bukan `.optional()`. Kalau opsional,
   * "hapus tanggal tutup" tidak bisa dibedakan dari "jangan sentuh tanggalnya".
   */
  z.object({
    action: z.literal('RINCI'),
    jabatan: z.string().max(80).nullable(),
    posisi: z.string().max(120).nullable(),
    openAt: tanggal,
    closeAt: tanggal,
    kuota: z.number().int().min(1).max(999).nullable(),
    /**
     * Tautan SoW Google Docs (20 Oktober 2026). `nullish`, BUKAN nullable
     * seperti kolom lain di sini, dan bedanya disengaja: formulir "Buka
     * lowongan baru" juga memanggil RINCI dan tidak menyebut SoW sama sekali.
     * Tidak disebut = jangan disentuh; null atau kosong = lepaskan SoW-nya.
     * Isinya dibaca ulang `bacaTautanSow()` — bukan dipercaya.
     */
    sowUrl: z.string().max(2000).nullish(),
    /**
     * Departemen & anggaran gaji (Tahap H2). `nullish` dengan alasan yang sama
     * dengan `sowUrl`: tidak disebut = jangan disentuh.
     */
    departemenId: z.string().min(1).max(60).nullish(),
    anggaranMin: anggaran,
    anggaranMax: anggaran,
  }),
  /** Paket tes. Daftar kode, URUT sesuai urutan pengerjaan. */
  z.object({
    action: z.literal('PAKET'),
    testCodes: z.array(z.string().min(1)).max(20),
    /** Jalan darurat admin saat paket terkunci (9i C5): alasan wajib, berlaku untuk simpanan ini saja. */
    darurat: z.object({ alasan: z.string().max(2000) }).optional(),
  }),
  /**
   * Naskah perjanjian & paket form screening.
   *
   * Keduanya sekaligus, bukan dua tindakan terpisah: yang dikirim kandidat
   * adalah satu tautan berisi naskah beserta formnya, dan menyimpannya
   * setengah-setengah membuat keadaan yang tidak pernah dimaksudkan siapa
   * pun — naskah baru dengan paket form yang lama.
   *
   * `naskahId` nullable, bukan optional: mengosongkan naskah adalah tindakan
   * yang sah, dan kalau opsional, "lepaskan naskahnya" tidak bisa dibedakan
   * dari "jangan sentuh naskahnya".
   */
  z.object({
    action: z.literal('SCREENING'),
    naskahId: z.string().min(1).max(60).nullable(),
    formIds: z.array(z.string().min(1).max(60)).max(10),
    // Ujian tulis disimpan lewat tindakan yang SAMA, bukan tindakan keempat:
    // ketiganya bagian dari satu tautan yang sama, dan menyimpannya
    // setengah-setengah membuat keadaan yang tidak pernah dimaksudkan siapa pun.
    //
    // Optional, bukan wajib: pemanggil lama yang belum menyebutkannya tidak
    // boleh diam-diam MENGOSONGKAN ujian lowongan itu. Yang mengosongkan
    // adalah daftar kosong yang dikirim dengan sengaja.
    ujianIds: z.array(z.string().min(1).max(60)).max(10).optional(),
    // Prescreening (20 Oktober 2026) — aturan yang sama dengan ujian: tidak
    // disebut berarti jangan disentuh, bukan kosongkan.
    prescreeningIds: z.array(z.string().min(1).max(60)).max(10).optional(),
    /** Jalan darurat admin saat paket terkunci (9i C5): alasan wajib, berlaku untuk simpanan ini saja. */
    darurat: z.object({ alasan: z.string().max(2000) }).optional(),
    // Prescreening lewat WhatsApp (20 Oktober 2026, siang). Tidak disebut =
    // jangan sentuh. Templatenya TIDAK disimpan di sini — ia ditulis di halaman
    // Template pesan (aksi `TEMPLATE` route kiriman), satu jalan tulis saja.
    modePrescreening: z.enum(['WHATSAPP', 'APLIKASI']).optional(),
  }),

  /**
   * Daftar user departemen pengguna pada lowongan ini.
   *
   * Merekalah yang menerima hasil tes kandidat lewat tautan tanpa login.
   * Melekat pada LOWONGAN, bukan pada kandidat: yang menentukan siapa user-nya
   * adalah posisi yang dilamar, dan dengan begitu HRD memilih dari daftar
   * alih-alih mengetik alamat setiap kali. Alamat yang diketik berulang kali
   * adalah alamat yang cepat atau lambat salah ketik — lalu hasil psikometri
   * seseorang berangkat ke orang yang tidak dikenal.
   */
  z.object({
    action: z.literal('USER_TAMBAH'),
    nama: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(200),
    peran: z.string().trim().max(120).optional(),
    ...aturUser,
  }),
  z.object({
    action: z.literal('USER_AKTIF'),
    userId: z.string().min(1).max(60),
    aktif: z.boolean(),
  }),
  /**
   * "Ikut interview" & "Terima hasil" per user (Tahap H2). Disimpan per centang,
   * langsung, bukan menunggu tombol Simpan halaman: pengaturan ini milik
   * orangnya, bukan draf pemetaan lowongan.
   */
  z.object({
    action: z.literal('USER_ATUR'),
    userId: z.string().min(1).max(60),
    ...aturUser,
  }),
]);

/** `updated_at` yang dibaca halaman Rincian saat dibuka — penjaga dua HRD. */
const penjagaDuaHrd = z.object({ diubahPada: z.string().datetime().optional() });

/**
 * Paket tes & paket screening tersimpan di tabel anak, jadi `updated_at`
 * lowongannya tidak ikut maju dengan sendirinya. Dimajukan tangan supaya
 * penjaga dua HRD juga menangkap dua orang yang sama-sama mengubah paket.
 */
async function sentuhLowongan(id: string) {
  await prisma.position.update({ where: { id }, data: { updatedAt: new Date() }, select: { id: true } });
}

/**
 * Klaim ATOMIK penjaga dua HRD (22 Oktober 2026, temuan audit 6 / P17).
 *
 * Membandingkan `updated_at` lalu menulis dalam SATU perintah: dua simpanan yang
 * datang berbarengan dengan `diubahPada` yang sama tidak mungkin sama-sama lolos —
 * yang kedua menemukan `updated_at` sudah maju dan mendapat 0 baris. Pemeriksaan
 * baca-lalu-banding sebelumnya meloloskan keduanya.
 */
/** Jalan darurat admin membuka kunci paket — siapa, kapan, sebelum → sesudah, alasan (9i C5). */
async function catatKunciDibuka(
  tx: Prisma.TransactionClient,
  positionId: string,
  olehId: string,
  d: { sebelum: string[]; sesudah: string[]; bagian: 'PSIKOTES' | 'TES_TEKNIS'; alasan: string },
) {
  await catatPengaturan(tx, {
    jenis: 'BUKA_KUNCI_PAKET',
    sasaran: `lowongan:${positionId}`,
    sebelum: { bagian: d.bagian, isi: d.sebelum },
    sesudah: { bagian: d.bagian, isi: d.sesudah, alasan: d.alasan },
    olehId,
  });
}

async function klaimLowongan(id: string, diubahPada: Date): Promise<boolean> {
  const { count } = await prisma.position.updateMany({
    where: { id, updatedAt: diubahPada },
    data: { updatedAt: new Date() },
  });
  return count === 1;
}

/** `updated_at` terkini, dikirim balik supaya langkah simpan berikutnya memakainya. */
async function diubahPadaKini(id: string): Promise<string | null> {
  const p = await prisma.position.findUnique({ where: { id }, select: { updatedAt: true } });
  return p ? p.updatedAt.toISOString() : null;
}

async function tolakDiubahOrangLain(id: string) {
  const p = await prisma.position.findUnique({ where: { id }, select: { updatedAt: true } });
  const pukul = (p?.updatedAt ?? new Date()).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  });
  return NextResponse.json(
    {
      message:
        `Lowongan ini sudah diubah orang lain pukul ${pukul} WIB, sesudah halaman ini dibuka. ` +
        'Muat ulang halamannya dulu supaya perubahan itu tidak tertimpa.',
    },
    { status: 409 },
  );
}

/** Membuang bidang yang tidak disebut, supaya `update` tidak menyentuhnya. */
function bidangAturUser(b: {
  ikutInterview?: boolean;
  terimaPrescreening?: boolean;
  terimaPsikotes?: boolean;
  terimaUjian?: boolean;
}) {
  // Izin gabungan "Hasil tes" (9i butir 8): psikotes & tes teknis selalu ditulis sama.
  return satukanTerima({
    ...(b.ikutInterview !== undefined ? { ikutInterview: b.ikutInterview } : {}),
    ...(b.terimaPrescreening !== undefined ? { terimaPrescreening: b.terimaPrescreening } : {}),
    ...(b.terimaPsikotes !== undefined ? { terimaPsikotes: b.terimaPsikotes } : {}),
    ...(b.terimaUjian !== undefined ? { terimaUjian: b.terimaUjian } : {}),
  });
}

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const mentah: unknown = await req.json().catch(() => null);
  const parsed = schema.safeParse(mentah);
  if (!parsed.success) return NextResponse.json({ message: pesanIsian(parsed.error, PESAN_GAGAL_MENYIMPAN, z.defaultErrorMap) }, { status: 400 });
  const body = parsed.data;
  // Dibaca terpisah dari skema tindakan: `discriminatedUnion` membuang kunci
  // yang tidak ia kenal, dan bidang ini berlaku untuk tiga tindakan sekaligus.
  const diubahPada = penjagaDuaHrd.safeParse(mentah);

  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });
  // Gabungkan khusus admin. Dicek sesudah login supaya admin yang sesinya habis
  // tidak membaca "hanya admin" (dulu keduanya berbunyi "Tidak diizinkan.").
  if ((body.action === 'GABUNG' || body.action === 'PRATINJAU_GABUNG') && user.role !== UserRole.ADMIN) {
    return NextResponse.json({ message: 'Hanya admin yang bisa menggabungkan lowongan.' }, { status: 403 });
  }

  const posisi = await prisma.position.findUnique({
    where: { id: params.id },
    select: { id: true, name: true, anggaranMin: true, anggaranMax: true, updatedAt: true },
  });
  if (!posisi) return NextResponse.json({ message: 'Lowongan tidak ditemukan.' }, { status: 404 });

  /**
   * Penjaga DUA HRD (keputusan HRD 21 Oktober 2026, rekomendasi 9b): halaman
   * Rincian mengirim `updated_at` yang dibacanya saat dibuka. Kalau sejak itu
   * lowongannya sudah disimpan orang lain, simpanan ini ditolak SEBELUM apa pun
   * ditulis — kalau tidak, paket tes yang barusan dipilih HRD lain tertimpa
   * diam-diam, dan kandidat berikutnya menerima tes yang tidak dipilih siapa pun.
   *
   * Sejak 22 Oktober 2026 (temuan audit 6) `diubahPada` WAJIB untuk ketiga
   * tindakan ini — tanpa itu penjaganya diam-diam tidak berlaku — dan yang
   * benar-benar menjaga adalah `klaimLowongan()` tepat sebelum menulis.
   * Pembandingan di bawah cuma menolak lebih awal, sebelum isian diperiksa.
   */
  const SUNTING_PEMETAAN = body.action === 'RINCI' || body.action === 'PAKET' || body.action === 'SCREENING';
  let jagaPada = posisi.updatedAt;
  let diklaim = false;
  if (SUNTING_PEMETAAN) {
    if (!diubahPada.success || !diubahPada.data.diubahPada) {
      return NextResponse.json(
        { message: 'Halaman ini belum memuat keadaan lowongan terbaru. Muat ulang halamannya, lalu simpan lagi.' },
        { status: 400 },
      );
    }
    jagaPada = new Date(diubahPada.data.diubahPada);
    if (jagaPada.getTime() !== posisi.updatedAt.getTime()) return tolakDiubahOrangLain(posisi.id);
  }

  /**
   * KUNCI PAKET (9i keputusan C, 31 Oktober 2026): paket psikotes & tes teknis
   * terkunci begitu link pertama lowongan ini dibuat. Diperiksa SEBELUM klaim,
   * jadi penolakan tidak menulis apa pun. Jalan darurat admin dicatat di
   * transaksi penyimpanannya (`BUKA_KUNCI_PAKET`).
   */
  let kunciDibuka: { sebelum: string[]; sesudah: string[]; bagian: 'PSIKOTES' | 'TES_TEKNIS'; alasan: string } | null = null;
  if (body.action === 'PAKET' || (body.action === 'SCREENING' && body.ujianIds !== undefined)) {
    const tersimpan = await paketTersimpan(posisi.id);
    const sebelum = body.action === 'PAKET' ? tersimpan.tes : tersimpan.ujian;
    const sesudah = body.action === 'PAKET' ? body.testCodes : (body.ujianIds ?? []);
    const berubah = !samaUrutan(sebelum, sesudah);
    const jumlahPenerima = berubah ? await jumlahPenerimaLink(posisi.id) : 0;
    const salah = periksaUbahPaket({
      jumlahPenerima,
      berubah,
      darurat: body.darurat ? { admin: user.role === 'ADMIN', alasan: body.darurat.alasan } : null,
    });
    if (salah) return NextResponse.json({ message: salah, jumlahPenerima }, { status: 409 });
    if (berubah && jumlahPenerima > 0 && body.darurat) {
      kunciDibuka = { sebelum, sesudah, bagian: body.action === 'PAKET' ? 'PSIKOTES' : 'TES_TEKNIS', alasan: body.darurat.alasan.trim() };
    }
  }

  try {
    switch (body.action) {
      case 'AKTIF': {
        const out = await prisma.position.update({
          where: { id: posisi.id },
          data: { isActive: body.aktif },
          select: RINGKAS,
        });
        return NextResponse.json({ ok: true, posisi: out });
      }

      case 'GABUNG': {
        // Riwayat tahap (M2a): kandidat lowongan asal bisa berpindah tab karena
        // paket lowongan tujuan berbeda — `pemetaan_berubah`, satu transaksi.
        const hasil = await denganRiwayatLowongan([posisi.id, body.keId], user.id, (tx) =>
          gabungPosisi(posisi.id, body.keId, tx),
        );
        return NextResponse.json({ ok: true, ...hasil });
      }

      case 'PRATINJAU_GABUNG':
        return NextResponse.json({ ok: true, ...(await pratinjauGabungPosisi(posisi.id, body.keId)) });

      case 'RINCI': {
        // Tanggal disusun pada tengah malam UTC — bentuk yang sama dengan yang
        // dikembalikan kolom DATE, jadi apa yang diketik HRD hari ini akan
        // terbaca sebagai tanggal yang sama saat dibaca lagi besok.
        const openAt = body.openAt ? new Date(`${body.openAt}T00:00:00.000Z`) : null;
        const closeAt = body.closeAt ? new Date(`${body.closeAt}T00:00:00.000Z`) : null;

        const keliru = periksaRentang(openAt, closeAt);
        if (keliru) {
          return NextResponse.json(
            {
              message:
                `${keliru} Lowongan seperti itu tidak akan pernah menerima satu lamaran pun, ` +
                'dan tidak ada layar yang memberitahukannya.',
            },
            { status: 400 },
          );
        }

        const jabatan = rapikanJabatan(body.jabatan);
        const posisiBaru = atauNull(body.posisi);

        // Diperiksa SEBELUM apa pun ditulis — tautan yang ditolak tidak boleh
        // meninggalkan rincian lain yang sudah tersimpan setengah.
        let sowUrl: string | null | undefined;
        if (body.sowUrl !== undefined) {
          const sow = bacaTautanSow(body.sowUrl);
          if (!sow.ok) return NextResponse.json({ message: sow.alasan }, { status: 400 });
          sowUrl = sow.nilai;
        }

        // Anggaran: yang tidak disebut tetap nilai lamanya, jadi urutannya
        // dibandingkan terhadap nilai AKHIR — bukan hanya terhadap yang dikirim.
        const minAkhir = body.anggaranMin === undefined ? posisi.anggaranMin : body.anggaranMin;
        const maxAkhir = body.anggaranMax === undefined ? posisi.anggaranMax : body.anggaranMax;
        if (minAkhir !== null && maxAkhir !== null && minAkhir > maxAkhir) {
          return NextResponse.json(
            { message: 'Anggaran minimum lebih besar dari maksimum.' },
            { status: 400 },
          );
        }

        if (body.departemenId) {
          const dep = await prisma.departemen.findUnique({
            where: { id: body.departemenId },
            select: { id: true },
          });
          if (!dep) return NextResponse.json({ message: 'Departemen itu tidak ada.' }, { status: 400 });
        }

        /**
         * Nama IKUT BERUBAH kalau jenjang atau posisinya disunting.
         *
         * Sejak 31 Agustus 2026 nama lowongan dihitung dari kedua bagian itu,
         * bukan diketik. Kalau di sini tidak ikut diperbarui, nama dan pecahannya
         * berselisih persis seperti sebelum kotaknya dibuang — dan yang membaca
         * daftar tidak punya cara tahu mana yang berlaku.
         *
         * Nama juga kunci pencocokan subjek email, jadi slug-nya ikut. Akibatnya
         * nyata dan disebutkan di layar sebelum tombolnya ditekan: email baru
         * yang subjeknya masih menulis nama lama berhenti cocok. Yang sudah
         * terhubung tidak terpengaruh — hubungannya lewat id, bukan nama.
         *
         * `null` kalau salah satu bagiannya dikosongkan: nama lama dipertahankan.
         * Nama separuh ("Staff" saja) lebih buruk daripada nama lama yang utuh —
         * ia terbaca seperti nama sungguhan lalu ikut jadi kunci pencocokan.
         */
        const namaBaru = namaLowongan(jabatan, posisiBaru);
        let gantiNama: { name: string; slug: string } | null = null;
        if (namaBaru && namaBaru !== posisi.name) {
          const slugBaru = slugPosisi(namaBaru);
          const bentrok = await prisma.position.findUnique({
            where: { slug: slugBaru },
            select: { id: true, name: true },
          });
          // Nama hasil hitungan yang bertabrakan dengan lowongan lain BUKAN
          // penggantian nama — itu dua lowongan yang ternyata sama, dan
          // menyatukannya menghapus satu baris. Terlalu besar untuk terjadi
          // sebagai efek samping mengisi kotak jenjang.
          if (bentrok && bentrok.id !== posisi.id) {
            return NextResponse.json(
              {
                message:
                  `Jenjang & posisi itu menghasilkan nama “${namaBaru}”, yang bentrok dengan ` +
                  `lowongan “${bentrok.name}”. Kalau keduanya memang lowongan yang sama, pakai ` +
                  '"Gabungkan", bukan mengubah rinciannya.',
              },
              { status: 409 },
            );
          }
          gantiNama = { name: namaBaru, slug: slugBaru };
        }

        // Pembandingan dan penulisan SATU perintah — lihat `klaimLowongan()`.
        const { count } = await prisma.position.updateMany({
          where: { id: posisi.id, updatedAt: jagaPada },
          data: {
            jabatan,
            posisi: posisiBaru,
            openAt,
            closeAt,
            kuota: body.kuota,
            ...(sowUrl !== undefined ? { sowUrl } : {}),
            ...(body.departemenId !== undefined ? { departemenId: body.departemenId } : {}),
            ...(body.anggaranMin !== undefined ? { anggaranMin: body.anggaranMin } : {}),
            ...(body.anggaranMax !== undefined ? { anggaranMax: body.anggaranMax } : {}),
            ...(gantiNama ?? {}),
          },
        });
        if (count === 0) return tolakDiubahOrangLain(posisi.id);
        const out = await prisma.position.findUniqueOrThrow({ where: { id: posisi.id }, select: RINGKAS });
        return NextResponse.json({
          ok: true,
          posisi: out,
          diubahPada: await diubahPadaKini(posisi.id),
          // Layar menyebutkan penggantian namanya apa adanya. Nama yang berubah
          // sendiri tanpa dikabarkan terbaca seperti data yang rusak.
          namaLama: gantiNama ? posisi.name : null,
        });
      }

      case 'PAKET': {
        if (!(await klaimLowongan(posisi.id, jagaPada))) return tolakDiubahOrangLain(posisi.id);
        diklaim = true;
        // Riwayat tahap (M2a): kandidat tanpa jejak bisa berpindah tab karena
        // paket tesnya berubah — `pemetaan_berubah`, satu transaksi.
        const paket = await denganRiwayatLowongan([posisi.id], user.id, async (tx) => {
          const hasil = await simpanPaketLowongan(posisi.id, body.testCodes, tx);
          if (kunciDibuka) await catatKunciDibuka(tx, posisi.id, user.id, kunciDibuka);
          return hasil;
        });
        await sentuhLowongan(posisi.id);
        return NextResponse.json({ ok: true, jumlah: paket.length, diubahPada: await diubahPadaKini(posisi.id) });
      }

      case 'USER_TAMBAH': {
        const email = body.email.toLowerCase();
        /**
         * Alamat kembar ditolak dengan pesannya sendiri, bukan dibiarkan jadi
         * P2002 tanpa keterangan. Dua baris untuk satu orang berarti dua
         * tautan, dan salah satunya pasti ada yang lupa dibuka.
         */
        const sudahAda = await prisma.positionUser.findUnique({
          where: { positionId_email: { positionId: posisi.id, email } },
          select: { id: true, nama: true, isActive: true },
        });
        if (sudahAda) {
          if (!sudahAda.isActive) {
            /**
             * Yang pernah dinonaktifkan DIHIDUPKAN lagi, bukan ditolak — dan
             * barisnya yang lama dipakai, bukan baris kedua. Tautan hasil yang
             * sudah terbit menunjuk baris itu; membuat yang baru berarti
             * orangnya menerima tautan kedua untuk kandidat yang sama.
             */
            await prisma.positionUser.update({
              where: { id: sudahAda.id },
              data: { isActive: true, nama: body.nama, peran: body.peran || null, ...bidangAturUser(body) },
            });
            return NextResponse.json({ ok: true, dihidupkanLagi: true });
          }
          return NextResponse.json(
            { message: `${email} sudah ada di daftar user lowongan ini (${sudahAda.nama}).` },
            { status: 409 },
          );
        }

        const baru = await prisma.positionUser.create({
          data: {
            positionId: posisi.id,
            nama: body.nama,
            email,
            peran: body.peran || null,
            ...bidangAturUser(body),
            createdById: user.id,
          },
          select: { id: true, nama: true, email: true, peran: true },
        });
        return NextResponse.json({ ok: true, user: baru });
      }

      case 'USER_AKTIF': {
        /**
         * DINONAKTIFKAN, tidak dihapus. Tautan hasil yang sudah terbit
         * merujuknya (`onDelete: Restrict`), dan pertanyaan "waktu itu
         * dikirim ke siapa" datang berbulan-bulan kemudian.
         */
        const sasaran = await prisma.positionUser.findUnique({
          where: { id: body.userId },
          select: { id: true, positionId: true },
        });
        if (!sasaran || sasaran.positionId !== posisi.id) {
          return NextResponse.json(
            { message: 'User itu bukan bagian dari lowongan ini.' },
            { status: 404 },
          );
        }
        /**
         * Menonaktifkan MENCABUT seluruh tautan hasilnya dalam transaksi yang
         * sama (H7b, temuan P1). Mengaktifkan kembali sengaja hanya membalik
         * saklarnya — tautan lama tetap mati, dan yang dikirim sesudahnya
         * tautan baru.
         */
        if (!body.aktif) {
          const dicabut = await nonaktifkanUserPeminta(sasaran.id, user.id);
          return NextResponse.json({ ok: true, dicabut });
        }
        await prisma.positionUser.update({
          where: { id: sasaran.id },
          data: { isActive: true },
        });
        return NextResponse.json({ ok: true });
      }

      case 'USER_ATUR': {
        // Dijaga sama dengan USER_AKTIF: id user dari lowongan lain ditolak,
        // walau datang lewat route lowongan ini.
        const sasaran = await prisma.positionUser.findUnique({
          where: { id: body.userId },
          select: { id: true, positionId: true },
        });
        if (!sasaran || sasaran.positionId !== posisi.id) {
          return NextResponse.json(
            { message: 'User itu bukan bagian dari lowongan ini.' },
            { status: 404 },
          );
        }
        const data = bidangAturUser(body);
        if (Object.keys(data).length === 0) return NextResponse.json({ ok: true });
        // Mencabut izin bagian ikut menyempitkan tautan yang sudah terbit
        // (K1, 22 Oktober 2026) — satu transaksi di `aturUserPeminta()`.
        const hasil = await aturUserPeminta(sasaran.id, data, user.id);
        return NextResponse.json({ ok: true, ...hasil });
      }

      case 'SCREENING': {
        if (!(await klaimLowongan(posisi.id, jagaPada))) return tolakDiubahOrangLain(posisi.id);
        diklaim = true;
        // Riwayat tahap (M2a): mode & form prescreening, ujian — kandidat tanpa
        // jejak bisa berpindah tab. Satu transaksi dengan `pemetaan_berubah`.
        const hasil = await denganRiwayatLowongan([posisi.id], user.id, async (tx) => {
          if (body.modePrescreening) {
            await tx.position.update({
              where: { id: posisi.id },
              data: { modePrescreening: body.modePrescreening },
              select: { id: true },
            });
          }
          const tersimpan = await simpanPaketScreening(
            posisi.id,
            {
              naskahAkarId: body.naskahId,
              formAkarIds: body.formIds,
              ujianAkarIds: body.ujianIds,
              prescreeningAkarIds: body.prescreeningIds,
            },
            tx,
          );
          if (kunciDibuka) await catatKunciDibuka(tx, posisi.id, user.id, kunciDibuka);
          return tersimpan;
        });
        await sentuhLowongan(posisi.id);
        return NextResponse.json({
          ok: true,
          jumlahForm: hasil.formAkarIds.length,
          jumlahUjian: hasil.ujianAkarIds.length,
          diubahPada: await diubahPadaKini(posisi.id),
        });
      }
    }
  } catch (error) {
    // Klaimnya sudah memajukan `updated_at` walau penulisannya ditolak. Nilai
    // barunya dikirim balik, supaya simpanan ulang orang yang SAMA tidak ditolak
    // sebagai "diubah orang lain" atas percobaannya sendiri.
    const tambahan = diklaim ? { diubahPada: await diubahPadaKini(posisi.id) } : {};
    if (error instanceof PosisiError || error instanceof ScreeningError || error instanceof KirimanError) {
      return NextResponse.json({ message: error.message, ...tambahan }, { status: 409 });
    }
    // BUG-015: galat infrastruktur (Prisma, SMTP/IMAP) tidak diteruskan apa adanya.
    const galat = galatKlien(error, PESAN_GALAT_SERVER);
    return NextResponse.json({ message: galat.pesan, ...tambahan }, { status: galat.internal ? 500 : 400 });
  }
}

/**
 * Menghapus lowongan yang belum pernah dipakai.
 *
 * Yang sudah pernah dipakai tidak dihapus — `onDelete: SetNull` akan memutus
 * lamaran dan sesi lama dari lowongannya tanpa peringatan apa pun, dan laporan
 * periode itu langsung berubah. Untuk yang sudah terpakai, yang benar adalah
 * menutupnya (nonaktif) atau menggabungkannya.
 */
export async function DELETE(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const cekAdmin = await cekApiAdmin();
  if (!cekAdmin.ok) {
    const message = cekAdmin.status === 401 ? PESAN_SESI_HABIS : 'Hanya admin yang bisa menghapus lowongan.';
    return NextResponse.json({ message }, { status: cekAdmin.status });
  }
  const user = cekAdmin.user;

  const posisi = await prisma.position.findUnique({
    where: { id: params.id },
    select: { id: true, _count: { select: { applications: true, sessions: true } } },
  });
  if (!posisi) return NextResponse.json({ message: 'Lowongan tidak ditemukan.' }, { status: 404 });

  const dipakai = posisi._count.applications + posisi._count.sessions;
  if (dipakai > 0) {
    return NextResponse.json(
      {
        message:
          `Lowongan ini sudah dipakai ${dipakai} lamaran/sesi. Menghapusnya akan memutus ` +
          'hubungan itu dan mengubah laporan yang sudah ada. Tutup saja lowongannya, atau ' +
          'gabungkan ke lowongan lain.',
      },
      { status: 409 },
    );
  }

  await prisma.position.delete({ where: { id: posisi.id } });
  return NextResponse.json({ ok: true });
}
