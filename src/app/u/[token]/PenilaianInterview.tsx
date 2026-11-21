'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { IconGembok } from '@/app/hrd/_ui/Icons';
import { useSiap } from '@/app/_ui/useSiap';
import { KELAS_LENCANA } from '@/lib/lencana';
import {
  LABEL_REKOMENDASI,
  NADA_REKOMENDASI,
  PILIHAN_REKOMENDASI,
  periksaPenilaian,
  type RekomendasiInterview,
} from '@/lib/penilaian-interview';

/**
 * Tab "Penilaian interview" di Lembar Kandidat (/u) — Oktober 2026, tampilan
 * mengikuti mockup 9j papan 5 & 6 (4 November 2026).
 *
 * Isiannya 4 pilihan + catatan (keputusan T1; nama pilihan 9j butir 8). Tiga
 * keadaan: belum mengisi · sudah mengisi (masih bisa diubah) · dikunci (HRD
 * sudah mencatat hasil akhir). Penilai lain baru terbaca sesudah penilai ini
 * mengirim — dan yang sampai ke sini sudah disaring server.
 *
 * Ukuran dari mockup, bukan komponen bersama dashboard: kartu 16px sudut,
 * 20/18px padding di ponsel; pil 12px/600 dengan padding 4/10px (Lencana
 * dashboard 11px — tidak diubah, warnanya saja yang dipakai dari
 * `KELAS_LENCANA`). Daftar penilai lain BERTUMPUK (nama → lencana → catatan)
 * di semua lebar: dulu tiga kolom berdampingan, dan di ponsel catatannya
 * terjepit jadi satu-dua kata per baris.
 *
 * Kotak keterangan abu, bukan amber: /u sengaja tanpa kotak kuning
 * (4 September 2026), dan ini keterangan, bukan peringatan.
 */

type Milik = { rekomendasi: RekomendasiInterview; catatan: string; dikirimPada: string; diubahPada: string } | null;
/**
 * Penilai lain: STATUS saja (U4, keputusan pemilik 20 November 2026) —
 * rekomendasi & catatannya tidak pernah dikirim server ke halaman ini, supaya
 * penilaian tiap orang tetap mandiri dan tidak terbaca lewat sumber halaman.
 */
type Lain = {
  tautanId: string;
  nama: string;
  jabatan: string | null;
  sudahMengisi: boolean;
};

const jam = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(
    new Date(iso),
  );

/** "20/11/2026 pukul 10.00" — WIB, dd/mm/yyyy (T013). */
function tanggalJamWib(iso: string): string {
  const d = new Date(iso);
  const tgl = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(d);
  const j = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jakarta' }).format(d);
  return `${tgl} pukul ${j.replace(':', '.')}`;
}

/** Pil 12px/600, padding 4/10px (mockup papan 6). */
const PIL = 'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-meta font-semibold';
const LABEL = 'text-label font-semibold uppercase tracking-label text-soil';

function PilRekomendasi({ r }: { r: RekomendasiInterview }) {
  return <span className={`${PIL} ${KELAS_LENCANA[NADA_REKOMENDASI[r]]}`}>{LABEL_REKOMENDASI[r]}</span>;
}

