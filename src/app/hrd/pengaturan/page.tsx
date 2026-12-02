import { UserRole } from '@prisma/client';
import { requireHrd } from '@/lib/guards';
import { daftarHariLibur, perubahanTerakhirHariLibur } from '@/lib/hari-libur-simpan';
import { tanggalWib } from '@/lib/kalender-kerja';
import { PageHeader } from '../_ui/StatTile';
import { HariLiburManager, type BarisHariLibur } from './HariLiburManager';

export const dynamic = 'force-dynamic';

const WAKTU = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * Pengaturan (fitur #1, bagian pertama: Hari libur — 3 Desember 2026, mockup
 * `kajian-pengaturan-2026-12-02/mockup-hari-libur/Main`). Semua HRD melihat;
 * hanya admin mengubah — tombolnya hanya untuk admin, dan route
 * `POST /api/hrd/hari-libur` yang menjaga (403). Tab lain menyusul.
 *
 * `?tahun=2028` memilih pil tahun (juga tahun yang belum punya baris — tujuan
 * tombol pengingat Desember); `&tambah=1` langsung membuka jendela Tambah.
 */
export default async function PengaturanPage({
  searchParams: sp,
}: {
  searchParams: Promise<{ tahun?: string; tambah?: string }>;
}) {
  const [user, searchParams] = await Promise.all([requireHrd(), sp]);
  const bolehUbah = user.role === UserRole.ADMIN;
  // Tabel belum ada (migrasi belum jalan) → daftar kosong, halaman tetap terbuka.
  const [daftar, terakhir] = await Promise.all([
    daftarHariLibur().catch((e) => {
      console.error('[pengaturan] daftar hari libur gagal dibaca:', e);
      return [] as Awaited<ReturnType<typeof daftarHariLibur>>;
    }),
    perubahanTerakhirHariLibur().catch(() => null),
  ]);
  const baris: BarisHariLibur[] = daftar.map((b) => ({
    id: b.id,
    tanggal: b.tanggal,
    jenis: b.jenis,
    nama: b.nama,
    kantorMasuk: b.kantorMasuk,
    sumber: b.sumber,
    asal: b.asal,
  }));
  const hariIni = tanggalWib(new Date());
  const tahunMinta = /^\d{4}$/.test(searchParams.tahun ?? '') ? (searchParams.tahun as string) : null;

  return (
    <div>
      <PageHeader judul="Pengaturan" keterangan="Semua HRD bisa melihat. Hanya admin yang bisa mengubah." />
      <div className="mt-4">
        {/* Bilah tab mockup Main: 13px, hijau jendela, garis bawah 2px. Tab lain (Jam kerja,
            Batas waktu, Alasan, Kontak, Riwayat) menyusul — hanya Hari libur yang tampil. */}
        <nav aria-label="Sub-tab pengaturan" className="flex gap-6 border-b border-jendela-garis-kepala">
          <a href="/hrd/pengaturan" aria-current="page" className="border-b-2 border-jendela-hijau py-2.5 text-isi font-semibold text-jendela-hijau no-underline">
            Hari libur
          </a>
        </nav>
      </div>
      <div className="mt-4">
        {/* `key` dari alamat: tombol pengingat "Isi hari libur {tahun}" yang ditekan DI halaman
            ini juga harus memilih tahunnya & membuka jendela (state awal dipasang ulang). */}
        <HariLiburManager
          key={`${tahunMinta ?? ''}|${searchParams.tambah ?? ''}`}
          baris={baris}
          bolehUbah={bolehUbah}
          hariIni={hariIni}
          tahunAwal={tahunMinta}
          bukaTambah={bolehUbah && searchParams.tambah === '1'}
          terakhir={terakhir ? `${terakhir.nama ?? 'terminal (isi awal)'} · ${WAKTU.format(terakhir.pada)} WIB` : null}
        />
      </div>
    </div>
  );
}
