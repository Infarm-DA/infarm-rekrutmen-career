import SegarkanSaatKembali from '../../SegarkanSaatKembali';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { resolveCandidateSession } from '@/lib/candidate-session';
import { sebutanLowongan } from '@/lib/lowongan';
import { JUDUL_FORMULIR_SINGKAT } from '@/lib/profil-kandidat';
import ProfileForm from './ProfileForm';
import { LogoKandidat } from '@/app/_ui/LogoKandidat';
import PemberitahuanVersi from '@/app/_ui/PemberitahuanVersi';

export const dynamic = 'force-dynamic';

async function IsiProfilePage(props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const guard = await resolveCandidateSession(params.token);
  if (!guard.ok) redirect(`/t/${params.token}`);
  if (guard.session.candidateId) redirect(`/t/${params.token}`);

  /**
   * Lowongan dan nomor WhatsApp dibaca lewat kueri TERSENDIRI, bukan dengan
   * melebarkan `resolveCandidateSession()`.
   *
   * Guard itu berjalan pada SETIAP permintaan kandidat — termasuk tiap jawaban
   * yang disimpan sepanjang tes. Menambahkan dua join di sana berarti membayar
   * ongkosnya ratusan kali demi satu halaman yang dibuka sekali.
   */
  const rinci = await prisma.testSession.findUnique({
    where: { id: guard.session.id },
    select: {
      position: { select: { name: true, jabatan: true, posisi: true } },
      applications: {
        // Yang terbaru dulu: kalau satu orang punya beberapa lamaran, nomor
        // yang paling akhir dicatat HRD yang paling mungkin benar.
        orderBy: { receivedAt: 'desc' },
        select: { phone: true, positionApplied: true, applicantName: true },
      },
    },
  });

  const posisiTerpetakan = rinci?.position ? sebutanLowongan(rinci.position) : null;
  const nomorHrd = rinci?.applications.find((a) => a.phone)?.phone ?? '';
  const posisiKetikan = rinci?.applications.find((a) => a.positionApplied)?.positionApplied ?? '';
  const namaLamaran = rinci?.applications.find((a) => a.applicantName)?.applicantName ?? '';

  return (
    <main className="mx-auto min-h-screen max-w-2xl p-6">
      <LogoKandidat className="mb-6" />
      <PemberitahuanVersi className="mb-6" />
      <h1 className="text-judul-modal font-bold text-tinta">{JUDUL_FORMULIR_SINGKAT}</h1>
      <p className="mt-1 text-dasar text-zinc-600">
        Isi dengan data yang benar. Tim rekrutmen memakainya untuk mencocokkan hasil tes dengan
        Anda.
      </p>
      <ProfileForm
        token={params.token}
        defaultName={namaLamaran}
        defaultEmail={guard.session.invitedEmail ?? ''}
        defaultPhone={nomorHrd}
        posisiTerpetakan={posisiTerpetakan}
        posisiKetikan={posisiKetikan}
      />
    </main>
  );
}

/** Muatan dari cache peramban/router diambil ulang dari server — lihat SegarkanSaatKembali. */
export default async function ProfilePage(props: { params: Promise<{ token: string }> }) {
  const isi = await IsiProfilePage(props);
  return <SegarkanSaatKembali muatan={crypto.randomUUID()}>{isi}</SegarkanSaatKembali>;
}
