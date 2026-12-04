'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { HiringDecision } from '@prisma/client';
import { JendelaKonfirmasiTidakLolos } from '@/app/hrd/_ui/JendelaKeluar';
import type { TabLamaran } from '@/lib/tahap';
import { kelasTombol } from '../../_ui/Tombol';
import Penegasan from '../../_ui/Penegasan';
import { PenegasanKuat } from '../../_ui/PenegasanTingkat';
import { KELAS_ISIAN, KELAS_LABEL } from '../../_ui/Isian';
import { PilihAlasanTidakLolos } from '../../_ui/PilihAlasanTidakLolos';
import type { KodeAlasanTidakLolos } from '@/lib/alasan-tidak-lolos';
import { BagianHalaman, InfoHalaman, KELAS_KARTU_HALAMAN } from '../../_ui/PolaHalaman';
import InfoTekan from '../../_ui/InfoTekan';
import { fetchAtauGagal } from '@/lib/fetch-aman';
import { keteranganKeputusan } from '@/lib/keterangan-keputusan';

/** Kelas tombol kecil mockup (`tb kecil`). */
const TOMBOL_KECIL =
  'inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-jendela-garis-isian bg-white px-2.5 py-[5px] text-isi font-semibold text-jendela-teks transition hover:bg-jendela-panel disabled:opacity-45';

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
    keterangan: 'Hasil tes memadai, lanjut ke interview.',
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
  tambahTesTeknis = false,
  className = 'mt-8',
  kanan,
}: {
  /** Isi kanan judul (lencana keadaan link kalau bagian ini yang pertama). */
  kanan?: React.ReactNode;
  /** Jarak atas bagian; bawaan mt-8 (pola halaman). */
  className?: string;
  /**
   * Kandidat yang mendapat "Tambahkan tes teknis ke link" di Progress rekrutmen
   * (`bolehTambahTesTeknisDiPsikotes()`, 25 November 2026): pilihan "Lanjut
   * interview" DISEMBUNYIKAN — server menolaknya, dan tombol yang tampil lalu
   * ditolak tidak boleh ada. Gantinya satu kalimat petunjuk.
   */
  tambahTesTeknis?: boolean;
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
  const [ubahDiminta, setUbah] = useState(decision === null);
  /**
   * Tanpa keputusan, pemilih SELALU tampil (uji Preview 33, 4 Desember 2026). Dulu
   * `simpan()` memasang `ubah = false` juga sesudah "Cabut": begitu halaman disegarkan
   * keputusannya kosong, ringkasan (butuh `decision`) dan pemilih (butuh `ubah`)
   * sama-sama tidak tergambar — bagian ini kosong sampai dimuat ulang.
   */
  const ubah = ubahDiminta || decision === null;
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
  const [alasanKode, setAlasanKode] = useState<string>('');
  // Hasil pengiriman surat pemberitahuan, kalau keputusannya "tidak lolos".
  const [emailStatus, setEmailStatus] = useState<HasilKirim | null>(null);

  async function simpan(nilai: HiringDecision | null): Promise<boolean> {
    setBusy(true);
    setError(null);
    setEmailStatus(null);

    const res = await fetchAtauGagal(`/api/hrd/sessions/${sessionId}`, {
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
    if (nilai === null) {
      // Dicabut: pemilih kembali kosong, bukan menyorot keputusan yang baru dicabut.
      setPilih(null);
      setAlasan('');
      setAlasanKode('');
    }
    router.refresh();
    return true;
  }

  const terpilih = PILIHAN.find((p) => p.key === decision);
  const wajibAlasan = pilih === 'REJECTED' && !alasanKode;

  // Keterangan yang dulu kotak-kotak berturut-turut jadi SATU baris ⓘ di dalam
  // kartu (mockup H-03, 28 November 2026). Kalimatnya tetap, tidak dikarang.
  // 30 Nov 2026: "Belum ada tes yang selesai…" tidak tampil kalau keputusan sudah tercatat
  // (`keteranganKeputusan()`, dikunci cek:sesi) — dulu ia membantah "Diputuskan … Alasan …".
  const keterangan = keteranganKeputusan({ adaHasil, adaKeputusan: Boolean(decision), terkunci: terkunci ?? null });
  const waktuPutus = decidedAt
    ? new Date(decidedAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' })
    : null;

  return (
    <BagianHalaman
      skala="s05"
      className={className}
      kanan={kanan}
      judul={
        <>
          Keputusan setelah tes
          <InfoTekan label="Tentang keputusan setelah tes">
            Di sini Anda memutuskan kandidat lanjut atau tidak. Ini bukan “Konfirmasi hasil benar” di halaman hasil.
          </InfoTekan>
        </>
      }
      inti={decision && !ubah ? `${terpilih?.label ?? ''}${note ? ` · ${note}` : ''}` : undefined}
    >
    <div className={`${KELAS_KARTU_HALAMAN} px-6 py-5`}>
      {/* Hasil pengiriman surat hanya muncul tepat setelah menyimpan. Setelah
          halaman dimuat ulang ia hilang — jejak tetapnya ada di riwayat tindakan
          di bawah halaman ini, yang mencatat terkirim atau tidaknya. */}
      {emailStatus && (
        <p
          className={`mb-3 text-isi ${
            emailStatus.terkirim
              ? 'text-brand-800'
              : 'rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900'
          }`}
        >
          {emailStatus.terkirim ? (
            'Surat penolakan sudah dikirim ke kandidat.'
          ) : (
            <>
              <strong>Keputusan tersimpan, tapi surat penolakan tidak terkirim.</strong>{' '}
              {emailStatus.sebab === 'DIMATIKAN'
                ? 'Surat penolakan sedang dimatikan di pengaturan server.'
                : emailStatus.sebab === 'BELUM_DIATUR'
                  ? 'Pengaturan email di server belum diisi.'
                  : emailStatus.alasan}{' '}
              {emailStatus.sebab === 'JATAH' ? 'Tersimpan di Surat belum terkirim.' : 'Kabari kandidat sendiri kalau perlu.'}
            </>
          )}
        </p>
      )}

      {decision && !ubah && (
        <div>
          <dl className="m-0">
            <div className="grid grid-cols-[180px_1fr] border-b border-jendela-garis-bagian py-2 text-dasar">
              <dt className="text-isi font-semibold text-jendela-abu">Diputuskan</dt>
              <dd className="m-0 text-jendela-teks">
                {decidedBy ?? '(nama tidak tercatat)'}
                {waktuPutus ? ` · ${waktuPutus}` : ''}
              </dd>
            </div>
            {note && (
              <div className="grid grid-cols-[180px_1fr] border-b border-jendela-garis-bagian py-2 text-dasar">
                <dt className="text-isi font-semibold text-jendela-abu">Alasan</dt>
                <dd className="m-0 text-jendela-teks">{note}</dd>
              </div>
            )}
          </dl>
          {!terkunci && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button onClick={() => setUbah(true)} className={TOMBOL_KECIL}>
                Ubah keputusan
              </button>
              <button onClick={() => setTanyaCabut(true)} disabled={busy} className={TOMBOL_KECIL}>
                Cabut
              </button>
            </div>
          )}
        </div>
      )}

      {keterangan.length > 0 && <InfoHalaman>{keterangan.join(' ')}</InfoHalaman>}

      {adaHasil && ubah && !terkunci && (
        <div className={decision || keterangan.length > 0 || emailStatus ? 'mt-4' : ''}>
          <fieldset className="space-y-2">
            <legend className="sr-only">Pilih keputusan</legend>
            {tambahTesTeknis && (
              <p className="m-0 text-meta text-tinta-redup">
                Tambahkan tes teknis lewat Tinjau hasil di Progress rekrutmen.
              </p>
            )}
            {PILIHAN.filter((p) => !(tambahTesTeknis && p.key === 'INTERVIEW')).map((p) => (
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
            placeholder="Ringkas saja, cukup untuk menjawab kalau ditanya beberapa bulan lagi."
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
              <strong>Kandidat akan menerima surat penolakan.</strong> Surat ini tidak bisa ditarik,
              tapi alasan dan catatan Anda tidak ikut dikirim.
            </p>
          ) : (
            <p className="mt-3 text-meta text-tinta-redup">
              {pilih === 'INTERVIEW'
                ? 'Belum ada yang dikirim ke kandidat. Undangan interview dikirim setelah jadwalnya diatur.'
                : 'Kandidat tidak menerima surat apa pun untuk keputusan ini.'}
            </p>
          )}
        </div>
      )}

      {/* Cabut keputusan — TINGKAT 2 sejak putaran 6 (daftar + kotak merah + centang). */}
      {tanyaCabut && (
        <PenegasanKuat
          judul="Cabut keputusan?"
          daftar={[`${nama} · ${PILIHAN.find((p) => p.key === decision)?.label ?? 'keputusan tercatat'}`]}
          akibat={
            <>
              Keputusan ini <strong>dihapus</strong> dan kandidat kembali ke tab Psikotes menunggu keputusan baru.
              {decision === 'REJECTED' && <> Surat penolakan yang sudah terkirim <strong>tidak bisa ditarik</strong>.</>}
            </>
          }
          centang="Saya paham keputusannya dihapus."
          labelYa="Ya, cabut keputusan"
          sedang={busy}
          galat={error}
          onBatal={() => setTanyaCabut(false)}
          onYa={async () => {
            if (await simpan(null)) setTanyaCabut(false);
          }}
        />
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
    </div>
    </BagianHalaman>
  );
}