export default function PenilaianInterview({
  token,
  milik,
  lain,
  terkunci,
  bukaMulai,
}: {
  token: string;
  milik: Milik;
  /** Kosong selama penilai ini belum mengirim — disaring server. */
  lain: Lain[];
  terkunci: boolean;
  /** T013: jam mulai interview (ISO) kalau formulirnya BELUM terbuka; null = sudah terbuka. */
  bukaMulai: string | null;
}) {
  const router = useRouter();
  const [ubah, setUbah] = useState(milik === null);
  const [rekomendasi, setRekomendasi] = useState<RekomendasiInterview | ''>(milik?.rekomendasi ?? '');
  const [catatan, setCatatan] = useState(milik?.catatan ?? '');
  const [sibuk, setSibuk] = useState(false);
  /**
   * T098 + T104 (18 November 2026): sesudah server menerima penilaian, mode ubah
   * baru ditutup SETELAH data baru tiba (router.refresh selesai). Sebelumnya
   * kartu sempat menampilkan isi lama, atau kosong beberapa detik tanpa tanda.
   * Selama menunggu, tombolnya bertuliskan "Menyimpan…".
   */
  const [memuatUlang, mulaiMuatUlang] = useTransition();
  const [menunggu, setMenunggu] = useState(false);
  useEffect(() => {
    if (menunggu && !memuatUlang) {
      setUbah(false);
      setSibuk(false);
      setMenunggu(false);
    }
  }, [menunggu, memuatUlang]);
  const [galat, setGalat] = useState<string | null>(null);
  // Isian mati sampai halaman siap (17 November 2026, uji klik di HP lambat):
  // penilai yang belum mengirim langsung melihat isiannya, dan radio yang ditekan
  // sebelum siap tampak terpilih tanpa masuk state — tombol kirim lalu mati tanpa
  // sebab yang terlihat. Catatan yang diketik juga hilang dari state.
  const siap = useSiap();

  const masalah = periksaPenilaian({ rekomendasi, catatan });

  async function kirim() {
    setSibuk(true);
    setGalat(null);
    const res = await fetch(`/api/u/${token}/penilaian`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rekomendasi, catatan }),
    }).catch(() => null);
    const json = (await res?.json().catch(() => ({}))) as { message?: string } | undefined;
    if (!res?.ok) {
      setSibuk(false);
      setGalat(json?.message ?? 'Penilaian belum terkirim. Periksa internet Anda, lalu kirim lagi.');
      return;
    }
    setMenunggu(true);
    mulaiMuatUlang(() => router.refresh());
  }

  const mengisi = ubah && !terkunci && !bukaMulai;

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white px-[18px] py-5 sm:p-6">
      {/* Fieldset membawa susunan section (flex + gap-3) sendiri — isinya kini anaknya. */}
      <fieldset disabled={!siap} className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Geist, bukan Montserrat aturan dasar h2 — mockup papan 5 & 6. */}
        <h2 className="font-sans text-[17px] font-semibold text-tinta">Penilaian interview Anda</h2>
        {terkunci && (
          <span className={`${PIL} bg-zinc-100 text-zinc-600`}>
            <IconGembok className="h-3 w-3" /> dikunci
          </span>
        )}
        {milik && !ubah && !terkunci && !bukaMulai && (
          <button
            type="button"
            onClick={() => setUbah(true)}
            className="ml-auto rounded-lg border border-zinc-300 bg-white px-3 py-2 text-isi font-semibold text-tinta hover:bg-zinc-50 print:hidden"
          >
            Ubah
          </button>
        )}
      </div>

      {/* T013: peringatan di atas isian — link ini tercatat atas nama penilainya. */}
      <p className="text-isi text-tinta">Link ini khusus untuk Anda. Jangan teruskan ke orang lain.</p>

      {bukaMulai && !terkunci && (
        <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-isi text-zinc-700">
          Formulir penilaian terbuka mulai {tanggalJamWib(bukaMulai)} WIB.
        </p>
      )}

      {milik && !terkunci && !mengisi && !bukaMulai && (
        <span className={`${PIL} self-start ${KELAS_LENCANA.hijau}`}>terkirim {jam(milik.diubahPada)}</span>
      )}

      {terkunci && (
        <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-isi text-zinc-700">
          Penilaian sudah ditutup karena tim rekrutmen menetapkan keputusan. Penilaian di bawah tetap bisa dibaca
          selama link ini berlaku.
        </p>
      )}

      {mengisi ? (
        <div className="flex flex-col gap-3 print:hidden">
          <p className="text-isi text-tinta-redup">
            Isi sesudah interview, dan ubah kapan saja sebelum tim rekrutmen menetapkan keputusan. Penilaian Anda
            dibaca tim rekrutmen. Penilaian penilai lain tidak ditampilkan — sesudah Anda mengirim penilaian, Anda
            melihat siapa saja yang sudah mengisi.
          </p>
          <p className={`${LABEL} mt-1`}>
            Rekomendasi <span className="text-rose-600">*</span>
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {PILIHAN_REKOMENDASI.map((p) => (
              <label
                key={p.key}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 ${
                  rekomendasi === p.key ? 'border-brand-600 bg-brand-25' : 'border-zinc-200'
                }`}
              >
                <input
                  type="radio"
                  name="rekomendasi"
                  checked={rekomendasi === p.key}
                  onChange={() => setRekomendasi(p.key)}
                  className="mt-[3px] h-[13px] w-[13px] shrink-0 accent-brand-600"
                />
                <span>
                  <span className="block text-dasar font-bold text-tinta">{p.label}</span>
                  <span className="mt-0.5 block text-meta text-tinta-redup">{p.keterangan}</span>
                </span>
              </label>
            ))}
          </div>
          <label className="mt-1 flex flex-col gap-3">
            <span className={LABEL}>
              Catatan{rekomendasi === 'FAILED' && <span className="text-rose-600"> *</span>}
            </span>
            <textarea
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Apa yang menonjol, apa yang jadi pertimbangan."
              className="h-28 w-full rounded-[10px] border border-zinc-300 bg-white px-3 py-2.5 text-dasar outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
            />
          </label>
          <span className="text-meta text-tinta-redup">Catatan ini tidak pernah dikirim ke kandidat.</span>
          {galat && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{galat}</p>}
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            {milik && (
              <button
                type="button"
                onClick={() => {
                  setUbah(false);
                  setRekomendasi(milik.rekomendasi);
                  setCatatan(milik.catatan);
                }}
                className="rounded-[10px] border border-zinc-300 bg-white px-4 py-[13px] text-[15px] font-semibold text-tinta hover:bg-zinc-50 sm:py-2"
              >
                Batal
              </button>
            )}
            <button
              type="button"
              onClick={() => void kirim()}
              disabled={sibuk || masalah.length > 0 || !siap}
              aria-busy={!siap || sibuk}
              title={siap ? masalah.join(' ') : 'Memuat…'}
              className="w-full rounded-[10px] bg-brand-600 px-4 py-[13px] text-[15px] font-semibold text-white hover:bg-brand-700 disabled:opacity-45 sm:w-auto sm:py-2"
            >
              {!siap ? 'Memuat…' : sibuk ? 'Menyimpan…' : milik ? 'Simpan perubahan' : 'Kirim penilaian'}
            </button>
          </div>
        </div>
      ) : (
        milik && (
          <>
            <span className="self-start">
              <PilRekomendasi r={milik.rekomendasi} />
            </span>
            <p className="whitespace-pre-line text-dasar text-tinta">{milik.catatan || '—'}</p>
            {!terkunci && (
              <p className="text-meta text-tinta-redup">
                Bisa diubah sampai tim rekrutmen menetapkan keputusan. Tim rekrutmen melihat setiap perubahan beserta
                isi sebelumnya.
              </p>
            )}
          </>
        )
      )}

      {milik && lain.length > 0 && (
        <div className="mt-1.5">
          <p className={LABEL}>
            Penilai lain · {lain.filter((l) => l.sudahMengisi).length} dari {lain.length} sudah mengisi
          </p>
          <ul className="mt-3">
            {lain.map((l) => (
              <li key={l.tautanId} className="flex flex-col gap-2 border-t border-zinc-100 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block text-dasar font-bold text-tinta">{l.nama}</span>
                    {l.jabatan && <span className="block text-meta text-tinta-redup">{l.jabatan}</span>}
                  </span>
                  <span className="shrink-0 text-meta text-tinta-redup">
                    {l.sudahMengisi ? 'sudah mengisi' : terkunci ? 'tidak mengisi' : 'belum mengisi'}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      </fieldset>
    </section>
  );
}
