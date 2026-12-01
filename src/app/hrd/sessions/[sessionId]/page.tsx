import { hasilAttempt } from '@/lib/hasil-rujukan-baca';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SessionStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import {
  attemptStatusLabel,
  formatDateTime,
  resultStatusLabel,
  sessionStatusLabel,
  tahapLabel,
} from '@/lib/labels';
import { tulisTanggal } from '@/lib/pipeline';
import { bolehTambahTesTeknisDiPsikotes, pesanKeputusanTerkunci, TAB_BOLEH_PUTUSKAN, tahapRekrutmen, type TabLamaran } from '@/lib/tahap';
import { KELAS_LENCANA, type NadaLencana } from '@/lib/lencana';
import { bacaTabSatuLamaran } from '@/lib/hitung-tab';
import { tabLamaranLabel } from '@/lib/labels';
import { tulisWaktuWib } from '@/lib/kalender';
import { statusPengiriman } from '@/lib/mailer';
import { emailKandidat } from '@/lib/profil-kandidat';
import { SUDAH_DIJAWAB } from '@/lib/screening-link';
import { bacaNilaiJawaban } from '@/lib/screening-tampil';
import { ExtraTimeButton, SessionActions } from './SessionActions';
import { DecisionPanel } from './DecisionPanel';
import PanelPenilaian from '@/app/hrd/_ui/PanelPenilaian';
import { TahapanPanel } from './TahapanPanel';
import { sebutanTesHrd } from '@/lib/nama-tes';
import { isAttemptFinished, tambahWaktuDitolak } from '@/lib/attempt-status';
import { kelasTombol } from '../../_ui/Tombol';
import { Lencana } from '../../_ui/Lencana';
import { BagianHalaman, KELAS_KARTU_HALAMAN } from '../../_ui/PolaHalaman';
import InfoTekan from '../../_ui/InfoTekan';
import LipatTombol from '../../_ui/LipatTombol';

export const dynamic = 'force-dynamic';

