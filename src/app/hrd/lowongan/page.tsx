import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { statusLowongan } from '@/lib/lowongan';
import { pilihanPustaka } from '@/lib/screening-paket';
import { PageHeader } from '../_ui/StatTile';
import { Peringatan, Rincian } from '../_ui/Rincian';
import LowonganManager, { type BarisLowongan } from './LowonganManager';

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
 * Sejak 26 Agustus 2026 pemilihan **naskah**, **form**, dan **paket tes** TIDAK
 * lagi di sini — semuanya pindah ke tab "Pemetaan lowongan" di halaman Dokumen
 * & Form, karena memilih dari pustaka menuntut pustakanya ada di layar yang
 * sama. Yang tersisa di halaman ini adalah keterangan tentang lowongannya
 * sendiri.
 *
 * Hasil pemetaannya tetap DIBACA di sini dan ditampilkan sebagai ringkasan:
 * "lowongan ini sudah siap dikirimi pelamar atau belum" adalah pertanyaan yang
 * dibaca sambil memandang daftar lowongan, bukan sambil menyusun naskah.
 */
export default async function LowonganPage() {
  const user = await requireHrd();

  const [posisi, pustaka] = await Promise.all([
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
        /**
         * User departemen pengguna. Yang MATI ikut dimuat — layarnya
         * menampilkannya sebagai baris redup yang bisa dihidupkan lagi, dan
         * menyembunyikannya berarti HRD menambah orang yang sama lalu ditolak
         * karena alamatnya kembar.
         */
        users: {
          orderBy: { nama: 'asc' },
          select: { id: true, nama: true, email: true, peran: true, isActive: true },
        },
        _count: { select: { applications: true, sessions: true } },
      },
    }),
    // Dipakai hanya untuk membaca JUDUL naskah & form yang sudah terpasang.
    // Pemilihannya sendiri ada di halaman Dokumen & Form.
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
    users: p.users.map((u) => ({
      id: u.id,
      nama: u.nama,
      email: u.email,
      peran: u.peran,
      aktif: u.isActive,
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

  const belumRinci = baris.filter((b) => b.aktif && (!b.jabatan || !b.posisi)).length;
  const belumNaskah = baris.filter((b) => b.aktif && !b.naskahSiap).length;

  return (
    <main className="mx-auto w-full max-w-[1240px] px-5 pb-10 pt-6">
      <PageHeader
        judul="Lowongan"
        lencana="penyiapan"
        keterangan="Daftar posisi yang dibuka beserta rinciannya. Naskah, form, dan paket tesnya dipetakan di halaman Dokumen & Form."
      />

      {/*
        Keterangan yang selalu benar ditutup; peringatan yang menuntut tindakan
        tetap terbaca. Yang tergeser oleh tiga paragraf di sini adalah kartu
        lowongannya sendiri — hal yang sebenarnya dibuka orang di halaman ini.
      */}
      <Rincian judul="Cara kerja halaman ini" className="mt-4">
        <p>
          Posisi masih boleh <strong>diketik bebas</strong> saat menangani lamaran — lowongan baru
          memang muncul kapan saja, dan memaksa membuatnya dulu akan membuat halaman lamaran macet
          di saat paling sibuk.
        </p>
        <p>
          Ketikan itu dicocokkan ke daftar ini dengan mengabaikan besar-kecil huruf dan spasi
          berlebih, jadi ejaan yang sedikit berbeda jatuh ke baris yang sama. Perbedaan yang lebih
          jauh — <strong>“Staff IT”</strong> dan <strong>“IT Support”</strong>, misalnya — tetap
          jadi dua baris, dan hanya orang yang bisa memutuskan keduanya sama. Untuk itulah tombol{' '}
          <strong>Gabungkan</strong>.
        </p>
        <p>
          <strong>Tutup</strong> berbeda dari <strong>Hapus</strong>: yang ditutup berhenti
          diusulkan tapi data lamanya utuh dan bisa dibuka lagi kapan saja, sedangkan yang dihapus
          hilang. Karena itu <strong>Hapus hanya berhasil untuk lowongan yang belum pernah
          dipakai</strong> — begitu ada satu lamaran atau kandidat yang menunjuknya, aplikasi
          menolak beserta keterangannya, dan yang benar adalah Tutup atau Gabungkan.
          {user.role !== 'ADMIN' && (
            <>
              {' '}
              Tombol Hapus dan Gabungkan hanya muncul untuk <strong>administrator</strong>:
              keduanya tidak bisa dibatalkan.
            </>
          )}
        </p>
      </Rincian>

      <div className="mt-3 space-y-3">
        {belumRinci > 0 && (
          <Peringatan
            ringkas={
              <>
                <strong>{belumRinci} lowongan yang masih dibuka belum dirinci.</strong>
              </>
            }
          >
            Daftar ini terbentuk sendiri dari ketikan di subjek email, jadi isinya masih berupa nama
            gabungan seperti “Staff IT”. Memecahnya jadi <strong>jenjang jabatan</strong> +{' '}
            <strong>posisi</strong> tidak bisa dilakukan mesin — hanya orang yang tahu keduanya sama
            atau bukan. Selama belum dirinci, form screening tidak punya daftar pilihan yang bisa
            ditampilkan ke kandidat.
          </Peringatan>
        )}

        {belumNaskah > 0 && (
          <Peringatan
            ringkas={
              <>
                <strong>
                  {belumNaskah} lowongan yang masih dibuka belum punya naskah yang terbit.
                </strong>
              </>
            }
          >
            Tautan screening untuk lowongan itu <strong>akan ditolak</strong> beserta keterangannya
            — lamaran tetap masuk seperti biasa, tapi tidak bisa dikirimi form. Pilih naskahnya di
            halaman <strong>Dokumen &amp; Form</strong>, tab <strong>Pemetaan lowongan</strong>.
          </Peringatan>
        )}
      </div>

      <LowonganManager
        baris={baris}
        belumDipetakan={belumDipetakan
          .filter((b) => b.positionApplied)
          .map((b) => ({ teks: b.positionApplied as string, jumlah: b._count._all }))}
        admin={user.role === 'ADMIN'}
      />
    </main>
  );
}
