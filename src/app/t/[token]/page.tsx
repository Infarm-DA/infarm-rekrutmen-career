import SegarkanSaatKembali from '../SegarkanSaatKembali';
import { KALIMAT_PRIVASI } from '@/lib/catatan-pengerjaan';
import Link from 'next/link';
import { headers } from 'next/headers';
import { AttemptStatus } from '@prisma/client';
import {
  bolehBukaAttempt,
  isAttemptFinished,
  resolveCandidateSession,
  touchAccess,
  type SessionGuardError,
} from '@/lib/candidate-session';
import { namaUntukKandidat } from '@/lib/nama-tes';
import { PESAN_TOLAK_TES_TEKNIS, alurGabung, gerbangTesTeknis, keteranganTesTeknis } from '@/lib/alur-gabung';
import { cariTesTeknisSesi } from '@/lib/screening-link';
import { LogoKandidat } from '@/app/_ui/LogoKandidat';
import PemberitahuanVersi from '@/app/_ui/PemberitahuanVersi';
import { KontakHrd } from '@/app/_ui/KontakHrd';
import { JUDUL_FORMULIR_SINGKAT } from '@/lib/profil-kandidat';
import { kelasTombol } from '@/app/hrd/_ui/Tombol';
import {
  infoPelaksanaan,
  JUDUL_NASKAH_PSIKOTES,
  kombinasiSesi,
  KUNCI_DATA_DIRI,
  type InfoPelaksanaan as InfoPelaksanaanTes,
} from '@/lib/info-tes-kandidat';

export const dynamic = 'force-dynamic';

const messages: Record<SessionGuardError, string> = {
  INVALID_TOKEN: 'Link tidak bisa dibuka. Pastikan Anda membuka link lengkap dari undangan.',
  // T045: link lama yang sudah diganti juga jatuh ke sini — tokenId-nya tidak ada lagi.
  NOT_FOUND: 'Link ini sudah tidak berlaku. Pakai link dari undangan terbaru.',
  EXPIRED: 'Masa berlaku link ini sudah habis. Hubungi tim rekrutmen Infarm.',
  CANCELLED: 'Link tes ini dibatalkan. Hubungi tim rekrutmen Infarm.',
  ALREADY_COMPLETED: 'Tes Anda sudah selesai. Terima kasih.',
};

