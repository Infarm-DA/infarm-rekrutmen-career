'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { SessionStatus } from '@prisma/client';
import { kelasTombol } from '../../_ui/Tombol';
import { KELAS_ISIAN, KELAS_LABEL } from '../../_ui/Isian';
import JendelaKirim, { AntreanWa, type Antrean } from '../../_ui/JendelaKirim';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';
import Penegasan from '../../_ui/Penegasan';
import { MIN_ALASAN_BUKA, periksaAlasanBuka } from '@/lib/sesi-buka';

/**
 * Kendali HRD atas sesi yang sudah dibuat.
 *
 * Semua aksi di sini bisa dibatalkan efeknya kecuali satu: menerbitkan link
 * baru mematikan link lama seketika. Karena itu aksi tersebut minta konfirmasi
 * tersendiri.
 *
 * Sesudahnya (22 Oktober 2026, temuan audit 2): kalau sesi punya lamaran,
 * jendela kirim yang SAMA dengan "Sesuaikan tes" langsung terbuka — email atau
 * antrean WhatsApp — dan linknya tidak ditampilkan. Lencana merah "link baru
 * belum dikirim" baru lepas lewat pengiriman itu; link yang disalin lalu
 * dikirim sendiri tidak melepasnya. Sesi tanpa lamaran tetap menampilkan
 * linknya untuk disalin.
 */

type Panel = 'extend' | 'relink' | 'cancel' | null;

