import { requireAdmin } from '@/lib/guards';
import { listHrdUsers } from '@/lib/users';
import { bacaKontakBerlaku } from '@/lib/kontak-hrd-simpan';
import UserManager from './UserManager';
import { KontakHrdKartu } from './KontakHrdKartu';
import { PageHeader } from '../_ui/StatTile';
import { BagianHalaman, KELAS_KARTU_HALAMAN } from '../_ui/PolaHalaman';

export const dynamic = 'force-dynamic';

const WAKTU = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export default async function PenggunaPage() {
  const admin = await requireAdmin();
  const [users, kontak] = await Promise.all([listHrdUsers(), bacaKontakBerlaku()]);

  return (
    <div>
      <PageHeader
        judul="Pengguna"
        keterangan="Akun yang bisa masuk ke dashboard HRD. Kandidat tidak punya akun."
      />

      <div className="mt-6">
        <UserManager users={users} currentUserId={admin.id} />
      </div>

      <p className="mt-6 text-meta text-tinta-redup">
        Menonaktifkan akun berlaku seketika, termasuk untuk orang yang sedang membuka aplikasi.
        Mengganti password tidak memutus sesi yang sedang berjalan.
      </p>

      {/* Kontak tim rekrutmen (25 November 2026) — admin saja, seperti seluruh halaman ini. */}
      <BagianHalaman
        judul="Kontak tim rekrutmen"
        inti="Tampil untuk kandidat dan user di halaman link yang sudah tidak berlaku atau tidak bisa dibuka."
      >
        <div className={KELAS_KARTU_HALAMAN}>
          <KontakHrdKartu
            emailAwal={kontak.email}
            sumber={kontak.sumber}
            diubah={kontak.diubah ? `${kontak.diubah.oleh} · ${WAKTU.format(kontak.diubah.pada)} WIB` : null}
          />
        </div>
      </BagianHalaman>
    </div>
  );
}
