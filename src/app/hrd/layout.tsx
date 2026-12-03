import Link from 'next/link';
import { UserRole } from '@prisma/client';
import { penggunaSesiAktif } from '@/lib/guards';
import { hitungPerluDitinjau } from '@/lib/perlu-ditinjau';
import { suratGagalSekali } from '@/lib/baca-sekali';
import { roleLabel } from '@/lib/labels';
import { suratDitahan } from '@/lib/env';
import { keteranganLencanaUji, lingkunganUji } from '@/lib/lingkungan';
import Nav, { type NavItem } from './Nav';
import { JamSekarang } from './_ui/JamSekarang';
import { MenuPengguna } from './_ui/MenuPengguna';
import { KELAS_WADAH } from './_ui/Wadah';
import { NotifikasiKirim } from './_ui/NotifikasiKirim';
import PemberitahuanVersi from '@/app/_ui/PemberitahuanVersi';
import PenjagaSesi from './_ui/PenjagaSesi';
import { PengingatLibur } from './_ui/PengingatLibur';
import { PeringatanBiayaAi } from './_ui/PeringatanBiayaAi';
import { tahunPunyaLibur } from '@/lib/kalender-db';
import { muatPengaturan } from '@/lib/pengaturan-db';
import { BAWAAN } from '@/lib/pengaturan-aturan';
import { PemasokBatasWaktu } from './_ui/BatasWaktuKonteks';
import { PemasokAlasan } from './_ui/AlasanKonteks';
import { muatAlasan } from '@/lib/alasan-db';
import { BAWAAN_ALASAN } from '@/lib/alasan-aturan';