async function IsiSessionLandingPage(props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const guard = await resolveCandidateSession(params.token);

  // Sesi yang sudah selesai bukan kegagalan — judul "Tidak dapat melanjutkan"
  // di sana membuat kandidat ragu jawabannya masuk. Tombol "Kembali ke halaman
  // utama" di halaman selesai mengarah ke sini.
  if (!guard.ok && guard.error === 'ALREADY_COMPLETED') {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center p-6">
        <div className="w-full rounded-xl border border-zinc-100 bg-white p-6 shadow-kartu text-center">
          <LogoKandidat className="mx-auto mb-4" />
          <h1 className="mb-2 text-judul-modal font-bold text-tinta">Seluruh tes sudah selesai</h1>
          <p className="text-zinc-600">
            Jawaban Anda sudah tersimpan. Tim rekrutmen Infarm akan menghubungi Anda untuk tahap
            selanjutnya. Halaman ini boleh ditutup.
          </p>
        </div>
      </main>
    );
  }

  if (!guard.ok) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center p-6">
        <div className="w-full rounded-xl border border-zinc-100 bg-white p-6 shadow-kartu">
          <LogoKandidat className="mb-4" />
          <h1 className="mb-2 text-judul-modal font-bold text-tinta">Tidak dapat melanjutkan</h1>
          <p className="text-zinc-600">{messages[guard.error]}</p>
          <KontakHrd className="mt-2" />
        </div>
      </main>
    );
  }

  const { session } = guard;
  const h = await headers();
  await touchAccess(session.id, h.get('x-forwarded-for'), h.get('user-agent'));

  const profileDone = Boolean(session.candidateId);
  // Tes yang memakai hasil psikotes LAMA (27 Nov 2026) tidak dikerjakan lagi — tidak ditampilkan.
  const attemptTampil = session.attempts.filter((a) => !a.hasilDariAttemptId);

  // Tes teknis alur gabung (9i Tahap 6) — butir terakhir daftar, terbuka setelah
  // semua psikotes selesai. Keadaannya dari `gerbangTesTeknis()`, sama dengan
  // halaman & route-nya.
  const tesTeknis = alurGabung(session) ? await cariTesTeknisSesi(session.id) : null;
  const gerbangTT = tesTeknis
    ? gerbangTesTeknis({
        sesiStatus: session.status,
        sesiExpiresAt: session.expiresAt,
        dataDiri: profileDone,
        attempts: session.attempts,
        tautan: { dijawab: tesTeknis.status !== 'MENUNGGU' },
        sekarang: new Date(),
      })
    : null;
  // Psikotes yang tersisa, untuk "N tes lagi" di baris tes teknis (28 November
  // 2026): psikotes tambahan lewat Ubah tes ikut disebut, nama samaran.
  const psikotesTersisa = attemptTampil
    .map((a, i) => ({ a, nama: namaUntukKandidat(a.testDefinition.code, i + 1) }))
    .filter((x) => !isAttemptFinished(x.a.status))
    .map((x) => x.nama);
  // Isi panel & teks bawah mengikuti kombinasi sesi (9i butir 27).
  const info = infoPelaksanaan(
    kombinasiSesi({ psikotes: attemptTampil.length > 0, tesTeknis: tesTeknis !== null }),
  );

  return (
    <main className="mx-auto min-h-screen max-w-7xl p-4 sm:p-6">
      <LogoKandidat className="mb-6" />
      <PemberitahuanVersi className="mb-6" />
      {/* DUA KOLOM SAMA LEBAR (15 September 2026, permintaan HRD): daftar tes di
          kiri, "Informasi Penting Pelaksanaan Psikotes" di kanan. Sempat 26rem
          untuk panelnya — terlalu sempit, kalimatnya terlipat hampir tiap tiga
          kata.

          Di layar sempit panelnya DI ATAS daftar (21 September 2026, masukan uji
          coba, disetujui HRD). Sebelumnya di bawah, supaya tombol Mulai tidak
          terdorong keluar layar ponsel — akibatnya ada penguji yang mengerjakan
          tes pertama sebelum membacanya. Urutannya lewat `order-first`, jadi di
          layar lebar ia tetap di kolom kanan. */}
      <div className="grid gap-8 lg:grid-cols-2 lg:items-start">
      <div className="min-w-0">
      <h1 className="text-judul font-bold text-tinta">Tes Rekrutmen Infarm</h1>
      <p className="mt-1 text-zinc-600">
        {session.candidate ? `Halo, ${session.candidate.fullName}.` : 'Selamat datang.'} Ikuti
        {/* T049: kalimat urutan hanya SEKALI per halaman — di petunjuk psikotes
            kalau ada, kalau tidak di sini. Berbunyi SARAN (putaran 5, 20 November
            2026): server memang tidak mengunci urutan (keputusan HRD 21 September). */}
        {info.naskahPsikotes
          ? ' tahapan di bawah.'
          : ' tahapan di bawah. Disarankan mengerjakan secara berurutan, dari nomor paling atas.'}
      </p>

      <ol className="mt-6 space-y-3">
        <li className="rounded-xl border border-zinc-100 bg-white p-4 shadow-kartu">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">1. {JUDUL_FORMULIR_SINGKAT}</p>
              <p className="text-dasar text-tinta-redup">
                {profileDone ? 'Sudah dilengkapi' : 'Belum diisi'}
              </p>
            </div>
            {!profileDone && (
              <Link
                href={`/t/${params.token}/profile`}
                className={kelasTombol('utama', 'sedang')}
              >
                Isi sekarang
              </Link>
            )}
          </div>
        </li>

        {attemptTampil.map((attempt, i) => {
          const finished = isAttemptFinished(attempt.status);
          const izin = bolehBukaAttempt(session, attempt.id);
          // Urutan test bebas — yang mengunci hanya formulir yang belum diisi,
          // dan test lain yang timernya sedang berjalan.
          const alasanKunci = !profileDone
            ? KUNCI_DATA_DIRI
            : izin.boleh || finished
              ? null
              : izin.pesan;

          return (
            <li key={attempt.id} className="rounded-xl border border-zinc-100 bg-white p-4 shadow-kartu">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">
                    {i + 2}. {namaUntukKandidat(attempt.testDefinition.code, i + 1)}
                  </p>
                  {/* LAMANYA TES TIDAK DISEBUT DI SINI (4 September 2026,
                      keputusan HRD). Yang tampil hanya keadaannya.

                      Angka waktu cuma ada satu tempat sekarang: hitungan mundur
                      di halaman pengerjaannya. Sebelumnya ia muncul di tiga
                      layar dengan tiga arti yang berbeda — dan pada CFIT
                      angkanya bahkan bukan lama tesnya melainkan batas luar 45
                      menit, sehingga kandidat mengatur tempo untuk waktu yang
                      tidak pernah ia punya. */}
                  <p className="text-dasar text-tinta-redup">
                    {finished
                      ? 'Selesai'
                      : attempt.status === AttemptStatus.IN_PROGRESS
                        ? 'Sedang dikerjakan'
                        : 'Belum dimulai'}
                  </p>
                </div>
                {!finished && !alasanKunci && (
                  <Link
                    href={`/t/${params.token}/test/${attempt.id}`}
                    className={kelasTombol('utama', 'sedang')}
                  >
                    {attempt.status === AttemptStatus.IN_PROGRESS ? 'Lanjutkan' : 'Mulai'}
                  </Link>
                )}
              </div>
              {/* Alasannya ditulis di tempat tombolnya, bukan baru muncul
                  setelah diklik — tombol yang hilang tanpa penjelasan terbaca
                  sebagai aplikasi rusak. */}
              {alasanKunci && !finished && (
                <p className="mt-2 rounded-lg bg-zinc-50 p-2.5 text-meta text-tinta-redup">
                  {alasanKunci}
                </p>
              )}
            </li>
          );
        })}

        {tesTeknis && gerbangTT && (
          <li className="rounded-xl border border-zinc-100 bg-white p-4 shadow-kartu">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                {/* Nama di layar kandidat tetap "Tes teknis" — tidak disamarkan (9i butir 5). */}
                <p className="font-medium">{attemptTampil.length + 2}. Tes teknis</p>
                <p className="text-dasar text-tinta-redup">
                  {tesTeknis.status !== 'MENUNGGU'
                    ? 'Selesai'
                    : gerbangTT.boleh
                      ? 'Terbuka'
                      : gerbangTT.alasan === 'PSIKOTES_BERJALAN'
                        ? 'Menunggu'
                        : 'Belum dimulai'}
                </p>
              </div>
              {gerbangTT.boleh && (
                <Link href={`/t/${params.token}/tes-teknis`} className={kelasTombol('utama', 'sedang')}>
                  Lanjut ke Tes teknis
                </Link>
              )}
            </div>
            {gerbangTT.boleh ? (
              <p className="mt-2 rounded-lg bg-brand-50 p-2.5 text-meta text-tinta">{keteranganTesTeknis(psikotesTersisa)}</p>
            ) : gerbangTT.alasan !== 'SUDAH_DIJAWAB' ? (
              <p className="mt-2 rounded-lg bg-zinc-50 p-2.5 text-meta text-tinta-redup">
                {PESAN_TOLAK_TES_TEKNIS[gerbangTT.alasan]}
              </p>
            ) : null}
          </li>
        )}
      </ol>

      {/* "Boleh dikerjakan dalam urutan mana pun" DIGANTI (21 September 2026,
          tanggapan HRD atas masukan uji coba): kalimat itu membantah "secara
          berurutan" di atas daftar. HRD memilih meminta urut — lewat kalimat
          saja; aplikasinya tetap tidak mengunci urutan, jadi kandidat yang
          terlanjur mulai dari tengah tidak terhalang. */}
      {/* Mengikuti kombinasi sesi (9i butir 27) — `infoPelaksanaan()`. */}
      {info.teksBawah.map((t, i) => (
        <p key={i} className={`${i === 0 ? 'mt-6' : 'mt-2'} text-dasar text-tinta-redup`}>
          {t.split('**').map((bagian, j) => (j % 2 === 1 ? <strong key={j}>{bagian}</strong> : bagian))}
        </p>
      ))}
      </div>

      <InfoPelaksanaan info={info} />
      </div>
    </main>
  );
}