export function SessionActions({
  sessionId,
  status,
  kedaluwarsa,
  nama,
}: {
  sessionId: string;
  status: SessionStatus;
  /**
   * Dihitung SERVER (BUG-030). Dihitung ulang di peramban dengan jam yang
   * berbeda, sesi yang kedaluwarsa di sela keduanya membuat hydration mismatch.
   */
  kedaluwarsa: boolean;
  nama: string;
}) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [days, setDays] = useState(7);
  const [reason, setReason] = useState('');
  const [newLink, setNewLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  /** Lamaran yang link barunya sedang dikirim lewat jendela kirim. */
  const [kirimUlang, setKirimUlang] = useState<string | null>(null);
  const [antrean, setAntrean] = useState<Antrean | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);
  const [alasanPerpanjang, setAlasanPerpanjang] = useState('');
  /** Penegasan "Aktifkan kembali" (27 Oktober 2026) — link kandidat hidup lagi. */
  const [tanyaAktifkan, setTanyaAktifkan] = useState(false);

  const cancelled = status === 'CANCELLED';
  const completed = status === 'COMPLETED';
  const expired = kedaluwarsa;

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/hrd/sessions/${sessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);

    if (!res.ok) {
      setError(json.message ?? 'Aksi gagal.');
      return null;
    }
    setPanel(null);
    setReason('');
    setAlasanPerpanjang('');
    setTanyaAktifkan(false);
    router.refresh();
    return json as Record<string, unknown>;
  }

  async function copy() {
    if (!newLink) return;
    try {
      await navigator.clipboard.writeText(newLink);
      setCopied(true);
    } catch {
      setError('Browser menolak menyalin otomatis — blok teksnya lalu salin manual.');
    }
  }

  return (
    <div className="rounded-xl border border-zinc-100 bg-white p-5 shadow-kartu">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-label font-semibold uppercase tracking-label text-soil">
            Kelola sesi
          </h2>
          <p className="mt-1 text-isi text-tinta-redup">
            {completed
              ? 'Sesi sudah selesai. Hasilnya tetap tersimpan dan bisa dihitung ulang.'
              : cancelled
                ? 'Sesi dibatalkan — link kandidat ditolak. Jawaban yang sudah masuk tidak dihapus.'
                : expired
                  ? 'Masa berlaku link sudah habis. Perpanjang supaya kandidat bisa masuk lagi.'
                  : 'Link masih aktif.'}
          </p>
        </div>

        {!completed && (
          <div className="flex flex-wrap gap-2">
            {cancelled ? (
              <button
                onClick={() => setTanyaAktifkan(true)}
                disabled={busy}
                className={kelasTombol('utama', 'sedang')}
              >
                Aktifkan kembali
              </button>
            ) : (
              <>
                <button
                  onClick={() => setPanel(panel === 'extend' ? null : 'extend')}
                  disabled={busy}
                  className={kelasTombol('sekunder', 'sedang')}
                >
                  Perpanjang masa berlaku
                </button>
                <button
                  onClick={() => setPanel(panel === 'relink' ? null : 'relink')}
                  disabled={busy}
                  className={kelasTombol('sekunder', 'sedang')}
                >
                  Buat link baru
                </button>
                <button
                  onClick={() => setPanel(panel === 'cancel' ? null : 'cancel')}
                  disabled={busy}
                  className={kelasTombol('bahayaGaris', 'sedang')}
                >
                  Batalkan sesi
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {panel === 'extend' && (
        <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
          <label className={`mb-1 block ${KELAS_LABEL}`} htmlFor="extend-days">
            Tambah berapa lama?
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Pilihan
              id="extend-days"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className={KELAS_ISIAN}
            >
              <option value={1}>1 hari</option>
              <option value={3}>3 hari</option>
              <option value={7}>7 hari</option>
              <option value={14}>14 hari</option>
              <option value={30}>30 hari</option>
            </Pilihan>
            <button
              onClick={() => send({ action: 'EXTEND', days, alasan: alasanPerpanjang.trim() })}
              disabled={busy || periksaAlasanBuka(alasanPerpanjang) !== null}
              className={kelasTombol('utama', 'sedang')}
            >
              {busy ? 'Menyimpan…' : 'Perpanjang'}
            </button>
          </div>
          {/* Alasan WAJIB (27 Oktober 2026, permintaan HRD) — aturan yang sama
              dengan "Buka kembali" di Progress rekrutmen, dan dijaga server. */}
          <label className={`mb-1 mt-3 block ${KELAS_LABEL}`} htmlFor="extend-alasan">
            Alasan memperpanjang (wajib, tercatat)
          </label>
          <textarea
            id="extend-alasan"
            rows={2}
            value={alasanPerpanjang}
            onChange={(e) => setAlasanPerpanjang(e.target.value)}
            placeholder={`mis. ${nama} sakit, minta waktu sampai Jumat`}
            className={`${KELAS_ISIAN} w-full`}
          />
          <p className="mt-1 text-meta text-tinta-redup">
            {alasanPerpanjang.trim().length < MIN_ALASAN_BUKA
              ? `Minimal ${MIN_ALASAN_BUKA} huruf. `
              : ''}
            Memperpanjang berarti {nama} mendapat waktu lebih lama daripada kandidat lain —
            alasannya dibaca orang lain beberapa bulan lagi.
          </p>
          <p className="mt-2 text-meta text-tinta-redup">
            {expired
              ? 'Karena link sudah kedaluwarsa, tambahan waktu dihitung dari sekarang.'
              : 'Dihitung dari batas yang berlaku sekarang, bukan dari hari ini.'}{' '}
            Link kandidat tidak berubah.
          </p>
        </div>
      )}

      {panel === 'relink' && !newLink && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="text-isi text-amber-900">
            Link yang sekarang akan <strong>langsung berhenti bekerja</strong>. Kalau kandidat
            menyimpannya, dia perlu link yang baru. Progres dan jawaban yang sudah masuk tidak
            hilang. Sesudahnya jendela kirim (email atau antrean WhatsApp) terbuka — sampai link
            barunya terkirim, barisnya di Progress rekrutmen berlencana merah “link baru belum
            dikirim”.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={async () => {
                const out = await send({ action: 'RELINK' });
                setKabar(null);
                if (out?.lamaranId) {
                  setKirimUlang(String(out.lamaranId));
                } else if (out?.link) {
                  setNewLink(String(out.link));
                  setCopied(false);
                }
              }}
              disabled={busy}
              className={kelasTombol('bahaya', 'sedang')}
            >
              {busy ? 'Membuat…' : 'Ya, buat link baru'}
            </button>
            <button
              onClick={() => setPanel(null)}
              className={kelasTombol('sekunder', 'sedang')}
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {newLink && (
        <div className="mt-4 rounded-lg border border-brand-200 bg-brand-25 p-4">
          <p className="mb-2 text-isi font-medium text-brand-800">
            Link baru dibuat. Salin sekarang — link ini tidak bisa ditampilkan lagi.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              readOnly
              value={newLink}
              onFocus={(e) => e.currentTarget.select()}
              className={`${KELAS_ISIAN} w-full font-mono text-meta`}
            />
            <button
              onClick={copy}
              className={kelasTombol('utama', 'sedang', 'shrink-0')}
            >
              {copied ? 'Tersalin' : 'Salin'}
            </button>
          </div>
          <button
            onClick={() => setNewLink(null)}
            className="mt-3 text-meta text-brand-800 underline"
          >
            Sudah disalin, tutup
          </button>
        </div>
      )}

      {kabar && (
        <p className="mt-4 rounded-lg border border-brand-200 bg-brand-25 p-3 text-isi text-brand-800">{kabar}</p>
      )}

      {kirimUlang && (
        <JendelaKirim
          jenis="PSIKOTES"
          lamaranIds={[kirimUlang]}
          ulang
          tutup={() => {
            // Ditutup tanpa mengirim: kandidatnya memegang link yang sudah
            // mati — dikatakan, tidak didiamkan (sama dengan Sesuaikan tes).
            setKirimUlang(null);
            setError(
              `Link baru ${nama} BELUM dikirim, dan link lamanya sudah mati. Lencana merah “link baru belum dikirim” ` +
                'di tab Psikotes akan mengingatkan — kirim dari sana lewat “Kirim link baru”.',
            );
            router.refresh();
          }}
          selesai={(teks, gagal) => {
            setKirimUlang(null);
            setKabar(teks);
            setError(gagal.length > 0 ? `${gagal.length} gagal — ${gagal.join(' · ')}` : null);
            router.refresh();
          }}
          onAntrean={(butir) => {
            // Butirnya sudah tersimpan di server (DISIAPKAN_WA), jadi antrean
            // yang sama juga terbaca di Progress rekrutmen kalau halaman ini
            // ditinggal sebelum WhatsApp dibuka.
            setKirimUlang(null);
            setAntrean({ judul: 'Kirim link psikotes BARU', butir });
            router.refresh();
          }}
        />
      )}

      {antrean && (
        <AntreanWa
          antrean={antrean}
          ubah={(f) => setAntrean((a) => f(a))}
          tutup={() => setAntrean(null)}
          kirimLewatEmail={null}
          onDibuka={() => router.refresh()}
        />
      )}

      {panel === 'cancel' && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-4">
          <label className="mb-1 block text-isi font-medium text-rose-900" htmlFor="cancel-reason">
            Alasan pembatalan <span className="font-normal text-rose-700">(opsional, tercatat)</span>
          </label>
          <textarea
            id="cancel-reason"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="mis. kandidat mengundurkan diri"
            className="w-full rounded-lg border border-rose-200 px-3 py-2 text-isi"
          />
          <div className="mt-2 flex gap-2">
            <button
              onClick={() => send({ action: 'CANCEL', note: reason.trim() || undefined })}
              disabled={busy}
              className={kelasTombol('bahaya', 'sedang')}
            >
              {busy ? 'Membatalkan…' : 'Batalkan sesi'}
            </button>
            <button
              onClick={() => setPanel(null)}
              className={kelasTombol('sekunder', 'sedang')}
            >
              Jangan jadi
            </button>
          </div>
          <p className="mt-2 text-meta text-rose-700">
            Bisa diaktifkan kembali kapan saja. Tidak ada data yang dihapus.
          </p>
        </div>
      )}

      {tanyaAktifkan && (
        <Penegasan
          judul="Aktifkan kembali sesi ini?"
          labelLanjut="Ya, aktifkan kembali"
          sedang={busy}
          galat={error}
          onBatal={() => setTanyaAktifkan(false)}
          onLanjut={() => send({ action: 'REACTIVATE' })}
        >
          <p className="m-0">
            Link tes <strong>{nama}</strong> akan bisa dibuka lagi
            {expired ? ' — tapi masa berlakunya sudah habis, jadi perpanjang juga sesudahnya' : ''}.
            Tes yang belum selesai bisa dikerjakan lagi; jawaban yang sudah masuk tetap tersimpan.
          </p>
          <p className="m-0 text-meta text-tinta-redup">
            Kalau kandidat tidak sedang menunggu, sebaiknya kabari dulu sebelum mengaktifkan.
          </p>
        </Penegasan>
      )}

      {error && <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{error}</p>}
    </div>
  );
}

/**
 * Tambah waktu untuk satu test. Ditempatkan per baris test, bukan di panel
 * sesi, karena yang perlu ditambah waktunya biasanya cuma satu.
 *
 * Penegasan + alasan (27 Oktober 2026, permintaan HRD): tes yang SUDAH TERTUTUP
 * (dikirim kandidat sendiri atau waktunya habis) dibuka lagi oleh tambahan
 * waktu, dan hasilnya tidak lagi setara dengan kandidat lain — IQ CFIT dan
 * skala Kraepelin dibandingkan antar orang. Di sana alasan wajib, dijaga server
 * juga (route sesi, EXTRA_TIME).
 */
export function ExtraTimeButton({
  sessionId,
  attemptId,
  disabled,
  disabledReason,
  nama,
  namaTes,
  tertutup,
}: {
  sessionId: string;
  attemptId: string;
  disabled?: boolean;
  disabledReason?: string;
  /** Nama kandidat — disebut di penegasan. */
  nama: string;
  /** Nama tes seperti di layar HRD. */
  namaTes: string;
  /** Tes sudah dikirim / waktunya habis — tambahan waktu membukanya lagi. */
  tertutup: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState(10);
  const [alasan, setAlasan] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/hrd/sessions/${sessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'EXTRA_TIME', attemptId, minutes, alasan: alasan.trim() || undefined }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(json.message ?? 'Gagal menambah waktu.');
      return;
    }
    setOpen(false);
    setAlasan('');
    router.refresh();
  }

  if (disabled) {
    return (
      <span className="text-meta text-tinta-redup" title={disabledReason}>
        {disabledReason}
      </span>
    );
  }

  const alasanSalah = tertutup ? periksaAlasanBuka(alasan) : null;

  return (
    <>
      <button onClick={() => setOpen(true)} className={kelasTombol('sekunder')}>
        Tambah waktu
      </button>
      {open && (
        <Penegasan
          judul={tertutup ? 'Buka lagi tes yang sudah tertutup?' : 'Tambah waktu tes?'}
          keterangan={`${namaTes} · ${nama}`}
          labelLanjut={tertutup ? 'Ya, buka lagi & tambah waktu' : 'Tambahkan'}
          varian={tertutup ? 'bahaya' : 'utama'}
          sedang={busy}
          lanjutMati={alasanSalah !== null}
          galat={error}
          onBatal={() => {
            setOpen(false);
            setError(null);
          }}
          onLanjut={submit}
        >
          <label className={`block ${KELAS_LABEL}`} htmlFor={`tambah-${attemptId}`}>
            Tambahan waktu
          </label>
          <Pilihan
            id={`tambah-${attemptId}`}
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value))}
            className={KELAS_ISIAN}
          >
            <option value={5}>5 menit</option>
            <option value={10}>10 menit</option>
            <option value={15}>15 menit</option>
            <option value={30}>30 menit</option>
            <option value={60}>60 menit</option>
          </Pilihan>
          {tertutup ? (
            <>
              <p className="m-0 rounded-[10px] border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-900">
                Tes ini <strong>sudah tertutup</strong>. Menambah waktu membukanya lagi untuk{' '}
                <strong>{nama}</strong>, dan waktunya dihitung dari sekarang. Hasilnya tidak lagi
                setara dengan kandidat lain yang mengerjakan dengan waktu normal — terutama CFIT dan
                Kraepelin, yang angkanya dibandingkan antar orang.
              </p>
              <label className={`block ${KELAS_LABEL}`} htmlFor={`alasan-${attemptId}`}>
                Alasan (wajib, tercatat)
              </label>
              <textarea
                id={`alasan-${attemptId}`}
                rows={2}
                value={alasan}
                onChange={(e) => setAlasan(e.target.value)}
                placeholder="mis. listrik padam di tengah tes, dikonfirmasi lewat telepon"
                className={`${KELAS_ISIAN} w-full`}
              />
              {alasan.trim().length < MIN_ALASAN_BUKA && (
                <p className="m-0 text-meta text-tinta-redup">Minimal {MIN_ALASAN_BUKA} huruf.</p>
              )}
            </>
          ) : (
            <p className="m-0 text-meta text-tinta-redup">
              Tes ini belum tertutup — tambahan waktu ditambahkan ke waktu {nama}. Jawaban yang
              sudah masuk tetap tersimpan.
            </p>
          )}
        </Penegasan>
      )}
    </>
  );
}
