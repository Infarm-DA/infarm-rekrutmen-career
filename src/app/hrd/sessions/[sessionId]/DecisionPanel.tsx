'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { HiringDecision } from '@prisma/client';
import { JendelaKonfirmasiTidakLolos } from '@/app/hrd/_ui/JendelaKeluar';
import type { TabLamaran } from '@/lib/tahap';
import { kelasTombol } from '../../_ui/Tombol';
import Penegasan from '../../_ui/Penegasan';
import { KELAS_ISIAN, KELAS_LABEL } from '../../_ui/Isian';
import { PilihAlasanTidakLolos } from '../../_ui/PilihAlasanTidakLolos';
import type { KodeAlasanTidakLolos } from '@/lib/alasan-tidak-lolos';

/**
 * Keputusan rekrutmen setelah hasil test dibaca.
 *
 * Sengaja terpisah dari tombol review di halaman hasil. Yang di sana menjawab
 * "apakah perhitungannya benar"; yang di sini menjawab "apakah orangnya
 * dilanjutkan". Menggabungkan keduanya akan membuat "Konfirmasi hasil benar"
 * terbaca sebagai "kandidat diterima" — kesalahpahaman yang mahal.
 *
 * Keputusannya melekat pada sesi, bukan pada satu hasil test, karena diambil
 * setelah membaca seluruh test yang dikerjakan orang itu.
 */

/** Bentuk hasil pengiriman dari server — lihat src/lib/mailer.ts. */
type HasilKirim =
  | { terkirim: true }
  | { terkirim: false; alasan: string; sebab: 'BELUM_DIATUR' | 'DIMATIKAN' | 'GAGAL' | 'JATAH' };

const PILIHAN: { key: HiringDecision; label: string; keterangan: string }[] = [
  {
    key: 'INTERVIEW',
    label: 'Lanjut interview',
    keterangan: 'Hasil test memadai, diteruskan ke tahap wawancara.',
  },
  {
    key: 'RESERVE',
    label: 'Cadangan',
    keterangan: 'Belum diteruskan sekarang, tapi tidak ditutup.',
  },
  {
    key: 'REJECTED',
    label: 'Tidak lolos test',
    keterangan: 'Tidak diteruskan. Alasan wajib diisi.',
  },
];

