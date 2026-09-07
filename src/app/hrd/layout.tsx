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

/** Dua huruf awal nama, untuk ubin di bilah atas. */
function inisial(nama?: string | null) {
  const bagian = (nama ?? '').trim().split(/\s+/).filter(Boolean);
  if (bagian.length === 0) return '??';
  return (bagian[0][0] + (bagian[1]?.[0] ?? '')).toUpperCase();
}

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

  // Halaman /hrd/login memakai layout ini juga, tapi tanpa user — sidebar
  // disembunyikan supaya layar masuk tetap bersih.
  //
  // PENTING: layout hanya digambar sekali per pemuatan halaman. Kalau halaman
  // masuk berpindah ke /hrd lewat router, layout tetap tertinggal di keadaan
  // "belum login" ini dan sidebar tidak muncul sampai halaman dimuat ulang.
  // Karena itu halaman masuk memakai pemuatan penuh, bukan router.push().
  if (!session?.user) return <>{children}</>;

  return (
    <div className="min-h-screen lg:flex">
      {/*
        Sidebar memakai hijau utama #00843b (brand-600) apa adanya. Tulisan
        putih di atasnya memberi kontras 4,8:1 — lolos ambang teks normal, tapi
        pas-pasan. Karena itu SELURUH teks di sidebar putih penuh; hierarkinya
        dibuat lewat ukuran dan ketebalan huruf, bukan lewat transparansi yang
        akan menjatuhkan kontrasnya di bawah ambang.
      */}
      <aside className="bg-brand-600 lg:sticky lg:top-0 lg:h-screen lg:w-72 lg:shrink-0 print:hidden">
        <div className="flex h-full flex-col gap-6 p-4">
          <Link href="/hrd" className="flex items-center gap-3 rounded-lg px-2 py-1.5">
            {/* Ubin putih: logo Infarm berlatar terang, jadi butuh alas terang
                supaya bentuk daun dan gelombangnya tetap terbaca. */}
            {/* Tanpa jarak dalam: berkas logonya sudah punya ruang kosong di
                tepinya sendiri, jadi menambah jarak lagi membuatnya terlihat
                kekecilan di dalam ubin. `overflow-hidden` menjaga sudut ubin
                tetap membulat. */}
            <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="" className="h-full w-full scale-110 object-contain" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-white">
                Infarm Rekrutmen
              </span>
              <span className="block truncate text-xs text-brand-100">Dashboard HRD</span>
            </span>
          </Link>

          <div className="flex-1 lg:overflow-y-auto">
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-white">
              Menu utama
            </p>
            <Nav items={items} />
          </div>

          {/* Blok pengguna memakai langkah yang lebih gelap, bukan lapisan putih
              transparan — supaya keterangan peran & emailnya tetap terbaca. */}
          <div className="rounded-lg bg-brand-800 p-3">
            <p className="truncate text-sm font-medium text-white">{session.user.name}</p>
            <p className="truncate text-xs text-brand-200">
              {roleLabel[session.user.role]}
              {session.user.email ? ` · ${session.user.email}` : ''}
            </p>
            <Link
              href="/api/auth/signout"
              className="mt-2.5 inline-flex items-center gap-2 text-xs text-brand-100 hover:text-white"
            >
              <IconKeluar className="h-4 w-4" />
              Keluar
            </Link>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/*
          Bilah atas. Isinya hanya keterangan, tanpa tombol — semua tindakan ada
          di halamannya masing-masing. Gunanya menjelaskan "ini aplikasi apa"
          dan "saya sedang masuk sebagai siapa", dua pertanyaan yang muncul
          kalau satu komputer dipakai bergantian beberapa orang HRD.
        */}
        <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-6 py-3.5 backdrop-blur print:hidden lg:px-8">
          <p className="truncate text-xs font-semibold uppercase tracking-wider text-slate-400">
            Sistem Manajemen Rekrutmen
          </p>
          <div className="flex shrink-0 items-center gap-4">
            {/* Jam WIB di sebelah nama yang sedang masuk. Seluruh angka waktu di
                aplikasi ini WIB sementara servernya berjam UTC, dan selisih
                tujuh jam itu sudah beberapa kali muncul sebagai keluhan yang
                kelihatan seperti kerusakan lain. */}
            <JamSekarang />
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-xs font-semibold text-white">
              {inisial(session.user.name)}
            </span>
            <span className="hidden text-sm font-medium text-slate-700 sm:block">
              {session.user.name}
            </span>
          </div>
        </header>

        {children}
      </div>
    </div>
  );
}
