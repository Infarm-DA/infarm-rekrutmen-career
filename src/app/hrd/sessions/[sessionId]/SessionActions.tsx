'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { SessionStatus } from '@prisma/client';
import { kelasTombol } from '../../_ui/Tombol';
import { KELAS_ISIAN, KELAS_LABEL } from '../../_ui/Isian';
import JendelaKirim, { AntreanWa, type Antrean } from '../../_ui/JendelaKirim';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';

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
  expiresAt,
  nama,
}: {
  sessionId: string;
  status: SessionStatus;
  expiresAt: string;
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

  const cancelled = status === 'CANCELLED';
  const completed = status === 'COMPLETED';
  const expired = new Date(expiresAt).getTime() <= Date.now();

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
                onClick={() => send({ action: 'REACTIVATE' })}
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
              onClick={() => send({ action: 'EXTEND', days })}
              disabled={busy}
              className={kelasTombol('utama', 'sedang')}
            >
              {busy ? 'Menyimpan…' : 'Perpanjang'}
            </button>
          </div>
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

      {error && <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{error}</p>}
    </div>
  );
}

/**
 * Tambah waktu untuk satu test. Ditempatkan per baris test, bukan di panel
 * sesi, karena yang perlu ditambah waktunya biasanya cuma satu.
 */
export function ExtraTimeButton({
  sessionId,
  attemptId,
  disabled,
  disabledReason,
}: {
  sessionId: string;
  attemptId: string;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState(10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/hrd/sessions/${sessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'EXTRA_TIME', attemptId, minutes }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(json.message ?? 'Gagal menambah waktu.');
      return;
    }
    setOpen(false);
    router.refresh();
  }

  if (disabled) {
    return (
      <span className="text-meta text-tinta-redup" title={disabledReason}>
        {disabledReason}
      </span>
    );
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className={kelasTombol('sekunder')}
      >
        Tambah waktu
      </button>
    );
  }

  return (
    <div className="w-full rounded-lg border border-zinc-200 bg-zinc-50 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Pilihan
          value={minutes}
          onChange={(e) => setMinutes(Number(e.target.value))}
          aria-label="Tambahan waktu"
          className={KELAS_ISIAN}
        >
          <option value={5}>5 menit</option>
          <option value={10}>10 menit</option>
          <option value={15}>15 menit</option>
          <option value={30}>30 menit</option>
          <option value={60}>60 menit</option>
        </Pilihan>
        <button
          onClick={submit}
          disabled={busy}
          className={kelasTombol('utama')}
        >
          {busy ? 'Menyimpan…' : 'Tambahkan'}
        </button>
        <button
          onClick={() => setOpen(false)}
          className={kelasTombol('sekunder')}
        >
          Batal
        </button>
      </div>
      <p className="mt-2 text-meta text-tinta-redup">
        Test yang sudah tertutup karena kehabisan waktu akan dibuka kembali, dan waktunya dihitung
        dari sekarang. Jawaban yang sudah masuk tetap tersimpan.
      </p>
      {error && <p className="mt-2 text-meta text-rose-700">{error}</p>}
    </div>
  );
}
