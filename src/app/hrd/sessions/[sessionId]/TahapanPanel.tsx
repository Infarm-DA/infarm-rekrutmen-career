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
  offerStatusLabel,
  onboardingStatusLabel,
} from '@/lib/labels';
import { labelAlasan } from '@/lib/alasan-aturan';
import { useAlasan } from '../../_ui/AlasanKonteks';
import { BagianHalaman, KELAS_KARTU_HALAMAN } from '../../_ui/PolaHalaman';
import InfoTekan from '../../_ui/InfoTekan';
import { kelasTombol } from '../../_ui/Tombol';
import { useSiap } from '@/app/_ui/useSiap';
import { TanyaBaris } from '../../_ui/PenegasanTingkat';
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
  if (!m) return iso;
  // "2 Des 2026" seperti layar lain (review lanjutan 2 Des 2026, #11). Tanggal tanpa
  // jam: dibaca dan ditulis dalam UTC, supaya tidak bergeser hari.
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])),
  );
}

const STATUS_ONBOARDING: { key: OnboardingStatus; label: string }[] = [
  { key: 'SCHEDULED', label: 'Tanggal masuk disepakati' },
  { key: 'JOINED', label: 'Sudah bergabung' },
  { key: 'NO_SHOW', label: 'Tidak masuk di hari pertama' },
  { key: 'CANCELLED', label: 'Batal sebelum masuk' },
];

