'use client';

import { IsianTanggal } from '@/app/_ui/IsianTanggal';
import { useEffect, useState } from 'react';
import { PESAN_GAGAL_MENYIMPAN, PESAN_KONEKSI_PUTUS } from '@/lib/galat-klien';
import { useRouter } from 'next/navigation';
import { ALASAN_MIN, bacaRentangHitungUlang, periksaAlasan } from '@/lib/norma';
import { bacaTinjauan } from '@/lib/tafsir';
import type { PerbandinganDraf } from '@/lib/hitung-ulang';
import { Kartu } from '../../../_ui/Kartu';
import { Tombol } from '../../../_ui/Tombol';
import Modal from '../../../_ui/Modal';
import { KELAS_ISIAN, KELAS_LABEL } from '../../../_ui/Isian';
import { ProfilHasil, bacaDeskripsiKepribadian } from '../../../_ui/ProfilHasil';
import { useHitungUlang } from './useHitungUlang';
import { fetchAtauGagal } from '@/lib/fetch-aman';

/**
 * Panel kanan halaman Norma & tafsir: pemeriksaan, alasan, penanda "ditinjau
 * psikolog", dan PILIHAN PENERAPAN (1 November 2026, K-P4) — dipakai panel
 * norma DAN panel tafsir, supaya kedua jenis perubahan diperlakukan sama:
 *
 *   (a) bawaan — hanya hasil yang dihitung SESUDAH versi baru berlaku. Hasil
 *       lama tetap menampilkan angka & kalimat versinya sendiri.
 *   (b) hitung ulang hasil yang selesai dikerjakan di RENTANG tanggal; salinan
 *       yang sudah dikirim ke user TETAP BEKU kecuali dipilih "perbarui juga"
 *       (aturan Revisi B, 21 Oktober 2026).
 *   (c) "Bandingkan dulu" — sebelum menyimpan: berapa hasil yang tampilannya
 *       berubah, dihitung sungguhan dengan draf ini (tanpa menyimpan), beserta
 *       contoh lama vs baru.
 *
 * Yang menjaga tetap server: alasan, pemeriksa isi, dan versi yang disalin
 * diperiksa ulang di route.
 */
