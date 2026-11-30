'use client';

import { KELAS_AREA_JENDELA, KELAS_LABEL_JENDELA } from '@/app/hrd/_ui/PolaJendela';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  LEBAR_MIN_GANTI,
  UKURAN_MAKS_GANTI,
  periksaGambarBaru,
  type BankGambar,
} from '@/lib/cfit-gambar-aturan';
import Modal from '../../_ui/Modal';
import { Tombol } from '../../_ui/Tombol';
import { Lencana } from '../../_ui/Lencana';
import { KotakPeringatan } from '../../_ui/KotakPeringatan';
import { KELAS_ISIAN, KELAS_LABEL } from '../../_ui/Isian';
import { KELAS_JUDUL_BAGIAN_S05, KELAS_KARTU_HALAMAN } from '../../_ui/pola-kelas';
import InfoTekan from '../../_ui/InfoTekan';
import { GambarDiperbesar } from '../../_ui/GambarDiperbesar';

/**
 * Bank soal CFIT di layar HRD (Tahap H6, mockup `PS-CFIT`).
 *
 * Gambar memakai `<img>` biasa, BUKAN `next/image`: pengoptimal gambar Next
 * melayani hasilnya lewat URL-nya sendiri yang tidak memeriksa sesi.
 *
 * Kunci jawaban datang dari `POST …/cfit/kunci` setelah tombolnya ditekan, dan
 * hanya tinggal di state komponen ini — tidak pernah dimuat bersama halaman.
 */

export type SoalBank = {
  itemNumber: number;
  bagian: number | null;
  nomorDiBagian: number | null;
  huruf: string;
  gambar: {
    id: string;
    lebar: number;
    tinggi: number;
    diganti: { pada: string; oleh: string } | null;
  } | null;
  /** Lebar berkas repo, untuk soal yang belum dipindah ke bucket — lingkungan uji saja (produksi: null). */
  lebarRepo: number | null;
  riwayat: {
    id: string;
    berlaku: boolean;
    lebar: number;
    tinggi: number;
    pada: string;
    oleh: string;
    asal: string;
    alasan: string | null;
  }[];
};

type BagianRingkas = { nomor: number; label: string; detik: number; jumlahJawaban: number };

