import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { sebutanAnggaran, statusLowongan } from '@/lib/lowongan';
import { pilihanPustaka, ringkasSemuaLowongan } from '@/lib/screening-paket';
import { hitungBerjalanPerLowongan } from '@/lib/hitung-tab';
import { memakaiPrescreening } from '@/lib/tahap';
import { daftarDepartemen } from '@/lib/departemen-store';
import { Peringatan } from '../_ui/Rincian';
import CaraKerja from '../_ui/CaraKerja';
import LowonganManager, { type BarisLowongan } from './LowonganManager';

/** Kolom DATE dibaca sebagai tengah malam UTC; ambil tanggalnya apa adanya. */
function keIsoTanggal(nilai: Date | null): string | null {
  return nilai ? nilai.toISOString().slice(0, 10) : null;
}

/**
 * Kolom yang dibaca kartu lowongan. `satisfies` memastikan kolom yang hilang
 * dari skema ketahuan saat typecheck, bukan saat halamannya dibuka.
 */
const ISI_KARTU = {
  id: true,
  name: true,
  isActive: true,
  jabatan: true,
  posisi: true,
  openAt: true,
  closeAt: true,
  kuota: true,
  sowUrl: true,
  modePrescreening: true,
  // Anggaran gaji — HANYA layar HRD seperti ini yang boleh membacanya.
  anggaranMin: true,
  anggaranMax: true,
  departemen: { select: { nama: true } },
  templateKiriman: { where: { jenis: 'PRESCREENING_WA' }, select: { id: true }, take: 1 },
  tests: {
    orderBy: { sequence: 'asc' },
    select: { testCode: true, test: { select: { name: true, isActive: true } } },
  },
  screeningForms: {
    orderBy: { sequence: 'asc' },
    select: { formId: true, form: { select: { peran: true } } },
  },
  users: {
    where: { isActive: true },
    select: { ikutInterview: true },
  },
  _count: { select: { applications: true, sessions: true } },
} satisfies Prisma.PositionSelect;

/**
 * Tab Lowongan di Pengaturan lowongan (mockup `PL-Lowongan`, Tahap H2).
 *
 * Halaman ini ada untuk satu alasan: selama posisi hanya berupa ketikan bebas,
 * "AI Specialist" dan "Ai specialist" terhitung dua lowongan berbeda, dan
 * laporan per lowongan jadi salah tanpa ada yang tahu.
 *
 * Isinya kartu ringkas per lowongan + formulir "Buka lowongan baru". Seluruh
 * pengaturan satu lowongan — informasi, user peminta, dan apa yang diterima
 * pelamarnya — ada di halaman **Rincian lowongan** (tombol Rincian di kartunya),
 * yang sejak Tahap H2 menggantikan jendela Rincian lama DAN tab Pemetaan.
 *
 * Judul halaman tidak digambar di sini: yang menggambarnya halaman Pengaturan
 * lowongan, dan dua h1 bertumpuk membuat orang mengira ada dua halaman.
 */