export default async function HrdLayout({ children }: { children: React.ReactNode }) {
  /**
   * Nama & PERAN dari database, bukan dari JWT (BUG-028): token tidak pernah
   * dicocokkan ulang, jadi admin yang diturunkan perannya masih melihat menu
   * Pengguna sampai login ulang. Akun nonaktif = tanpa bilah atas; halamannya
   * sendiri yang mengalihkan lewat requireHrd().
   */
  const pengguna = await penggunaSesiAktif();

  /**
   * Jumlah surat yang gagal terkirim, untuk lencana di menu.
   *
   * Dihitung di layout supaya angkanya ikut menyala di halaman mana pun HRD
   * sedang berada — bukan hanya saat kebetulan membuka halamannya. Satu
   * penghitungan ringan per pemuatan halaman; layout hanya digambar sekali.
   */
  //
  // Dihitung BERSAMAAN dengan angka "perlu ditinjau" di bawah (optimasi #2, 30 Nov 2026) —
  // keduanya tidak saling bergantung. Hitungannya dibagi dengan halaman Kandidat (#1).

  /**
   * Yang menunggu dibaca/diputuskan HRD di Progress rekrutmen: jawaban
   * prescreening, psikotes selesai, tes teknis alur lama, interview yang
   * menunggu keputusan (UX9, 20 November 2026). Hitungannya SATU dengan
   * "Perlu tindakan" di halaman Kandidat (`perlu-ditinjau.ts`) — dulu menu
   * menghitung baris jawaban screening sendiri dan angkanya berselisih.
   */
  // Ketiganya bersamaan; `tahunLibur` = tahun yang sudah punya daftar hari libur (pengingat Desember, fitur #8).
  // `batasWaktu` = Pengaturan → Batas waktu (angka pertama di jendela kirim); gagal dibaca = bawaan.
  // `daftarAlasan` = Pengaturan → Alasan (dropdown & label di peramban); gagal dibaca = bawaan.
  const [suratGagal, perluDitinjau, tahunLibur, batasWaktu, daftarAlasan] = pengguna
    ? await Promise.all([suratGagalSekali(), hitungPerluDitinjau(), tahunPunyaLibur(), muatPengaturan().then((p) => p.BATAS_WAKTU), muatAlasan()])
    : [0, 0, [] as string[], BAWAAN.BATAS_WAKTU, BAWAAN_ALASAN];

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
       * Berapa yang menunggu dibaca/diputuskan HRD. Kandidat di tahap itu
       * sedang menunggu kabar, dan keterlambatannya tidak menimbulkan keluhan
       * dari siapa pun — orangnya cuma pergi melamar ke tempat lain. Angkanya
       * harus mengejar mata HRD, bukan sebaliknya; tapi ia pekerjaan, bukan
       * kerusakan, jadi warnanya netral (UX9).
       */
      lencana: perluDitinjau,
      lencanaLabel: 'perlu ditinjau',
      // Pekerjaan yang menunggu, bukan kerusakan: netral, bukan merah.
      lencanaNada: 'pekerjaan',
    },
    // Jadwal interview (putaran 3, keputusan pemilik 10.00): menu sendiri, BACA SAJA,
    // semua HRD — mengatur jadwal tetap di Progress rekrutmen → tab Interview.
    { key: 'jadwal-interview', href: '/hrd/jadwal-interview', label: 'Jadwal interview', match: ['/hrd/jadwal-interview'] },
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
      lencanaNada: 'masalah',
    },
    // Tiga halaman penunjang (20 Oktober 2026, keputusan bagian 9a): "Lowongan"
    // + "Form screening" jadi Pengaturan lowongan; "Test & norma" + "Simulasi
    // psikotes" jadi Psikotes; Template pesan baru. Alamat lamanya DIALIHKAN
    // lewat next.config.mjs sebelum halaman apa pun digambar.
    {
      key: 'pengaturan-lowongan',
      href: '/hrd/pengaturan-lowongan',
      label: 'Pengaturan lowongan',
      match: ['/hrd/pengaturan-lowongan'],
    },
    { key: 'template-pesan', href: '/hrd/template-pesan', label: 'Template pesan', match: ['/hrd/template-pesan'] },
    { key: 'psikotes', href: '/hrd/psikotes', label: 'Psikotes', match: ['/hrd/psikotes'] },
    // "Pengguna" dan "Akun saya" tidak di sini lagi — keduanya di menu tarik
    // pada tombol nama (MenuPengguna), bersama "Keluar".
  ];

  // Halaman /hrd/login memakai layout ini juga, tapi tanpa user — bilah atas
  // disembunyikan supaya layar masuk tetap bersih.
  //
  // PENTING: layout hanya digambar sekali per pemuatan halaman. Kalau halaman
  // masuk berpindah ke /hrd lewat router, layout tetap tertinggal di keadaan
  // "belum login" ini dan bilah atas tidak muncul sampai halaman dimuat ulang.
  // Karena itu halaman masuk memakai pemuatan penuh, bukan router.push().
  if (!pengguna) return <>{children}</>;

  return (
    <div className="min-h-screen">
      {/*
        Bilah atas (mockup Oktober 2026, bagian 8.4): wordmark, menu pil, jam
        WIB, dan siapa yang sedang masuk. Menggantikan sidebar hijau — lihat
        catatan di Nav.tsx.

        Jam dan nama tetap di sini, bukan di halamannya: "ini jam berapa
        menurut aplikasi" dan "saya masuk sebagai siapa" adalah dua pertanyaan
        yang muncul kalau satu komputer dipakai bergantian beberapa orang HRD.

        SATU BARIS, setinggi 56px, tidak pernah membungkus (20 Oktober 2026 —
        menggantikan bilah membungkus dari mockup). Yang memberi ruang saat
        layarnya sempit adalah menu: ia bergulir mendatar di tempatnya, sedang
        wordmark, jam, dan tombol nama tidak pernah menyusut. Di ponsel jamnya
        disembunyikan.

        Lebarnya dari KELAS_WADAH — kelas yang sama dengan <main> di bawah,
        supaya wordmark sejajar dengan judul halaman.
      */}
      {/* H6: sesi login habis di tengah pekerjaan → satu bilah "masuk lagi". */}
      <PenjagaSesi />
      {/* Latar hijau merek (9 November 2026, keputusan pemilik), sama dengan tombol utama. */}
      <header className="sticky top-0 z-20 border-b border-brand-700 bg-brand-600 print:hidden">
        <div className={`${KELAS_WADAH} flex h-14 flex-nowrap items-center gap-2 sm:gap-4 lg:gap-6`}>
          {/* Wordmark huruf kecil semua, seperti di mockup — bukan "Infarm":
              itulah cara nama perusahaannya ditulis di logonya sendiri. */}
          <Link href="/hrd" className="flex shrink-0 items-baseline gap-2 hover:text-inherit">
            <span className="font-judul text-wordmark font-bold text-white">infarm</span>
            {/* Di HP disembunyikan (A3, 20 November 2026): logo + lencana + nama
                dulu menghabiskan seluruh lebar bilah, sehingga menu tidak kebagian
                tempat sama sekali dan tidak bisa disentuh maupun digeser. */}
            <span className="hidden text-meta font-semibold uppercase tracking-label text-brand-100 sm:inline">
              Rekrutmen
            </span>
          </Link>

          {/* Lingkungan uji (21 Oktober 2026): layar staging tidak boleh
              pernah dikira produksi — keduanya tampak sama persis. */}
          {lingkunganUji() &&
            (pengguna.role === UserRole.ADMIN ? (
              // Diagnosis lingkungan hanya untuk admin (6 November 2026).
              <Link
                href="/hrd/diagnosis"
                className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-label font-bold uppercase tracking-label text-amber-800 hover:bg-amber-200 sm:px-2.5"
                title={keteranganLencanaUji(process.env, !suratDitahan())}
              >
                <LencanaStaging />
              </Link>
            ) : (
              <span
                className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-label font-bold uppercase tracking-label text-amber-800 sm:px-2.5"
                // Mengikuti mode surat yang SEDANG menyala (22 Oktober 2026).
                title={keteranganLencanaUji(process.env, !suratDitahan())}
              >
                <LencanaStaging />
              </span>
            ))}

          <Nav items={items} />

          {/* Seluruh angka waktu di aplikasi ini WIB sementara servernya berjam
              UTC, dan selisih tujuh jam itu sudah beberapa kali muncul sebagai
              keluhan yang kelihatan seperti kerusakan lain. */}
          <JamSekarang />
          <MenuPengguna
            nama={pengguna.name ?? pengguna.email ?? 'Pengguna'}
            peran={roleLabel[pengguna.role]}
            email={pengguna.email ?? undefined}
            adalahAdmin={pengguna.role === UserRole.ADMIN}
          />
        </div>
      </header>

      {/* Versi baru tersedia (26 Oktober 2026) — tidak menempel: tidak menutupi
          bilah tindakan yang menempel di bawah bilah atas. */}
      <div className={KELAS_WADAH}>
        <PemberitahuanVersi className="mt-4" />
        <PengingatLibur tahunAda={tahunLibur} admin={pengguna.role === UserRole.ADMIN} />
        <PeringatanBiayaAi admin={pengguna.role === UserRole.ADMIN} />
      </div>
      <main className={`${KELAS_WADAH} pb-10 pt-6`}>
        <PemasokBatasWaktu nilai={batasWaktu}>
          <PemasokAlasan nilai={daftarAlasan}>{children}</PemasokAlasan>
        </PemasokBatasWaktu>
      </main>
      <NotifikasiKirim />
    </div>
  );
}

/**
 * Isi lencana STAGING: di HP hanya titik (A3), di layar lebar tulisan. Tulisan
 * "Staging" tetap ada untuk pembaca layar (`sr-only`) — dan untuk pemeriksa uji
 * yang mencari tulisan itu di bilah atas sebelum memotret.
 */
function LencanaStaging() {
  return (
    <>
      <span className="sm:hidden" aria-hidden>
        ●
      </span>
      <span className="sr-only sm:not-sr-only">Staging</span>
    </>
  );
}