export default async function SessionDetailPage(props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  const user = await requireHrd();

  const sesiMentah = await prisma.testSession.findUnique({
    where: { id: params.sessionId },
    include: {
      candidate: true,
      position: { select: { name: true } },
      applications: { select: { id: true, applicantName: true }, take: 1 },
      progress: { include: { updatedBy: { select: { name: true } } } },
      createdBy: { select: { name: true } },
      decidedBy: { select: { name: true } },
      reviewLogs: {
        orderBy: { createdAt: 'desc' },
        include: { reviewer: { select: { name: true } } },
      },
      attempts: {
        orderBy: { sequence: 'asc' },
        include: {
          testDefinition: true,
          result: { select: { id: true, status: true, summary: true, calculatedAt: true } },
          hasilDari: { select: { result: { select: { id: true, status: true, summary: true, calculatedAt: true } } } },
          _count: { select: { responses: true } },
        },
      },
    },
  });
  if (!sesiMentah) notFound();
  // Hasil psikotes lama dipakai (27 Nov 2026): hasilnya milik attempt yang dirujuk.
  const session = { ...sesiMentah, attempts: sesiMentah.attempts.map((a) => ({ ...a, result: hasilAttempt(a) })) };

  const c = session.candidate;
  // Kandidat yang dipindah langsung dari Lolos CV ke interview (22 September
  // 2026) tidak pernah mengisi formulir data diri — namanya dibaca dari
  // lamarannya, bukan ditulis "belum isi data".
  const namaTampil =
    c?.fullName ?? session.applications[0]?.applicantName ?? 'Kandidat belum isi data';

  /**
   * KE MANA surat berikutnya benar-benar dikirim.
   *
   * Lewat `emailKandidat()`, fungsi yang sama dengan yang dipakai server saat
   * mengirim — bukan `invitedEmail ?? candidate.email` seperti sebelumnya.
   * Urutan itu TERBALIK sejak 4 September 2026: yang dikatakan kandidat menang
   * atas yang diketik HRD. Akibatnya panel di halaman ini bisa menampilkan satu
   * alamat sementara suratnya berangkat ke alamat lain — persis kekeliruan yang
   * hendak dicegah penegasan sebelum kirim.
   */
  const tujuanSurat = emailKandidat({
    candidate: c ? { email: c.email } : null,
    invitedEmail: session.invitedEmail,
  });
  const badge = sessionStatusLabel[session.status];
  const tahap = tahapLabel[tahapRekrutmen(session)];

  // BUG-006: tombol keputusan hanya di tab Psikotes / Tes teknis — aturan yang
  // sama dengan route DECIDE, supaya layar tidak menawarkan yang pasti ditolak.
  const lamaranSesi = session.applications[0];
  const posisiTab = lamaranSesi ? await bacaTabSatuLamaran(lamaranSesi.id) : null;

  // V3: alamat yang diisi kandidat di formulir data diri LENGKAP (tautan FORM),
  // bukan cuma kolom `candidates.address` dari formulir profil psikotes —
  // kandidat tanpa psikotes tidak pernah mengisi yang kedua. Dibaca dari
  // pertanyaan yang DIBEKUKAN di tautannya, apa adanya; tidak ada yang dikarang.
  const formDataDiri = lamaranSesi
    ? await prisma.screeningSubmission.findFirst({
        where: { applicationId: lamaranSesi.id, jenis: 'FORM', ...SUDAH_DIJAWAB },
        orderBy: { createdAt: 'desc' },
        select: {
          jawaban: true,
          forms: {
            orderBy: { sequence: 'asc' },
            select: {
              form: {
                select: { pertanyaan: { orderBy: { sequence: 'asc' }, select: { id: true, label: true, bentuk: true } } },
              },
            },
          },
        },
      })
    : null;
  const alamatForm = formDataDiri
    ? alamatDariFormulir(
        formDataDiri.forms.flatMap((f) => f.form.pertanyaan),
        Array.isArray(formDataDiri.jawaban) ? formDataDiri.jawaban : [],
      )
    : [];
  const keputusanTerkunci =
    posisiTab && !TAB_BOLEH_PUTUSKAN.includes(posisiTab.tab)
      ? pesanKeputusanTerkunci(tabLamaranLabel[posisiTab.tab].text)
      : null;

  /**
   * Menambah waktu tidak ada gunanya kalau kandidat memang tidak bisa masuk —
   * alasannya ditulis di tempat tombolnya, bukan baru muncul setelah diklik.
   */
  const extraTimeBlocked =
    session.status === SessionStatus.CANCELLED
      ? 'Sesi dibatalkan'
      : session.expiresAt.getTime() <= Date.now()
        ? 'Link kedaluwarsa'
        : null;

  // Keadaan link — dulu kalimat di kartu "Kelola sesi", sekarang lencana di judul
  // bagian pertama (mockup H-03, 28 November 2026); kalimat lengkapnya di ⓘ.
  const keadaanLink: { teks: string; kalimat: string; kelas: string } =
    session.status === SessionStatus.COMPLETED
      ? { teks: 'Sesi selesai', kalimat: 'Sesi sudah selesai. Hasilnya tetap tersimpan dan bisa dihitung ulang.', kelas: 'bg-jendela-garis-bagian text-jendela-isi' }
      : session.status === SessionStatus.CANCELLED
        ? {
            teks: 'Sesi dibatalkan',
            kalimat: 'Sesi dibatalkan, jadi link kandidat tidak bisa dibuka. Jawaban yang sudah masuk tetap tersimpan.',
            kelas: 'bg-rose-50 text-jendela-merah',
          }
        : session.expiresAt.getTime() <= Date.now()
          ? {
              teks: 'Link kedaluwarsa',
              kalimat: 'Masa berlaku link sudah habis. Perpanjang lewat “Perpanjang link” di Progress rekrutmen.',
              kelas: 'bg-jendela-amber-muda text-jendela-amber-tua',
            }
          : { teks: 'Link masih aktif', kalimat: 'Link masih aktif.', kelas: 'bg-jendela-hijau-muda text-jendela-hijau' };
  const lencanaLink = (
    <span className="inline-flex items-center">
      <span className={`rounded-full px-[9px] py-0.5 text-meta font-semibold leading-[18px] ${keadaanLink.kelas}`}>{keadaanLink.teks}</span>
      {keadaanLink.kalimat !== `${keadaanLink.teks}.` && <InfoTekan label="Keadaan link">{keadaanLink.kalimat}</InfoTekan>}
    </span>
  );

  const tampilTahapan =
    session.hiringDecision === 'INTERVIEW' &&
    (posisiTab?.tab === 'OFFERING' ||
      posisiTab?.tab === 'BERGABUNG' ||
      (posisiTab?.tab !== 'INTERVIEW' &&
        Boolean(session.progress?.interviewOutcome || session.progress?.offerStatus || session.progress?.onboardingStatus)));

  // Data diri: hanya isian yang terisi (keputusan pemilik 28 November 2026 —
  // yang "—" tidak digambar). Label | isi, bergaris tipis.
  const dataDiri: [string, string | null | undefined][] = [
    ['Email', c?.email ?? session.invitedEmail],
    ['No. HP', c?.phone],
    ['Tanggal lahir', c?.birthDate ? formatDate(c.birthDate) : null],
    ['Jenis kelamin', c?.gender === 'MALE' ? 'Laki-laki' : c?.gender === 'FEMALE' ? 'Perempuan' : null],
    ['Pendidikan', [c?.lastEducation, c?.major].filter(Boolean).join(' — ') || null],
    // Dua baris, bukan satu: yang atas dipakai laporan per lowongan, yang bawah
    // ketikan kandidat sendiri. Bedanya justru yang perlu terlihat.
    ['Lowongan', session.position?.name],
    ['Ditulis kandidat', c?.positionApplied],
    // "Alamat" profil tetap; alamat dari formulir data diri ikut di bawahnya (V3).
    ['Alamat', c?.address],
    ...alamatForm.map((a): [string, string] => [`${a.label} (formulir data diri)`, a.nilai]),
    ['Link dibuat oleh', session.createdBy?.name],
    ['Berlaku sampai', formatDateTime(session.expiresAt)],
    ['Akses terakhir', session.lastAccessAt ? formatDateTime(session.lastAccessAt) : null],
  ];

  // Ringkasan riwayat untuk kepala lipatan: rentang jam + jumlah.
  const waktuLog = session.reviewLogs.map((l) => l.createdAt.getTime());
  const ringkasRiwayat =
    waktuLog.length > 0
      ? (() => {
          const awal = new Date(Math.min(...waktuLog));
          const akhir = new Date(Math.max(...waktuLog));
          const hari = (d: Date) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(d);
          const jam = (d: Date) => new Intl.DateTimeFormat('id-ID', { timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(d);
          const ujung = hari(awal) === hari(akhir) ? jam(akhir) : formatDateTime(akhir);
          return `${formatDateTime(awal)} – ${ujung} · ${waktuLog.length} tindakan`;
        })()
      : null;

  const adaTes = session.attempts.length > 0;
  const ketKepala = [session.position?.name, tujuanSurat].filter(Boolean).join(' · ');

  return (
    <div>
      {/* UX5 (20 November 2026): kembali ke Progress rekrutmen di TAB tempat
          orangnya sekarang. Sesi tanpa lamaran kembali ke Kandidat. */}
      {posisiTab ? (
        <Link href={`/hrd/lamaran?tab=${posisiTab.tab}`} className="text-meta text-jendela-abu hover:text-jendela-teks">
          ‹ Progress rekrutmen
        </Link>
      ) : (
        <Link href="/hrd" className="text-meta text-jendela-abu hover:text-jendela-teks">
          ‹ Semua kandidat
        </Link>
      )}

      {/* Kepala (mockup H-03): nama + lencana tab, "lowongan · email", dan tombol
          Kelola sesi (Buat link baru, Batalkan sesi) di kanan. */}
      <div className="mt-1.5 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="m-0 flex flex-wrap items-center gap-2.5 font-judul text-judul font-bold text-tinta">
            <span className="font-black">{namaTampil}</span>
            {posisiTab ? (
              // Lencana = tab yang SAMA dengan di Progress rekrutmen, bukan status sesi mentah.
              <LencanaKepala nada={nadaTab(posisiTab.tab)}>{tabLamaranLabel[posisiTab.tab].text}</LencanaKepala>
            ) : (
              <>
                <Lencana kelas={badge.cls}>{badge.text}</Lencana>
                {/* Sesi tanpa lamaran: tahap corong di sebelah status sesi. */}
                <Lencana kelas={tahap.cls}>{tahap.text}</Lencana>
              </>
            )}
          </h1>
          {ketKepala && <p className="m-0 mt-1 text-isi text-jendela-abu">{ketKepala}</p>}
        </div>
        <SessionActions
          sessionId={session.id}
          status={session.status}
          kedaluwarsa={session.expiresAt.getTime() <= Date.now()}
          nama={namaTampil}
          tanpaBatal={posisiTab?.tab === 'INTERVIEW'}
          admin={user.role === 'ADMIN'}
          kepala
        />
      </div>

      <div className="grid gap-x-6 xl:grid-cols-[minmax(0,1fr)_400px] xl:items-start">
        <div className="min-w-0">
          {tampilTahapan && (
            <TahapanPanel
              kanan={lencanaLink}
              sessionId={session.id}
              hasil={session.progress?.interviewOutcome ?? null}
              hasilCatatan={session.progress?.interviewOutcomeNote ?? null}
              hasilPada={session.progress?.interviewOutcomeAt ? formatDateTime(session.progress.interviewOutcomeAt) : null}
              offerStatus={session.progress?.offerStatus ?? null}
              offerPosition={session.progress?.offerPosition ?? null}
              offerSalary={session.progress?.offerSalary ?? null}
              offerSentAt={session.progress?.offerSentAt ? formatDateTime(session.progress.offerSentAt) : null}
              offerRespondedAt={session.progress?.offerRespondedAt ? formatDateTime(session.progress.offerRespondedAt) : null}
              offerDeclineReason={session.progress?.offerDeclineReason ?? null}
              offerNote={session.progress?.offerNote ?? null}
              onboardingStatus={session.progress?.onboardingStatus ?? null}
              onboardingPlannedOn={tulisTanggal(session.progress?.onboardingPlannedOn)}
              onboardingJoinedOn={tulisTanggal(session.progress?.onboardingJoinedOn)}
              onboardingNote={session.progress?.onboardingNote ?? null}
              diperbaruiOleh={session.progress?.updatedBy?.name ?? null}
            />
          )}

          <DecisionPanel
            // Lencana keadaan link ikut judul bagian PERTAMA di kolom kiri.
            kanan={tampilTahapan ? undefined : lencanaLink}
            sessionId={session.id}
            decision={session.hiringDecision}
            note={session.decisionNote}
            decidedBy={session.decidedBy?.name ?? null}
            decidedAt={session.decidedAt?.toISOString() ?? null}
            adaHasil={session.attempts.some((a) => a.result)}
            nama={namaTampil}
            tujuan={tujuanSurat}
            penolakanMenyala={statusPengiriman().penolakanMenyala}
            terkunci={keputusanTerkunci}
            tahap={posisiTab?.tab ?? null}
            tambahTesTeknis={posisiTab ? bolehTambahTesTeknisDiPsikotes(posisiTab.lamaran, posisiTab.tab, new Date()) : false}
          />

          {/* 9j Tahap 9: halaman sesi hanya untuk OFFERING & BERGABUNG. Jadwal,
              tanda tidak hadir, dan keputusan interview diambil di Progress
              rekrutmen → tab Interview. Ringkasan penilaian tetap terbaca. */}
          {session.hiringDecision === 'INTERVIEW' && posisiTab?.tab === 'INTERVIEW' && (
            <div className="mt-8 space-y-3">
              <PanelPenilaian sesiId={session.id} ringkas />
              <p className="rounded-xl border border-jendela-garis-kartu bg-white px-6 py-5 text-isi text-jendela-isi">
                Kandidat ini di tahap <strong>Interview</strong>. Jadwal, tanda tidak hadir, dan keputusannya
                (Pindahkan ke Offering · Cadangkan · Tidak lolos) diatur di{' '}
                <Link href="/hrd/lamaran?tab=INTERVIEW" className="font-semibold text-jendela-hijau hover:text-jendela-hijau-sentuh">
                  Progress rekrutmen → Interview
                </Link>
                .
              </p>
            </div>
          )}

          {/* `#tambah-waktu` = tujuan butir "Tambah waktu tes…" di menu ⋯ tab
              Psikotes (H11): tombol "Tambah waktu" ada di tiap baris tes di sini. */}
          <div id="tambah-waktu" className="scroll-mt-20">
            <BagianHalaman
              skala="s05"
              judul="Tes dalam sesi ini"
              inti={adaTes ? undefined : 'Sesi ini tanpa tes — kandidat dipindah langsung ke interview.'}
              kanan={
                session.attempts.some((a) => a.result) ? (
                  <Link href={`/hrd/sessions/${session.id}/hasil`} className={kelasTombol('utama', 'sedang')}>
                    Lihat hasil gabungan
                  </Link>
                ) : undefined
              }
            >
              {adaTes && (
                <div className={KELAS_KARTU_HALAMAN}>
                  {session.attempts.map((a) => (
                    <div
                      key={a.id}
                      className="flex flex-wrap items-center justify-between gap-3 border-b border-jendela-garis-bagian px-6 py-4 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <p className="m-0 text-dasar font-semibold text-jendela-teks">
                          {a.sequence}. {sebutanTesHrd(a.testDefinition.name, a.testDefinition.code)}
                        </p>
                        <p className="m-0 text-meta text-jendela-abu">
                          {attemptStatusLabel[a.status]} · {a._count.responses} jawaban tersimpan
                          {a.submittedAt && ` · ${formatDateTime(a.submittedAt)}`}
                        </p>
                        <p className="m-0 text-meta text-jendela-abu">
                          Hasil:{' '}
                          {a.result ? (
                            <>
                              <span className={`rounded-full px-2 py-0.5 text-label font-semibold ${resultStatusLabel[a.result.status].cls}`}>
                                {/* T085: sesudah keputusan HRD, "menunggu review" tidak benar lagi. */}
                                {a.result.status === 'CALCULATED' && session.hiringDecision
                                  ? 'Sudah dihitung'
                                  : resultStatusLabel[a.result.status].text}
                              </span>
                              {a.result.calculatedAt && ` · ${formatDateTime(a.result.calculatedAt)}`}
                            </>
                          ) : (
                            'belum ada'
                          )}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <ExtraTimeButton
                          sessionId={session.id}
                          attemptId={a.id}
                          // BUG-010: CFIT & Kraepelin berwaktu baku per bagian — aturan
                          // yang sama dengan grantExtraTime() di server.
                          disabled={Boolean(extraTimeBlocked ?? tambahWaktuDitolak(a.testDefinition.scoringMethod))}
                          disabledReason={(extraTimeBlocked ?? tambahWaktuDitolak(a.testDefinition.scoringMethod)) ?? undefined}
                          nama={namaTampil}
                          namaTes={sebutanTesHrd(a.testDefinition.name, a.testDefinition.code)}
                          tertutup={isAttemptFinished(a.status)}
                        />
                        {a.result && (
                          <Link href={`/hrd/results/${a.result.id}`} className={kelasTombol('utama', 'sedang')}>
                            Lihat hasil
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </BagianHalaman>
          </div>
        </div>

        <div className="min-w-0">
          <BagianHalaman skala="s05" judul="Data diri">
            <div className={`${KELAS_KARTU_HALAMAN} px-6 py-5`}>
              <dl className="m-0">
                {dataDiri
                  .filter(([, nilai]) => nilai)
                  .map(([label, nilai]) => (
                    <div key={label} className="grid grid-cols-[180px_1fr] border-b border-jendela-garis-bagian py-2 text-dasar">
                      <dt className="text-isi font-semibold text-jendela-abu">{label}</dt>
                      <dd className="m-0 min-w-0 break-words text-jendela-teks">{nilai}</dd>
                    </div>
                  ))}
              </dl>
            </div>
          </BagianHalaman>

          {session.reviewLogs.length > 0 && (
            <BagianHalaman skala="s05" judul="Riwayat tindakan" kanan={<span>{session.reviewLogs.length} catatan</span>}>
              <div className={`${KELAS_KARTU_HALAMAN} px-6 py-5`}>
                {ringkasRiwayat && <p className="m-0 mb-2 text-meta text-jendela-abu">{ringkasRiwayat}</p>}
                <LipatTombol
                  butir={[
                    {
                      judul: 'Tampilkan riwayat',
                      isi: (
                        <ul className="m-0 list-none space-y-2 p-0 text-isi">
                          {session.reviewLogs.map((log) => (
                            <li key={log.id} className="border-b border-jendela-garis-bagian pb-2 last:border-0">
                              <span className="font-medium">{log.reviewer.name}</span>{' '}
                              <span className="text-jendela-isi">{log.note}</span>{' '}
                              <span className="text-meta text-jendela-abu">{formatDateTime(log.createdAt)}</span>
                            </li>
                          ))}
                        </ul>
                      ),
                    },
                  ]}
                />
              </div>
            </BagianHalaman>
          )}
        </div>
      </div>
    </div>
  );
}

/** Lencana tab di kepala: hijau mockup untuk tab berjalan, nada lain tetap. */
function LencanaKepala({ nada, children }: { nada: NadaLencana; children: React.ReactNode }) {
  if (nada === 'netral' || nada === 'hijau') {
    return (
      <span className="rounded-full bg-jendela-hijau-muda px-[9px] py-0.5 font-sans text-meta font-semibold leading-[18px] text-jendela-hijau">
        {children}
      </span>
    );
  }
  return <Lencana kelas={KELAS_LENCANA[nada]}>{children}</Lencana>;
}

/** Warna lencana tab di judul halaman sesi — arti nada mengikuti `lencana.ts`. */
function nadaTab(tab: TabLamaran): NadaLencana {
  if (tab === 'BERGABUNG') return 'hijau';
  if (tab === 'CADANGAN') return 'cokelat';
  if (tab === 'TIDAK_LOLOS' || tab === 'MENGUNDURKAN_DIRI') return 'merah';
  return 'netral';
}

function formatDate(d: Date) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' }).format(d);
}

/**
 * Alamat dari jawaban formulir data diri (V3, 20 November 2026). Formulirnya
 * disusun HRD, jadi tidak ada pertanyaan "alamat" yang baku: yang diambil
 * pertanyaan yang labelnya menyebut alamat, ATAU yang berada di bawah judul
 * bagian yang menyebut alamat ("Alamat KTP" → Alamat, RT/RW, Kelurahan, …).
 * Alamat email dan alamat tempat kerja bukan alamat kandidat, jadi dilewati.
 * Hanya jawaban yang terisi; kelompok berulang tidak dibaca di sini.
 */
function alamatDariFormulir(
  pertanyaan: { id: string; label: string; bentuk: string }[],
  jawaban: unknown[],
): { label: string; nilai: string }[] {
  const bukanAlamatKandidat = /e-?mail|tempat kerja|kantor|perusahaan/i;
  const hasil: { label: string; nilai: string }[] = [];
  let bagian: { label: string; isi: string[] } | null = null;
  const tutupBagian = () => {
    if (bagian && bagian.isi.length > 0) hasil.push({ label: bagian.label, nilai: bagian.isi.join(', ') });
    bagian = null;
  };
  for (const q of pertanyaan) {
    if (q.bentuk === 'JUDUL_BAGIAN') {
      tutupBagian();
      if (/alamat/i.test(q.label) && !bukanAlamatKandidat.test(q.label)) bagian = { label: q.label, isi: [] };
      continue;
    }
    const nilai = bacaNilaiJawaban(jawaban, q.id)?.trim();
    if (!nilai || nilai === '(tidak terbaca)') continue;
    if (bagian) {
      // Di dalam bagian alamat: label ikut, kecuali kalau labelnya sendiri "Alamat".
      (bagian as { label: string; isi: string[] }).isi.push(/^alamat$/i.test(q.label.trim()) ? nilai : `${q.label}: ${nilai}`);
    } else if (/alamat/i.test(q.label) && !bukanAlamatKandidat.test(q.label)) {
      hasil.push({ label: q.label, nilai });
    }
  }
  tutupBagian();
  return hasil;
}