/**
 * "Informasi Penting Pelaksanaan Psikotes" — naskah HRD (15 September 2026),
 * dipasang apa adanya termasuk emojinya — kecuali ejaan "Psikotest" / "Mulai test
 * sekarang" yang diseragamkan jadi "psikotes" / "Mulai tes sekarang" (31 Oktober 2026,
 * keputusan user; tombol StartPanel ikut diganti).
 *
 * Kalimatnya DIRAPIKAN 12 November 2026 (persetujuan HRD, audit copywriting):
 * kalimat pendek, kata sehari-hari. Isi, larangan, urutan butir, dan nama tombol
 * tidak berubah.
 *
 * Sebutan tombol "Mulai Sekarang" di naskah aslinya DIGANTI "Mulai tes sekarang /
 * Mulai bagian 1" (permintaan HRD, 15 September 2026; "test" jadi "tes" 11 November 2026, audit copywriting) — persis tulisan tombol yang
 * menjalankan waktu: `StartPanel` untuk tes biasa, layar instruksi bagian CFIT.
 * Kalau salah satu tombol itu diganti tulisannya, kalimat di sini ikut diganti;
 * kandidat mencari tombol yang bunyinya persis sama.
 *
 * Bagian bertanda `*…*` di naskah aslinya (gaya tebal WhatsApp) ditulis sebagai
 * teks tebal, bukan tanda bintang. Ditaruh di sini, bukan di database: ia
 * pengumuman tetap untuk seluruh sesi, bukan petunjuk satu tes — petunjuk per tes
 * tetap di `TestDefinition.instructions`.
 *
 * `lg:sticky`: di layar lebar ia tetap terlihat walau daftar tesnya panjang.
 */