export function DecisionPanel({
  sessionId,
  decision,
  note,
  decidedBy,
  decidedAt,
  adaHasil,
  nama,
  tujuan,
  penolakanMenyala,
  terkunci = null,
  tahap = null,
}: {
  sessionId: string;
  decision: HiringDecision | null;
  note: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  /** Minimal satu test sudah selesai. Tanpa ini keputusan tidak bisa diambil. */
  adaHasil: boolean;
  /** Nama kandidat, untuk penegasan sebelum surat penolakan berangkat. */
  nama: string;
  /**
   * Alamat yang BENAR-BENAR dituju — hasil `emailKandidat()`, bukan
   * `invitedEmail` apa adanya. Halaman yang menampilkan alamat berbeda dari
   * yang dikirimi membuat penegasan ini berbohong.
   */
  tujuan: string | null;
  /** Surat penolakan sedang menyala — memutuskan "tidak lolos" akan mengirim surat. */
  penolakanMenyala: boolean;
  /**
   * Kalimat penolakan kalau kandidatnya sudah lewat tab Psikotes/Tes teknis
   * (BUG-006). Diisi = keputusan yang sudah ada tetap terbaca, tanpa tombol
   * mengubah atau mencabutnya — server juga menolaknya.
   */
  terkunci?: string | null;
  /** Tab lamaran pemilik sesi — untuk kalimat konfirmasi akhir; kosong = sesi tanpa lamaran. */
  tahap?: TabLamaran | null;
}) {
  const router = useRouter();
  const [pilih, setPilih] = useState<HiringDecision | null>(decision);
  const [alasan, setAlasan] = useState(note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ubah, setUbah] = useState(decision === null);
  /**
   * Konfirmasi akhir "tidak lolos" — yang SAMA dengan jendela Tidak lolos di
   * Progress rekrutmen (9h, 30 Oktober 2026), surat menyala atau tidak.
   */
  const [tanyaTolak, setTanyaTolak] = useState(false);
  /**
   * Penegasan "Cabut" (27 Oktober 2026, permintaan HRD): mencabut keputusan
   * memindahkan kandidat kembali ke tab Psikotes dan mengubah jejaknya. Surat
   * yang sudah berangkat (penolakan) tidak ikut ditarik — itu yang paling perlu
   * dikatakan sebelum tombolnya ditekan.
   */
  const [tanyaCabut, setTanyaCabut] = useState(false);
  /** Alasan tidak lolos dari dropdown — wajib untuk "tidak lolos" (26 Oktober 2026). */
  const [alasanKode, setAlasanKode] = useState<KodeAlasanTidakLolos | ''>('');
  // Hasil pengiriman surat pemberitahuan, kalau keputusannya "tidak lolos".
  const [emailStatus, setEmailStatus] = useState<HasilKirim | null>(null);

  async function simpan(nilai: HiringDecision | null): Promise<boolean> {
    setBusy(true);
    setError(null);
    setEmailStatus(null);

    const res = await fetch(`/api/hrd/sessions/${sessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'DECIDE',
        decision: nilai,
        note: alasan.trim() || undefined,
        ...(nilai === 'REJECTED' ? { alasanKode } : {}),
      }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);

    if (!res.ok) {
      setError(json.message ?? 'Gagal menyimpan keputusan.');
      return false;
    }
    // Keputusan tetap tersimpan walau suratnya gagal — hasilnya ditampilkan
    // apa adanya supaya HRD tahu perlu mengabari sendiri atau tidak.
    setEmailStatus((json.email as HasilKirim | undefined) ?? null);
    setUbah(false);
    router.refresh();
    return true;
  }

  const terpilih = PILIHAN.find((p) => p.key === decision);
  const wajibAlasan = pilih === 'REJECTED' && !alasanKode;

  return (
    <section className="rounded-xl border border-zinc-100 bg-white shadow-kartu p-5">
      <h2 className="m-0 text-label font-semibold uppercase tracking-label text-soil">Keputusan setelah test</h2>
      <p className="mt-1 text-isi text-tinta-redup">
        Berbeda dari “Konfirmasi hasil benar” di halaman hasil — yang itu soal ketepatan
        perhitungan, yang ini soal kelanjutan pelamarnya.
      </p>

      {!adaHasil && (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
          Kandidat ini belum menyelesaikan satu test pun, jadi belum ada hasil yang bisa dibaca.
          Keputusan baru bisa dicatat setelah ada test yang selesai.
        </p>
      )}

      {terkunci && (
        <p className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-isi text-zinc-700">{terkunci}</p>
      )}

      {/* Hasil pengiriman surat hanya muncul tepat setelah menyimpan. Setelah
          halaman dimuat ulang ia hilang — jejak tetapnya ada di riwayat tindakan
          di bawah halaman ini, yang mencatat terkirim atau tidaknya. */}
      {emailStatus && (
        <p
          className={`mt-4 rounded-lg border p-3 text-isi ${
            emailStatus.terkirim
              ? 'border-brand-200 bg-brand-50 text-brand-800'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          {emailStatus.terkirim ? (
            'Surat pemberitahuan sudah dikirim ke pelamar.'
          ) : (
            <>
              <strong>Keputusan tersimpan, tetapi suratnya tidak terkirim.</strong>{' '}
              {emailStatus.sebab === 'DIMATIKAN'
                ? 'Surat pemberitahuan sedang dimatikan lewat MAIL_PENOLAKAN_AKTIF.'
                : emailStatus.sebab === 'BELUM_DIATUR'
                  ? 'Pengaturan pengiriman email belum diisi.'
                  : emailStatus.alasan}{' '}
              {emailStatus.sebab === 'JATAH' ? 'Tersimpan di Surat belum terkirim.' : 'Kabari pelamar sendiri kalau memang perlu.'}
            </>
          )}
        </p>
      )}

      {decision && !ubah && (
        <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
          <p className="font-medium">{terpilih?.label}</p>
          {note && <p className="mt-1 text-isi text-zinc-600">Alasan: {note}</p>}
          <p className="mt-1 text-meta text-tinta-redup">
            Diputuskan {decidedBy ?? 'entah siapa'}
            {decidedAt
              ? ` · ${new Date(decidedAt).toLocaleString('id-ID', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                  timeZone: 'Asia/Jakarta',
                })}`
              : ''}
          </p>
          {!terkunci && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={() => setUbah(true)} className={kelasTombol('sekunder')}>
                Ubah keputusan
              </button>
              <button onClick={() => setTanyaCabut(true)} disabled={busy} className={kelasTombol('sekunder')}>
                Cabut
              </button>
            </div>
          )}
        </div>
      )}

      {adaHasil && ubah && !terkunci && (
        <div className="mt-4">
          <fieldset className="space-y-2">
            <legend className="sr-only">Pilih keputusan</legend>
            {PILIHAN.map((p) => (
              <label
                key={p.key}
                className={`flex cursor-pointer gap-3 rounded-lg border p-3 transition ${
                  pilih === p.key
                    ? 'border-brand-600 bg-brand-25'
                    : 'border-zinc-200 hover:border-zinc-300'
                }`}
              >
                <input
                  type="radio"
                  name="keputusan"
                  checked={pilih === p.key}
                  onChange={() => setPilih(p.key)}
                  className="mt-0.5 h-4 w-4 accent-brand-600"
                />
                <span>
                  <span className="block text-isi font-medium text-tinta">{p.label}</span>
                  <span className="block text-meta text-tinta-redup">{p.keterangan}</span>
                </span>
              </label>
            ))}
          </fieldset>

          {pilih === 'REJECTED' && (
            <div className="mt-4 max-w-md">
              <PilihAlasanTidakLolos nilai={alasanKode} ubah={setAlasanKode} />
            </div>
          )}
          <label className={`mt-4 mb-1 block ${KELAS_LABEL}`} htmlFor="alasan">
            Catatan <span className="font-normal normal-case tracking-normal text-tinta-redup">(opsional)</span>
          </label>
          <textarea
            id="alasan"
            value={alasan}
            onChange={(e) => setAlasan(e.target.value)}
            rows={3}
            placeholder="Ringkas saja — cukup untuk menjawab kalau ditanya beberapa bulan lagi."
            className={`${KELAS_ISIAN} w-full`}
          />

          {error && <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{error}</p>}

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={() => {
                if (!pilih) return;
                // "Tidak lolos" selalu lewat konfirmasi akhir (9h), dikabari
                // atau tidak; keputusan lain langsung tersimpan.
                if (pilih === 'REJECTED') {
                  setTanyaTolak(true);
                  return;
                }
                void simpan(pilih);
              }}
              disabled={busy || !pilih || wajibAlasan}
              className={kelasTombol('utama', 'sedang')}
            >
              {busy ? 'Menyimpan…' : 'Simpan keputusan'}
            </button>
            {decision && (
              <button
                onClick={() => {
                  setUbah(false);
                  setPilih(decision);
                  setAlasan(note ?? '');
                  setError(null);
                }}
                className={kelasTombol('sekunder', 'sedang')}
              >
                Batal
              </button>
            )}
          </div>

          {/* Kalimat ini menentukan apakah HRD menekan tombol dengan tenang atau
              tidak, jadi harus mengikuti keadaan sebenarnya — bukan kalimat
              umum yang aman. */}
          {pilih === 'REJECTED' && penolakanMenyala ? (
            <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-meta text-amber-900">
              <strong>Pelamar akan menerima surat pemberitahuan.</strong> Surat yang sudah terkirim
              tidak bisa ditarik kembali. Alasan yang Anda tulis <strong>tidak</strong> ikut
              dikirim — itu catatan internal.
            </p>
          ) : (
            <p className="mt-3 text-meta text-tinta-redup">
              {pilih === 'RESERVE'
                ? 'Kandidat cadangan tidak menerima surat apa pun. '
                : 'Aplikasi tidak mengirim pemberitahuan apa pun ke pelamar untuk keputusan ini. '}
              Keputusannya tercatat untuk keperluan internal dan ikut masuk riwayat sesi.
              {pilih === 'INTERVIEW' &&
                ' Undangan interview dikirim terpisah setelah jadwalnya diatur.'}
            </p>
          )}
        </div>
      )}

      {tanyaCabut && (
        <Penegasan
          judul="Cabut keputusan?"
          keterangan={nama}
          labelLanjut="Ya, cabut keputusan"
          varian="bahaya"
          sedang={busy}
          galat={error}
          onBatal={() => setTanyaCabut(false)}
          onLanjut={async () => {
            if (await simpan(null)) setTanyaCabut(false);
          }}
        >
          <p className="m-0">
            Keputusan <strong>{PILIHAN.find((p) => p.key === decision)?.label ?? 'yang tercatat'}</strong>{' '}
            untuk <strong>{nama}</strong> akan dihapus, dan kandidat kembali ke tab Psikotes menunggu
            keputusan baru.
          </p>
          {decision === 'REJECTED' && (
            <p className="m-0 rounded-[10px] border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-900">
              Surat penolakan yang sudah terkirim <strong>tidak bisa ditarik</strong>. Kalau kandidat
              sudah menerimanya, kabari dia secara terpisah.
            </p>
          )}
        </Penegasan>
      )}

      {tanyaTolak && (
        <JendelaKonfirmasiTidakLolos
          kandidat={{ id: sessionId, nama, email: tujuan }}
          alasanKode={alasanKode}
          tahap={tahap}
          penolakanMenyala={penolakanMenyala}
          catatanTambahan={alasan.trim()}
          sibuk={busy}
          error={error}
          onBatal={() => setTanyaTolak(false)}
          onLanjut={async () => {
            if (await simpan('REJECTED')) setTanyaTolak(false);
          }}
        />
      )}
    </section>
  );
}
