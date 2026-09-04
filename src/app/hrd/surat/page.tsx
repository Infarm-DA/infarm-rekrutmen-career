import Link from 'next/link';
import { JenisSurat } from '@prisma/client';
import { requireHrd } from '@/lib/guards';
import { daftarGagal } from '@/lib/pengiriman';
import { statusPengiriman } from '@/lib/mailer';
import { formatDateTime } from '@/lib/labels';
import SuratList, { type BarisSurat } from './SuratList';

export const dynamic = 'force-dynamic';

const judulJenis: Record<JenisSurat, string> = {
  UNDANGAN_TEST: 'Undangan tes',
  PENOLAKAN_SCREENING: 'Pemberitahuan tidak lolos berkas',
  PENOLAKAN_TEST: 'Pemberitahuan tidak lolos tes',
  JADWAL_INTERVIEW: 'Undangan interview',
  JADWAL_INTERVIEW_INTERNAL: 'Jadwal interview untuk pewawancara',
  TAUTAN_SCREENING: 'Tautan form screening',
  HASIL_KE_USER: 'Hasil tes untuk user',
};

export default async function SuratPage() {
  await requireHrd();

  const [gagal, kirim] = await Promise.all([
    daftarGagal(),
    Promise.resolve(statusPengiriman()),
  ]);

  const baris: BarisSurat[] = gagal.map((d) => ({
    id: d.id,
    jenis: d.jenis,
    judulJenis: judulJenis[d.jenis],
    tujuan: d.tujuan,
    percobaan: d.percobaan,
    alasan: d.alasan,
    sebab: d.sebab,
    terakhirDicoba: formatDateTime(d.terakhirDicoba),
    testSessionId: d.testSessionId,
    // Nama diambil dari data diri kandidat kalau sudah ada, kalau belum dari
    // lamarannya. Alamat email saja tidak cukup untuk mengenali orang di daftar.
    nama:
      d.testSession?.candidate?.fullName ??
      d.application?.applicantName ??
      null,
    posisi:
      d.testSession?.candidate?.positionApplied ?? d.application?.positionApplied ?? null,
    /**
     * Undangan tes tidak bisa diulang apa adanya — tanda tangan link tidak
     * pernah disimpan, jadi mengirim ulang berarti menerbitkan link baru.
     * Ditandai di sini supaya layar bisa memperingatkan sebelum ditekan.
     */
    terbitkanLinkBaru: d.jenis === JenisSurat.UNDANGAN_TEST,
  }));

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-6">
      <Link href="/hrd" className="text-sm text-slate-500 underline">
        ← Semua kandidat
      </Link>

      <h1 className="mt-3 text-2xl font-semibold">Surat belum terkirim</h1>
      <p className="mt-1 max-w-2xl text-slate-600">
        Setiap surat yang gagal terkirim tetap tercatat di sini sampai dibereskan. Baris hilang
        dari daftar hanya kalau pengirimannya akhirnya berhasil.
      </p>

      {!kirim.smtpSiap && (
        <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>Pengaturan pengiriman email belum diisi.</strong> Semua pengiriman ulang akan
          gagal sampai <code>SMTP_*</code> dilengkapi. Periksa dengan{' '}
          <code>npm run cek:mail</code>.
        </p>
      )}

      {baris.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <p className="font-medium text-slate-700">Tidak ada surat yang tertinggal.</p>
          <p className="mt-1 text-sm text-slate-500">
            Semua surat yang pernah dikirim aplikasi sudah sampai ke tujuannya.
          </p>
        </div>
      ) : (
        <SuratList baris={baris} />
      )}
    </main>
  );
}
