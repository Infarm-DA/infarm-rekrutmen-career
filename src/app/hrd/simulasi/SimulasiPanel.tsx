'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { kelasTombol } from '../_ui/Tombol';
import Penegasan from '../_ui/Penegasan';

type Mode = 'SAMA_PERSIS' | 'REKAM_VIDEO';

type TestPilihan = {
  kode: string;
  nama: string;
  jumlahSoal: number;
  /**
   * Berapa soal yang muncul di mode REKAM VIDEO.
   *
   * Berbeda dari `jumlahSoal` pada DISC, PAPI, Belbin, dan Kraepelin — keempatnya
   * dipotong di sana. Disebutkan di layar SEBELUM tombolnya ditekan: yang mengira
   * simulasinya menampilkan seluruh soal akan mengira tesnya rusak begitu layar
   * selesai muncul setelah soal kelima.
   */
  soalDitampilkan: number;
  /** Bank soal CONTOH — namanya sama dengan tes aslinya, jadi harus disebut. */
  contoh: boolean;
  /** Ditawarkan di mode ini? Aturannya `periksaKodeSimulasi()`. */
  diSamaPersis: boolean;
  diRekamVideo: boolean;
};

type Simulasi = {
  id: string;
  mode: Mode;
  status: string;
  expiresAt: string;
  createdAt: string;
  nama: string | null;
  tes: { kode: string; nama: string; status: string }[];
};

/**
 * Memilih cara mencoba, lalu test-nya, lalu membuka simulasinya.
 *
 * Urutan pilihannya disengaja: MODE lebih dulu, karena mode itulah yang
 * menentukan test mana yang ditawarkan (CFIT asli atau contohnya). Kalau test
 * dipilih lebih dulu, mengganti mode sesudahnya diam-diam membuang sebagian
 * centangan.
 *
 * Yang dibuka tab BARU, bukan halaman ini digantikan. Simulasi dijalankan
 * sambil menyiapkan hal lain — dan HRD yang kehilangan halaman ini di tengah
 * jalan harus menelusuri menunya lagi untuk kembali.
 */
