import { requireAdmin } from '@/lib/guards';
import { listHrdUsers } from '@/lib/users';
import { bacaKontakBerlaku } from '@/lib/kontak-hrd-simpan';
import UserManager from './UserManager';
import { KontakHrdKartu } from './KontakHrdKartu';
import { PageHeader } from '../_ui/StatTile';
import { BagianHalaman, KELAS_KARTU_HALAMAN } from '../_ui/PolaHalaman';
import InfoTekan from '../_ui/InfoTekan';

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
      {/* Pola halaman (mockup H-16, 30 November 2026): kepala satu kalimat; sisanya di ⓘ —
          dipindah, bukan dibuang. */}
      <PageHeader
        judul="Pengguna"
        keterangan={
          <>
            Akun yang bisa masuk ke dashboard HRD.
            <InfoTekan label="Tentang akun">
              Kandidat tidak punya akun. Menonaktifkan akun berlaku seketika, termasuk untuk orang yang
              sedang membuka aplikasi. Mengganti password tidak memutus sesi yang sedang berjalan.
            </InfoTekan>
          </>
        }
      />

      <div className="mt-8">
        <UserManager users={users} currentUserId={admin.id} />
      </div>

      {/* Kontak tim rekrutmen (25 November 2026) — admin saja, seperti seluruh halaman ini. */}
      <BagianHalaman
        skala="s05"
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
