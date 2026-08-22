import { requireHrd } from '@/lib/guards';
import { daftarJawaban } from '@/lib/screening-link';
import { tahapKandidat } from '@/lib/tahap';
import { tahapLabel } from '@/lib/labels';
import { PageHeader } from '../../_ui/StatTile';
import JawabanList, { type BarisJawaban } from './JawabanList';

export const dynamic = 'force-dynamic';

/**
 * Jawaban form screening yang masuk, untuk ditinjau HRD.
 *
 * Inilah gerbang sebelum link tes dikirim. Menyetujui perjanjian bukan lolos:
 * jawabannya bisa menggugurkan — gaji jauh di atas anggaran, tidak bersedia
 * ditempatkan, baru bisa mulai enam bulan lagi. Kalau tes langsung terbuka,
 * slotnya terpakai sebelum ada yang membaca.
 */
export default async function JawabanScreeningPage() {
  await requireHrd();

  const baris = await daftarJawaban();
  const sekarang = new Date();

  const items: BarisJawaban[] = baris.map((b) => {
    // Tahapnya dihitung di sini lewat fungsi yang sama yang dipakai halaman
    // lain, bukan disimpulkan sendiri dari kolom-kolomnya. Kesimpulan yang
    // disusun dua kali pasti berbeda suatu hari, dan bedanya cuma tampak sebagai
    // dua layar yang tidak sepakat.
    const tahap = tahapKandidat(
      {
        screening: {
          status: b.status,
          expiresAt: b.expiresAt,
          hasilTinjauan: b.hasilTinjauan,
        },
        // Sesi tes menang atas tahap screening. Kalau linknya sudah dibuat,
        // orang ini sudah lewat dari tahap ini.
        sesi: null,
      },
      sekarang,
    );

    return {
      id: b.id,
      tahap: tahap ? { ...tahapLabel[tahap], kunci: tahap } : null,
      status: b.status,
      dikirimKe: {
        nama: b.namaTujuan,
        email: b.emailTujuan,
        telepon: b.teleponTujuan,
      },
      diisi: {
        nama: b.namaDiisi,
        email: b.emailDiisi,
        jabatan: b.jabatanDiisi,
        posisi: b.posisiDiisi,
      },
      lowonganTerbaca: b.position
        ? { nama: b.position.name, jabatan: b.position.jabatan, posisi: b.position.posisi }
        : null,
      posisiDiketik: b.application?.positionApplied ?? null,
      formVersi: b.agreement.version,
      // Pertanyaan dari SEMUA form yang ikut di tautan itu, urut. Nomornya
      // dihitung menyeluruh, bukan per form: nomor yang berulang membuat dua
      // baris jawaban tampak menjawab pertanyaan yang sama.
      pertanyaan: b.forms.flatMap((f, fi) =>
        f.form.pertanyaan.map((p, i) => ({
          id: p.id,
          nomor: b.forms.slice(0, fi).reduce((n, x) => n + x.form.pertanyaan.length, 0) + i + 1,
          label: p.label,
          wajib: p.wajib,
        })),
      ),
      // JSONB — bentuknya diperiksa di layar, bukan dipercaya. Baris yang
      // tersimpan sebelum bentuknya berubah tidak boleh membuat halaman ini
      // gagal dibuka; yang tidak dikenali ditampilkan sebagai "tidak terbaca".
      jawaban: Array.isArray(b.jawaban) ? (b.jawaban as unknown[]) : [],
      dibuatPada: b.createdAt.toISOString(),
      berlakuSampai: b.expiresAt.toISOString(),
      pertamaDibuka: b.firstAccessAt?.toISOString() ?? null,
      dijawabPada: b.agreedAt?.toISOString() ?? null,
      ditolakPada: b.declinedAt?.toISOString() ?? null,
      alasanTolak: b.alasanTolak,
      diterbitkanOleh: b.issuedBy?.name ?? null,
      tinjauan: b.hasilTinjauan
        ? {
            hasil: b.hasilTinjauan,
            catatan: b.catatanTinjauan,
            oleh: b.reviewedBy?.name ?? null,
            pada: b.reviewedAt?.toISOString() ?? null,
          }
        : null,
      lamaranId: b.application?.id ?? null,
      sesiId: b.application?.testSessionId ?? null,
    };
  });

  const menunggu = items.filter((i) => i.tahap?.kunci === 'MENUNGGU_TINJAUAN').length;

  return (
    <main className="w-full px-6 py-6 lg:px-8">
      <PageHeader
        judul="Jawaban screening"
        keterangan={
          menunggu > 0
            ? `${menunggu} menunggu ditinjau dari ${items.length} tautan yang tercatat.`
            : `${items.length} tautan tercatat, tidak ada yang menunggu ditinjau.`
        }
      />

      <p className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm">
        Menyetujui perjanjian <strong>bukan berarti lolos</strong> — jawabannya bisa menggugurkan.
        Keputusan di halaman ini <strong>tidak mengirim surat apa pun</strong> dan{' '}
        <strong>tidak membuat link tes</strong>: link tes dibuat terpisah dari halaman{' '}
        <strong>Progress rekrutmen</strong>, supaya tes yang dikerjakan kandidat selalu tes yang
        benar-benar dipilih orang.
      </p>

      <div className="mt-6">
        <JawabanList items={items} />
      </div>
    </main>
  );
}