export type TahapanProps = {
  sessionId: string;
  /** Isi kanan judul bagian (lencana keadaan link, mockup H-03). */
  kanan?: React.ReactNode;
  /** Jarak atas bagian; bawaan mt-8. */
  className?: string;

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
  const daftarAlasan = useAlasan();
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

  // Alasan tahap berikutnya belum ada (dulu kalimat di dasar kartu, sekarang di ⓘ).
  const sebabBelum = !bolehPenawaran
    ? p.hasil
      ? 'Tahap penawaran hanya untuk kandidat yang hasil interviewnya “lolos”.'
      : 'Catat hasil interview dulu. Tahap penawaran muncul setelahnya.'
    : !bolehMasuk
      ? p.offerStatus
        ? 'Catatan masuk kerja hanya untuk penawaran yang sudah diterima kandidat.'
        : 'Catat penawaran dulu. Tahap masuk kerja muncul setelah penawarannya diterima.'
      : null;

  // `id` = tujuan "Catat jawaban"/"Catat masuk kerja" dari tab Offering (UX5);
  // `scroll-mt` memberi ruang untuk bilah atas HRD setinggi 56px.
  return (
    // Mockup H-03 (28 November 2026): satu bagian berkartu, langkah bernomor.
    // Tiga kalimat penjelas (isi bagian, "tidak mengirim surat apa pun",
    // "Terakhir diperbarui …") dan alasan tahap berikutnya belum ada pindah ke ⓘ
    // di judul — keputusan pemilik: dipindah, bukan dibuang.
    <BagianHalaman
      skala="s05"
      className={p.className ?? 'mt-8'}
      judul={
        <>
          Tahap setelah interview
          <InfoTekan label="Tentang tahap setelah interview">
            <span className="block">Hasil interview, penawaran kerja, dan masuk kerja.</span>
            <span className="mt-1 block">
              <strong>Bagian ini tidak mengirim surat apa pun.</strong> Anda hanya mencatat kejadiannya.
            </span>
            {p.diperbaruiOleh && <span className="mt-1 block">Terakhir diperbarui {p.diperbaruiOleh}.</span>}
            {sebabBelum && <span className="mt-1 block">{sebabBelum}</span>}
          </InfoTekan>
        </>
      }
      kanan={p.kanan}
    >
    <section id="tahapan" className={`scroll-mt-20 ${KELAS_KARTU_HALAMAN} px-6 py-5`}>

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
        status={p.hasil ? interviewOutcomeLabel[p.hasil].text : null}
        sub={p.hasil && p.hasilPada ? `dicatat ${p.hasilPada}` : null}
        pertama
      >
        {p.hasil ? (
          <Ringkasan
            baris={[['Catatan', p.hasilCatatan]]}
            onUbah={null}
            onHapus={null}
            hapusTerkunci={null}
            busy={busy}
          />
        ) : (
          <p className="m-0 mt-1 text-isi text-jendela-abu">
            Belum ada hasil wawancara. Keputusannya diambil di Progress rekrutmen → tab Interview → Tinjau hasil.
          </p>
        )}
      </Blok>

      {/* ============ 2. PENAWARAN ============ */}
      {bolehPenawaran && (
        <Blok
          nomor={2}
          judul="Penawaran kerja"
          status={p.offerStatus ? offerStatusLabel[p.offerStatus].text : null}
        >
          {p.offerStatus && !ubahOffer ? (
            <Ringkasan
              baris={[
                ['Posisi ditawarkan', p.offerPosition],
                ['Gaji', p.offerSalary === null ? null : formatRupiah(p.offerSalary)],
                ['Dikirim', p.offerSentAt],
                ['Dijawab', p.offerRespondedAt],
                [
                  'Alasan menolak',
                  p.offerDeclineReason ? labelAlasan(daftarAlasan, 'TOLAK_TAWARAN', p.offerDeclineReason) : null,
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
                        {labelAlasan(daftarAlasan, 'TOLAK_TAWARAN', a)}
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
                tanya={
                  offerStatus === 'DECLINED'
                    ? { pertanyaan: 'Catat kandidat menolak tawaran?', keterangan: 'Kandidat keluar dari proses (tab Mengundurkan diri).', labelYa: 'Ya, catat' }
                    : null
                }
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
          status={p.onboardingStatus ? onboardingStatusLabel[p.onboardingStatus].text : null}
        >
          {p.onboardingStatus && !ubahMasuk ? (
            <Ringkasan
              baris={[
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
                tanya={
                  masukStatus === 'JOINED'
                    ? { pertanyaan: 'Catat kandidat sudah bergabung?', keterangan: 'Kandidat pindah ke tab Bergabung — tahap terakhir.', labelYa: 'Ya, catat' }
                    : null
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

      </fieldset>
    </section>
    </BagianHalaman>
  );
}

/**
 * Satu tahap dengan nomornya (mockup H-03): nomor di pil hijau muda setinggi
 * langkahnya, judul tebal + "— status", baris kecil di bawahnya. Nomornya
 * bermakna: tahapnya memang berurutan.
 */
function Blok({
  nomor,
  judul,
  status,
  sub,
  pertama = false,
  children,
}: {
  nomor: number;
  judul: string;
  status: string | null;
  sub?: string | null;
  pertama?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex gap-3.5 ${pertama ? '' : 'mt-4'}`}>
      <span className="shrink-0 self-stretch rounded-full bg-jendela-hijau-muda px-[9px] py-0.5 text-meta font-semibold leading-[18px] text-jendela-hijau">
        {nomor}
      </span>
      <div className="min-w-0 flex-1 text-dasar text-jendela-teks">
        <b className="font-bold">{judul}</b>
        {status && <> — {status}</>}
        {sub && <div className="text-meta text-jendela-abu">{sub}</div>}
        {children}
      </div>
    </div>
  );
}

/** Kelas tombol kecil mockup (`tb kecil`). */
const TOMBOL_KECIL =
  'inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-jendela-garis-isian bg-white px-2.5 py-[5px] text-isi font-semibold text-jendela-teks transition hover:bg-jendela-panel disabled:opacity-45';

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
    <div>
      {/* Baris label | isi bergaris tipis, label 180px (mockup H-03). */}
      <dl className="m-0">
        {baris
          .filter(([, nilai]) => nilai)
          .map(([label, nilai]) => (
            <div key={label} className="grid grid-cols-[180px_1fr] border-b border-jendela-garis-bagian py-2 text-dasar">
              <dt className="text-isi font-semibold text-jendela-abu">{label}</dt>
              <dd className="m-0 text-jendela-teks">{nilai}</dd>
            </div>
          ))}
      </dl>
      <div className="mt-2.5 flex flex-wrap items-center gap-2 empty:hidden">
        {onUbah && (
          <button onClick={onUbah} className={TOMBOL_KECIL}>
            Ubah
          </button>
        )}
        {onHapus && (
          <button onClick={onHapus} disabled={Boolean(busy)} className={TOMBOL_KECIL}>
            Hapus catatan
          </button>
        )}
        {hapusTerkunci && <span className="text-meta text-jendela-abu">{hapusTerkunci}</span>}
      </div>
    </div>
  );
}

function Tombol({
  simpan,
  matikan,
  busy,
  batal,
  tanya,
}: {
  simpan: () => void;
  matikan: boolean;
  busy: boolean;
  batal: (() => void) | null;
  /**
   * Putaran 6 (tingkat 1 di panel): kalau diisi, Simpan pertama berubah jadi pertanyaan
   * + Batal / Ya DI TEMPAT — Penawaran ditolak & Masuk kerja (menutup jalan / tahap akhir).
   */
  tanya?: { pertanyaan: string; keterangan: string; labelYa: string } | null;
}) {
  const siap = useSiap();
  const [tanyaAktif, setTanyaAktif] = useState(false);
  if (tanya && tanyaAktif) {
    return (
      <div className="mt-3">
        <TanyaBaris
          pertanyaan={tanya.pertanyaan}
          keterangan={tanya.keterangan}
          labelYa={tanya.labelYa}
          sedang={busy}
          onBatal={() => setTanyaAktif(false)}
          onYa={() => {
            setTanyaAktif(false);
            simpan();
          }}
        />
      </div>
    );
  }
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <button
        onClick={() => (tanya ? setTanyaAktif(true) : simpan())}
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
