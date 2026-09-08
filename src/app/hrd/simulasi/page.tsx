import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { sebutanTesHrd } from '@/lib/nama-tes';
import { daftarSimulasi } from '@/lib/simulasi';
import {
  BATAS_SOAL_SIMULASI,
  dipotongDiSimulasi,
  GANTI_DI_SIMULASI,
  KODE_CONTOH,
} from '@/lib/simulasi-soal';
import { PageHeader } from '../_ui/StatTile';
import SimulasiPanel from './SimulasiPanel';

export const dynamic = 'force-dynamic';

/**
 * Simulasi psikotes — HRD mencoba sendiri apa yang dikerjakan kandidat.
 *
 * ## Kenapa ada
 *
 * HRD menerangkan tes ini kepada kandidat setiap hari, tapi sebelum halaman ini
 * ada, satu-satunya cara mengetahui bunyinya adalah **menjadi kandidat sendiri**
 * — menerbitkan link atas nama alamat pribadi, lalu mengerjakannya. Yang
 * dilakukan orang bukan itu; yang dilakukan orang adalah menebak, lalu
 * menerangkan tesnya dengan kalimat yang tidak pernah ada di layar.
 *
 * ## Sesi SUNGGUHAN, bukan halaman tiruan
 *
 * Tombol di sini membuat sesi tes betulan lalu membukanya. Pengalamannya
 * karena itu **persis sama** dengan kandidat: timer yang dipegang server,
 * aba-aba "pindah" tiap 15 detik di Kraepelin, video dan batas per bagian di
 * CFIT, sampai tidak adanya tombol kirim. Layar tiruan pasti menyimpang dari
 * yang asli suatu hari, dan yang menemukan selisihnya HRD yang terlanjur
 * menerangkannya keliru.
 *
 * Ongkosnya barisnya benar-benar ada di database. Yang membedakannya kolom
 * `simulasi`, dan daftar kandidat serta angka jumlah pelamar sudah
 * menyaringnya — lihat `src/lib/simulasi.ts`.
 */
export default async function SimulasiPage() {
  const user = await requireHrd();

  /**
   * Test yang AKTIF, ditambah bank soal CONTOH.
   *
   * Yang dimatikan memang tidak bisa dikirim ke kandidat, jadi menawarkannya di
   * sini akan memperlihatkan pengalaman yang tidak akan dialami siapa pun.
   * Pengecualiannya bank soal contoh — lihat `src/lib/simulasi-soal.ts`.
   */
  const semua = await prisma.testDefinition.findMany({
    where: { OR: [{ isActive: true }, { code: { in: KODE_CONTOH } }] },
    orderBy: [{ code: 'asc' }],
    select: { code: true, name: true, _count: { select: { items: true } } },
  });

  /**
   * CFIT yang asli DIBUANG dari daftar kalau contohnya sudah ada.
   *
   * Dua baris CFIT berdampingan berarti HRD memilih salah satunya tanpa cara
   * mengetahui bedanya — dan yang salah pilih merekam video instruksi memakai
   * soal yang sungguhan. Selama contohnya belum diimpor, CFIT tidak ditawarkan
   * sama sekali di sini; itu lebih baik daripada menawarkan bank soal aslinya
   * untuk pekerjaan yang justru tidak boleh memakainya.
   */
  const punyaContoh = new Set(
    semua.filter((t) => KODE_CONTOH.includes(t.code)).map((t) => t.code),
  );
  const tests = semua.filter((t) => {
    const gantinya = GANTI_DI_SIMULASI[t.code];
    if (gantinya) return false;
    return !KODE_CONTOH.includes(t.code) || punyaContoh.has(t.code);
  });

  const simulasi = await daftarSimulasi(user.id);

  return (
    <main className="mx-auto max-w-5xl p-6 lg:p-8">
      <PageHeader
        judul="Simulasi psikotes"
        lencana="latihan"
        keterangan="Kerjakan tesnya sendiri, persis seperti yang dialami kandidat. Tidak ada link yang dikirim ke siapa pun, dan hasilnya tidak dihitung sebagai pelamar."
      />

      <SimulasiPanel
        tests={tests.map((t) => ({
          kode: t.code,
          // Kedua namanya disebut — HRD bekerja dengan nama aslinya, tapi yang
          // dilihatnya di layar simulasi nanti nama samarannya.
          //
          // Urutan argumennya (nama, kode) — sebelumnya tertukar di sini, dan
          // akibatnya nama samarannya tidak pernah muncul sementara yang tampil
          // justru KODE-nya ("DISC", bukan "Tes DISC (Tes B)").
          nama: sebutanTesHrd(t.name, t.code),
          jumlahSoal: t._count.items,
          /**
           * Berapa soal yang benar-benar akan muncul.
           *
           * Bukan `_count.items` apa adanya: DISC, PAPI, dan Belbin dipotong di
           * simulasi. Angka yang tidak dipotong di sini membuat HRD mengira
           * simulasinya rusak setelah soal kelima.
           */
          soalDitampilkan: dipotongDiSimulasi(t.code)
            ? Math.min(t._count.items, BATAS_SOAL_SIMULASI)
            : t._count.items,
        }))}
        simulasi={simulasi}
      />
    </main>
  );
}
