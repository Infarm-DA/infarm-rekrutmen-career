import { StatusScreening } from '@prisma/client';
import { bukaTautan, catatAkses, pesanTolak, pilihanLowongan, tautanFormulirDataDiri } from '@/lib/screening-link';
import { isianBakuUntuk, type IsianKandidat, type NilaiJawaban } from '@/lib/screening';
import FormScreeningKandidat from './FormScreeningKandidat';
import PemberitahuanVersi from '@/app/_ui/PemberitahuanVersi';

export const dynamic = 'force-dynamic';

/**
 * Halaman screening untuk kandidat — dibuka dari tautan yang dikirim HRD lewat
 * WhatsApp.
 *
 * TIDAK lewat `middleware.ts`, sama seperti `/t/**`: yang menjaganya adalah
 * tanda tangan pada tautannya, diperiksa tiap permintaan. Kandidat tidak punya
 * akun dan tidak seharusnya punya.
 *
 * Membuka halaman ini TIDAK mengubah apa pun selain catatan akses. Pemindai
 * antivirus dan penyaring spam membuka setiap tautan di dalam pesan sebelum
 * orangnya sempat membaca; kalau membuka saja sudah berakibat, satu klik mesin
 * bisa mematikan lamaran orang tanpa ada yang tahu.
 */