export default function BankSoalCfit({
  bank,
  judul,
  ringkas,
  testDefinitionId,
  bagian,
  soal,
  jumlahContoh,
  admin,
  tabelSiap,
  tersimpan,
  storageSiap,
  lingkunganUji = false,
  kunciTerakhir,
  bagianAwal,
}: {
  bank: BankGambar;
  judul: string;
  /** Isi lencana hijau di samping judul, mis. "versi 1 · 50 soal · 4 bagian". */
  ringkas: string;
  testDefinitionId: string;
  bagian: BagianRingkas[];
  soal: SoalBank[];
  jumlahContoh: number;
  admin: boolean;
  tabelSiap: boolean;
  tersimpan: boolean;
  storageSiap: boolean;
  /** Staging/Preview: gambar dari berkas paket (arsip repo), bukan penyimpanan. */
  lingkunganUji?: boolean;
  kunciTerakhir: string | null;
  bagianAwal: number;
}) {
  const router = useRouter();
  const nomorBagian = bagian.some((b) => b.nomor === bagianAwal) ? bagianAwal : (bagian[0]?.nomor ?? 1);
  /**
   * Bank asli: SATU bagian per layar, dipilih lewat ubin (mockup PS-CFIT).
   * Soal contoh cuma belasan, jadi seluruhnya tampil sekaligus, dikelompokkan
   * per bagian — tanpa deret ubin kedua yang membingungkan.
   */
  const kelompok = bank === 'CONTOH' ? bagian : bagian.filter((b) => b.nomor === nomorBagian);

  const [kunci, setKunci] = useState<Record<string, string[]> | null>(null);
  const [kunciSibuk, setKunciSibuk] = useState(false);
  const [kunciGalat, setKunciGalat] = useState<string | null>(null);
  const [perbesar, setPerbesar] = useState<SoalBank | null>(null);
  const [ganti, setGanti] = useState<SoalBank | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);

  const bisaGanti = admin && tersimpan && storageSiap;

  async function saklarKunci() {
    if (kunci) {
      setKunci(null);
      return;
    }
    setKunciSibuk(true);
    setKunciGalat(null);
    try {
      const res = await fetch('/api/hrd/psikotes/cfit/kunci', { method: 'POST' });
      const isi = (await res.json().catch(() => ({}))) as { kunci?: Record<string, string[]>; message?: string };
      if (!res.ok || !isi.kunci) throw new Error(isi.message ?? `Gagal membuka kunci (HTTP ${res.status}).`);
      setKunci(isi.kunci);
      router.refresh(); // "terakhir dibuka" ikut diperbarui
    } catch (e) {
      setKunciGalat(e instanceof Error ? e.message : String(e));
    } finally {
      setKunciSibuk(false);
    }
  }

  const ubin = (aktifNya: boolean) =>
    `flex min-w-[150px] flex-col gap-0.5 rounded-[10px] border px-3.5 py-2.5 text-tinta no-underline transition ${
      aktifNya ? 'border-brand-600 bg-brand-50' : 'border-zinc-200 bg-white hover:bg-zinc-50'
    }`;
  const saklarNyala = !!kunci;

  return (
    <div className="flex flex-col gap-3.5">
      {/* Kepala: judul + lencana · saklar kunci · versi baru (dikunci) */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Pola halaman (mockup H-13, 30 November 2026): judul 24/700; catatan di bawah judul pindah ke ⓘ. */}
        <h1 className="m-0 font-judul text-judul font-bold text-tinta">{judul}</h1>
        <Lencana nada="hijau">{ringkas}</Lencana>
        <InfoTekan label="Yang bisa diubah">
          Soal tidak bisa ditambah atau diubah sampai ada tabel IQ baru dari psikolog. Yang bisa diganti hanya gambarnya.
        </InfoTekan>
        <span className="flex-auto" />
        {bank === 'ASLI' && (
          <button
            type="button"
            role="switch"
            aria-checked={saklarNyala}
            disabled={!admin || kunciSibuk}
            onClick={saklarKunci}
            title={
              !admin
                ? 'Hanya admin yang bisa membuka kunci jawaban.'
                : kunciTerakhir
                  ? `Terakhir dibuka: ${kunciTerakhir}`
                  : undefined
            }
            className="inline-flex items-center gap-2 text-isi text-tinta disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span
              aria-hidden
              className={`relative inline-block h-5 w-[34px] rounded-full transition ${
                saklarNyala ? 'bg-brand-600' : 'bg-zinc-300'
              }`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${
                  saklarNyala ? 'left-4' : 'left-0.5'
                }`}
              />
            </span>
            {kunciSibuk ? 'Membuka kunci…' : 'Tampilkan kunci'}{' '}
            <span className="text-meta text-tinta-redup">
              {admin ? '(setiap pembukaan dicatat)' : '(hanya admin)'}
            </span>
          </button>
        )}
        <Tombol disabled title="Dikunci: soal baru wajib disertai tabel IQ baru dari psikolog.">
          + Versi baru bank soal
        </Tombol>
      </div>
      {kunciGalat && <p className="m-0 text-meta text-rose-700">{kunciGalat}</p>}
      {kabar && <p className="m-0 text-isi text-brand-800">{kabar}</p>}

      {!tabelSiap ? (
        <KotakPeringatan className="px-3.5 py-3 text-isi">
          Tabel gambar belum ada di database (migrasi Tahap H6 belum dijalankan). Gambar tidak bisa dilayani (berkas
          repo hanya dibaca di lingkungan uji), dan mengganti gambar belum bisa.
        </KotakPeringatan>
      ) : !tersimpan ? (
        <KotakPeringatan className="px-3.5 py-3 text-isi">
          Gambar bank soal ini belum dipindah ke penyimpanan. Di aplikasi utama gambarnya tidak tampil (berkas
          repo hanya dibaca di lingkungan uji). Jalankan <code>npm run cfit:pindah-gambar -- --tulis</code>.
        </KotakPeringatan>
      ) : !storageSiap && lingkunganUji ? (
        // P4 uji Preview (20 November 2026): di lingkungan uji gambar memang dari
        // berkas paket (cfit-gambar.ts), jadi ini keterangan, bukan peringatan —
        // dan tanpa nama variabel server yang tidak berarti bagi HRD.
        <p className="m-0 text-meta text-tinta-redup">
          Lingkungan uji: gambar soal diambil dari salinan arsip di aplikasi. Mengganti gambar hanya bisa di aplikasi
          utama.
        </p>
      ) : !storageSiap ? (
        <KotakPeringatan className="px-3.5 py-3 text-isi">
          Penyimpanan gambar belum tersambung, jadi gambar soal tidak bisa ditampilkan maupun diganti. Hubungi pengelola
          aplikasi.
        </KotakPeringatan>
      ) : null}

      {/* Satu deret ubin: empat bagian, lalu soal contoh dipisah garis. */}
      <div className="flex flex-wrap items-stretch gap-2.5">
        {bagian.map((b) => {
          const terpilih = bank === 'ASLI' && b.nomor === nomorBagian;
          return (
            <Link
              key={b.nomor}
              href={`?bagian=${b.nomor}`}
              className={ubin(terpilih)}
              aria-current={terpilih ? 'page' : undefined}
            >
              <strong className="text-isi">
                Bagian {b.nomor} · {b.label}
              </strong>
              <span className="text-meta text-tinta-redup">{ringkasBagian(b, bank === 'ASLI' ? soal : [])}</span>
            </Link>
          );
        })}
        <span aria-hidden className="mx-1 w-px self-stretch bg-zinc-200" />
        <Link
          href="?bank=contoh"
          className={ubin(bank === 'CONTOH')}
          aria-current={bank === 'CONTOH' ? 'page' : undefined}
        >
          <strong className="text-isi">Soal contoh · Simulasi</strong>
          <span className="text-meta text-tinta-redup">{jumlahContoh} soal · tanpa kunci</span>
        </Link>
      </div>

      {kelompok.map((b) => {
        const isi = soal.filter((s) => s.bagian === b.nomor);
        return (
          <section key={b.nomor} className={`${KELAS_KARTU_HALAMAN} flex flex-col gap-3 p-[18px]`}>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className={`${KELAS_JUDUL_BAGIAN_S05} flex-auto`}>
                Bagian {b.nomor} · {b.label}
                {bank === 'CONTOH' && <span className="font-normal text-tinta-redup"> — soal contoh</span>}
              </h2>
              <span className="text-meta text-tinta-redup">
                {bank === 'CONTOH'
                  ? `${isi.length} soal contoh · tidak dinilai, tanpa kunci`
                  : b.jumlahJawaban > 1
                    ? `Semua soal bagian ini berkunci ${b.jumlahJawaban} huruf. Kandidat wajib memilih ${b.jumlahJawaban} huruf.`
                    : 'Satu jawaban per soal.'}
              </span>
            </div>
            {isi.length === 0 ? (
              <p className="m-0 text-isi text-tinta-redup">Belum ada soal di bagian ini.</p>
            ) : (
              <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))' }}>
                {isi.map((s) => (
                  <KartuSoal
                    key={s.itemNumber}
                    s={s}
                    bank={bank}
                    jumlahJawaban={b.jumlahJawaban}
                    kunci={kunci?.[String(s.itemNumber)] ?? null}
                    admin={admin}
                    bisaGanti={bisaGanti}
                    onPerbesar={() => setPerbesar(s)}
                    onGanti={() => {
                      setKabar(null);
                      setGanti(s);
                    }}
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}
      <p className="m-0 text-meta text-tinta-redup">
        &quot;Ganti gambar&quot; meminta konfirmasi bahwa isinya soal yang sama; gambar lama tetap tersimpan, dan gambar
        tidak pernah tampil lewat alamat publik.
      </p>

      {perbesar && (
        <GambarDiperbesar
          src={srcGambar(bank, perbesar)}
          alt={`Soal ${perbesar.itemNumber}`}
          onTutup={() => setPerbesar(null)}
        />
      )}
      {ganti && ganti.gambar && (
        <JendelaGanti
          s={ganti}
          bank={bank}
          testDefinitionId={testDefinitionId}
          tutup={() => setGanti(null)}
          selesai={(pesan) => {
            setGanti(null);
            setKabar(pesan);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

/** "soal 14–27 · a–e · 4 menit · 2 huruf". Tanpa soal (ubin saat soal contoh dibuka) cuma lamanya. */
function ringkasBagian(b: BagianRingkas, soal: SoalBank[]): string {
  const isi = soal.filter((s) => s.bagian === b.nomor);
  const menit = (b.detik / 60).toLocaleString('id-ID', { maximumFractionDigits: 1 });
  const ekor = `${menit} menit${b.jumlahJawaban > 1 ? ` · ${b.jumlahJawaban} huruf` : ''}`;
  if (isi.length === 0) return ekor;
  return `soal ${isi[0].itemNumber}–${isi[isi.length - 1].itemNumber} · ${isi[0].huruf} · ${ekor}`;
}

function srcGambar(bank: BankGambar, s: SoalBank): string {
  return s.gambar
    ? `/api/hrd/psikotes/cfit/gambar/${s.gambar.id}`
    : `/api/hrd/cfit/gambar/${s.itemNumber}${bank === 'CONTOH' ? '?bank=contoh' : ''}`;
}

/** Kartu satu soal — susunan mockup: gambar · nomor · tiga lencana · dua tombol. */
function KartuSoal({
  s,
  bank,
  jumlahJawaban,
  kunci,
  admin,
  bisaGanti,
  onPerbesar,
  onGanti,
}: {
  s: SoalBank;
  bank: BankGambar;
  jumlahJawaban: number;
  kunci: string[] | null;
  admin: boolean;
  bisaGanti: boolean;
  onPerbesar: () => void;
  onGanti: () => void;
}) {
  const lebar = s.gambar?.lebar ?? s.lebarRepo;
  const tajam = lebar !== null && lebar >= LEBAR_MIN_GANTI;
  return (
    // `min-w-0`: kartu di kisi tidak boleh melebar mengikuti isinya — lencana
    // dan tombol yang tidak bisa turun baris dulu meluber keluar kartu
    // (27 Oktober 2026).
    <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-3">
      <button
        type="button"
        onClick={onPerbesar}
        className="flex h-[110px] items-center justify-center overflow-hidden rounded-lg bg-zinc-50"
        title="Perbesar gambar"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={srcGambar(bank, s)} alt={`Soal ${s.itemNumber}`} loading="lazy" className="max-h-[110px] w-auto" />
      </button>
      <div className="flex justify-between text-isi">
        <strong>Soal {s.itemNumber}</strong>
        <span className="text-meta text-tinta-redup">di gambar: {s.nomorDiBagian ?? '—'}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Lencana nada="netral">{s.huruf}</Lencana>
        {bank === 'ASLI' && (
          <Lencana nada="netral" title={kunci ? 'Kunci jawaban' : 'Kunci disembunyikan'}>
            kunci {kunci ? kunci.join(' ') || '—' : '•'.repeat(Math.max(1, jumlahJawaban))}
          </Lencana>
        )}
        <Lencana nada={lebar === null ? 'merah' : tajam ? 'hijau' : 'amber'}>
          {lebar === null ? 'lebar tak terbaca' : `${lebar.toLocaleString('id-ID')} px`}
        </Lencana>
      </div>
      {/* Keterangan penggantian di barisnya sendiri, bukan di dalam lencana:
          lencana tidak turun baris, dan tanggal + jam membuatnya lebih lebar
          dari kartu. */}
      {s.gambar?.diganti && (
        <p className="m-0 text-meta text-tinta-redup" title={`diganti oleh ${s.gambar.diganti.oleh}`}>
          Diganti {s.gambar.diganti.pada}
        </p>
      )}
      <div className="flex flex-wrap gap-1.5">
        <Tombol onClick={onPerbesar}>Perbesar</Tombol>
        {admin && (
          <Tombol
            onClick={onGanti}
            disabled={!bisaGanti || !s.gambar}
            title={!bisaGanti || !s.gambar ? 'Gambar soal ini belum tersimpan di penyimpanan Supabase.' : undefined}
          >
            Ganti gambar
          </Tombol>
        )}
      </div>
      {admin && s.riwayat.length > 1 && (
        <details className="text-meta text-tinta-redup">
          <summary className="cursor-pointer">Riwayat gambar ({s.riwayat.length} versi)</summary>
          <ul className="mt-1 space-y-1 pl-0">
            {s.riwayat.map((r) => (
              <li key={r.id} className="list-none">
                <a
                  href={`/api/hrd/psikotes/cfit/gambar/${r.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-brand-600 underline"
                >
                  {r.lebar.toLocaleString('id-ID')}×{r.tinggi.toLocaleString('id-ID')}
                </a>{' '}
                · {r.pada} · {r.asal === 'BERKAS_REPO' ? 'gambar awal' : r.oleh}
                {r.berlaku && ' · berlaku'}
                {r.alasan && r.asal !== 'BERKAS_REPO' && <div className="italic">“{r.alasan}”</div>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function JendelaGanti({
  s,
  bank,
  testDefinitionId,
  tutup,
  selesai,
}: {
  s: SoalBank;
  bank: BankGambar;
  testDefinitionId: string;
  tutup: () => void;
  selesai: (pesan: string) => void;
}) {
  const [berkas, setBerkas] = useState<File | null>(null);
  const [pratinjau, setPratinjau] = useState<string | null>(null);
  const [cek, setCek] = useState<ReturnType<typeof periksaGambarBaru> | null>(null);
  const [sama, setSama] = useState(false);
  const [alasan, setAlasan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => () => {
    if (pratinjau) URL.revokeObjectURL(pratinjau);
  }, [pratinjau]);

  async function pilih(f: File | null) {
    setGalat(null);
    setBerkas(f);
    setCek(null);
    setPratinjau((lama) => {
      if (lama) URL.revokeObjectURL(lama);
      return f ? URL.createObjectURL(f) : null;
    });
    if (!f) return;
    if (f.size > UKURAN_MAKS_GANTI) {
      setCek({ tolak: ['Berkas terlalu besar (maksimal 4 MB).'], peringatan: [], ukuran: null });
      return;
    }
    // Pemeriksa yang SAMA dengan route — server tetap mengulangnya.
    setCek(
      periksaGambarBaru(
        new Uint8Array(await f.arrayBuffer()),
        s.gambar ? { lebar: s.gambar.lebar, tinggi: s.gambar.tinggi } : null,
      ),
    );
  }

  const alasanCukup = alasan.trim().length >= 10;
  const siap = !!berkas && !!cek && cek.tolak.length === 0 && sama && alasanCukup && !sibuk;

  async function kirim() {
    if (!berkas || !s.gambar) return;
    setSibuk(true);
    setGalat(null);
    try {
      const form = new FormData();
      form.set('berkas', berkas);
      form.set('testDefinitionId', testDefinitionId);
      form.set('itemNumber', String(s.itemNumber));
      form.set('dariGambarId', s.gambar.id);
      form.set('alasan', alasan.trim());
      form.set('sama', sama ? 'ya' : '');
      const res = await fetch('/api/hrd/psikotes/cfit/gambar', { method: 'POST', body: form });
      const isi = (await res.json().catch(() => ({}))) as { message?: string; peringatan?: string[] };
      if (!res.ok) throw new Error(isi.message ?? `Gagal menyimpan (HTTP ${res.status}).`);
      selesai(
        `Gambar soal ${s.itemNumber} diganti. Gambar lama tetap tersimpan di riwayat. ` +
          'Kandidat yang sedang mengerjakan bisa masih melihat versi lama sampai satu jam.',
      );
    } catch (e) {
      setGalat(e instanceof Error ? e.message : String(e));
    } finally {
      setSibuk(false);
    }
  }

  return (
    <Modal
      tutup={tutup}
      lebar
      judul={`Ganti gambar soal ${s.itemNumber}`}
      keterangan={`${bank === 'CONTOH' ? 'Soal contoh' : 'Bank soal asli'} · nomor di gambar ${s.nomorDiBagian ?? '—'} · pilihan ${s.huruf}`}
      keteranganKaki="Soal, kunci, dan norma tidak berubah. Dicatat siapa, kapan, dan alasannya."
      kaki={
        <>
          <Tombol onClick={tutup}>Batal</Tombol>
          <Tombol varian="utama" onClick={kirim} disabled={!siap}>
            {sibuk ? 'Menyimpan…' : 'Ganti gambar'}
          </Tombol>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <div className={KELAS_LABEL_JENDELA}>Sekarang</div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={srcGambar(bank, s)} alt="Gambar yang sekarang" className="mt-1 w-full rounded border border-jendela-garis-kartu" />
            {s.gambar && (
              <div className="mt-1 text-meta text-jendela-abu">
                {s.gambar.lebar.toLocaleString('id-ID')}×{s.gambar.tinggi.toLocaleString('id-ID')} px
              </div>
            )}
          </div>
          <div>
            <div className={KELAS_LABEL_JENDELA}>Pengganti</div>
            {pratinjau ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={pratinjau} alt="Gambar pengganti" className="mt-1 w-full rounded border border-jendela-garis-kartu" />
            ) : (
              <div className="mt-1 flex h-32 items-center justify-center rounded border border-dashed border-jendela-garis-isian text-meta text-jendela-abu">
                belum dipilih
              </div>
            )}
            {cek?.ukuran && (
              <div className="mt-1 text-meta text-jendela-abu">
                {cek.ukuran.lebar.toLocaleString('id-ID')}×{cek.ukuran.tinggi.toLocaleString('id-ID')} px
              </div>
            )}
          </div>
        </div>

        <label className="block">
          <span className={KELAS_LABEL_JENDELA}>Berkas pindaian (.jpg, lebar minimal {LEBAR_MIN_GANTI.toLocaleString('id-ID')} px, maksimal 4 MB)</span>
          <input
            type="file"
            accept="image/jpeg"
            onChange={(e) => pilih(e.target.files?.[0] ?? null)}
            className="mt-1 block text-isi"
          />
        </label>

        {cek && cek.tolak.length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-isi text-jendela-merah">
            {cek.tolak.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
        {cek && cek.peringatan.length > 0 && (
          <KotakPeringatan className="px-3 py-2 text-isi">{cek.peringatan.join(' ')}</KotakPeringatan>
        )}

        <label className="flex items-start gap-2 text-isi">
          <input type="checkbox" checked={sama} onChange={(e) => setSama(e.target.checked)} className="mt-1" />
          <span>
            Isi gambar pengganti adalah soal yang <strong>sama</strong>, yaitu soal {s.itemNumber} (nomor{' '}
            {s.nomorDiBagian ?? '—'} di gambar), dengan pilihan dan jawaban yang sama, hanya lebih tajam.
          </span>
        </label>

        <label className="block">
          <span className={KELAS_LABEL_JENDELA}>Alasan (wajib, minimal 10 huruf)</span>
          <textarea
            value={alasan}
            onChange={(e) => setAlasan(e.target.value)}
            rows={2}
            className={`${KELAS_AREA_JENDELA} mt-1`}
            placeholder="mis. Pindaian ulang 1.600 px dari lembar asli HRD"
          />
        </label>
        {galat && <p className="text-isi text-jendela-merah">{galat}</p>}
      </div>
    </Modal>
  );
}