export default async function IsiLowongan() {
  const user = await requireHrd();

  const [posisi, pustaka, departemen, ringkas] = await Promise.all([
    prisma.position.findMany({
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      select: ISI_KARTU,
    }),
    // Dipakai hanya untuk membaca JUDUL dokumen yang sudah terpasang.
    pilihanPustaka(),
    daftarDepartemen(),
    // Pemetaan tahap per lowongan — bahan `hitungBerjalanPerLowongan()`.
    ringkasSemuaLowongan(),
  ]);

  // "N kandidat masih berjalan" per lowongan (keputusan HRD 21 Oktober 2026):
  // aturan tab yang sama dengan Progress rekrutmen, disebut sebelum menutup.
  const berjalanPer = await hitungBerjalanPerLowongan(
    posisi.map((p) => p.id),
    new Map(ringkas.map((l) => [l.id, l.memakai])),
  );

  // Ketikan bebas yang belum punya lowongan bakunya. Inilah sisa dari masa
  // sebelum daftar ini ada — ditampilkan supaya bisa dibereskan, bukan
  // dibiarkan menumpuk diam-diam di kolom yang tidak pernah dilihat lagi.
  const belumDipetakan = await prisma.application.groupBy({
    by: ['positionApplied'],
    where: { positionId: null, positionApplied: { not: null } },
    _count: { _all: true },
    orderBy: { _count: { positionApplied: 'desc' } },
    take: 50,
  });

  const sekarang = new Date();
  const judulForm = (akarId: string) =>
    pustaka.form.find((x) => x.akarId === akarId)?.judul ?? '(terhapus)';
  const versiForm = (akarId: string) =>
    pustaka.form.find((x) => x.akarId === akarId)?.versiAktif ?? null;

  const baris: BarisLowongan[] = posisi.map((p) => {
    const perPeran = (peran: 'FORM' | 'UJIAN' | 'PRESCREENING') =>
      p.screeningForms.filter((f) => f.form.peran === peran).map((f) => f.formId);
    const prescreeningIds = perPeran('PRESCREENING');
    const ujianIds = perPeran('UJIAN');
    const adaTemplateWa = p.templateKiriman.length > 0;
    const dipakai = memakaiPrescreening({
      modePrescreening: p.modePrescreening,
      adaTemplateWa,
      adaFormPrescreening: prescreeningIds.length > 0,
    });

    return {
      id: p.id,
      nama: p.name,
      aktif: p.isActive,
      lamaran: p._count.applications,
      sesi: p._count.sessions,
      berjalan: berjalanPer.get(p.id) ?? 0,
      jabatan: p.jabatan,
      posisi: p.posisi,
      departemen: p.departemen?.nama ?? null,
      openAt: keIsoTanggal(p.openAt),
      closeAt: keIsoTanggal(p.closeAt),
      kuota: p.kuota,
      sowUrl: p.sowUrl,
      anggaran: sebutanAnggaran(p.anggaranMin, p.anggaranMax),
      status: statusLowongan({ aktif: p.isActive, openAt: p.openAt, closeAt: p.closeAt }, sekarang),
      prescreening: {
        mode: p.modePrescreening,
        dipakai,
        // Mode WA tanpa template tapi bersoal: soalnya terpasang, pesannya belum.
        tanpaTemplate: p.modePrescreening === 'WHATSAPP' && !adaTemplateWa,
        judul: prescreeningIds.map((a) => {
          const v = versiForm(a);
          return `${judulForm(a)}${v === null ? ' (belum terbit)' : ` v${v}`}`;
        }),
      },
      paket: p.tests.map((t) => ({ kode: t.testCode, nama: t.test.name, aktif: t.test.isActive })),
      ujian: ujianIds.map(judulForm),
      user: {
        jumlah: p.users.length,
        ikutInterview: p.users.filter((u) => u.ikutInterview).length,
      },
    };
  });

  const belumRinci = baris.filter((b) => b.aktif && (!b.jabatan || !b.posisi)).length;
  // Lowongan mode WhatsApp yang SUDAH memasang soal prescreening tapi belum punya
  // template. Sejak H7b (21 Oktober 2026) pelamarnya TERTAHAN di Lolos CV —
  // dulu langsung ke Psikotes tanpa ada yang memutuskannya begitu.
  const soalTanpaTemplate = baris.filter(
    (b) => b.aktif && b.prescreening.tanpaTemplate && b.prescreening.judul.length > 0,
  );

  return (
    <div>
      {/* Kotaknya hanya ada kalau ada peringatan — div kosong bermargin cuma
          menyisakan celah di atas daftar lowongan. */}
      {(belumRinci > 0 || soalTanpaTemplate.length > 0) && (
        <div className="mt-3 space-y-3">
          {belumRinci > 0 && (
            <Peringatan ringkas={<strong>{belumRinci} lowongan yang masih dibuka belum dirinci.</strong>}>
              Daftar ini terbentuk sendiri dari ketikan di subjek email, jadi isinya masih berupa nama
              gabungan seperti “Staff IT”. Memecahnya jadi <strong>jenjang jabatan</strong> +{' '}
              <strong>posisi</strong> hanya bisa dilakukan orang — lewat tombol Rincian.
            </Peringatan>
          )}

          {soalTanpaTemplate.length > 0 && (
            <Peringatan
              ringkas={
                <strong>
                  {soalTanpaTemplate.length} lowongan memasang soal prescreening, tapi belum punya
                  template WhatsApp.
                </strong>
              }
            >
              Prescreeningnya tetap dipakai, tapi belum bisa dikirim tanpa template pesan — pelamarnya
              tertahan di tab Lolos CV: {soalTanpaTemplate.map((b) => b.nama).join(', ')}.
              Tulis templatenya di halaman <strong>Template pesan</strong>, atau pilih “Lewat aplikasi”
              di Rincian lowongannya.
            </Peringatan>
          )}
        </div>
      )}

      <LowonganManager
        baris={baris}
        departemen={departemen}
        belumDipetakan={belumDipetakan
          .filter((b) => b.positionApplied)
          .map((b) => ({ teks: b.positionApplied as string, jumlah: b._count._all }))}
      />
    </div>
  );
}

/**
 * Isi pop-up "Cara kerja" tab Lowongan — digambar di baris judul halaman
 * Pengaturan lowongan, bukan di atas kartu (21 Oktober 2026).
 */
export function CaraKerjaLowongan({ admin }: { admin: boolean }) {
  return (
    <CaraKerja>
      <p>
        Prescreening, SoW, paket psikotes, tes teknis, formulir data diri, dan user peminta diatur
        di <strong>Rincian lowongan</strong> — begitu pula buka/tutup, <strong>Gabungkan</strong>, dan{' '}
        <strong>Hapus</strong>. Yang di sini cuma ringkasannya.
      </p>
      <p>
        Ketikan posisi di subjek email dicocokkan ke daftar ini dengan mengabaikan besar-kecil
        huruf dan spasi berlebih. Perbedaan yang lebih jauh — <strong>“Staff IT”</strong> dan{' '}
        <strong>“IT Support”</strong> — tetap jadi dua baris, dan hanya orang yang bisa memutuskan
        keduanya sama. Untuk itulah tombol <strong>Gabungkan</strong>.
      </p>
      <p>
        <strong>Tutup</strong> berbeda dari <strong>Hapus</strong>: yang ditutup berhenti
        diusulkan tapi data lamanya utuh, sedangkan yang dihapus hilang. Karena itu{' '}
        <strong>Hapus hanya berhasil untuk lowongan yang belum pernah dipakai</strong>.
        {!admin && (
          <>
            {' '}
            Tombol Hapus dan Gabungkan hanya muncul untuk <strong>administrator</strong>:
            keduanya tidak bisa dibatalkan.
          </>
        )}
      </p>
      <p>
        <strong>Anggaran gaji hanya terlihat HRD</strong> — tidak pernah tampil ke kandidat, ke
        user peminta, maupun di surat apa pun.
      </p>
    </CaraKerja>
  );
}
