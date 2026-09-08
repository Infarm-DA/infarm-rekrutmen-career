'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

type TestPilihan = {
  kode: string;
  nama: string;
  jumlahSoal: number;
  /**
   * Berapa soal yang benar-benar muncul di simulasi.
   *
   * Berbeda dari `jumlahSoal` pada DISC, PAPI, dan Belbin — ketiganya dipotong
   * lima soal. Disebutkan di layar SEBELUM tombolnya ditekan: yang mengira
   * simulasinya menampilkan seluruh soal akan mengira tesnya rusak begitu layar
   * selesai muncul setelah soal kelima.
   */
  soalDitampilkan: number;
  /** Bank soal CONTOH — namanya sama dengan tes aslinya, jadi harus disebut. */
  contoh: boolean;
};

type Simulasi = {
  id: string;
  status: string;
  expiresAt: string;
  createdAt: string;
  nama: string | null;
  tes: { kode: string; nama: string; status: string }[];
};

/**
 * Memilih test, lalu membuka simulasinya.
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
  const [dipilih, setDipilih] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function toggle(kode: string) {
    setDipilih((p) => (p.includes(kode) ? p.filter((k) => k !== kode) : [...p, kode]));
  }

  async function mulai() {
    setBusy('mulai');
    setError(null);

    const res = await fetch('/api/hrd/simulasi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'MULAI', testCodes: dipilih }),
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
    router.refresh();
  }

  const tanggal = (iso: string) =>
    new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Jakarta',
    }).format(new Date(iso));

  return (
    <div className="mt-6 space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900">Pilih test yang ingin dicoba</h2>
        <p className="mt-1 text-xs text-slate-500">
          Boleh lebih dari satu — urutannya bebas dikerjakan, sama seperti kandidat. Yang
          ditampilkan hanya test yang sedang aktif.
        </p>

        {tests.length === 0 ? (
          <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            Belum ada test yang aktif. Nyalakan dulu di halaman <strong>Test &amp; norma</strong>.
          </p>
        ) : (
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {tests.map((t) => (
              <label
                key={t.kode}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                  dipilih.includes(t.kode)
                    ? 'border-brand-500 bg-brand-50'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={dipilih.includes(t.kode)}
                  onChange={() => toggle(t.kode)}
                  className="mt-0.5 h-4 w-4 accent-brand-600"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-slate-800">{t.nama}</span>
                  <span className="block text-xs text-slate-500">
                    {t.jumlahSoal === 0
                      ? 'bank soalnya masih kosong'
                      : t.contoh
                        ? `${t.jumlahSoal} soal contoh — bukan soal aslinya`
                        : t.soalDitampilkan < t.jumlahSoal
                          ? `${t.soalDitampilkan} soal — di tes sungguhan ${t.jumlahSoal}`
                          : `${t.jumlahSoal} soal`}
                  </span>
                </span>
              </label>
            ))}
          </div>
        )}

        {error && (
          <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            onClick={mulai}
            disabled={busy === 'mulai' || dipilih.length === 0}
            className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
          >
            {busy === 'mulai' ? 'Menyiapkan…' : 'Mulai simulasi'}
          </button>
          <p className="text-xs text-slate-500">Terbuka di tab baru.</p>
        </div>

        {/**
         * Dikatakan SEBELUM tombolnya ditekan, bukan sesudah.
         *
         * Yang mengira ini layar tiruan akan menutup tabnya di tengah tes lalu
         * kembali dengan waktu yang sudah berjalan — dan bingung kenapa.
         */}
        <p className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
          Ini <strong className="text-slate-800">layar yang sungguhan</strong>, bukan tiruan.
          Waktunya berjalan sejak tombol Mulai ditekan dan dicatat server, jadi menutup tab tidak
          menghentikannya. Isi dulu formulir data dirinya seperti kandidat — boleh diisi apa saja.
        </p>

        {/**
         * Kedua penyimpangannya disebutkan APA ADANYA.
         *
         * Simulasi ini dipakai menerangkan tes kepada kandidat — dan yang
         * mengira soalnya sama persis akan menjanjikan "lima soal saja" kepada
         * orang yang sebenarnya akan menemukan sembilan puluh.
         */}
        <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
          Yang <strong className="text-slate-800">berbeda</strong> dari yang dikerjakan kandidat:
          soalnya dipotong (DISC, PAPI, dan Belbin{' '}
          <strong className="text-slate-800">5 soal</strong>; Kraepelin{' '}
          <strong className="text-slate-800">20 soal</strong>), CFIT memakai{' '}
          <strong className="text-slate-800">soal contoh</strong> — bukan soal aslinya, supaya bank
          soalnya tidak ikut terekam saat Anda membuat video instruksi —{' '}
          <strong className="text-slate-800">waktunya tidak berjalan</strong>, dan aba-aba
          &ldquo;pindah&rdquo; di Kraepelin dimatikan supaya tidak masuk rekaman. Karena itu pula{' '}
          <strong className="text-slate-800">hasilnya tidak dihitung</strong>: angka dari 5 soal
          bukan profil siapa pun. Bentuk soal, cara menjawab, dan urutan bagiannya sama persis.
        </p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900">Simulasi Anda</h2>
        <p className="mt-1 text-xs text-slate-500">
          Tidak dihitung sebagai pelamar, dan tidak muncul di halaman Kandidat. Hapus kalau sudah
          tidak dipakai.
        </p>

        {simulasi.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">Belum ada.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {simulasi.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800">
                    {s.tes.map((t) => t.nama).join(', ')}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Dibuat {tanggal(s.createdAt)} · berlaku sampai {tanggal(s.expiresAt)}
                    {s.nama ? ` · diisi sebagai “${s.nama}”` : ''}
                  </p>
                </div>
                <button
                  onClick={() => hapus(s.id)}
                  disabled={busy === s.id}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  {busy === s.id ? 'Menghapus…' : 'Hapus'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
