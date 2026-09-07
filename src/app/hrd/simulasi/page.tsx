import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { sebutanTesHrd } from '@/lib/nama-tes';
import { daftarSimulasi } from '@/lib/simulasi';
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
   * Hanya test yang AKTIF yang ditawarkan.
   *
   * Yang dimatikan memang tidak bisa dikirim ke kandidat, jadi menawarkannya di
   * sini akan memperlihatkan pengalaman yang tidak akan dialami siapa pun —
   * dan `createTestSession()` toh menolaknya.
   */
  const tests = await prisma.testDefinition.findMany({
    where: { isActive: true },
    orderBy: [{ code: 'asc' }],
    select: { code: true, name: true, _count: { select: { items: true } } },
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
          nama: sebutanTesHrd(t.code, t.name),
          jumlahSoal: t._count.items,
        }))}
        simulasi={simulasi}
      />
    </main>
  );
}
