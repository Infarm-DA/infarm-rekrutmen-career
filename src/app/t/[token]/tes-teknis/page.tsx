import Link from 'next/link';
import { bukaTesTeknisKandidat } from '@/lib/tes-teknis-kandidat';
import { bacaSementara } from '@/lib/isian-sementara';
import FormScreeningKandidat from '@/app/s/[token]/FormScreeningKandidat';
import { LogoKandidat } from '@/app/_ui/LogoKandidat';
import PemberitahuanVersi from '@/app/_ui/PemberitahuanVersi';
import { kelasTombol } from '@/app/hrd/_ui/Tombol';

export const dynamic = 'force-dynamic';

/**
 * Tes teknis ALUR GABUNG (9i Tahap 6) — dibuka dari link `/t/` yang sama dengan
 * psikotes. Gerbangnya `bukaTesTeknisKandidat()`, sama dengan route jawabannya:
 * tes teknis terkunci sampai semua psikotes selesai, dan masa berlakunya milik
 * sesi. Tanpa batas waktu sendiri (9i butir 18).
 *
 * Membuka halaman ini TIDAK mengubah apa pun — alasan yang sama dengan `/s/`.
 * Isian baku tidak ditampilkan: diisi server dari data diri.
 */
export default async function HalamanTesTeknis({ params }: { params: { token: string } }) {
  const buka = await bukaTesTeknisKandidat(params.token);
  const kembali = `/t/${params.token}`;

  if (!buka.ok) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center p-6">
        <div className="w-full rounded-xl border border-zinc-100 bg-white p-6 shadow-kartu">
          <LogoKandidat className="mb-4" />
          <h1 className="mb-2 text-judul-modal font-bold text-tinta">
            {buka.alasan === 'SUDAH_DIJAWAB' ? 'Tes teknis sudah terkirim' : 'Tes teknis belum bisa dibuka'}
          </h1>
          <p className="text-zinc-600">{buka.pesan}</p>
          {buka.alasan !== 'KEDALUWARSA' && buka.alasan !== 'DIBATALKAN' && (
            <Link href={kembali} className={kelasTombol('sekunder', 'sedang', 'mt-4')}>
              Kembali ke daftar tes
            </Link>
          )}
        </div>
      </main>
    );
  }

  const { tautan, baku, pilihan, sesi } = buka;
  const sementara = bacaSementara(tautan.isianSementara, 0);

  return (
    <>
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        <PemberitahuanVersi jenis="formulir" className="mt-6" />
      </div>
      <FormScreeningKandidat
        token={params.token}
        naskah={null}
        forms={tautan.forms.map((f) => ({
          judul: f.form.judul,
          versi: f.form.version,
          ujian: true,
          petunjuk: f.form.petunjuk,
          bernomor: true,
          pertanyaan: f.form.pertanyaan.map((p) => ({
            id: p.id,
            label: p.label,
            bentuk: p.bentuk,
            hint: p.hint,
            pilihan: p.pilihan,
            wajib: p.wajib,
            tautanBahan: p.tautanBahan,
            berulang: p.berulang,
            maksBaris: p.maksBaris,
          })),
        }))}
        isianBaku={[]}
        pilihan={pilihan}
        awal={baku}
        berlakuSampai={tanggalJam(sesi.expiresAt)}
        sementara={sementara ? { isian: { ...sementara.isian, ...baku }, langkah: 0 } : null}
        tesTeknis={{ alamat: `/api/candidate/${params.token}/tes-teknis`, kembali }}
      />
    </>
  );
}

/** Tenggat dalam WIB — masa berlaku SESI, bukan kolom tautannya. */
function tanggalJam(d: Date): string {
  return `${new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(d)} WIB`;
}