/** Judul bagian panel (psikotes / tes teknis) — pita berwarna, bukan teks tebal biasa. */
function JudulBagianInfo({ children }: { children: string }) {
  return (
    <h3 className="mt-3 rounded-lg bg-brand-100 px-3 py-1.5 text-dasar font-bold uppercase tracking-label text-brand-800">
      {children}
    </h3>
  );
}

function InfoPelaksanaan({ info }: { info: InfoPelaksanaanTes }) {
  // Keterangan "(untuk tes psikotes)" di dua butir DIBUANG (review HRD 1 Desember
  // 2026, #14): butirnya sudah berada di bawah judul bagian "Tes psikotes", jadi
  // tambahan dalam kurung hanya mengulang. Penandanya tetap dipakai judul bagian.
  return (
    <aside
      aria-labelledby="info-psikotes"
      className="order-first rounded-xl border border-brand-200 bg-white p-5 text-dasar leading-relaxed text-tinta shadow-kartu lg:order-none lg:sticky lg:top-6"
    >
      <h2 id="info-psikotes" className="text-dasar font-semibold text-tinta">
        📢 {info.judul}
      </h2>

      <p className="mt-3">Halo, Peserta! 👋</p>
      <p className="mt-2">
        {info.judul === JUDUL_NASKAH_PSIKOTES
          ? 'Sebelum mulai psikotes, perhatikan beberapa hal berikut:'
          : info.naskahPsikotes
            ? 'Sebelum mulai tes, perhatikan beberapa hal berikut:'
            : 'Sebelum mulai tes teknis, perhatikan beberapa hal berikut:'}
      </p>

      {info.naskahPsikotes && (
        <>
          {/* Judul bagian menonjol (31 Oktober 2026, uji manual 9i): tanpa itu instruksi
              psikotes dan tes teknis terbaca menyaru jadi satu daftar. */}
          {info.tandaiUntukPsikotes && <JudulBagianInfo>Tes psikotes</JudulBagianInfo>}
          {/* DIRINGKAS jadi EMPAT butir (20 November 2026, uji manual HP 360 px).
              Naskah 12 November memuat enam butir + kotak hijau ⏱️ + dua butir
              tambahan, dan "waktu langsung berjalan / tidak bisa dihentikan /
              pastikan siap" tersebut empat kali. Isinya tidak ada yang hilang:
              batas waktu tanpa sisa waktu (1), tombol & waktu yang tidak bisa
              dihentikan + tidak bisa diulang (2), siap sebelum mulai + jangan
              keluar-masuk aplikasi (3, tambahan HRD 21 September), urutan +
              ikuti petunjuk (4). "Secara berurutan" hanya di sini (T049), berbunyi SARAN
              (putaran 5) karena urutannya memang tidak dikunci. Nama
              tombol tetap persis tulisan tombolnya — kandidat mencari bunyi
              yang sama. Aplikasi tidak mengunci urutan (permintaan saja). Keluar-masuk
              aplikasi TIDAK dicegah, tapi sejak putaran 4 (3 Desember 2026) DICATAT untuk
              HRD sebagai keterangan ("Catatan pengerjaan" di Tinjau hasil) — kandidat diberi
              tahu lewat kalimat abu di bawah daftar ini. */}
          <ol className="mt-2 list-decimal space-y-1.5 pl-5">
            <li>
              Setiap tes punya batas waktu, tapi sisa waktunya tidak ditampilkan selama tes
              berlangsung.
            </li>
            <li>
              Begitu tombol <strong>“Mulai tes sekarang” / “Mulai bagian 1”</strong> ditekan,{' '}
              <strong>waktu langsung berjalan dan tidak bisa dihentikan.</strong> Tes yang sudah
              dimulai tidak bisa diulang.
            </li>
            <li>
              Sebelum menekannya, pastikan koneksi internet stabil dan waktu Anda cukup. Selama
              mengerjakan, <strong>jangan keluar-masuk ke aplikasi lain</strong>, misalnya untuk
              membalas pesan.
            </li>
            <li>
              Disarankan mengerjakan tes <strong>secara berurutan</strong>, dari nomor paling atas.
              Ikuti petunjuk di setiap tes.
            </li>
          </ol>
        </>
      )}

      {info.poinTesTeknis.length > 0 && (
        <>
          {info.naskahPsikotes && (
            <div className="mt-5 border-t border-zinc-200 pt-1">
              <JudulBagianInfo>Tes teknis</JudulBagianInfo>
            </div>
          )}
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            {info.poinTesTeknis.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </>
      )}

      {/* Catatan pengerjaan (putaran 4, mockup KandidatPrivasi): satu kalimat umum, tanpa
          peringatan khusus. Yang dicatat: lama pengerjaan, keluar halaman / pindah tab, dan
          tempel teks di tes teknis — keterangan untuk HRD, skor tidak diubah. */}
      <p className="m-0 mt-3 rounded-lg bg-zinc-100 px-3 py-2.5 text-isi text-zinc-700">{KALIMAT_PRIVASI}</p>

      <p className="mt-3">Semangat mengerjakan dan semoga lancar! ✨</p>
    </aside>
  );
}

/** Muatan dari cache peramban/router diambil ulang dari server — lihat SegarkanSaatKembali. */
export default async function SessionLandingPage(props: { params: Promise<{ token: string }> }) {
  const isi = await IsiSessionLandingPage(props);
  return <SegarkanSaatKembali muatan={crypto.randomUUID()}>{isi}</SegarkanSaatKembali>;
}
