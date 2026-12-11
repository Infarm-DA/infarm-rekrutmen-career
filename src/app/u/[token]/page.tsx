import { hasilAttempt } from '@/lib/hasil-rujukan-baca';
import { formatTanggalAngka } from '@/lib/labels';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  parseResultToken,
  verifyResultHash,
  verifyResultSignature,
} from '@/lib/hasil-token';
import { bagianIzin, punyaInterview, ujianTampilDiTautan } from '@/lib/hasil-user';
import { KALIMAT_RINGKASAN_USER, LABEL_RINGKASAN_USER } from '@/lib/ai/ai-aturan';
import { kunciPenilaianSesi, penilaiSesi, tautanLembarHidup } from '@/lib/lembar-kandidat';
import PenilaianInterview from './PenilaianInterview';
import KotakJadwal from './KotakJadwal';
import { sebutanLowongan } from '@/lib/lowongan';
import { IconGembok } from '@/app/hrd/_ui/Icons';
import { sebutanVersi } from '@/lib/norma';
import { kunciTafsir, tafsirUntukHasil } from '@/lib/tafsir-simpan';
import { PENGANTAR_DESKRIPSI_DISC_USER, ProfilHasil, bacaDeskripsiKepribadian } from '@/app/hrd/_ui/ProfilHasil';
import { bacaNilaiJawaban, susunBarisJawaban, type BarisJawaban } from '@/lib/screening-tampil';
import TampilanDataDiri from '@/app/hrd/_ui/TampilanDataDiri';
import { PanelTab, type ButirHasil } from './PanelTab';
import PemberitahuanVersi from '@/app/_ui/PemberitahuanVersi';
import { penilaianDibuka } from '@/lib/penilaian-interview';
import { KontakHrd } from '@/app/_ui/KontakHrd';

export const dynamic = 'force-dynamic';

/**
 * Halaman hasil tes untuk USER departemen pengguna — TANPA LOGIN.
 *
 * Jalur otentikasi keempat, di luar `middleware.ts` seperti `/t/**` dan `/s/**`.
 *
 * ## Isinya dibaca LANGSUNG, tidak dibekukan
 *
 * Inilah yang memenuhi aturan HRD 4 September 2026: hasil dikirim bertahap —
 * psikotes dulu, ujian tulis menyusul — dan kiriman kedua ikut memuat yang
 * pertama. Halaman ini selalu menampilkan apa pun yang sudah ada, jadi
 * "kumulatif" bukan sesuatu yang perlu dijahit; ia sifat halamannya.
 *
 * ## Formulir data diri IKUT (keputusan pemilik 27 November 2026)
 *
 * Membalik keputusan lama ("form kandidat tidak ditampilkan"): SELURUH formulir
 * data diri yang sudah dikirim kandidat tampil untuk setiap pemegang tautan /u,
 * termasuk alamat, keluarga, dan gaji. Yang tetap TIDAK ikut: keputusan &
 * catatan HRD, peninjau, dan tujuan kiriman — lihat `FORMULIR_UNTUK_USER`.
 * Akibat yang diterima: tautan tanpa login yang bocor membawa data pribadi itu.
 *
 * ## Membuka tidak mengubah apa pun
 *
 * Kecuali `firstAccessAt` / `lastAccessAt`. Pemindai antivirus dan penyaring
 * spam membuka setiap tautan di dalam pesan sebelum orangnya sempat membaca;
 * kalau membuka saja sudah berakibat, satu klik mesin sudah mengubah keadaan.
 */

/**
 * Keputusan prescreening yang boleh dibaca user (Tahap H2, 23 Oktober 2026).
 *
 * HANYA keputusan, sikap SoW (mode aplikasi), dan tanggalnya. `sowDicatat`
 * mode WhatsApp ikut tidak diambil sejak 30 Oktober 2026 (9g). `catatanTinjauan`, peninjaunya,
 * dan `jawaban` SENGAJA tidak ada di sini — saringannya di KUERI, bukan di
 * tampilan: yang tidak diambil tidak bisa ikut terserialisasi ke halaman ini.
 * `satisfies` memastikan tidak ada yang menambah kolom diam-diam.
 */
const PRESCREENING_UNTUK_USER = {
  jenis: true,
  status: true,
  agreementId: true,
  hasilTinjauan: true,
  reviewedAt: true,
} satisfies Prisma.ScreeningSubmissionSelect;

/**
 * Formulir data diri kandidat yang boleh dibaca user (keputusan pemilik
 * 27 November 2026 — membalik "form kandidat tidak pernah ikut ke user"):
 * SELURUH formulir, untuk SETIAP pemegang tautan /u yang masih berlaku.
 *
 * Yang diambil hanya pertanyaan + jawaban kandidat. Keputusan/catatan HRD,
 * peninjau, penerbit, alamat & nomor TUJUAN kiriman, dan IP tidak ada di sini —
 * saringannya di KUERI, sama dengan prescreening di atas.
 */
