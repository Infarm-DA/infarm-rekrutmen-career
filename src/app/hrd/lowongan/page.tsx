import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { statusLowongan } from '@/lib/lowongan';
import { pilihanPustaka } from '@/lib/screening-paket';
import { PageHeader } from '../_ui/StatTile';
import LowonganManager, { type BarisLowongan, type PilihanTest } from './LowonganManager';

export const dynamic = 'force-dynamic';

/** Kolom DATE dibaca sebagai tengah malam UTC; ambil tanggalnya apa adanya. */
function keIsoTanggal(nilai: Date | null): string | null {
  return nilai ? nilai.toISOString().slice(0, 10) : null;
}

/**
 * Daftar lowongan.
 *
 * Halaman ini ada untuk satu alasan: selama posisi hanya berupa ketikan bebas,
 * "AI Specialist" dan "Ai specialist" terhitung dua lowongan berbeda, dan
 * laporan per lowongan jadi salah tanpa ada yang tahu. Yang dibereskan di sini
 * bukan kerapian tampilan — melainkan angka yang nanti dibaca orang untuk
 * mengambil keputusan.
 *
 * Sejak 19 Agustus 2026 halaman ini juga menyimpan RINCIAN tiap lowongan:
 * jenjang jabatan, nama posisi, masa buka, jumlah yang dicari, dan paket tes.
 * Dua bagian alur rekrutmen bergantung padanya — daftar pilihan di form
 * screening, dan pengisian otomatis tes saat link dibuat.
 *
 * Sejak 22 Agustus 2026 di sini juga dipilih **naskah perjanjian** dan **paket
 * form** screening lowongan itu. Isinya disusun di halaman Dokumen & Form;
 * yang diputuskan di sini adalah kombinasinya — dan kombinasi itulah yang
 * menentukan apa yang benar-benar diterima satu pelamar.
 */
export default async function LowonganPage() {
  const user = await requireHrd();

  const [posisi, definisiTest, pustaka] = await Promise.all([
    prisma.position.findMany({
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        isActive: true,
        jabatan: true,
        posisi: true,
        openAt: true,
        closeAt: true,
        kuota: true,
        naskahId: true,
        tests: {
          orderBy: { sequence: 'asc' },
          select: { testCode: true, test: { select: { name: true, isActive: true } } },
        },
        screeningForms: {
          orderBy: { sequence: 'asc' },
          select: { formId: true },
        },
        _count: { select: { applications: true, sessions: true } },
      },
    }),
    // Yang dimatikan ikut ditampilkan supaya paket lama tetap terbaca utuh —
    // lihat catatan pada paketLowongan().
    prisma.testDefinition.findMany({
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      select: { code: true, name: true, isActive: true, durationSeconds: true },
    }),
    // Isi pustaka naskah & form. Yang belum terbit ikut, dengan penandanya —
    // lihat catatan pada `pilihanPustaka()`.
    pilihanPustaka(),
  ]);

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

  const baris: BarisLowongan[] = posisi.map((p) => ({
    id: p.id,
    nama: p.name,
    aktif: p.isActive,
    lamaran: p._count.applications,
    sesi: p._count.sessions,
    jabatan: p.jabatan,
    posisi: p.posisi,
    openAt: keIsoTanggal(p.openAt),
    closeAt: keIsoTanggal(p.closeAt),
    kuota: p.kuota,
    status: statusLowongan(
      { aktif: p.isActive, openAt: p.openAt, closeAt: p.closeAt },
      sekarang,
    ),
    paket: p.tests.map((t) => ({
      kode: t.testCode,
      nama: t.test.name,
      aktif: t.test.isActive,
    })),
    naskahId: p.naskahId,
    naskahJudul: p.naskahId
      ? (pustaka.naskah.find((n) => n.akarId === p.naskahId)?.judul ?? null)
      : null,
    // "Siap" berarti naskahnya punya versi terbit. Yang belum siap tidak
    // menghalangi lamaran masuk, tapi menghalangi pengiriman tautan — dan itu
    // harus terlihat di sini, bukan baru muncul saat tombol kirim ditekan.
    naskahSiap: p.naskahId
      ? (pustaka.naskah.find((n) => n.akarId === p.naskahId)?.versiAktif ?? null) !== null
      : false,
    paketForm: p.screeningForms.map((f) => {
      const isi = pustaka.form.find((x) => x.akarId === f.formId);
      return {
        akarId: f.formId,
        judul: isi?.judul ?? '(form terhapus)',
        siap: (isi?.versiAktif ?? null) !== null,
      };
    }),
  }));

  const pilihanTest: PilihanTest[] = definisiTest.map((t) => ({
    kode: t.code,
    nama: t.name,
    aktif: t.isActive,
    menit: Math.round(t.durationSeconds / 60),
  }));

  const belumRinci = baris.filter((b) => b.aktif && (!b.jabatan || !b.posisi)).length;
  const belumNaskah = baris.filter((b) => b.aktif && !b.naskahSiap).length;

  return (
    <main className="w-full px-6 py-6 lg:px-8">
      <PageHeader
        judul="Lowongan"
        keterangan="Daftar posisi yang dibuka. Dipakai mengelompokkan lamaran dan kandidat."
      />

      <p className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm">
        Posisi masih boleh diketik bebas saat menangani lamaran — lowongan baru memang muncul kapan
        saja, dan memaksa membuatnya dulu akan membuat halaman lamaran macet di saat paling sibuk.
        Yang dikerjakan aplikasi: ketikan itu dicocokkan ke daftar ini dengan mengabaikan besar-kecil
        huruf dan spasi berlebih, jadi ejaan yang sedikit berbeda jatuh ke baris yang sama.
        Perbedaan yang lebih jauh — <strong>“Staff IT”</strong> dan <strong>“IT Support”</strong>,
        misalnya — tetap jadi dua baris, dan hanya orang yang bisa memutuskan keduanya sama.
        Untuk itulah tombol <strong>Gabungkan</strong>.
      </p>

      {belumRinci > 0 && (
        <p className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>{belumRinci} lowongan yang masih dibuka belum dirinci.</strong> Daftar ini
          terbentuk sendiri dari ketikan di subjek email, jadi isinya masih berupa nama gabungan
          seperti “Staff IT”. Memecahnya jadi <strong>jenjang jabatan</strong> + <strong>posisi</strong>{' '}
          tidak bisa dilakukan mesin — hanya orang yang tahu keduanya sama atau bukan. Selama belum
          dirinci, form screening tidak punya daftar pilihan yang bisa ditampilkan ke kandidat.
        </p>
      )}

      {belumNaskah > 0 && (
        <p className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>
            {belumNaskah} lowongan yang masih dibuka belum punya naskah perjanjian yang terbit.
          </strong>{' '}
          Tautan screening untuk lowongan itu <strong>akan ditolak</strong> beserta keterangannya —
          lamaran tetap masuk seperti biasa, tapi tidak bisa dikirimi form. Pilih naskahnya lewat
          tombol <strong>Rinci</strong> di bawah; isinya disusun di halaman{' '}
          <strong>Dokumen &amp; Form</strong>.
        </p>
      )}

      <LowonganManager
        baris={baris}
        pilihanTest={pilihanTest}
        pilihanNaskah={pustaka.naskah}
        pilihanForm={pustaka.form}
        belumDipetakan={belumDipetakan
          .filter((b) => b.positionApplied)
          .map((b) => ({ teks: b.positionApplied as string, jumlah: b._count._all }))}
        admin={user.role === 'ADMIN'}
      />
    </main>
  );
}
