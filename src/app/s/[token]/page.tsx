import { JenisTautan, StatusScreening } from '@prisma/client';
import { bukaTautan, catatAkses, pesanTolak, pilihanLowongan, tautanFormulirDataDiri } from '@/lib/screening-link';
import { isianBakuUntuk } from '@/lib/screening';
import { bacaSementara } from '@/lib/isian-sementara';
import FormScreeningKandidat from './FormScreeningKandidat';
import FormDataDiri from './FormDataDiri';
import { syaratPerId } from '@/lib/syarat-tampil';
import { bacaTata } from '@/lib/tata-isian';
import { isiDariFormulirTes } from '@/lib/isi-dari-tes';
import { jadwalUntukKandidat } from '@/lib/jadwal-kandidat';
import PemberitahuanVersi from '@/app/_ui/PemberitahuanVersi';
import { prisma } from '@/lib/prisma';
import { KontakHrd } from '@/app/_ui/KontakHrd';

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
export default async function HalamanScreening(props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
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
        {hasil.alasan !== 'SUDAH_DIJAWAB' && <KontakHrd className="mt-2" />}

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

  /**
   * T043 (keputusan pemilik 16 November 2026): kandidat yang sudah mengisi
   * formulir data diri singkat di /t tidak ditanya ulang nama, email, dan nomor
   * WhatsApp-nya. Nilainya diambil dari isian itu dan tetap terkirim bersama
   * jawaban (server memeriksanya seperti biasa).
   */
  const sesiDataDiri = dataDiri
    ? (
        await prisma.screeningSubmission.findUnique({
          where: { id: tautan.id },
          select: {
            application: {
              select: {
                testSession: {
                  select: {
                    interviewAt: true,
                    candidate: {
                      // Formulir data diri lengkap (26 Nov 2026): empat isian terisi
                      // dari formulir tes. Hanya DIBACA — Candidate tidak ditimpa.
                      select: { fullName: true, email: true, phone: true, birthDate: true, gender: true, lastEducation: true, major: true },
                    },
                  },
                },
              },
            },
          },
        })
      )?.application?.testSession ?? null
    : null;
  const pertama = sesiDataDiri?.candidate ?? null;
  if (pertama) {
    awal.nama = pertama.fullName;
    awal.email = pertama.email;
    if (pertama.phone) awal.telepon = pertama.phone;
  }
  const sementara = dataDiri ? bacaSementara(tautan.isianSementara, tautan.langkahTerakhir) : null;

  if (dataDiri) {
    // Formulir data diri lengkap (26 Nov 2026): berlangkah + daftar langkah,
    // "tampil hanya jika…", periksa ulang. Syarat menunjuk nomor urut DI FORM-nya.
    const formsDd = tautan.forms.map((f) => {
      const syarat = syaratPerId(f.form.pertanyaan);
      return {
        judul: f.form.judul,
        versi: f.form.version,
        ujian: false,
        petunjuk: null,
        bernomor: false,
        pertanyaan: f.form.pertanyaan.map((p) => ({
          id: p.id,
          label: p.label,
          bentuk: p.bentuk,
          hint: p.hint,
          pilihan: p.pilihan,
          wajib: p.wajib,
          tautanBahan: null,
          berulang: p.berulang,
          maksBaris: p.maksBaris,
          syarat: syarat.get(p.id) ?? null,
          subBagian: p.subBagian,
          tata: bacaTata(p.tata),
        })),
      };
    });
    return (
      <>
        <div className="mx-auto max-w-[960px] px-3 sm:px-6">
          <PemberitahuanVersi jenis="formulir" className="mt-6" />
        </div>
        <FormDataDiri
          alamat={`/api/screening/${params.token}`}
          forms={formsDd}
          isianBaku={isianBakuUntuk('FORM').map((i) => ({ kunci: i.kunci, label: i.label }))}
          pilihan={pilihan}
          awal={awal}
          sudahDiisiPertama={pertama !== null}
          sementara={sementara}
          dariTes={isiDariFormulirTes(formsDd.flatMap((f) => f.pertanyaan), pertama)}
          berlakuSampai={
            tautan.expiresAt
              .toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' })
              .replace(':', '.') + ' WIB'
          }
          jadwal={jadwalUntukKandidat(sesiDataDiri?.interviewAt ?? null)}
        />
      </>
    );
  }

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
        sudahDiisiPertama={pertama !== null}
        tesTeknisLama={tautan.jenis === JenisTautan.UJIAN}
        sementara={sementara}
      />
    </>
  );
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

