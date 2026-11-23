'use client';

import { IsianTanggal } from '@/app/_ui/IsianTanggal';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type {
  InterviewOutcome,
  OfferDeclineReason,
  OfferStatus,
  OnboardingStatus,
} from '@prisma/client';
import {
  formatRupiah,
  interviewOutcomeLabel,
  offerDeclineReasonLabel,
  offerStatusLabel,
  onboardingStatusLabel,
} from '@/lib/labels';
import { Pil } from '../../_ui/Panel';
import { kelasTombol } from '../../_ui/Tombol';
import { useSiap } from '@/app/_ui/useSiap';
import { KELAS_ISIAN, KELAS_LABEL } from '../../_ui/Isian';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';
import { PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { bolehTolakTawaran } from '@/lib/interview-aksi';
import { fetchAtauGagal } from '@/lib/fetch-aman';

/**
 * Tiga tahap setelah wawancara: hasil interview, penawaran kerja, masuk kerja.
 *
 * Tahap berikutnya baru MUNCUL setelah tahap sebelumnya terisi dengan hasil
 * yang memungkinkannya. Bukan sekadar dinonaktifkan — benar-benar tidak
 * digambar. Kotak isian penawaran yang terlihat pada kandidat yang belum
 * diwawancara adalah undangan untuk mengisinya, dan sekali corongnya bisa
 * dilompati, angka "diterima" bisa melebihi angka "diwawancara". Angka seperti
 * itu tidak menimbulkan error — ia hanya membuat seluruh laporan salah tanpa
 * ada yang tahu.
 *
 * APLIKASI TIDAK MENGIRIM SURAT APA PUN DARI PANEL INI. Semua yang di sini
 * mencatat kejadian yang berlangsung di luar sistem, dan kalimat itu ditulis
 * terang-terangan di layar supaya tidak ada yang menekan tombol sambil mengira
 * kandidatnya akan menerima kabar.
 */

type HasilAksi = { ok?: boolean; message?: string };

// Pilihan hasil wawancara (PASSED/NEXT_ROUND/FAILED/NO_SHOW) dibuang 9j Tahap 9 —
// hasilnya tidak lagi dicatat di halaman ini.

const STATUS_PENAWARAN: { key: OfferStatus; label: string }[] = [
  { key: 'PREPARED', label: 'Sedang disiapkan' },
  { key: 'SENT', label: 'Sudah dikirim' },
  { key: 'ACCEPTED', label: 'Diterima kandidat' },
  { key: 'DECLINED', label: 'Kandidat menolak tawaran' },
  { key: 'WITHDRAWN', label: 'Ditarik perusahaan' },
];

const ALASAN_TOLAK: OfferDeclineReason[] = [
  'SALARY',
  'LOCATION',
  'OTHER_OFFER',
  'FAMILY',
  'ROLE_MISMATCH',
  'OTHER',
];

/** T084: "2026-12-01" → "01/12/2026". */
function tanggalLayar(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

const STATUS_ONBOARDING: { key: OnboardingStatus; label: string }[] = [
  { key: 'SCHEDULED', label: 'Tanggal masuk disepakati' },
  { key: 'JOINED', label: 'Sudah bergabung' },
  { key: 'NO_SHOW', label: 'Tidak masuk di hari pertama' },
  { key: 'CANCELLED', label: 'Batal sebelum masuk' },
];

export type TahapanProps = {
  sessionId: string;

  hasil: InterviewOutcome | null;
  hasilCatatan: string | null;
  hasilPada: string | null;

  offerStatus: OfferStatus | null;
  offerPosition: string | null;
  offerSalary: number | null;
  offerSentAt: string | null;
  offerRespondedAt: string | null;
  offerDeclineReason: OfferDeclineReason | null;
  offerNote: string | null;

  onboardingStatus: OnboardingStatus | null;
  /** "YYYY-MM-DD" — kolomnya tanggal murni, tanpa jam. */
  onboardingPlannedOn: string;
  onboardingJoinedOn: string;
  onboardingNote: string | null;

  diperbaruiOleh: string | null;
};

export function TahapanPanel(p: TahapanProps) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const siap = useSiap();

  // --- keadaan kotak isian ---
  const [ubahOffer, setUbahOffer] = useState(p.offerStatus === null);
  const [offerStatus, setOfferStatus] = useState<OfferStatus | null>(p.offerStatus);
  const [offerPosition, setOfferPosition] = useState(p.offerPosition ?? '');
  const [offerSalary, setOfferSalary] = useState(p.offerSalary?.toString() ?? '');
  const [alasanTolak, setAlasanTolak] = useState<OfferDeclineReason | ''>(
    p.offerDeclineReason ?? '',
  );
  const [offerNote, setOfferNote] = useState(p.offerNote ?? '');

  const [ubahMasuk, setUbahMasuk] = useState(p.onboardingStatus === null);
  const [masukStatus, setMasukStatus] = useState<OnboardingStatus | null>(p.onboardingStatus);
  const [rencanaMasuk, setRencanaMasuk] = useState(p.onboardingPlannedOn);
  const [tanggalMasuk, setTanggalMasuk] = useState(p.onboardingJoinedOn);
  const [masukNote, setMasukNote] = useState(p.onboardingNote ?? '');
  // Hari ini menurut WIB (YYYY-MM-DD) — bukan zona laptop. Tanggal benar-benar
  // masuk sesudah ini belum terjadi; server menolaknya juga (`setOnboarding`).
  const hariIniWib = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
  const masukMendatang = masukStatus === 'JOINED' && tanggalMasuk !== '' && tanggalMasuk > hariIniWib;

  async function kirim(tag: string, body: Record<string, unknown>) {
    setBusy(tag);
    setError(null);
    const res = await fetchAtauGagal(`/api/hrd/sessions/${p.sessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json: HasilAksi = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setError(json.message ?? PESAN_GAGAL_MENYIMPAN);
      return false;
    }
    router.refresh();
    return true;
  }

  // Penawaran hanya masuk akal untuk yang lolos; masuk kerja hanya untuk yang
  // menerima penawaran. Aturan yang sama dijaga ulang di server — yang di sini
  // supaya tidak ada kotak isian yang menyesatkan, bukan sebagai pengaman.
  const bolehPenawaran = p.hasil === 'PASSED';
  const bolehMasuk = p.offerStatus === 'ACCEPTED';

  const gajiAngka = offerSalary.replace(/\D/g, '');

  // `id` = tujuan "Catat jawaban"/"Catat masuk kerja" dari tab Offering (UX5);
  // `scroll-mt` memberi ruang untuk bilah atas HRD setinggi 56px.
  return (
    <section id="tahapan" className="scroll-mt-20 rounded-xl border border-zinc-100 bg-white shadow-kartu p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="m-0 text-dasar font-bold text-tinta">Tahap setelah interview</h2>
          <p className="mt-1 text-isi text-tinta-redup">
            Hasil interview, penawaran kerja, dan masuk kerja.
          </p>
        </div>
        {p.diperbaruiOleh && (
          <p className="text-meta text-tinta-redup">Terakhir diperbarui {p.diperbaruiOleh}</p>
        )}
      </div>

      {/* Kalimat ini menentukan apakah tombol ditekan dengan tenang. Tanpa itu,
          orang wajar mengira "Penawaran dikirim" berarti aplikasinya mengirim. */}
      <p className="mt-3 text-meta text-tinta-redup">
        <strong>Bagian ini tidak mengirim surat apa pun.</strong> Anda hanya mencatat kejadiannya.
      </p>

      {/* Isian & tombol mati sampai halaman siap (17 November 2026, uji klik di HP
          lambat). Isian penawaran & masuk kerja tampil saat halaman dibuka dan
          semuanya terkendali state: ketikan sebelum siap tampak di kotak tapi
          tidak masuk state, lalu Simpan menyimpan yang kosong. */}
      <fieldset disabled={!siap} className="min-w-0">
      {error && <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{error}</p>}

      {/* ============ 1. HASIL WAWANCARA ============ */}
      {/* 9j Tahap 9: TIDAK bisa disunting lagi di sini — keputusan interview diambil
          di Progress rekrutmen → tab Interview → Tinjau hasil ("Pindahkan ke
          Offering" mencatat Lolos; Tidak lolos & Cadangkan lewat jendelanya
          sendiri). Hasil lama tetap terbaca. */}
      <Blok
        nomor={1}
        judul="Hasil interview"
        lencana={p.hasil ? <Pil {...interviewOutcomeLabel[p.hasil]} /> : null}
      >
        {p.hasil ? (
          <Ringkasan
            baris={[
              ['Hasil', interviewOutcomeLabel[p.hasil].text],
              ['Dicatat', p.hasilPada],
              ['Catatan', p.hasilCatatan],
            ]}
            onUbah={null}
            onHapus={null}
            hapusTerkunci={null}
            busy={busy}
          />
        ) : (
          <p className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-isi text-zinc-700">
            Belum ada hasil wawancara. Keputusannya diambil di Progress rekrutmen → tab Interview → Tinjau hasil.
          </p>
        )}
      </Blok>

      {/* ============ 2. PENAWARAN ============ */}
      {bolehPenawaran && (
        <Blok
          nomor={2}
          judul="Penawaran kerja"
          lencana={p.offerStatus ? <Pil {...offerStatusLabel[p.offerStatus]} /> : null}
        >
          {p.offerStatus && !ubahOffer ? (
            <Ringkasan
              baris={[
                ['Status', offerStatusLabel[p.offerStatus].text],
                ['Posisi ditawarkan', p.offerPosition],
                ['Gaji', p.offerSalary === null ? null : formatRupiah(p.offerSalary)],
                ['Dikirim', p.offerSentAt],
                ['Dijawab', p.offerRespondedAt],
                [
                  'Alasan menolak',
                  p.offerDeclineReason ? offerDeclineReasonLabel[p.offerDeclineReason] : null,
                ],
                ['Catatan', p.offerNote],
              ]}
              onUbah={() => setUbahOffer(true)}
              onHapus={
                p.onboardingStatus
                  ? null
                  : () => kirim('offer-hapus', { action: 'OFFER', status: null })
              }
              hapusTerkunci={
                p.onboardingStatus
                  ? 'Hapus dulu catatan masuk kerja di bawah sebelum menghapus penawaran.'
                  : null
              }
              busy={busy}
            />
          ) : (
            <>
              <label className={`mb-1 block ${KELAS_LABEL}`} htmlFor="status-penawaran">
                Status penawaran
              </label>
              <Pilihan
                id="status-penawaran"
                value={offerStatus ?? ''}
                onChange={(e) => setOfferStatus((e.target.value || null) as OfferStatus | null)}
                className={`${KELAS_ISIAN} w-full sm:max-w-xs`}
              >
                <option value="">— pilih —</option>
                {/* T065: menolak hanya untuk penawaran yang sudah dikirim (server juga menjaga). */}
                {STATUS_PENAWARAN.filter((s) => bolehTolakTawaran(s.key, p.offerStatus)).map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </Pilihan>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={`mb-1 block ${KELAS_LABEL}`} htmlFor="posisi-penawaran">
                    Posisi yang ditawarkan
                  </label>
                  <input
                    id="posisi-penawaran"
                    value={offerPosition}
                    onChange={(e) => setOfferPosition(e.target.value)}
                    maxLength={200}
                    placeholder="Kosongkan kalau sama dengan yang dilamar"
                    className={`${KELAS_ISIAN} w-full`}
                  />
                </div>
                <div>
                  <label className={`mb-1 block ${KELAS_LABEL}`} htmlFor="gaji-penawaran">
                    Gaji per bulan
                  </label>
                  <input
                    id="gaji-penawaran"
                    inputMode="numeric"
                    value={offerSalary}
                    onChange={(e) => setOfferSalary(e.target.value)}
                    placeholder="mis. 6000000"
                    className={`${KELAS_ISIAN} w-full tabular-nums`}
                  />
                  <p className="mt-1 text-meta text-tinta-redup">
                    {gajiAngka
                      ? formatRupiah(Number(gajiAngka))
                      : 'Boleh dikosongkan kalau belum ada angkanya.'}
                  </p>
                </div>
              </div>

              {offerStatus === 'DECLINED' && (
                <div className="mt-3">
                  <label className={`mb-1 block ${KELAS_LABEL}`} htmlFor="alasan-tolak">
                    Alasan kandidat menolak <span className="text-status-critical">*</span>
                  </label>
                  <Pilihan
                    id="alasan-tolak"
                    value={alasanTolak}
                    onChange={(e) => setAlasanTolak(e.target.value as OfferDeclineReason | '')}
                    className={`${KELAS_ISIAN} w-full sm:max-w-xs`}
                  >
                    <option value="">— pilih —</option>
                    {ALASAN_TOLAK.map((a) => (
                      <option key={a} value={a}>
                        {offerDeclineReasonLabel[a]}
                      </option>
                    ))}
                  </Pilihan>
                  {/* Kenapa wajib: inilah satu-satunya bagian dari seluruh
                      catatan rekrutmen yang bisa mengubah keputusan perusahaan. */}
                  <p className="mt-1 text-meta text-tinta-redup">
                    Dari sini terlihat alasan yang paling sering, misalnya gaji.
                  </p>
                </div>
              )}

              <label className={`mt-3 mb-1 block ${KELAS_LABEL}`} htmlFor="catatan-penawaran">
                Catatan
              </label>
              <textarea
                id="catatan-penawaran"
                value={offerNote}
                onChange={(e) => setOfferNote(e.target.value)}
                rows={2}
                className={`${KELAS_ISIAN} w-full`}
              />

              <Tombol
                simpan={async () => {
                  if (!offerStatus) return;
                  const ok = await kirim('offer', {
                    action: 'OFFER',
                    status: offerStatus,
                    posisi: offerPosition.trim() || undefined,
                    gaji: gajiAngka ? Number(gajiAngka) : null,
                    alasanTolak: offerStatus === 'DECLINED' ? alasanTolak || null : null,
                    catatan: offerNote.trim() || undefined,
                  });
                  if (ok) setUbahOffer(false);
                }}
                matikan={!offerStatus || (offerStatus === 'DECLINED' && alasanTolak === '')}
                busy={busy === 'offer'}
                batal={
                  p.offerStatus
                    ? () => {
                        setUbahOffer(false);
                        setOfferStatus(p.offerStatus);
                        setOfferPosition(p.offerPosition ?? '');
                        setOfferSalary(p.offerSalary?.toString() ?? '');
                        setAlasanTolak(p.offerDeclineReason ?? '');
                        setOfferNote(p.offerNote ?? '');
                        setError(null);
                      }
                    : null
                }
              />
            </>
          )}
        </Blok>
      )}

      {/* ============ 3. MASUK KERJA ============ */}
      {bolehMasuk && (
        <Blok
          nomor={3}
          judul="Masuk kerja"
          lencana={p.onboardingStatus ? <Pil {...onboardingStatusLabel[p.onboardingStatus]} /> : null}
        >
          {p.onboardingStatus && !ubahMasuk ? (
            <Ringkasan
              baris={[
                ['Status', onboardingStatusLabel[p.onboardingStatus].text],
                // T084: dd/mm/yyyy, bukan YYYY-MM-DD mentah.
                ['Tanggal mulai bekerja (disepakati)', p.onboardingPlannedOn ? tanggalLayar(p.onboardingPlannedOn) : null],
                ['Tanggal benar-benar masuk', p.onboardingJoinedOn ? tanggalLayar(p.onboardingJoinedOn) : null],
                ['Catatan', p.onboardingNote],
              ]}
              onUbah={() => setUbahMasuk(true)}
              onHapus={() => kirim('masuk-hapus', { action: 'ONBOARDING', status: null })}
              hapusTerkunci={null}
              busy={busy}
            />
          ) : (
            <>
              <label className={`mb-1 block ${KELAS_LABEL}`} htmlFor="status-masuk">
                Status
              </label>
              <Pilihan
                id="status-masuk"
                value={masukStatus ?? ''}
                onChange={(e) =>
                  setMasukStatus((e.target.value || null) as OnboardingStatus | null)
                }
                className={`${KELAS_ISIAN} w-full sm:max-w-xs`}
              >
                <option value="">— pilih —</option>
                {STATUS_ONBOARDING.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </Pilihan>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={`mb-1 block ${KELAS_LABEL}`} htmlFor="rencana-masuk">
                    Tanggal mulai bekerja (disepakati){' '}
                    {masukStatus === 'SCHEDULED' && <span className="text-status-critical">*</span>}
                  </label>
                  <IsianTanggal
                    id="rencana-masuk"
                    value={rencanaMasuk}
                    onChange={(v) => setRencanaMasuk(v)}
                    className={`${KELAS_ISIAN} w-full`}
                  />
                </div>
                <div>
                  <label className={`mb-1 block ${KELAS_LABEL}`} htmlFor="tanggal-masuk">
                    Tanggal benar-benar masuk{' '}
                    {masukStatus === 'JOINED' && <span className="text-status-critical">*</span>}
                  </label>
                  {/* T083/T084: kejadian, bukan rencana — hanya untuk "Sudah
                      bergabung", dan tidak boleh di masa depan (server juga menjaga). */}
                  <IsianTanggal
                    id="tanggal-masuk"
                    value={masukStatus === 'JOINED' ? tanggalMasuk : ''}
                    onChange={(v) => setTanggalMasuk(v)}
                    max={hariIniWib}
                    disabled={masukStatus !== 'JOINED'}
                    className={`${KELAS_ISIAN} w-full`}
                  />
                  {masukMendatang ? (
                    <p className="mt-1 text-meta text-status-critical">
                      Tanggalnya belum tiba. Pilih “Tanggal masuk disepakati” dan isi tanggal mulai bekerja.
                    </p>
                  ) : (
                    // Dua tanggal, bukan satu: selisihnya yang menunjukkan berapa
                    // sering hari pertama bergeser.
                    <p className="mt-1 text-meta text-tinta-redup">
                      {masukStatus === 'JOINED'
                        ? 'Isi tanggal sebenarnya walau berbeda dari yang disepakati.'
                        : 'Diisi setelah statusnya “Sudah bergabung”.'}
                    </p>
                  )}
                </div>
              </div>

              <label className={`mt-3 mb-1 block ${KELAS_LABEL}`} htmlFor="catatan-masuk">
                Catatan
              </label>
              <textarea
                id="catatan-masuk"
                value={masukNote}
                onChange={(e) => setMasukNote(e.target.value)}
                rows={2}
                className={`${KELAS_ISIAN} w-full`}
              />

              <Tombol
                simpan={async () => {
                  if (!masukStatus) return;
                  const ok = await kirim('masuk', {
                    action: 'ONBOARDING',
                    status: masukStatus,
                    rencanaMasuk: rencanaMasuk || null,
                    tanggalMasuk: masukStatus === 'JOINED' ? tanggalMasuk || null : null,
                    catatan: masukNote.trim() || undefined,
                  });
                  if (ok) setUbahMasuk(false);
                }}
                matikan={
                  !masukStatus ||
                  (masukStatus === 'SCHEDULED' && !rencanaMasuk) ||
                  (masukStatus === 'JOINED' && !tanggalMasuk) ||
                  masukMendatang
                }
                busy={busy === 'masuk'}
                batal={
                  p.onboardingStatus
                    ? () => {
                        setUbahMasuk(false);
                        setMasukStatus(p.onboardingStatus);
                        setRencanaMasuk(p.onboardingPlannedOn);
                        setTanggalMasuk(p.onboardingJoinedOn);
                        setMasukNote(p.onboardingNote ?? '');
                        setError(null);
                      }
                    : null
                }
              />
            </>
          )}
        </Blok>
      )}

      {/* Alasan tahap berikutnya belum ada ditulis di tempatnya, bukan
          dibiarkan hilang tanpa penjelasan — tombol yang tidak muncul terbaca
          sebagai aplikasi rusak. */}
      {!bolehPenawaran && (
        <p className="mt-4 text-meta text-tinta-redup">
          {p.hasil
            ? 'Tahap penawaran hanya untuk kandidat yang hasil interviewnya “lolos”.'
            : 'Catat hasil interview dulu. Tahap penawaran muncul setelahnya.'}
        </p>
      )}
      {bolehPenawaran && !bolehMasuk && (
        <p className="mt-4 text-meta text-tinta-redup">
          {p.offerStatus
            ? 'Catatan masuk kerja hanya untuk penawaran yang sudah diterima kandidat.'
            : 'Catat penawaran dulu. Tahap masuk kerja muncul setelah penawarannya diterima.'}
        </p>
      )}
      </fieldset>
    </section>
  );
}

/** Satu tahap dengan nomornya. Nomornya bermakna: tahapnya memang berurutan. */
function Blok({
  nomor,
  judul,
  lencana,
  children,
}: {
  nomor: number;
  judul: string;
  lencana: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-4 rounded-lg border border-zinc-200 p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2.5">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-meta font-semibold text-zinc-600">
          {nomor}
        </span>
        <h3 className="text-isi font-semibold text-tinta">{judul}</h3>
        {lencana}
      </div>
      {children}
    </div>
  );
}

function Ringkasan({
  baris,
  onUbah,
  onHapus,
  hapusTerkunci,
  busy,
}: {
  baris: [string, string | null | undefined][];
  /** null = hanya dibaca (hasil wawancara sejak 9j Tahap 9). */
  onUbah: (() => void) | null;
  onHapus: (() => void) | null;
  hapusTerkunci: string | null;
  busy: string | null;
}) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
      <dl className="grid gap-x-6 gap-y-2 text-isi sm:grid-cols-2">
        {baris
          .filter(([, nilai]) => nilai)
          .map(([label, nilai]) => (
            <div key={label}>
              <dt className="text-meta text-tinta-redup">{label}</dt>
              <dd className="font-medium text-tinta">{nilai}</dd>
            </div>
          ))}
      </dl>
      <div className="mt-3 flex flex-wrap items-center gap-2 empty:hidden">
        {onUbah && (
          <button
            onClick={onUbah}
            className={kelasTombol('sekunder')}
          >
            Ubah
          </button>
        )}
        {onHapus && (
          <button
            onClick={onHapus}
            disabled={Boolean(busy)}
            className={kelasTombol('sekunder')}
          >
            Hapus catatan
          </button>
        )}
        {hapusTerkunci && <span className="text-meta text-tinta-redup">{hapusTerkunci}</span>}
      </div>
    </div>
  );
}

function Tombol({
  simpan,
  matikan,
  busy,
  batal,
}: {
  simpan: () => void;
  matikan: boolean;
  busy: boolean;
  batal: (() => void) | null;
}) {
  const siap = useSiap();
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <button
        onClick={simpan}
        disabled={matikan || busy || !siap}
        aria-busy={!siap || busy}
        className={kelasTombol('utama', 'sedang')}
      >
        {!siap ? 'Memuat…' : busy ? 'Menyimpan…' : 'Simpan'}
      </button>
      {batal && (
        <button onClick={batal} className={kelasTombol('sekunder', 'sedang')}>
          Batal
        </button>
      )}
    </div>
  );
}
