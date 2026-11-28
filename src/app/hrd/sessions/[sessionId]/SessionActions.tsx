'use client';

import { KELAS_AREA_JENDELA, KELAS_ISIAN_JENDELA, KELAS_LABEL_JENDELA, tombolJendela } from '@/app/hrd/_ui/PolaJendela';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { SessionStatus } from '@prisma/client';
import { kelasTombol } from '../../_ui/Tombol';
import { KELAS_ISIAN, KELAS_LABEL } from '../../_ui/Isian';
import JendelaKirim, { AntreanWa, type Antrean } from '../../_ui/JendelaKirim';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';
import Penegasan from '../../_ui/Penegasan';
import { MIN_ALASAN_BUKA, periksaAlasanBuka, periksaGantiLink } from '@/lib/sesi-buka';
import { PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { fetchAtauGagal } from '@/lib/fetch-aman';

/**
 * Kendali HRD atas sesi yang sudah dibuat.
 *
 * Semua aksi di sini bisa dibatalkan efeknya kecuali satu: menerbitkan link
 * baru mematikan link lama seketika. Karena itu aksi tersebut minta konfirmasi
 * tersendiri.
 *
 * Sesudahnya (22 Oktober 2026, temuan audit 2): kalau sesi punya lamaran,
 * jendela kirim link baru yang SAMA dengan Progress rekrutmen langsung terbuka — email atau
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
  tanpaBatal = false,
  admin = false,
  kepala = false,
}: {
  /**
   * Bentuk kepala halaman (mockup H-03, 28 November 2026): kartu "Kelola sesi"
   * dibuang, tombolnya naik ke kepala halaman sesi, dan panel penegasannya
   * muncul sebagai kotak di bawah tombol. Kalimat keadaan link dibaca halaman
   * sendiri (lencana di judul bagian pertama). Tombol & alurnya tidak berubah.
   */
  kepala?: boolean;
  /**
   * 9j Tahap 9: "Batalkan sesi" disembunyikan untuk kandidat di tab Interview —
   * keluar dari Interview lewat Tidak lolos / Cadangkan / Mengundurkan diri di
   * Progress rekrutmen (yang juga membatalkan kalender penilai).
   */
  tanpaBatal?: boolean;
  /** T010 (17 November 2026): "Buat link baru" khusus admin, alasan wajib. Peran dari guard (database). */
  admin?: boolean;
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
  const [alasanRelink, setAlasanRelink] = useState('');
  const salahRelink = periksaGantiLink({ admin: true, alasan: alasanRelink });

  const cancelled = status === 'CANCELLED';
  const completed = status === 'COMPLETED';
  const expired = kedaluwarsa;

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    const res = await fetchAtauGagal(`/api/hrd/sessions/${sessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);

    if (!res.ok) {
      setError(json.message ?? PESAN_GAGAL_MENYIMPAN);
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
      setError('Browser menolak menyalin otomatis. Blok teksnya, lalu salin manual.');
    }
  }

  const tbSekunder = kepala ? tombolJendela('sekunder', '!px-3.5 !font-semibold') : kelasTombol('sekunder', 'sedang');
  const tbBahayaGaris = kepala
    ? tombolJendela('bahayaGaris', '!border-[#f3c7c2] !px-3.5 !font-semibold')
    : kelasTombol('bahayaGaris', 'sedang');
  const adaPanel = (panel === 'relink' && !newLink) || newLink || kabar || panel === 'cancel' || error;

  return (
    <div className={kepala ? 'relative' : 'rounded-xl border border-zinc-100 bg-white p-5 shadow-kartu'}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className={kepala ? 'hidden' : undefined}>
          <h2 className="text-dasar font-bold text-tinta">
            Kelola sesi
          </h2>
          <p className="mt-1 text-isi text-tinta-redup">
            {completed
              ? 'Sesi sudah selesai. Hasilnya tetap tersimpan dan bisa dihitung ulang.'
              : cancelled
                ? 'Sesi dibatalkan, jadi link kandidat tidak bisa dibuka. Jawaban yang sudah masuk tetap tersimpan.'
                : expired
                  ? 'Masa berlaku link sudah habis. Perpanjang lewat “Perpanjang link” di Progress rekrutmen.'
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
                {/* "Perpanjang masa berlaku" (+N hari) DIHAPUS dari layar (9i,
                    30 Oktober 2026): satu-satunya cara memperpanjang adalah
                    "Perpanjang link" di tab Progress rekrutmen. Aksi EXTEND tetap
                    ada di server. */}
                {admin && (
                  <button
                    onClick={() => setPanel(panel === 'relink' ? null : 'relink')}
                    disabled={busy}
                    className={tbSekunder}
                  >
                    Buat link baru
                  </button>
                )}
                {!tanpaBatal && (
                  <button
                    onClick={() => setPanel(panel === 'cancel' ? null : 'cancel')}
                    disabled={busy}
                    className={tbBahayaGaris}
                  >
                    Batalkan sesi
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Bentuk kepala: panel-panel di bawah tampil sebagai kotak mengambang di
          bawah tombol, supaya kepala halaman tidak ikut memanjang. */}
      <div
        className={
          kepala && adaPanel
            ? 'absolute right-0 top-full z-30 mt-2 w-[28rem] max-w-[90vw] rounded-lg bg-white shadow-lg [&>*:first-child]:mt-0'
            : 'contents'
        }
      >
      {panel === 'relink' && !newLink && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="text-isi text-amber-900">
            Link yang sekarang <strong>langsung mati</strong>, jadi kandidat butuh link baru.
            Jawaban yang sudah masuk tidak hilang.
          </p>
          {/* T010: alasan wajib, label & keterangan sama dengan GantiLink.tsx. */}
          <label className={`mt-3 block ${KELAS_LABEL}`}>
            Alasan mengganti link <span className="text-rose-600">*</span>
            <textarea
              value={alasanRelink}
              onChange={(e) => setAlasanRelink(e.target.value)}
              rows={2}
              maxLength={2000}
              className={`mt-1 w-full ${KELAS_ISIAN}`}
            />
          </label>
          <p className="mt-1 text-meta text-tinta-redup">Minimal {MIN_ALASAN_BUKA} huruf. Tercatat beserta nama Anda.</p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={async () => {
                const out = await send({ action: 'RELINK', alasan: alasanRelink.trim() });
                if (out) setAlasanRelink('');
                setKabar(null);
                if (out?.lamaranId) {
                  setKirimUlang(String(out.lamaranId));
                } else if (out?.link) {
                  setNewLink(String(out.link));
                  setCopied(false);
                }
              }}
              disabled={busy || salahRelink !== null}
              title={salahRelink ?? undefined}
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
            Link baru sudah dibuat. Salin sekarang, link ini tidak ditampilkan lagi.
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
        <p className={`mt-4 text-isi text-brand-800 ${kepala ? 'rounded-lg border border-brand-200 bg-brand-25 p-3' : ''}`}>{kabar}</p>
      )}

      {kirimUlang && (
        <JendelaKirim
          jenis="PSIKOTES"
          lamaranIds={[kirimUlang]}
          ulang
          tutup={() => {
            // Ditutup tanpa mengirim: kandidatnya memegang link yang sudah
            // mati — dikatakan, tidak didiamkan (sama dengan Ganti link di Progress rekrutmen).
            setKirimUlang(null);
            setError(
              `Link baru ${nama} belum dikirim, dan link lamanya sudah mati. Kirim dari tab Psikotes lewat “Kirim link baru”.`,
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
            setAntrean({ judul: 'Kirim link psikotes baru', butir });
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
        <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
          <label className={`mb-1 block ${KELAS_LABEL}`} htmlFor="cancel-reason">
            Alasan pembatalan <span className="font-normal text-tinta-redup">(opsional, tercatat)</span>
          </label>
          <textarea
            id="cancel-reason"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="mis. kandidat mengundurkan diri"
            className={`${KELAS_ISIAN} w-full`}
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
          <p className="mt-2 text-meta text-tinta-redup">
            Bisa diaktifkan kembali kapan saja. Tidak ada data yang dihapus.
          </p>
        </div>
      )}
      {error && <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{error}</p>}
      </div>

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
            {expired ? ', tapi masa berlakunya sudah habis. Perpanjang juga sesudahnya' : ''}.
            Tes yang belum selesai bisa dikerjakan lagi. Jawaban yang sudah masuk tetap tersimpan.
          </p>
          <p className="m-0 text-meta text-jendela-abu">
            Kalau kandidat tidak sedang menunggu, sebaiknya kabari dulu sebelum mengaktifkan.
          </p>
        </Penegasan>
      )}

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
    const res = await fetchAtauGagal(`/api/hrd/sessions/${sessionId}`, {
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
          <label className={KELAS_LABEL_JENDELA} htmlFor={`tambah-${attemptId}`}>
            Tambahan waktu
          </label>
          <Pilihan
            id={`tambah-${attemptId}`}
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value))}
            className={`${KELAS_ISIAN_JENDELA} w-28`}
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
                <strong>{nama}</strong>, dihitung dari sekarang, dan hasilnya jadi tidak setara
                dengan kandidat lain.
              </p>
              <label className={KELAS_LABEL_JENDELA} htmlFor={`alasan-${attemptId}`}>
                Alasan (wajib, tercatat)
              </label>
              <textarea
                id={`alasan-${attemptId}`}
                rows={2}
                value={alasan}
                onChange={(e) => setAlasan(e.target.value)}
                placeholder="mis. listrik padam di tengah tes, dikonfirmasi lewat telepon"
                className={`${KELAS_AREA_JENDELA} w-full`}
              />
              {alasan.trim().length < MIN_ALASAN_BUKA && (
                <p className="m-0 text-meta text-jendela-abu">Minimal {MIN_ALASAN_BUKA} huruf.</p>
              )}
            </>
          ) : (
            <p className="m-0 text-meta text-jendela-abu">
              Tes ini belum tertutup, jadi waktu {nama} bertambah sebanyak itu. Jawaban yang sudah
              masuk tetap tersimpan.
            </p>
          )}
        </Penegasan>
      )}
    </>
  );
}
