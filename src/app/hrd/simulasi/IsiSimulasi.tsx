import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { sebutanTesHrd } from '@/lib/nama-tes';
import { bersihkanSimulasiLama, daftarSimulasi } from '@/lib/simulasi';
import {
  batasSoalSimulasi,
  GANTI_DI_SIMULASI,
  KODE_CONTOH,
  periksaKodeSimulasi,
} from '@/lib/simulasi-soal';
import SimulasiPanel from './SimulasiPanel';
import InfoTekan from '../_ui/InfoTekan';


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
export default async function IsiSimulasi() {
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
  /**
   * Sejak ada dua mode (14 September 2026) pembuangan itu berlaku untuk mode
   * REKAM VIDEO saja. Mode SAMA PERSIS justru menawarkan CFIT yang asli dan
   * TIDAK menawarkan contohnya: gunanya meninjau yang benar-benar dilihat
   * kandidat. Keduanya tetap tidak pernah berdampingan di satu mode.
   */
  const tests = semua.filter(
    (t) => !KODE_CONTOH.includes(t.code) || punyaContoh.has(t.code),
  );

  // Simulasi yang tak dipakai >24 jam dihapus dulu, supaya daftarnya tidak
  // menampilkan yang sebentar lagi hilang. Tidak pernah melempar.
  await bersihkanSimulasiLama();
  const simulasi = await daftarSimulasi(user.id);

  return (
    <div>
      {/* Judulnya dari halaman Psikotes (Tahap H4) — judul kedua di sini membuat
          halaman berjudul dua kali. */}
      {/* Pola halaman (mockup H-15, 30 November 2026): satu kalimat, sisanya di ⓘ. */}
      <p className="max-w-baca text-isi text-tinta-redup">
        Kerjakan tesnya sendiri, persis seperti kandidat.
        <InfoTekan label="Tentang simulasi">Tidak ada yang dikirim ke siapa pun, dan hasilnya tidak dinilai.</InfoTekan>
      </p>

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
          soalDitampilkan: Math.min(
            t._count.items,
            batasSoalSimulasi(t.code) ?? t._count.items,
          ),
          /**
           * Soalnya bank CONTOH, bukan bank soal yang sungguhan.
           *
           * Disebut di layar karena namanya sengaja dibuat SAMA dengan tes
           * aslinya ("Tes CFIT") — supaya rekaman video instruksinya menyebut
           * nama yang nanti dilihat kandidat. Tanpa keterangan ini, tidak ada
           * satu pun cara membedakan keduanya di layar HRD.
           */
          contoh: KODE_CONTOH.includes(t.code),
          /**
           * Mode mana saja yang menawarkannya — aturannya `periksaKodeSimulasi()`,
           * yang sama dengan yang dipakai server.
           *
           * CFIT asli di mode rekam video hanya ditolak kalau contohnya ADA;
           * kalau belum diimpor, CFIT tidak ditawarkan di mode itu sama sekali —
           * aturan lama yang tidak berubah.
           */
          diSamaPersis: periksaKodeSimulasi('SAMA_PERSIS', [t.code]) === null,
          diRekamVideo:
            periksaKodeSimulasi('REKAM_VIDEO', [t.code]) === null &&
            !(GANTI_DI_SIMULASI[t.code] && !punyaContoh.has(GANTI_DI_SIMULASI[t.code])),
        }))}
        simulasi={simulasi}
      />
    </div>
  );
}