export default async function HalamanScreening({ params }: { params: { token: string } }) {
  const hasil = await bukaTautan(params.token);

  if (!hasil.ok) {
    const t = hasil.tautan;
    const dijawab =
      t?.status === StatusScreening.SETUJU
        ? t.agreedAt
        : t?.status === StatusScreening.TIDAK_BERSEDIA
          ? t.declinedAt
          : null;

    return (
      <Kartu judul={hasil.alasan === 'SUDAH_DIJAWAB' ? 'Jawaban sudah terkirim' : 'Tidak dapat melanjutkan'}>
        <p className="text-zinc-600">{pesanTolak(hasil.alasan)}</p>

        {dijawab && (
          <p className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-dasar text-zinc-600">
            Jawaban Anda tercatat pada <strong>{tanggalPanjang(dijawab)}</strong>.
            {t?.status === StatusScreening.TIDAK_BERSEDIA &&
              (t.agreement && t.namaDiisi
                ? ' Anda tidak menyetujui SoW. Jawaban Anda tetap diterima dan akan ditinjau tim rekrutmen.'
                : ' Anda menyatakan tidak bersedia melanjutkan.')}
          </p>
        )}

        {/* Naskah yang sudah disetujui tetap bisa dibaca ulang. Orang yang
            terikat pada sebuah dokumen berhak membacanya kembali, dan
            menyembunyikannya setelah tombol ditekan justru membuat
            persetujuannya terasa seperti jebakan. */}
        {t?.status === StatusScreening.SETUJU && t.agreement && (
          <details className="mt-4">
            <summary className="cursor-pointer text-dasar font-medium text-brand-800">
              Baca ulang SoW yang Anda setujui
            </summary>
            <div className="mt-2 max-h-80 overflow-y-auto whitespace-pre-wrap rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-dasar leading-relaxed text-zinc-700">
              {t.agreement.naskah}
            </div>
          </details>
        )}
      </Kartu>
    );
  }

  const { tautan } = hasil;
  await catatAkses(tautan.id);

  const pilihan = await pilihanLowongan();

  // Nama & email diisikan dari lamaran supaya kandidat cukup mengoreksi.
  // Dibiarkan bisa diubah dengan sengaja: mengunci berarti melarang orang
  // memberi tahu kalau alamatnya keliru — dan ke alamat itulah link tes dikirim.
  const awal = {
    nama: tautan.namaDiisi ?? tautan.namaTujuan ?? '',
    email: tautan.emailDiisi ?? tautan.emailTujuan ?? '',
    jabatan: tautan.position?.jabatan ?? '',
    posisi: tautan.position?.posisi ?? '',
    // Nomor WhatsApp (K-K) — dari tautannya, yang diterbitkan dengan
    // `nomorKandidat()` lamaran itu.
    telepon: tautan.teleponDiisi ?? tautan.teleponTujuan ?? '',
  };
  const dataDiri = tautanFormulirDataDiri(tautan);
  const sementara = dataDiri ? bacaSementara(tautan.isianSementara, tautan.langkahTerakhir) : null;

  return (
    <>
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        <PemberitahuanVersi jenis="formulir" className="mt-6" />
      </div>
      <FormScreeningKandidat
        token={params.token}
        /* Null kalau lowongannya memang tidak memakai naskah ketentuan
           (28 Agustus 2026). Halamannya tetap tampil dan tetap bisa dikirim —
           yang hilang cuma bagian perjanjiannya. */
        naskah={
          tautan.agreement
            ? {
                judul: tautan.agreement.judul,
                versi: tautan.agreement.version,
                isi: tautan.agreement.naskah,
                labelSetuju: tautan.agreement.labelSetuju,
                labelTolak: tautan.agreement.labelTolak,
              }
            : null
        }
        /* Beberapa form dalam SATU tautan (22 Agustus 2026). Urutannya dibekukan
           saat tautan diterbitkan, jadi yang di layar sama dengan yang dicatat —
           dan nomor pertanyaannya dihitung menyeluruh, bukan per form, supaya
           pesan "pertanyaan 2 belum dijawab" hanya menunjuk satu kotak. */
        forms={tautan.forms.map((f) => ({
          judul: f.form.judul,
          versi: f.form.version,
          ujian: f.form.peran === 'UJIAN',
          petunjuk: f.form.peran === 'UJIAN' ? f.form.petunjuk : null,
          bernomor: f.form.peran !== 'FORM',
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
        isianBaku={isianBakuUntuk(dataDiri ? 'FORM' : 'PRESCREENING').map((i) => ({ kunci: i.kunci, label: i.label }))}
        pilihan={pilihan}
        awal={awal}
        berlakuSampai={tanggalPanjang(tautan.expiresAt)}
        dataDiri={dataDiri}
        sementara={sementara}
      />
    </>
  );
}

/**
 * Isian sementara (K-I) dibaca DENGAN HATI-HATI — JSONB yang ditulis halaman
 * ini sendiri, tapi bentuk yang tidak dikenal tidak boleh membuat halaman
 * gagal dibuka: yang tidak terbaca dibuang, kandidat mulai dari langkah awal.
 */
function bacaSementara(isi: unknown, langkah: number | null): { isian: IsianKandidat; langkah: number } | null {
  if (!isi || typeof isi !== 'object') return null;
  const o = isi as Record<string, unknown>;
  const teks = (x: unknown) => (typeof x === 'string' ? x : '');
  const nilai = (x: unknown): NilaiJawaban =>
    typeof x === 'string' ? x : Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : null;
  const satu = (x: unknown) => {
    const j = (x ?? {}) as Record<string, unknown>;
    return typeof j.questionId === 'string' ? { questionId: j.questionId, nilai: nilai(j.nilai) } : null;
  };
  const jawaban = (Array.isArray(o.jawaban) ? o.jawaban : []).flatMap((x) => {
    const s = satu(x);
    if (!s) return [];
    const b = (x as Record<string, unknown>).baris;
    if (Array.isArray(b)) {
      return [{ ...s, baris: b.map((r) => (Array.isArray(r) ? r.map(satu).filter((y): y is NonNullable<typeof y> => y !== null) : [])) }];
    }
    return [s];
  });
  return {
    isian: {
      nama: teks(o.nama),
      email: teks(o.email),
      jabatan: teks(o.jabatan),
      posisi: teks(o.posisi),
      telepon: teks(o.telepon),
      jawaban,
    },
    langkah: langkah ?? 0,
  };
}

function Kartu({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center p-6">
      <div className="w-full rounded-xl border border-zinc-100 bg-white p-6 shadow-kartu">
        <h1 className="mb-2 text-judul-modal font-bold text-tinta">{judul}</h1>
        {children}
      </div>
    </main>
  );
}

/**
 * Tanggal dalam WIB, bukan zona server.
 *
 * Vercel berjam UTC. Tautan yang berlaku sampai "27 Agustus" akan tertulis
 * 26 Agustus bagi pembacanya kalau jam UTC dipakai apa adanya pada sore hari —
 * dan yang kecewa adalah orang yang datang di hari terakhir.
 */
function tanggalPanjang(d: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeZone: 'Asia/Jakarta',
  }).format(d);
}