const FORMULIR_UNTUK_USER = {
  id: true,
  status: true,
  expiresAt: true,
  createdAt: true,
  firstAccessAt: true,
  agreedAt: true,
  declinedAt: true,
  namaDiisi: true,
  emailDiisi: true,
  jabatanDiisi: true,
  posisiDiisi: true,
  teleponDiisi: true,
  jawaban: true,
  forms: {
    orderBy: { sequence: 'asc' },
    select: {
      form: {
        select: {
          judul: true,
          version: true,
          peran: true,
          pertanyaan: {
            orderBy: { sequence: 'asc' },
            select: {
              id: true,
              sequence: true,
              label: true,
              bentuk: true,
              wajib: true,
              pilihan: true,
              berulang: true,
              maksBaris: true,
              syarat: true,
              subBagian: true,
              hint: true,
              tata: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.ScreeningSubmissionSelect;

const LABEL_KEPUTUSAN: Record<string, string> = {
  LANJUT: 'Lanjut ke tahap berikutnya',
  CADANGAN: 'Cadangan',
  TIDAK_LOLOS: 'Tidak lolos',
};

/**
 * Sikap SoW mode aplikasi. Mode WhatsApp: null — sikap SoW tidak dicatat lagi,
 * dan yang tercatat dari pop-up lama disembunyikan (keputusan 9g, 30 Oktober
 * 2026), jadi barisnya tidak digambar.
 */
function sikapSow(p: { jenis: string; status: string; agreementId: string | null }): string | null {
  if (p.jenis === 'PRESCREENING_WA') return null;
  if (!p.agreementId) return 'Tidak memakai SoW';
  if (p.status === 'SETUJU') return 'Setuju';
  if (p.status === 'TIDAK_BERSEDIA') return 'Tidak bersedia';
  return 'Belum menjawab';
}

function Pesan({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto min-h-screen max-w-2xl p-6">
      <div className="mt-10 rounded-xl border border-zinc-100 bg-white p-6 shadow-kartu">
        <h1 className="text-judul-modal font-bold text-tinta">{judul}</h1>
        {/* div, bukan p: baris kontak (T044) adalah paragrafnya sendiri. */}
        <div className="mt-2 text-dasar text-tinta-redup">{children}</div>
      </div>
    </main>
  );
}

export default async function HalamanHasilUser(props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const parsed = parseResultToken(params.token);
  /**
   * Tanda tangan diperiksa SEBELUM menyentuh database. Tautan yang dikarang
   * tidak boleh sampai jadi satu kueri pun — dan pesannya sengaja tidak
   * membedakan "tidak ada" dari "tanda tangannya salah".
   */
  if (!parsed || !verifyResultSignature(parsed.tokenId, parsed.signature)) {
    return (
      <Pesan judul="Link tidak dikenali">
        Alamatnya mungkin terpotong saat disalin. Coba buka langsung dari email yang Anda terima,
        atau hubungi tim rekrutmen Infarm.
        <KontakHrd className="mt-2" tanpaKueri />
      </Pesan>
    );
  }

  const tautan = await prisma.resultLink.findUnique({
    where: { tokenId: parsed.tokenId },
    select: {
      id: true,
      tokenHash: true,
      nama: true,
      expiresAt: true,
      revokedAt: true,
      firstAccessAt: true,
      // Footer "Dikirim … · <tanggal kirim>" (M3).
      lastSentAt: true,
      bagian: true,
      // Lapis kedua atas pencabutan (H7b): user yang dinonaktifkan ditolak
      // walau tautannya — entah kenapa — belum bertanda dicabut.
      positionUser: { select: { isActive: true } },
      berlakuIkutProses: true,
      testSessionId: true,
      // Ringkasan AI yang dibekukan saat Kirim hasil ke user (putaran 5). Kosong = halaman seperti dulu.
      ringkasanAi: { select: { isi: true } },
      /**
       * Hasil psikotes yang DIBEKUKAN saat dikirim (21 Oktober 2026). Tautan
       * yang `dibekukanPada`-nya terisi membaca HANYA ini — angka yang dulu
       * dibacakan ke user tidak berubah diam-diam karena norma baru.
       */
      dibekukanPada: true,
      hasilTerkirim: {
        select: {
          testResultId: true,
          summary: true,
          normTable: { select: { name: true, version: true, effectiveFrom: true, createdAt: true } },
          // Versi tafsir saat dibekukan — kalimat Kraepelin & CFIT ikut versi itu.
          tafsirVersiId: true,
          tafsirVersi: { select: { versi: true } },
          // A1: salinan yang diganti hitung ulang norma ("perbarui juga yang terkirim").
          sumber: true,
          diperbaruiPada: true,
        },
      },
      testSession: {
        select: {
          id: true,
          candidate: { select: { fullName: true } },
          invitedEmail: true,
          // "tes selesai <tanggal>" di kepala halaman (M3).
          completedAt: true,
          // Lembar Kandidat: jadwal interview untuk kepala halaman & tab penilaian.
          interviewAt: true,
          interviewLocation: true,
          // Kotak "Jadwal interview Anda" (9j butir 8): lama & Online/Offline.
          interviewMinutes: true,
          interviewJenis: true,
          position: { select: { name: true, jabatan: true, posisi: true } },
          attempts: {
            orderBy: { sequence: 'asc' },
            select: {
              id: true,
              testDefinitionId: true,
              testDefinition: {
                select: { code: true, name: true, type: true, scoringMethod: true },
              },
              result: {
                select: {
                  id: true,
                  summary: true,
                  warnings: true,
                  calculatedAt: true,
                  normTable: { select: { name: true, version: true, effectiveFrom: true, createdAt: true } },
                  tafsirVersiId: true,
                  tafsirVersi: { select: { versi: true } },
                },
              },
              // Hasil psikotes LAMA dipakai (27 Nov 2026): /u menampilkan hasil yang dipakai.
              hasilDari: {
                select: {
                  result: {
                    select: {
                      id: true,
                      summary: true,
                      warnings: true,
                      calculatedAt: true,
                      normTable: { select: { name: true, version: true, effectiveFrom: true, createdAt: true } },
                      tafsirVersiId: true,
                      tafsirVersi: { select: { versi: true } },
                    },
                  },
                },
              },
            },
          },
          applications: {
            select: {
              /**
               * Ujian tulis yang sudah dijawab. Yang diambil HANYA pertanyaan
               * dan jawabannya.
               *
               * Sengaja TIDAK memakai `IsiJawabanScreening` milik HRD, walau
               * tampilannya mirip: komponen itu menerima seluruh baris kiriman,
               * dan baris itu membawa `hasilTinjauan`, `catatanTinjauan`, serta
               * nama peninjaunya. Semuanya akan ikut terserialisasi ke halaman
               * ini — tidak terlihat di layar, tapi terbaca oleh siapa pun yang
               * membuka sumber halamannya. Catatan internal HRD tentang seorang
               * pelamar adalah hal terakhir yang boleh sampai ke tangan user.
               */
              applicantName: true,
              screenings: {
                where: { jenis: 'UJIAN', status: 'SETUJU' },
                orderBy: { agreedAt: 'desc' },
                // Lebih dari satu: yang terbaru bisa saja dijawab SESUDAH kiriman
                // terakhir dan belum boleh tampil (`ujianTampilDiTautan()`).
                take: 5,
                select: {
                  id: true,
                  agreedAt: true,
                  jawaban: true,
                  forms: {
                    orderBy: { sequence: 'asc' },
                    select: {
                      form: {
                        select: {
                          judul: true,
                          peran: true,
                          pertanyaan: {
                            orderBy: { sequence: 'asc' },
                            select: { id: true, label: true, bentuk: true },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!tautan || !verifyResultHash(parsed.signature, tautan.tokenHash)) {
    return (
      <Pesan judul="Link tidak dikenali">
        Link ini sudah tidak ada. Hubungi tim rekrutmen Infarm kalau masih perlu.
        <KontakHrd className="mt-2" />
      </Pesan>
    );
  }

  /**
   * Kedaluwarsa, dicabut, dan user dinonaktifkan berbunyi SAMA, dan sebabnya
   * sengaja tidak disebut (H7b): yang aksesnya dicabut tidak perlu diberi tahu
   * kenapa, dan kalimat yang berbeda per sebab membocorkannya. Cap akses juga
   * tidak ditulis — yang ditolak bukan "membuka".
   */
  // Satu gerbang untuk halaman & route penilaian — termasuk tautan penilai
  // yang berlaku selama proses kandidat berjalan (Lembar Kandidat, T7).
  if (!(await tautanLembarHidup(tautan))) {
    return (
      <Pesan judul="Link sudah tidak berlaku">
        Hubungi tim rekrutmen Infarm bila Anda masih membutuhkannya.
        <KontakHrd className="mt-2" />
      </Pesan>
    );
  }

  /**
   * Jejak akses. `firstAccessAt` hanya diisi sekali — "belum pernah dibuka"
   * adalah satu-satunya pertanda awal bahwa tautannya tidak sampai, dan
   * menimpanya menghapus keterangan itu.
   */
  await prisma.resultLink.update({
    where: { id: tautan.id },
    data: {
      lastAccessAt: new Date(),
      ...(tautan.firstAccessAt ? {} : { firstAccessAt: new Date() }),
    },
  });

  const sesi = { ...tautan.testSession, attempts: tautan.testSession.attempts.map((a) => ({ ...a, result: hasilAttempt(a) })) };
  // Tanpa jatuh-balik ke email undangan: kontak kandidat tidak pernah tampil di /u (aturan E).
  const namaKandidat = sesi.candidate?.fullName ?? sesi.applications[0]?.applicantName ?? 'Kandidat';
  const posisi = sesi.position ? sebutanLowongan(sesi.position) : null;

  /**
   * Bagian yang boleh dibaca lewat tautan INI (Tahap H2) — dipilih HRD saat
   * mengirim. Tautan lama (kolom kosong) tetap psikotes + ujian, persis yang
   * dulu terbaca. Bagian di luar izin tidak sekadar disembunyikan: isinya tidak
   * pernah disusun ke halaman.
   */
  const izin = bagianIzin(tautan.bagian);
  /**
   * Psikotes yang ditampilkan (21 Oktober 2026, keputusan HRD):
   *
   * - tautan BEKU → hanya hasil yang benar-benar dikirim, dari salinannya.
   *   Tes yang selesai sesudah kiriman terakhir belum tampil sampai HRD
   *   mengirim lagi — yang dilihat user persis yang dikirimkan kepadanya.
   * - tautan lama (belum dipindah) → hasil terkini, seperti sebelumnya.
   */
  const bekuPer = new Map(tautan.hasilTerkirim.map((h) => [h.testResultId, h]));
  const sudahDihitung = !izin.includes('PSIKOTES')
    ? []
    : tautan.dibekukanPada
      ? sesi.attempts.flatMap((a) => {
          const h = a.result ? bekuPer.get(a.result.id) : undefined;
          return h ? [{ ...a, tampil: { summary: h.summary, normTable: h.normTable, tafsirVersiId: h.tafsirVersiId, tafsirVersi: h.tafsirVersi } }] : [];
        })
      : sesi.attempts.flatMap((a) =>
          a.result
            ? [{ ...a, tampil: { summary: a.result.summary, normTable: a.result.normTable, tafsirVersiId: a.result.tafsirVersiId, tafsirVersi: a.result.tafsirVersi } }]
            : [],
        );
  const isiTafsir = await tafsirUntukHasil(
    sudahDihitung.map((a) => ({
      tafsirVersiId: a.tampil.tafsirVersiId,
      testDefinitionId: a.testDefinitionId,
      scoringMethod: a.testDefinition.scoringMethod,
    })),
  );
  // Tes teknis ikut DIBEKUKAN (9i butir 8, Tahap 9): di tautan beku hanya yang
  // dijawab sebelum kiriman terakhir; yang sesudahnya tampil setelah HRD mengirim lagi.
  const kiriman = izin.includes('UJIAN')
    ? (sesi.applications
        .flatMap((a) => a.screenings)
        .find((s) =>
          ujianTampilDiTautan({
            dibekukanPada: tautan.dibekukanPada,
            lastSentAt: tautan.lastSentAt,
            dijawabPada: s.agreedAt,
          }),
        ) ?? null)
    : null;

  // Keputusan prescreening terakhir yang sudah dicatat, mode apa pun. Dibaca
  // terpisah karena relasinya sudah dipakai kueri ujian di atas.
  const prescreening = izin.includes('PRESCREENING')
    ? await prisma.screeningSubmission.findFirst({
        where: {
          application: { testSessionId: sesi.id },
          jenis: { in: ['PRESCREENING', 'PRESCREENING_WA'] },
          hasilTinjauan: { not: null },
        },
        orderBy: { reviewedAt: 'desc' },
        select: PRESCREENING_UNTUK_USER,
      })
    : null;
  // Formulir data diri yang sudah dikirim kandidat (keputusan pemilik 27 November
  // 2026) — tidak bergantung pada izin bagian: setiap pemegang tautan /u boleh.
  const formulirMentah = await prisma.screeningSubmission.findFirst({
    where: { application: { testSessionId: sesi.id }, jenis: 'FORM', status: 'SETUJU' },
    orderBy: { agreedAt: 'desc' },
    select: FORMULIR_UNTUK_USER,
  });
  const formulir: BarisJawaban | null = formulirMentah
    ? (() => {
        const b = susunBarisJawaban(
          {
            ...formulirMentah,
            jenis: 'FORM',
            alasanTolak: null,
            namaTujuan: null,
            emailTujuan: null,
            teleponTujuan: null,
            hasilTinjauan: null,
            catatanTinjauan: null,
            reviewedAt: null,
            reviewedBy: null,
            issuedBy: null,
            position: null,
            application: null,
            agreement: null,
            forms: formulirMentah.forms.map((f) => ({
              form: { ...f.form, pertanyaan: f.form.pertanyaan.map((q) => ({ ...q, kunci: [] })) },
            })),
          },
          new Date(),
        );
        // Lapis kedua: bidang sisi HRD dikosongkan apa adanya sebelum diserahkan
        // ke komponen klien (yang ikut terserialisasi ke halaman).
        return {
          ...b,
          dikirimKe: { nama: null, email: null, telepon: null },
          koreksiTelepon: null,
          koreksiNama: null,
          diterbitkanOleh: null,
          tinjauan: null,
          lamaranId: null,
          sesiId: null,
          naskah: null,
          keutuhan: null,
        };
      })()
    : null;
  const jawabanMentah = Array.isArray(kiriman?.jawaban) ? (kiriman.jawaban as unknown[]) : [];
  /**
   * Hanya form bertanda `ujian`. Formulir data diri dibaca terpisah
   * (`FORMULIR_UNTUK_USER`, tab sendiri).
   */
  const soalUjian = (kiriman?.forms ?? [])
    .filter((f) => f.form.peran === 'UJIAN')
    .flatMap((f) =>
      f.form.pertanyaan
        .filter((q) => q.bentuk !== 'JUDUL_BAGIAN')
        .map((q) => ({
          id: q.id,
          label: q.label,
          nilai: bacaNilaiJawaban(jawabanMentah, q.id),
        })),
    );
  const ujian = soalUjian.length > 0 ? soalUjian : null;

  /**
   * Satu bagian = satu tab, BUKAN satu halaman panjang yang digulir
   * (4 September 2026, permintaan HRD).
   *
   * User membuka tautan ini berkali-kali dan yang dicarinya berbeda tiap kali —
   * sebelum wawancara, sesudahnya, lalu lagi saat keputusan diambil. Pada bentuk
   * gulungan, membaca jawaban ujian berarti melewati seluruh grafik psikotes
   * lebih dulu, setiap kali, untuk setiap kandidat.
   *
   * Daftarnya **diturunkan dari apa yang benar-benar ada**, bukan ditulis tetap:
   * paket tes berbeda per lowongan, dan tab yang isinya kosong membuat
   * pembacanya mengira hasilnya hilang. Ini juga yang membuat aturan "bertahap
   * dan kumulatif" tetap terpenuhi — tab ujian tulis muncul sendiri begitu
   * jawabannya masuk, pada tautan yang sama.
   */
  const butir: ButirHasil[] = [
    ...(prescreening
      ? [
          {
            kunci: 'prescreening',
            teks: 'Prescreening',
            isi: (
              <div className="rounded-xl border border-zinc-100 bg-white p-5 shadow-kartu">
                <dl className="grid gap-3 text-dasar sm:grid-cols-[12rem_1fr]">
                  <dt className="text-meta font-semibold text-tinta-redup">Keputusan</dt>
                  <dd className="font-semibold text-tinta">
                    {LABEL_KEPUTUSAN[prescreening.hasilTinjauan ?? ''] ?? '—'}
                  </dd>
                  {sikapSow(prescreening) !== null && (
                    <>
                      <dt className="text-meta font-semibold text-tinta-redup">SoW</dt>
                      <dd className="text-tinta">{sikapSow(prescreening)}</dd>
                    </>
                  )}
                  <dt className="text-meta font-semibold text-tinta-redup">Diputuskan</dt>
                  <dd className="text-tinta">
                    {prescreening.reviewedAt
                      ? new Intl.DateTimeFormat('id-ID', {
                          dateStyle: 'long',
                          timeZone: 'Asia/Jakarta',
                        }).format(prescreening.reviewedAt)
                      : '—'}
                  </dd>
                </dl>
                <p className="mt-4 text-meta leading-relaxed text-tinta-redup">
                  {prescreening.jenis === 'PRESCREENING_WA'
                    ? 'Prescreening dikerjakan lewat WhatsApp. Jawabannya tidak tersimpan di aplikasi.'
                    : 'Yang ditampilkan di sini hanya keputusannya. Jawaban prescreening dibahas bersama tim rekrutmen.'}
                </p>
              </div>
            ),
          },
        ]
      : []),
    ...sudahDihitung.map((a) => ({
      kunci: a.id,
      // Nama tes TANPA samaran "Tes A"/"Tes Kerja B" (M3): samaran itu untuk
      // layar kandidat; user departemen membaca nama aslinya.
      teks: a.testDefinition.name,
      isi: (
        <>
          <ProfilHasil
            untukUser
            tes={{
              jenis: a.testDefinition.type,
              metodeScoring: a.testDefinition.scoringMethod,
              summary: a.tampil.summary ?? {},
              tafsir: isiTafsir.get(kunciTafsir({ tafsirVersiId: a.tampil.tafsirVersiId, testDefinitionId: a.testDefinitionId })) ?? null,
            }}
          />
          {/* Deskripsi kepribadian DISC — keputusan HRD 22 Oktober 2026: user boleh
              membacanya, dengan kalimat pengantar di atasnya. Dibaca dari salinan
              yang sama dengan grafiknya (beku kalau tautannya beku). */}
          {(() => {
            const d = bacaDeskripsiKepribadian(a.tampil.summary);
            return d ? (
              <section className="mt-4 rounded-xl border border-zinc-100 bg-white p-5 shadow-kartu">
                <h2 className="mb-1 text-label font-semibold uppercase tracking-label text-soil">Deskripsi kepribadian</h2>
                <p className="mb-2 text-meta text-tinta-redup">{PENGANTAR_DESKRIPSI_DISC_USER}</p>
                <p className="text-[15px] leading-relaxed text-tinta">{d}</p>
              </section>
            ) : null;
          })()}
          {/* Versi norma di CATATAN KAKI tab (M3) — dari salinan yang sama dengan
              isinya (beku kalau tautannya beku). */}
          <p className="mt-4 text-meta text-tinta-redup">
            {sebutanVersi(a.tampil.normTable, a.tampil.tafsirVersi?.versi ?? null)}
          </p>
        </>
      ),
    })),
    ...(ujian
      ? [
          {
            kunci: 'ujian',
            teks: 'Jawaban tes teknis',
            isi: (
              /* Satu pertanyaan = satu kartu, bukan baris tabel. Jawaban ujian
                 adalah karangan panjang yang dibaca kata per kata; pada tabel
                 dua kolom ia terjepit di separuh lebar. */
              <div className="space-y-3">
                {ujian.map((q) => (
                  <div key={q.id} className="rounded-xl border border-zinc-100 bg-white p-4 shadow-kartu">
                    <p className="text-meta font-semibold text-tinta-redup">{q.label}</p>
                    {q.nilai ? (
                      <p className="mt-1.5 whitespace-pre-line text-dasar leading-relaxed text-tinta">
                        {q.nilai}
                      </p>
                    ) : (
                      /* Kosong ditulis kosong. Mengarang isian orang tidak
                         pernah boleh, dan di sini pembacanya sedang menilai
                         orang itu. */
                      <p className="mt-1.5 text-dasar italic text-tinta-redup">tidak dijawab</p>
                    )}
                  </div>
                ))}
              </div>
            ),
          },
        ]
      : []),
    ...(formulir
      ? [
          {
            kunci: 'formulir-data-diri',
            teks: 'Formulir data diri',
            isi: (
              <div className="rounded-xl border border-zinc-100 bg-white p-5 shadow-kartu">
                <TampilanDataDiri baris={formulir} />
              </div>
            ),
          },
        ]
      : []),
  ];

  /**
   * Lembar Kandidat (Oktober 2026): tab "Penilaian interview" untuk PENILAI,
   * muncul begitu interview dijadwalkan. Penilaian penilai lain DISARING DI
   * SINI, bukan di layar: sejak U4 (keputusan pemilik 20 November 2026) yang
   * sampai ke peramban hanya STATUS-nya ("sudah mengisi"), tidak pernah
   * rekomendasi maupun catatannya — juga sesudah penilai ini mengirim.
   */
  const penilai = punyaInterview(tautan.bagian) && sesi.interviewAt;
  /**
   * T102 (18 November 2026): kandidat keluar dari Interview (Cadangan, Tidak
   * lolos, Mengundurkan diri) SEBELUM jadwalnya tiba = interview dibatalkan
   * (pembatalan kalender dikirim, `pembatalan-interview.ts`). Kotak "Jadwal
   * interview Anda" tidak ditampilkan lagi.
   */
  let jadwalBatal = false;
  if (penilai) {
    const [semua, kunci] = await Promise.all([penilaiSesi(sesi.id), kunciPenilaianSesi(sesi.id)]);
    jadwalBatal =
      (kunci.tab === 'CADANGAN' || kunci.tab === 'TIDAK_LOLOS' || kunci.tab === 'MENGUNDURKAN_DIRI') &&
      sesi.interviewAt !== null &&
      sesi.interviewAt > new Date();
    const milik = semua.find((p) => p.tautanId === tautan.id)?.penilaian ?? null;
    const lain = milik
      ? semua
          .filter((p) => p.tautanId !== tautan.id)
          .map((p) => ({
            tautanId: p.tautanId,
            nama: p.nama,
            jabatan: p.jabatan,
            sudahMengisi: p.penilaian !== null,
          }))
      : [];
    butir.push({
      kunci: 'penilaian-interview',
      teks: 'Penilaian interview',
      isi: (
        <PenilaianInterview
          token={params.token}
          milik={milik}
          lain={lain}
          terkunci={kunci.terkunci}
          bukaMulai={penilaianDibuka(sesi.interviewAt, new Date()) ? null : (sesi.interviewAt?.toISOString() ?? null)}
        />
      ),
    });
  }

  const tglPanjang = (d: Date) =>
    new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' }).format(d);

  /**
   * Logo infarm.id Career — HANYA di halaman ini (M3, mockup `Hasil-User`).
   * Layar HRD tetap memakai logonya sendiri. `<img>` biasa: berkas statis di
   * `public/brand/`, tanpa pengoptimal gambar.
   */
  const logo = (tinggiKecil: boolean) => (
    <img
      src="/brand/logo-infarm-career.png"
      alt="infarm.id Career"
      className={tinggiKecil ? 'h-[30px] w-auto' : 'h-auto w-[168px]'}
    />
  );

  return (
    <div className="min-h-screen bg-brand-50 px-4 pb-12 pt-8 print:bg-white print:p-0">
      <PemberitahuanVersi className="mx-auto mb-4 w-full max-w-[1220px]" />
      {/* Kop yang diulang di SETIAP halaman cetak (M3): nama kandidat +
          "Rahasia". Kelompok kepala tabel diulang peramban di tiap halaman —
          cara yang bisa diandalkan tanpa pustaka PDF. Tidak tampil di layar. */}
      <div className="mx-auto w-full max-w-[1220px] print:table">
        <div className="hidden print:table-header-group">
          <div className="print:table-row">
            <div className="print:table-cell print:pb-3">
              <div className="flex items-center justify-between border-b border-zinc-300 pb-2 text-meta text-zinc-700">
                <span className="font-semibold">{namaKandidat}</span>
                <span>Rahasia</span>
              </div>
            </div>
          </div>
        </div>

        <div className="print:table-row-group">
          <div className="print:table-row">
            <div className="print:table-cell">
              <header className="flex flex-col items-center gap-2.5 rounded-t-2xl border border-zinc-200 bg-white px-[18px] pb-5 pt-[22px] text-center sm:px-6 sm:pb-6 sm:pt-8 print:rounded-none print:border-0 print:pt-0">
                {logo(false)}
                {/* "Hasil tes kandidat" hanya kalau tautan ini memang memuat hasil tes
                    (review HRD 9 Desember 2026); penilai tanpa izin hasil membaca
                    lembar kandidat — formulir, jadwal, dan penilaian. */}
                <p className="text-label font-semibold uppercase tracking-label text-soil">
                  {sudahDihitung.length > 0 || Boolean(kiriman) ? 'Hasil tes kandidat' : 'Lembar kandidat'}
                </p>
                <h1 className="font-judul text-[26px] font-bold leading-[1.2] text-tinta sm:text-[34px]">{namaKandidat}</h1>
                <p className="text-dasar text-zinc-700 sm:text-[15px]">
                  {posisi ?? 'Posisi belum dicatat'}
                  {sesi.completedAt && ` · tes selesai ${tglPanjang(sesi.completedAt)}`}
                </p>
                {penilai && sesi.interviewAt && !jadwalBatal && (
                  <KotakJadwal
                    mulai={sesi.interviewAt}
                    menit={sesi.interviewMinutes}
                    jenis={sesi.interviewJenis}
                    lokasi={sesi.interviewLocation}
                  />
                )}
                <div className="flex flex-wrap justify-center gap-2">
                  <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-meta font-medium text-zinc-700">
                    Untuk {tautan.nama}
                    {penilai ? ' · penilai' : ''}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-meta font-medium text-amber-900">
                    <IconGembok className="h-[13px] w-[13px]" />
                    Rahasia
                  </span>
                  {tautan.berlakuIkutProses ? (
                    <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-meta font-medium text-zinc-700">
                      Link berlaku selama proses kandidat berjalan
                    </span>
                  ) : (
                    tautan.expiresAt && (
                      <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-meta font-medium text-zinc-700">
                        Link berlaku sampai {tglPanjang(tautan.expiresAt)}
                      </span>
                    )
                  )}
                </div>
              </header>

              {/**
                * TIDAK ADA KOTAK KUNING DI HALAMAN INI (4 September 2026, keputusan
                * HRD). Dua yang dulu ada dibuang: keterangan cara membaca angka
                * ipsatif, dan daftar peringatan perhitungan tiap test.
                *
                * Sebabnya satu, dan disebutkan HRD sendiri: **hasilnya dibacakan
                * bersama HRD**, bukan ditinggal untuk dibaca sendiri. Keterangan yang
                * disampaikan orang tidak perlu diulang sebagai kotak peringatan, dan
                * peringatan perhitungan memang pekerjaan HRD — user tidak bisa
                * menindaklanjutinya, jadi yang tersisa cuma keraguan atas angka yang
                * sedang diterangkan kepadanya.
                *
                * Keduanya TIDAK hilang dari aplikasi:
                *
                *  - kalimat ipsatif tetap ada di SURATNYA (`mailer.ts`, dari
                *    `PERINGATAN_IPSATIF`) — sebagian orang membaca surat lalu
                *    meneruskannya tanpa pernah membuka tautannya, dan di situ tidak ada
                *    HRD yang mendampingi;
                *  - kalimat ipsatif juga tetap ada di jendela "Tinjau hasil" HRD;
                *  - peringatan perhitungan tetap terbaca penuh di layar HRD (jendela
                *    tinjauan dan halaman hasil per test).
                *
                * Jangan memasangnya kembali di sini tanpa menanyakan lebih dulu.
                * (Pil amber "Rahasia" di kepala bukan peringatan hasil — ia
                * pengganti kalimat "mohon tidak diteruskan" yang dulu di kaki.)
                */}

              {/* Ringkasan (putaran 5, mockup AiUserRingkasan): paling atas, sebelum rincian per tes —
                  HANYA kalau tautan ini membawa ringkasan yang disetujui HRD dan memuat psikotes. */}
              {tautan.ringkasanAi && izin.includes('PSIKOTES') && (
                <section className="my-4 flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white px-6 py-5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="m-0 font-sans text-[17px] font-semibold text-tinta">Ringkasan</h2>
                    <span className="rounded-full bg-zinc-100 px-2.5 py-[3px] text-meta text-zinc-700">{LABEL_RINGKASAN_USER}</span>
                  </div>
                  <div className="whitespace-pre-line text-dasar leading-[1.65] text-tinta">{tautan.ringkasanAi.isi}</div>
                  <p className="m-0 text-meta text-tinta-redup">{KALIMAT_RINGKASAN_USER}</p>
                </section>
              )}
              <PanelTab
                butir={butir}
                kepala={
                  <>
                    {logo(true)}
                    <span aria-hidden className="h-5 w-px bg-zinc-200" />
                    <span className="truncate text-dasar font-semibold text-tinta" title={namaKandidat}>{namaKandidat}</span>
                  </>
                }
              />
              {butir.length === 0 && (
                <p className="mt-5 rounded-xl border border-zinc-100 bg-white p-5 text-dasar text-tinta-redup shadow-kartu">
                  {tautan.dibekukanPada
                    ? 'Belum ada hasil yang dikirim lewat link ini. Begitu tim rekrutmen mengirimnya, hasilnya muncul di sini.'
                    : 'Belum ada hasil yang bisa ditampilkan. Kalau kandidat baru selesai tes, hasilnya akan muncul sendiri di halaman ini.'}
                </p>
              )}

              <footer className="mt-8 flex flex-wrap justify-between gap-x-6 gap-y-1 px-0.5 text-meta leading-relaxed text-tinta-redup">
                <p>
                  {/* Lembar penilai tanpa hasil tes (lowongan tanpa tes, atau hasil belum dikirim)
                      tidak menyebut "hasil tes yang dikirim" — sama dengan judulnya (uji staging
                      10 Desember 2026). */}
                  {!(sudahDihitung.length > 0 || Boolean(kiriman))
                    ? 'Halaman ini disiapkan tim rekrutmen untuk interview kandidat. Kalau ada hasil tes yang dikirim kepada Anda, hasilnya muncul di sini lewat link yang sama.'
                    : tautan.dibekukanPada
                    ? 'Halaman ini menampilkan hasil tes yang dikirim kepada Anda. Hasil tahap berikutnya akan dikirim tim rekrutmen lewat link yang sama.'
                    : 'Hasil tahap berikutnya akan muncul sendiri di halaman ini, tanpa link baru.'}
                </p>
                <p>
                  Dikirim HRD infarm.id Career untuk {tautan.nama}
                  {tautan.lastSentAt && ` · ${tglPanjang(tautan.lastSentAt)}`}
                </p>
                {/* A1 (audit 18 November 2026): angka yang sudah dibaca user bisa
                    diganti hitung ulang norma — yang membukanya lagi perlu tahu. */}
                {(() => {
                  const terakhir = tautan.dibekukanPada
                    ? tautan.hasilTerkirim
                        .filter((h) => h.sumber === 'HITUNG_ULANG' && h.diperbaruiPada)
                        .map((h) => h.diperbaruiPada!)
                        .sort((a, b) => b.getTime() - a.getTime())[0]
                    : undefined;
                  return terakhir ? <p className="w-full">Diperbarui tim rekrutmen pada {formatTanggalAngka(terakhir)}.</p> : null;
                })()}
              </footer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
