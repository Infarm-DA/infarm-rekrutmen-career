import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { StatusKirim, UserRole } from '@prisma/client';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { hitungMenungguTinjauan } from '@/lib/screening-link';
import { roleLabel } from '@/lib/labels';
import Nav, { type NavItem } from './Nav';
import { IconKeluar } from './_ui/Icons';
import { JamSekarang } from './_ui/JamSekarang';

export default async function HrdLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);

  /**
   * Jumlah surat yang gagal terkirim, untuk lencana di menu.
   *
   * Dihitung di layout supaya angkanya ikut menyala di halaman mana pun HRD
   * sedang berada — bukan hanya saat kebetulan membuka halamannya. Satu
   * penghitungan ringan per pemuatan halaman; layout hanya digambar sekali.
   */
  const suratGagal = session?.user
    ? await prisma.mailDelivery.count({ where: { status: StatusKirim.GAGAL } })
    : 0;

  /**
   * Jawaban screening yang sudah masuk tapi belum ditinjau siapa pun.
   *
   * Diberi lencana dengan alasan yang sama seperti surat gagal: kandidat di
   * tahap ini sudah menyetujui perjanjian dan sedang menunggu kabar, dan
   * keterlambatannya tidak menimbulkan keluhan dari siapa pun — orangnya cuma
   * pergi melamar ke tempat lain.
   */
  const jawabanMenunggu = session?.user ? await hitungMenungguTinjauan() : 0;

  /**
   * Menu disusun di sini, bukan di dalam komponen Nav, supaya menu khusus admin
   * tidak ikut terkirim ke browser HRD biasa. Menyembunyikan menu bukan
   * pengamanan; penolakan yang sebenarnya ada di requireAdmin() pada halaman
   * tujuannya.
   *
   * Peran dibaca dari token di sini — cukup untuk menentukan menu mana yang
   * digambar. Halaman tujuannya tetap memeriksa ulang ke database.
   */
  const items: NavItem[] = [
    // Halaman rincian sesi & hasil tidak punya menu sendiri; keduanya bagian
    // dari alur menelusuri kandidat.
    {
      key: 'kandidat',
      href: '/hrd',
      label: 'Kandidat',
      match: ['/hrd', '/hrd/sessions', '/hrd/results'],
    },
    // Namanya "Progress rekrutmen", bukan "Lamaran masuk": halaman ini sudah
    // lama bukan kotak masuk, melainkan seluruh perjalanan satu lamaran sampai
    // orangnya masuk kerja. Alamatnya sengaja TETAP /hrd/lamaran — mengubahnya
    // memutus tautan yang sudah disalin orang ke catatannya sendiri, dan tidak
    // ada yang didapat dari itu.
    {
      key: 'lamaran',
      href: '/hrd/lamaran',
      label: 'Progress rekrutmen',
      match: ['/hrd/lamaran'],
      /**
       * Berapa jawaban screening yang menunggu ditinjau.
       *
       * Pindah ke sini dari menu "Jawaban screening" yang dihapus, dan
       * alasannya tetap sama seperti lencana surat gagal: kandidat di tahap
       * ini sudah menyetujui perjanjian dan sedang menunggu kabar, dan
       * keterlambatannya tidak menimbulkan keluhan dari siapa pun — orangnya
       * cuma pergi melamar ke tempat lain. Angkanya harus mengejar mata HRD,
       * bukan sebaliknya.
       *
       * Yang ditunjuk sekarang tab "Form masuk" di halaman ini, bukan halaman
       * tersendiri. Halaman lamanya menampilkan daftar yang sama dengan tab
       * itu, dan dua daftar yang menjawab pertanyaan yang sama pasti
       * berselisih angkanya suatu hari.
       */
      lencana: jawabanMenunggu,
      lencanaLabel: 'jawaban screening menunggu ditinjau',
    },
    {
      key: 'surat',
      href: '/hrd/surat',
      label: 'Surat belum terkirim',
      match: ['/hrd/surat'],
      // Menu ini tidak bisa mengandalkan orang yang teringat membukanya. Surat
      // yang gagal tidak menimbulkan keluhan dari siapa pun — kandidatnya cuma
      // menghilang — jadi angkanya harus mengejar mata HRD, bukan sebaliknya.
      lencana: suratGagal,
      lencanaLabel: 'surat belum terkirim',
    },
    { key: 'lowongan', href: '/hrd/lowongan', label: 'Lowongan', match: ['/hrd/lowongan'] },
    {
      key: 'screening',
      href: '/hrd/screening',
      label: 'Form screening',
      match: ['/hrd/screening'],
    },

    { key: 'tes', href: '/hrd/tes', label: 'Test & norma', match: ['/hrd/tes'] },
    // Ditaruh tepat di bawah "Test & norma": keduanya soal tesnya sendiri,
    // bukan soal orang yang mengerjakannya. Halaman di atasnya menjawab "apa
    // isinya", yang ini menjawab "rasanya bagaimana".
    { key: 'simulasi', href: '/hrd/simulasi', label: 'Simulasi psikotes', match: ['/hrd/simulasi'] },
    ...(session?.user.role === UserRole.ADMIN
      ? [
          {
            key: 'pengguna' as const,
            href: '/hrd/pengguna',
            label: 'Pengguna',
            match: ['/hrd/pengguna'],
          },
        ]
      : []),
    { key: 'akun', href: '/hrd/akun', label: 'Akun saya', match: ['/hrd/akun'] },
  ];

  // Halaman /hrd/login memakai layout ini juga, tapi tanpa user — bilah atas
  // disembunyikan supaya layar masuk tetap bersih.
  //
  // PENTING: layout hanya digambar sekali per pemuatan halaman. Kalau halaman
  // masuk berpindah ke /hrd lewat router, layout tetap tertinggal di keadaan
  // "belum login" ini dan bilah atas tidak muncul sampai halaman dimuat ulang.
  // Karena itu halaman masuk memakai pemuatan penuh, bukan router.push().
  if (!session?.user) return <>{children}</>;

  return (
    <div className="min-h-screen">
      {/*
        Bilah atas (mockup Oktober 2026, bagian 8.4): wordmark, menu pil, jam
        WIB, dan siapa yang sedang masuk. Menggantikan sidebar hijau — lihat
        catatan di Nav.tsx.

        Jam dan nama tetap di sini, bukan di halamannya: "ini jam berapa
        menurut aplikasi" dan "saya masuk sebagai siapa" adalah dua pertanyaan
        yang muncul kalau satu komputer dipakai bergantian beberapa orang HRD.
      */}
      <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3">
          {/* Wordmark huruf kecil semua, seperti di mockup — bukan "Infarm":
              itulah cara nama perusahaannya ditulis di logonya sendiri. */}
          <Link href="/hrd" className="flex items-baseline gap-2 hover:text-inherit">
            <span className="font-judul text-wordmark font-bold text-brand-600">infarm</span>
            <span className="text-meta font-semibold uppercase tracking-label text-soil">
              Rekrutmen
            </span>
          </Link>

          <Nav items={items} />

          {/* Seluruh angka waktu di aplikasi ini WIB sementara servernya berjam
              UTC, dan selisih tujuh jam itu sudah beberapa kali muncul sebagai
              keluhan yang kelihatan seperti kerusakan lain. */}
          <div className="text-meta text-tinta-redup">
            <JamSekarang />
          </div>
          <span className="flex items-center gap-3">
            <span className="text-isi font-medium text-tinta" title={session.user.email ?? undefined}>
              {session.user.name} · {roleLabel[session.user.role]}
            </span>
            <Link
              href="/api/auth/signout"
              className="inline-flex items-center gap-1 text-meta text-tinta-redup hover:text-tinta"
            >
              <IconKeluar className="h-4 w-4" />
              Keluar
            </Link>
          </span>
        </div>
      </header>

      {children}
    </div>
  );
}
