import SegarkanSaatKembali from '../../SegarkanSaatKembali';
import PencatatPengerjaan from '../PencatatPengerjaan';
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
async function IsiHalamanTesTeknis(props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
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
            <a href={kembali} className={kelasTombol('sekunder', 'sedang', 'mt-4')}>
              Kembali ke daftar tes
            </a>
          )}
        </div>
      </main>
    );
  }

  const { tautan, baku, pilihan } = buka;
  const sementara = bacaSementara(tautan.isianSementara, 0);

  return (
    <>
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        <PemberitahuanVersi jenis="formulir" className="mt-6" />
      </div>
      {/* Catatan pengerjaan (putaran 4): mulai, keluar halaman, tempel teks per soal. */}
      <PencatatPengerjaan alamat={`/api/candidate/${params.token}/tes-teknis/catat`} tempel mulai />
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
        // Tanpa tanggal & jam batas asli (keputusan pemilik 20 November 2026): undangan
        // psikotes sengaja menulis "24 jam", dan halaman di dalam link yang sama tidak
        // boleh membuka batas aslinya. Batasnya tetap dijaga server lewat sesi.
        berlakuSampai={null}
        sementara={sementara ? { isian: { ...sementara.isian, ...baku }, langkah: 0 } : null}
        tesTeknis={{ alamat: `/api/candidate/${params.token}/tes-teknis`, kembali }}
      />
    </>
  );
}

/** Muatan dari cache peramban/router diambil ulang dari server — lihat SegarkanSaatKembali. */
export default async function HalamanTesTeknis(props: { params: Promise<{ token: string }> }) {
  const isi = await IsiHalamanTesTeknis(props);
  return <SegarkanSaatKembali muatan={crypto.randomUUID()}>{isi}</SegarkanSaatKembali>;
}