export default function PenerapanPanel({
  kode,
  jenis,
  versiAktif,
  endpoint,
  draf,
  pemeriksaan,
  adaPerubahan,
  bolehUbah,
  tes,
  onTersimpan,
  catatanHitungUlang,
}: {
  kode: string;
  jenis: 'NORMA' | 'TAFSIR';
  versiAktif: number | null;
  endpoint: string;
  /** Badan SIMPAN/BANDINGKAN untuk draf ini (tanpa `aksi`), atau null kalau belum ada calon. */
  draf: Record<string, unknown> | null;
  pemeriksaan: { masalah: string[]; peringatan: string[]; ringkas: string; ok: string } | null;
  adaPerubahan: boolean;
  bolehUbah: boolean;
  /** Untuk menggambar contoh lama vs baru dengan kartu hasil yang sama dengan halaman hasil. */
  tes: { jenis: string; metodeScoring: string } | null;
  onTersimpan: () => void;
  catatanHitungUlang?: string;
}) {
  const router = useRouter();
  const [alasan, setAlasan] = useState('');
  const [ditinjau, setDitinjau] = useState(false);
  const [psikolog, setPsikolog] = useState('');
  const [tglTinjau, setTglTinjau] = useState('');
  const [hitungUlang, setHitungUlang] = useState(false);
  const [tglDari, setTglDari] = useState('');
  const [tglSampai, setTglSampai] = useState(() => new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10));
  const [perbaruiTerkirim, setPerbaruiTerkirim] = useState(false);
  const rentang = bacaRentangHitungUlang(tglDari, tglSampai);
  const tinjau = ditinjau ? bacaTinjauan(psikolog, tglTinjau) : ({ ok: true, nama: null, pada: null } as const);

  const [pratinjau, setPratinjau] = useState<{
    jumlah: number;
    asal: { versi: number | null; jumlah: number }[];
    rumusLain: number;
    terkirim: number;
    user: { nama: string; email: string; jumlah: number }[];
  } | null>(null);
  useEffect(() => {
    if (!hitungUlang || !rentang.ok || !bolehUbah) {
      setPratinjau(null);
      return;
    }
    let batal = false;
    void fetch('/api/hrd/psikotes/norma', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aksi: 'PRATINJAU_HITUNG_ULANG', kode, dari: tglDari, sampai: tglSampai, sebelumSimpan: true }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => !batal && setPratinjau(data))
      .catch(() => !batal && setPratinjau(null));
    return () => {
      batal = true;
    };
  }, [hitungUlang, tglDari, tglSampai, rentang.ok, kode, bolehUbah]);

  // ---------- (c) bandingkan sebelum menyimpan ----------
  const [banding, setBanding] = useState<PerbandinganDraf | null>(null);
  const [membandingkan, setMembandingkan] = useState(false);
  const [bukaBanding, setBukaBanding] = useState(false);
  // Hasil perbandingan basi begitu drafnya berubah.
  const kunciDraf = JSON.stringify(draf);
  useEffect(() => setBanding(null), [kunciDraf]);

  async function bandingkan() {
    if (!draf) return;
    setMembandingkan(true);
    setGalat(null);
    try {
      const res = await fetchAtauGagal(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aksi: 'BANDINGKAN',
          ...draf,
          ...(hitungUlang && rentang.ok ? { dari: tglDari, sampai: tglSampai } : {}),
        }),
      }, PESAN_KONEKSI_PUTUS);
      const data = (await res.json().catch(() => ({}))) as PerbandinganDraf & { message?: string; masalah?: string[] };
      if (!res.ok) {
        setGalat({ pesan: data.message ?? 'Perbandingan gagal.', daftar: data.masalah ?? [] });
        return;
      }
      setBanding(data);
      setBukaBanding(true);
    } finally {
      setMembandingkan(false);
    }
  }

  // ---------- simpan ----------
  const [sedang, setSedang] = useState(false);
  const [galat, setGalat] = useState<{ pesan: string; daftar: string[] } | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);
  const hitung = useHitungUlang(kode);
  const masalah = pemeriksaan?.masalah ?? [];
  const salahAlasan = periksaAlasan(alasan);
  const bisaSimpan =
    bolehUbah &&
    !sedang &&
    !hitung.berjalan &&
    draf !== null &&
    masalah.length === 0 &&
    adaPerubahan &&
    !salahAlasan &&
    tinjau.ok &&
    (!hitungUlang || rentang.ok);

  async function simpan() {
    if (!bisaSimpan || !draf) return;
    setSedang(true);
    setGalat(null);
    setKabar(null);
    try {
      const res = await fetchAtauGagal(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aksi: 'SIMPAN',
          ...draf,
          alasan,
          ...(jenis === 'NORMA' ? { hitungUlang } : {}),
          ...(ditinjau ? { ditinjauNama: psikolog, ditinjauPada: tglTinjau } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; masalah?: string[]; versi?: number };
      if (!res.ok) {
        setGalat({ pesan: data.message ?? PESAN_GAGAL_MENYIMPAN, daftar: data.masalah ?? [] });
        return;
      }
      setKabar(
        `${jenis === 'NORMA' ? 'Norma' : 'Tafsir'} versi ${data.versi} tersimpan dan berlaku untuk perhitungan berikutnya. ` +
          `Versi ${versiAktif ?? '—'} tetap tersimpan. Hasil lama tetap menampilkan versinya sendiri.`,
      );
      setAlasan('');
      setDitinjau(false);
      onTersimpan();
      if (!hitungUlang) {
        router.refresh();
        return;
      }
      // Jalannya dicatat DULU (siapa, kapan, versi asal → baru, rentang,
      // pilihan hasil terkirim), baru dijalankan bertahap.
      const mulai = await fetchAtauGagal('/api/hrd/psikotes/norma', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aksi: 'MULAI_HITUNG_ULANG', kode, dari: tglDari, sampai: tglSampai, perbaruiTerkirim }),
      });
      const m = (await mulai.json().catch(() => ({}))) as { message?: string; jalanId?: string };
      if (!mulai.ok || !m.jalanId) {
        setGalat({ pesan: m.message ?? 'Versi baru tersimpan, tetapi hitung ulangnya gagal dimulai.', daftar: [] });
        router.refresh();
        return;
      }
      await hitung.jalankan(m.jalanId);
    } finally {
      setSedang(false);
    }
  }

  if (!bolehUbah) {
    return (
      <Kartu className="p-4 text-isi text-tinta-redup lg:self-start">
        Hanya admin yang bisa mengubah norma, kalimat tafsir, dan aturan profil. Semua HRD boleh melihat setiap versinya.
      </Kartu>
    );
  }

  return (
    <Kartu className="space-y-4 p-4 lg:sticky lg:top-[72px] lg:self-start">
      <div>
        <p className={KELAS_LABEL}>Pemeriksaan</p>
        {!pemeriksaan ? (
          <p className="mt-1 text-isi text-tinta-redup">Pilih berkas untuk diperiksa.</p>
        ) : (
          <ul className="mt-1 space-y-1 text-isi">
            {masalah.slice(0, 30).map((m, i) => (
              <li key={i} className="text-rose-700">
                ✗ {m}
              </li>
            ))}
            {masalah.length > 30 && <li className="text-rose-700">dan {masalah.length - 30} masalah lagi.</li>}
            {pemeriksaan.peringatan.map((m, i) => (
              <li key={`p${i}`} className="text-amber-800">
                ⚠ {m}
              </li>
            ))}
            {masalah.length === 0 && <li className="text-brand-700">✓ {pemeriksaan.ok}</li>}
            <li className="text-tinta-redup">{pemeriksaan.ringkas}</li>
          </ul>
        )}
      </div>

      <label className="block">
        <span className={KELAS_LABEL}>Alasan perubahan *</span>
        <textarea
          value={alasan}
          onChange={(e) => setAlasan(e.target.value)}
          rows={3}
          placeholder="Misalnya: kalimat baru dari lembar psikolog 3 November 2026"
          className={`${KELAS_ISIAN} mt-1 w-full`}
        />
        <span className="text-meta text-tinta-redup">Wajib, minimal {ALASAN_MIN} huruf. Tersimpan bersama versinya.</span>
      </label>

      <div className="space-y-2">
        <label className="flex cursor-pointer items-start gap-2 text-isi">
          <input type="checkbox" checked={ditinjau} onChange={(e) => setDitinjau(e.target.checked)} className="mt-1" />
          <span>
            <span className="font-semibold">Sudah ditinjau psikolog</span>
            <span className="block text-meta text-tinta-redup">Opsional — keterangan pada versi ini, tidak mengunci apa pun.</span>
          </span>
        </label>
        {ditinjau && (
          <div className="grid grid-cols-2 gap-2">
            <input
              value={psikolog}
              onChange={(e) => setPsikolog(e.target.value)}
              placeholder="Nama psikolog"
              aria-label="Nama psikolog"
              className={KELAS_ISIAN}
            />
            <IsianTanggal
              value={tglTinjau}
              onChange={(v) => setTglTinjau(v)}
              aria-label="Tanggal tinjauan"
              className={KELAS_ISIAN}
            />
            {!tinjau.ok && <p className="col-span-2 text-meta text-rose-700">{tinjau.alasan}</p>}
          </div>
        )}
      </div>

      <fieldset>
        <legend className={KELAS_LABEL}>Penerapan pada hasil yang sudah dihitung</legend>
        <div className="mt-1 space-y-1.5">
          {[
            {
              nilai: false,
              judul: 'Hanya hasil yang dihitung sesudah versi ini berlaku',
              ket:
                'Hasil lama tetap menampilkan angka dan kalimat versi saat dihitung. Halaman hasil HRD bisa ' +
                'membandingkannya dengan versi terbaru.',
            },
            {
              nilai: true,
              judul: 'Perbarui juga hasil yang sudah dihitung, dalam rentang waktu',
              ket:
                'Hanya hasil yang selesai dikerjakan di rentang tanggal yang dipilih, bertahap dan bisa ' +
                'dilanjutkan. Angka sebelumnya tetap dicatat.' +
                (catatanHitungUlang ? ` ${catatanHitungUlang}` : ''),
            },
          ].map((o) => (
            <label
              key={String(o.nilai)}
              className={`flex cursor-pointer gap-2.5 rounded-[10px] border px-3 py-2 text-isi ${
                hitungUlang === o.nilai ? 'border-brand-600 bg-brand-50' : 'border-zinc-200'
              }`}
            >
              <input
                type="radio"
                name={`penerapan-${jenis}`}
                checked={hitungUlang === o.nilai}
                onChange={() => setHitungUlang(o.nilai)}
                className="mt-1"
              />
              <span>
                <span className="font-semibold">{o.judul}</span>
                <span className="block text-meta text-tinta-redup">{o.ket}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {hitungUlang && (
        <div className="space-y-2 rounded-[10px] border border-zinc-200 p-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className={KELAS_LABEL}>Selesai dikerjakan dari</span>
              <IsianTanggal value={tglDari} onChange={(v) => setTglDari(v)} className={`${KELAS_ISIAN} mt-1 w-full`} />
            </label>
            <label className="block">
              <span className={KELAS_LABEL}>sampai</span>
              <IsianTanggal value={tglSampai} onChange={(v) => setTglSampai(v)} className={`${KELAS_ISIAN} mt-1 w-full`} />
            </label>
          </div>
          {!rentang.ok && <p className="text-meta text-rose-700">{rentang.alasan}</p>}

          <fieldset className="space-y-1">
            <legend className={KELAS_LABEL}>Hasil yang sudah dikirim ke user</legend>
            {[
              {
                nilai: false,
                judul: 'Tetap beku, jangan ubah yang sudah dikirim',
                ket: 'Halaman user tetap menampilkan versi saat dikirim. HRD melihat keduanya berdampingan.',
              },
              {
                nilai: true,
                judul: 'Perbarui juga yang sudah dikirim ke user',
                ket: 'Halaman user ikut menampilkan angka dan kalimat baru, tanpa surat pemberitahuan.',
              },
            ].map((o) => (
              <label key={String(o.nilai)} className="flex cursor-pointer gap-2 text-isi">
                <input
                  type="radio"
                  name={`terkirim-${jenis}`}
                  checked={perbaruiTerkirim === o.nilai}
                  onChange={() => setPerbaruiTerkirim(o.nilai)}
                  className="mt-1"
                />
                <span>
                  <span className="font-semibold">{o.judul}</span>
                  <span className="block text-meta text-tinta-redup">{o.ket}</span>
                </span>
              </label>
            ))}
          </fieldset>

          {rentang.ok && (
            <div className="rounded-lg bg-zinc-50 p-2.5 text-meta text-tinta">
              {pratinjau ? (
                <>
                  <p>
                    <strong className="tabular-nums">{pratinjau.jumlah}</strong> hasil akan dihitung ulang
                    {pratinjau.asal.length > 0 &&
                      ` (norma asal: ${pratinjau.asal
                        .map((a) => `${a.versi === null ? 'tanpa norma' : `v${a.versi}`}: ${a.jumlah}`)
                        .join(', ')})`}
                    .{pratinjau.rumusLain > 0 && ` ${pratinjau.rumusLain} hasil berumus lain dilewati.`}
                  </p>
                  <p className="mt-1">
                    <strong className="tabular-nums">{pratinjau.terkirim}</strong> di antaranya sudah dikirim ke user
                    {pratinjau.user.length > 0 ? `: ${pratinjau.user.map((u) => `${u.nama} (${u.jumlah})`).join(', ')}` : ''}
                    {pratinjau.terkirim > 0 &&
                      (perbaruiTerkirim ? '. Halaman mereka ikut berubah.' : '. Halaman mereka tidak berubah.')}
                  </p>
                </>
              ) : (
                'Menghitung…'
              )}
            </div>
          )}
        </div>
      )}

      <div className="space-y-2">
        <Tombol
          className="w-full"
          ukuran="sedang"
          disabled={!draf || masalah.length > 0 || !adaPerubahan || membandingkan || (hitungUlang && !rentang.ok)}
          onClick={bandingkan}
        >
          {membandingkan ? 'Menghitung…' : 'Bandingkan dulu: lama vs baru'}
        </Tombol>
        {banding && !bukaBanding && (
          <button type="button" className="text-meta text-brand-700 underline" onClick={() => setBukaBanding(true)}>
            Lihat lagi perbandingan terakhir ({banding.berubah} hasil berubah)
          </button>
        )}
        <Tombol varian="utama" ukuran="sedang" className="w-full" disabled={!bisaSimpan} onClick={simpan}>
          {sedang ? 'Menyimpan…' : 'Simpan sebagai versi baru'}
        </Tombol>
        {salahAlasan && adaPerubahan && masalah.length === 0 && (
          <p className="text-meta text-tinta-redup">{salahAlasan}</p>
        )}
      </div>

      {galat && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-isi text-rose-800">
          {galat.pesan}
          {galat.daftar.length > 0 && (
            <ul className="mt-1 list-disc pl-5">
              {galat.daftar.slice(0, 30).map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {hitung.galat && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-isi text-rose-800">{hitung.galat}</div>}
      {kabar && <div className="text-isi text-brand-800">{kabar}</div>}
      {hitung.kemajuan && (
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-isi">
          {hitung.berjalan
            ? `Menghitung ulang… ${hitung.kemajuan.diproses} hasil selesai.`
            : hitung.kemajuan.selesai
              ? `Hitung ulang selesai: ${hitung.kemajuan.diproses} hasil.`
              : `Hitung ulang dihentikan setelah ${hitung.kemajuan.diproses} hasil. Sisanya bisa dilanjutkan.`}
          {hitung.kemajuan.gagal.length > 0 && <p className="mt-1 text-rose-700">Gagal dihitung: {hitung.kemajuan.gagal.join(', ')}.</p>}
          {hitung.berjalan && (
            <Tombol className="mt-2" onClick={hitung.hentikan}>
              Hentikan
            </Tombol>
          )}
        </div>
      )}

      {bukaBanding && banding && (
        <Modal
          tutup={() => setBukaBanding(false)}
          lebar="hasil"
          tinggiTetap
          judul="Lama vs baru, sebelum menyimpan"
          keterangan={
            hitungUlang && rentang.ok
              ? `Hasil yang selesai dikerjakan ${tglDari} s.d. ${tglSampai}`
              : 'Seluruh hasil berumus berlaku (bukan simulasi)'
          }
        >
          <div className="space-y-4">
            <p className="text-isi text-jendela-teks">
              Dari <strong className="tabular-nums">{banding.diRentang}</strong> hasil,{' '}
              {banding.dihitung < banding.diRentang ? `${banding.dihitung} yang terbaru dihitung ulang di layar. ` : 'Semuanya dihitung ulang di layar. '}
              <strong className="tabular-nums">{banding.berubah}</strong> akan tampil berbeda kalau dihitung dengan versi baru
              {banding.berubahTerkirim > 0 && `, ${banding.berubahTerkirim} di antaranya sudah dikirim ke user`}.
              {banding.gagal > 0 && ` ${banding.gagal} gagal dihitung.`} Tidak ada yang disimpan.
            </p>
            {banding.contoh.length === 0 ? (
              <p className="text-isi text-jendela-abu">Tidak ada hasil yang tampilannya berubah.</p>
            ) : (
              banding.contoh.map((c) => (
                <div key={c.resultId} className="rounded-xl border border-jendela-garis-kartu p-3">
                  <p className="mb-2 text-isi font-semibold text-jendela-teks">
                    {c.nama}
                    {c.selesai && (
                      <span className="ml-2 text-meta font-normal text-jendela-abu">
                        selesai {new Date(c.selesai).toLocaleDateString('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' })}
                      </span>
                    )}
                  </p>
                  {/* Uji akhir 21 Nov 2026 (T04): kartu hasil (PAPI dua kolom kelompok) butuh lebar penuh —
                      berdampingan baru di layar ≥1536 px; di bawahnya lama di atas, baru di bawah. */}
                  <div className="grid gap-4 2xl:grid-cols-2">
                    {(['lama', 'baru'] as const).map((k) => (
                      <div key={k} className="min-w-0">
                        <p className="mb-1 text-meta font-medium text-tinta-redup">
                          {k === 'lama' ? 'Sekarang (tersimpan)' : 'Dengan versi baru'}
                        </p>
                        {tes && (
                          <ProfilHasil tes={{ ...tes, summary: c[k].summary, tafsir: c[k].tafsir }} />
                        )}
                        {bacaDeskripsiKepribadian(c[k].summary) && (
                          <p className="mt-2 rounded-lg bg-jendela-latar p-3 text-isi text-jendela-teks">{bacaDeskripsiKepribadian(c[k].summary)}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </Modal>
      )}
    </Kartu>
  );
}