export default function SimulasiPanel({
  tests,
  simulasi,
}: {
  tests: TestPilihan[];
  simulasi: Simulasi[];
}) {
  const router = useRouter();
  // Bawaannya SAMA PERSIS (keputusan HRD, 14 September 2026): gunanya halaman
  // ini meninjau apa yang benar-benar dilihat kandidat.
  const [mode, setMode] = useState<Mode>('SAMA_PERSIS');
  const [isiFormulir, setIsiFormulir] = useState(true);
  const [dipilih, setDipilih] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Penegasan hapus simulasi (27 Oktober 2026) — jawabannya ikut hilang, termasuk rekaman yang belum selesai. */
  const [tanyaHapus, setTanyaHapus] = useState<Simulasi | null>(null);

  const tersedia = tests.filter((t) => (mode === 'SAMA_PERSIS' ? t.diSamaPersis : t.diRekamVideo));

  function gantiMode(baru: Mode) {
    setMode(baru);
    setError(null);
    /**
     * Centangan yang tidak ada di mode baru DIBUANG, bukan dibawa.
     *
     * Kalau terbawa, tombol Mulai mengirim CFIT asli ke mode rekam video — dan
     * server menolaknya dengan pesan yang menunjuk pilihan yang sudah tidak
     * terlihat di layar.
     */
    setDipilih((p) =>
      p.filter((k) => tests.some((t) => t.kode === k && (baru === 'SAMA_PERSIS' ? t.diSamaPersis : t.diRekamVideo))),
    );
  }

  function toggle(kode: string) {
    setDipilih((p) => (p.includes(kode) ? p.filter((k) => k !== kode) : [...p, kode]));
  }

  async function mulai() {
    setBusy('mulai');
    setError(null);

    const res = await fetch('/api/hrd/simulasi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'MULAI', testCodes: dipilih, mode, isiFormulir }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);

    if (!res.ok) {
      setError(json.message ?? 'Gagal memulai simulasi.');
      return;
    }
    setDipilih([]);

    /**
     * Dibuka lewat JALURNYA saja, bukan alamat lengkap dari server.
     *
     * Alamat lengkapnya disusun dari `APP_BASE_URL`, dan itu belum tentu sama
     * dengan alamat yang sedang dibuka HRD — saat pengembangan, port-nya sering
     * berbeda. Yang terjadi kalau dipakai apa adanya: tab baru terbuka ke
     * alamat yang tidak melayani apa-apa, dan yang terlihat cuma tombol yang
     * seolah rusak. Jalurnya sendiri sama di mana pun aplikasinya berjalan.
     */
    let jalur = String(json.link);
    try {
      jalur = new URL(jalur).pathname;
    } catch {
      // Bukan alamat yang bisa dibaca — pakai apa adanya, biar terlihat.
    }
    window.open(jalur, '_blank', 'noopener');
    router.refresh();
  }

  async function hapus(id: string) {
    setBusy(id);
    setError(null);

    const res = await fetch('/api/hrd/simulasi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'HAPUS', sessionId: id }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);

    if (!res.ok) {
      setError(json.message ?? 'Gagal menghapus simulasi.');
      return;
    }
    setTanyaHapus(null);
    router.refresh();
  }

  const tanggal = (iso: string) =>
    new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Jakarta',
    }).format(new Date(iso));

  const keteranganSoal = (t: TestPilihan) => {
    if (t.jumlahSoal === 0) return 'bank soalnya masih kosong';
    if (mode === 'SAMA_PERSIS') return `${t.jumlahSoal} soal — sama dengan kandidat`;
    if (t.contoh) return `${t.jumlahSoal} soal contoh — bukan soal aslinya`;
    if (t.soalDitampilkan < t.jumlahSoal) {
      return `${t.soalDitampilkan} soal — di tes sungguhan ${t.jumlahSoal}`;
    }
    return `${t.jumlahSoal} soal`;
  };

  return (
    // Dua kolom di layar lebar (area kerja 1600px): menyusun simulasi di kiri,
    // daftar simulasi yang sudah dibuat di kanan. Di layar sempit tetap bertumpuk.
    <div className="mt-6 grid gap-6 xl:grid-cols-2 xl:items-start">
      <section className="rounded-xl border border-zinc-100 bg-white p-5 shadow-kartu">
        <h2 className="m-0 text-dasar font-bold text-tinta">1. Cara mencoba</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Pilihan
            aktif={mode === 'SAMA_PERSIS'}
            onPilih={() => gantiMode('SAMA_PERSIS')}
            judul="Sama persis dengan kandidat"
            lencana="bawaan"
            isi="Untuk meninjau. Seluruh soal, soal CFIT yang asli, waktu berjalan, aba-aba “pindah” menyala, tanpa tombol tambahan."
          />
          <Pilihan
            aktif={mode === 'REKAM_VIDEO'}
            onPilih={() => gantiMode('REKAM_VIDEO')}
            judul="Rekam video instruksi"
            isi="Soal dipotong, CFIT memakai soal contoh, waktu tidak berjalan, aba-aba dimatikan supaya tidak masuk rekaman."
          />
        </div>

        <h2 className="m-0 mt-6 text-dasar font-bold text-tinta">2. Formulir data diri</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Pilihan
            aktif={isiFormulir}
            onPilih={() => setIsiFormulir(true)}
            judul="Isi formulir dulu"
            isi="Mulai dari formulir data diri, persis seperti kandidat. Boleh diisi data apa saja."
          />
          <Pilihan
            aktif={!isiFormulir}
            onPilih={() => setIsiFormulir(false)}
            judul="Lewati formulir"
            isi="Langsung ke daftar tes. Formulirnya sama untuk semua tes, jadi cukup ditinjau sekali."
          />
        </div>

        <h2 className="m-0 mt-6 text-dasar font-bold text-tinta">3. Test yang ingin dicoba</h2>
        <p className="mt-1 text-meta text-tinta-redup">
          Boleh lebih dari satu — urutannya bebas dikerjakan, sama seperti kandidat. Yang
          ditampilkan hanya test yang sedang aktif.
        </p>

        {tersedia.length === 0 ? (
          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
            Belum ada test yang aktif. Nyalakan dulu di halaman <strong>Test &amp; norma</strong>.
          </p>
        ) : (
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {tersedia.map((t) => (
              <label
                key={t.kode}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                  dipilih.includes(t.kode)
                    ? 'border-brand-600 bg-brand-25'
                    : 'border-zinc-200 bg-white hover:border-zinc-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={dipilih.includes(t.kode)}
                  onChange={() => toggle(t.kode)}
                  className="mt-0.5 h-4 w-4 accent-brand-600"
                />
                <span className="min-w-0">
                  <span className="block text-isi font-medium text-tinta">{t.nama}</span>
                  <span className="block text-meta text-tinta-redup">{keteranganSoal(t)}</span>
                </span>
              </label>
            ))}
          </div>
        )}

        {error && (
          <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">
            {error}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            onClick={mulai}
            disabled={busy === 'mulai' || dipilih.length === 0}
            className={kelasTombol('utama', 'sedang')}
          >
            {busy === 'mulai' ? 'Menyiapkan…' : 'Mulai simulasi'}
          </button>
          <p className="text-meta text-tinta-redup">Terbuka di tab baru.</p>
        </div>

        {/**
         * Dikatakan SEBELUM tombolnya ditekan, dan mengikuti modenya.
         *
         * Pada mode sama persis, yang mengira ini layar tiruan akan menutup tabnya
         * di tengah tes lalu kembali dengan waktu yang sudah berjalan — dan
         * bingung kenapa. Pada mode rekam video, yang mengira soalnya sama persis
         * akan menjanjikan "lima soal saja" kepada kandidat yang sebenarnya akan
         * menemukan sembilan puluh.
         */}
        {mode === 'SAMA_PERSIS' ? (
          <p className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-meta text-zinc-600">
            Ini <strong className="text-tinta">layar yang sungguhan</strong>, tanpa satu pun
            perbedaan dari yang dilihat kandidat. Waktunya berjalan sejak tombol Mulai ditekan dan
            dicatat server, jadi <strong className="text-tinta">menutup tab tidak
            menghentikannya</strong>, dan tes yang waktunya habis tertutup — sama seperti kandidat.
            Satu-satunya yang berbeda tidak terlihat di layar:{' '}
            <strong className="text-tinta">hasilnya tidak dihitung</strong> dan tidak tercatat
            sebagai pelamar.
          </p>
        ) : (
          <p className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-meta text-zinc-600">
            Yang <strong className="text-tinta">berbeda</strong> dari yang dikerjakan kandidat:
            soalnya dipotong (DISC, PAPI, dan Belbin{' '}
            <strong className="text-tinta">5 soal</strong>; Kraepelin{' '}
            <strong className="text-tinta">20 soal</strong>), CFIT memakai{' '}
            <strong className="text-tinta">soal contoh</strong> — bukan soal aslinya, supaya bank
            soalnya tidak ikut terekam —{' '}
            <strong className="text-tinta">waktunya tidak berjalan</strong>, aba-aba
            &ldquo;pindah&rdquo; di Kraepelin dimatikan, dan ada tombol{' '}
            <strong className="text-tinta">Selesai latihan</strong> serta{' '}
            <strong className="text-tinta">Lanjut ke bagian</strong> yang tidak dimiliki
            kandidat. Hasilnya tidak dihitung. Bentuk soal, cara menjawab, dan urutan bagiannya sama
            persis.
          </p>
        )}
      </section>

      <section className="rounded-xl border border-zinc-100 bg-white p-5 shadow-kartu">
        <h2 className="m-0 text-dasar font-bold text-tinta">Simulasi Anda</h2>
        <p className="mt-1 text-meta text-tinta-redup">
          Tidak dihitung sebagai pelamar, dan tidak muncul di halaman Kandidat. Simulasi beserta
          jawabannya terhapus otomatis 24 jam setelah terakhir dipakai; hapus lebih awal kalau
          sudah tidak dipakai.
        </p>

        {simulasi.length === 0 ? (
          <p className="mt-4 text-isi text-tinta-redup">Belum ada.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {simulasi.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 p-3"
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-isi font-medium text-tinta">
                    <span>{s.tes.map((t) => t.nama).join(', ')}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-label font-semibold ${
                        s.mode === 'SAMA_PERSIS'
                          ? 'bg-brand-100 text-brand-800'
                          : 'bg-zinc-100 text-zinc-600'
                      }`}
                    >
                      {s.mode === 'SAMA_PERSIS' ? 'sama persis' : 'rekam video'}
                    </span>
                  </p>
                  <p className="mt-0.5 text-meta text-tinta-redup">
                    Dibuat {tanggal(s.createdAt)} · berlaku sampai {tanggal(s.expiresAt)}
                    {s.nama ? ` · diisi sebagai “${s.nama}”` : ''}
                  </p>
                </div>
                <button
                  onClick={() => setTanyaHapus(s)}
                  disabled={busy === s.id}
                  className={kelasTombol('sekunder')}
                >
                  {busy === s.id ? 'Menghapus…' : 'Hapus'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {tanyaHapus && (
        <Penegasan
          judul="Hapus simulasi ini?"
          keterangan={tanyaHapus.tes.map((t) => t.nama).join(', ')}
          labelLanjut="Ya, hapus"
          varian="bahaya"
          sedang={busy === tanyaHapus.id}
          galat={error}
          onBatal={() => setTanyaHapus(null)}
          onLanjut={() => hapus(tanyaHapus.id)}
        >
          <p className="m-0">
            Simulasi ini beserta seluruh jawabannya dihapus dan tautannya berhenti bekerja. Tidak bisa
            dibatalkan.
          </p>
          {tanyaHapus.mode === 'REKAM_VIDEO' && (
            <p className="m-0 rounded-[10px] border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-900">
              Ini simulasi <strong>rekam video</strong>. Kalau perekaman belum selesai, tab yang sedang
              dipakai merekam akan berhenti bekerja.
            </p>
          )}
        </Penegasan>
      )}
    </div>
  );
}

/** Satu kartu pilihan tunggal. Tombol, bukan radio tersembunyi — seluruh kartunya bisa ditekan. */
function Pilihan({
  aktif,
  onPilih,
  judul,
  isi,
  lencana,
}: {
  aktif: boolean;
  onPilih: () => void;
  judul: string;
  isi: string;
  lencana?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={aktif}
      onClick={onPilih}
      className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
        aktif ? 'border-brand-600 bg-brand-25' : 'border-zinc-200 bg-white hover:border-zinc-300'
      }`}
    >
      <span
        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
          aktif ? 'border-brand-600' : 'border-zinc-300'
        }`}
      >
        {aktif && <span className="h-2 w-2 rounded-full bg-brand-600" />}
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-2 text-isi font-medium text-tinta">
          {judul}
          {lencana && (
            <span className="rounded-full bg-brand-100 px-1.5 py-0.5 text-label font-semibold text-brand-800">
              {lencana}
            </span>
          )}
        </span>
        <span className="mt-0.5 block text-meta text-tinta-redup">{isi}</span>
      </span>
    </button>
  );
}
