import { JenisSurat } from '@prisma/client';
import { requireHrd } from '@/lib/guards';
import { daftarGagal } from '@/lib/pengiriman';
import { tujuanKirimUlang } from '@/lib/profil-kandidat';
import { statusPengiriman } from '@/lib/mailer';
import { formatDateTime } from '@/lib/labels';
import SuratList, { type BarisSurat } from './SuratList';
import { PageHeader } from '../_ui/StatTile';
import InfoTekan from '../_ui/InfoTekan';

export const dynamic = 'force-dynamic';

const judulJenis: Record<JenisSurat, string> = {
  UNDANGAN_TEST: 'Undangan tes',
  PENOLAKAN_SCREENING: 'Pemberitahuan tidak lolos', // T005: dipakai di semua tahap sejak 21/10/2026 (satu bunyi)
  PENOLAKAN_TEST: 'Pemberitahuan tidak lolos tes',
  JADWAL_INTERVIEW: 'Undangan interview',
  JADWAL_INTERVIEW_INTERNAL: 'Jadwal interview untuk pewawancara',
  TAUTAN_SCREENING: 'Link form screening',
  HASIL_KE_USER: 'Hasil tes untuk user',
  PEMBATALAN_INTERVIEW: 'Pembatalan interview untuk penilai',
};

export default async function SuratPage() {
  await requireHrd();

  const [gagal, kirim] = await Promise.all([
    daftarGagal(),
    Promise.resolve(statusPengiriman()),
  ]);

  const baris: BarisSurat[] = gagal.map((d) => {
    // Alamat yang BENAR-BENAR akan dipakai "Kirim ulang" (hotfix T001) — fungsi
    // yang sama dengan pengirimnya, jadi jendela penegasan tidak menyebut
    // alamat lain dari tujuan suratnya.
    const tujuan = tujuanKirimUlang(d);
    const berubah = tujuan.trim().toLowerCase() !== d.tujuan.trim().toLowerCase();
    return {
    id: d.id,
    jenis: d.jenis,
    judulJenis: judulJenis[d.jenis],
    tujuan,
    tujuanLama: berubah ? d.tujuan : null,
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
    };
  });

  return (
    <div>
      {/* PageHeader yang sama dengan halaman menu lain, tanpa tautan
          "← Semua kandidat" di atasnya (21 Oktober 2026): halaman ini salah
          satu menu bilah atas, dan tautan itu menurunkan judulnya sebaris
          dibanding halaman lain — terasa melompat saat berpindah menu. */}
      <PageHeader
        judul="Surat belum terkirim"
        keterangan={
          <>
            Surat yang gagal terkirim tercatat di sini sampai berhasil dikirim ulang.
            {/* Satu kalimat + ⓘ (mockup H-04, 28 November 2026). Kalimat "Terkirim ≠ sampai"
                WAJIB tetap terbaca — dipindah ke ⓘ, bukan dibuang (lihat catatan di bawah). */}
            <InfoTekan label="Arti terkirim">
              “Terkirim” berarti diterima server email, belum tentu sampai. Kalau kandidat diam, periksa ejaan
              alamatnya lewat <strong>Detail kandidat → Edit</strong>.
            </InfoTekan>
          </>
        }
      />

      {/**
       * BATAS DAFTAR INI DIKATAKAN, bukan didiamkan (7 September 2026).
       *
       * "Terkirim" di aplikasi ini berarti *diterima server email*, bukan
       * *sampai ke orangnya*. Selisih itu bukan soal teori: alamat salah ketik
       * yang domainnya benar (`budii@gmail.com`) DITERIMA server Gmail, jadi
       * suratnya tercatat berhasil dan tidak pernah muncul di daftar ini —
       * sementara pantulannya datang belakangan ke kotak masuk Infarm, yang
       * tidak dibaca aplikasi.
       *
       * Sudah terjadi sekali, dan yang menemukannya HRD setelah kandidatnya
       * diam berhari-hari. Daftar yang kosong lalu terbaca sebagai "semuanya
       * beres" adalah cara paling mudah kejadian itu terulang.
       */}
      {/* Selebar konten halaman (26 Oktober 2026) — kotak sempit memanjang ke bawah
          dan mendorong "Tidak ada surat yang tertinggal" jauh dari judulnya. */}

      {!kirim.smtpSiap && (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-isi text-amber-900">
          <strong>Pengaturan pengiriman email belum diisi.</strong> Kirim ulang akan selalu gagal
          sampai pengembang mengisi pengaturan SMTP.
        </p>
      )}

      {baris.length === 0 ? (
        <div className="mt-6 rounded-xl border border-zinc-100 bg-white shadow-kartu p-10 text-center">
          <p className="font-medium text-tinta">Tidak ada surat yang tertinggal.</p>
          {/* Kalimat lamanya berbunyi "semua surat sudah sampai ke tujuannya",
              dan itu menjanjikan sesuatu yang tidak bisa diketahui aplikasi:
              yang tercatat cuma diterima-tidaknya oleh server email. */}
          <p className="mt-1 text-isi text-tinta-redup">
            Tidak ada surat yang ditolak server email.
          </p>
        </div>
      ) : (
        <SuratList baris={baris} />
      )}
    </div>
  );
}
