'use client';

import { IsianTanggal } from '@/app/_ui/IsianTanggal';
import { useEffect, useState } from 'react';
import { PESAN_KONEKSI_PUTUS } from '@/lib/galat-klien';
import { JendelaKerja } from './JendelaKerja';
import { Bagian, Info, Lipat, SebabMati, YangAkanTerjadi, tombolJendela, KELAS_ISIAN_JENDELA, KELAS_AREA_JENDELA, KELAS_ISI_BERBAGIAN } from './PolaJendela';
import PilihJam from './PilihJam';
import { kelasTombol } from './Tombol';
import { BATAS_ALASAN_PERPANJANG, JAM_TENGGAT_BAWAAN, periksaTenggatBaru } from '@/lib/sesi-buka';

/**
 * "Perpanjang link" (keputusan HRD 30 Oktober 2026, 9h butir 1) — menggantikan
 * "Buka kembali" di Progress rekrutmen, untuk sesi tes (tab Psikotes) dan tautan
 * `/s/` (prescreening mode aplikasi di Lolos CV, tes teknis).
 *
 * Tenggat = tanggal + jam WIB (bawaan 23.59), tidak boleh lampau, paling lama 90
 * hari — `periksaTenggatBaru()`, pemeriksa yang sama dengan server. Alasan
 * opsional. Link TIDAK berganti: sesudah disimpan, link yang sama ditampilkan
 * dengan tombol Salin, dan server mencatat siapa yang memperpanjang dan
 * melihatnya. Tidak ada pesan yang dikirim.
 */
export type SasaranPerpanjang =
  | { jenis: 'SESI'; sessionId: string }
  | { jenis: 'TAUTAN'; tautanId: string; sebutan: string };

type KeadaanSesi = {
  expiresAt: string;
  kedaluwarsa: boolean;
} & ({ bisa: true; akanTerbuka: string[]; tetapTertutup: string[] } | { bisa: false; pesan: string });

export default function JendelaPerpanjang({
  sasaran,
  nama,
  tenggatLama,
  tutup,
  selesai,
}: {
  sasaran: SasaranPerpanjang;
  nama: string;
  /** Tenggat sekarang (ISO). Untuk sesi dibaca ulang dari server saat jendela dibuka. */
  tenggatLama: string | null;
  tutup: () => void;
  /** Dipanggil saat jendela ditutup SESUDAH berhasil — pemanggil menyegarkan daftar. */
  selesai: (kabar: string) => void;
}) {
  const [tanggal, setTanggal] = useState(tanggalWibPlus(7));
  const [jam, setJam] = useState(JAM_TENGGAT_BAWAAN);
  const [alasan, setAlasan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sesi, setSesi] = useState<KeadaanSesi | null>(null);
  const [hasil, setHasil] = useState<{ link: string; expiresAt: string } | null>(null);
  const [tersalin, setTersalin] = useState(false);

  useEffect(() => {
    if (sasaran.jenis !== 'SESI') return;
    let batal = false;
    void fetch(`/api/hrd/sessions/${sasaran.sessionId}`)
      .then(async (r) => {
        const json = await r.json().catch(() => ({}));
        if (batal) return;
        if (!r.ok) setError(json.message ?? 'Gagal membaca sesinya.');
        else setSesi(json as KeadaanSesi);
      })
      .catch(() => !batal && setError('Gagal membaca sesinya.'));
    return () => {
      batal = true;
    };
  }, [sasaran]);

  const tenggatSekarang = sasaran.jenis === 'SESI' ? (sesi?.expiresAt ?? null) : tenggatLama;
  const cekTenggat = periksaTenggatBaru(tanggal, jam, new Date());
  const ditolakSesi = sasaran.jenis === 'SESI' && sesi !== null && !sesi.bisa ? sesi.pesan : null;
  const siap = sasaran.jenis === 'TAUTAN' || (sesi !== null && sesi.bisa);
  const terlaluPanjang = alasan.trim().length > BATAS_ALASAN_PERPANJANG;

  async function simpan() {
    setSibuk(true);
    setError(null);
    const url =
      sasaran.jenis === 'SESI' ? `/api/hrd/sessions/${sasaran.sessionId}` : `/api/hrd/screening/tautan/${sasaran.tautanId}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'PERPANJANG', tanggal, jam, alasan: alasan.trim() || undefined }),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    setSibuk(false);
    if (!res || !res.ok) {
      setError(json.message ?? (res ? 'Gagal memperpanjang link.' : PESAN_KONEKSI_PUTUS));
      return;
    }
    setHasil({ link: String(json.link), expiresAt: String(json.expiresAt) });
  }

  async function salin() {
    if (!hasil) return;
    try {
      await navigator.clipboard.writeText(hasil.link);
      setTersalin(true);
    } catch {
      setError('Gagal menyalin otomatis. Pilih linknya lalu salin manual.');
    }
  }

  const sebutan = sasaran.jenis === 'SESI' ? 'link tes' : sasaran.sebutan;
  const tutupJendela = () => {
    if (sibuk) return;
    if (hasil) selesai(`Link ${nama} diperpanjang sampai ${waktuWib(hasil.expiresAt)}. Tidak ada pesan yang dikirim.`);
    else tutup();
  };

  /** Sebab tombol mati (pola 6) — satu kalimat di kiri kaki. */
  const sebabMati = hasil
    ? null
    : ditolakSesi
      ? 'Link ini tidak bisa diperpanjang.'
      : !cekTenggat.ok
        ? cekTenggat.pesan
        : terlaluPanjang
          ? `Alasan paling panjang ${BATAS_ALASAN_PERPANJANG} huruf.`
          : null;
  const tenggatBaruTampil = cekTenggat.ok ? `${tanggalTampil(tanggal)} pukul ${jam} WIB` : null;

  return (
    <JendelaKerja
      tutup={tutupJendela}
      tahan={sibuk}
      judul="Perpanjang link"
      sub={`${nama} · ${sebutan}`}
      kaki={
        hasil ? (
          <button onClick={tutupJendela} className={tombolJendela('utama')}>
            Selesai
          </button>
        ) : (
          <>
            <SebabMati>{sebabMati}</SebabMati>
            <button onClick={tutupJendela} disabled={sibuk} className={tombolJendela('sekunder')}>
              Batal
            </button>
            <button
              onClick={() => void simpan()}
              disabled={sibuk || !siap || sebabMati !== null}
              className={tombolJendela('utama')}
            >
              {sibuk ? 'Menyimpan…' : 'Perpanjang link'}
            </button>
          </>
        )
      }
    >
      <div className={KELAS_ISI_BERBAGIAN}>
        {error && <p className="m-0 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah">{error}</p>}

        {hasil ? (
          <Bagian
            judul="Link diperpanjang"
            inti={
              <>
                Berlaku sampai <strong className="text-jendela-teks">{waktuWib(hasil.expiresAt)}</strong>. Linknya tetap sama;
                kalau kandidat kehilangan pesannya, salin dan kirim lagi dari sini.
              </>
            }
          >
            <div className="flex gap-2">
              <input readOnly value={hasil.link} onFocus={(e) => e.target.select()} className={`${KELAS_ISIAN_JENDELA} min-w-0 flex-1`} />
              <button onClick={() => void salin()} className={tombolJendela('sekunder')}>
                {tersalin ? 'Tersalin' : 'Salin'}
              </button>
            </div>
            <Info>Pembukaan link ini tercatat beserta nama Anda.</Info>
          </Bagian>
        ) : (
          <>
            <Bagian
              nomor={1}
              judul="Tenggat baru"
              inti={
                <>
                  Sekarang:{' '}
                  <strong className="text-jendela-teks">
                    {tenggatSekarang ? waktuWib(tenggatSekarang) : sasaran.jenis === 'SESI' ? 'membaca…' : '—'}
                  </strong>
                  {sasaran.jenis === 'SESI' && sesi?.kedaluwarsa ? ' (sudah kedaluwarsa)' : ''}
                  {/* T072: tanpa titik sesudah "membaca…" (titik ganda). */}
                  {tenggatSekarang || sasaran.jenis !== 'SESI' ? '.' : ''}
                </>
              }
            >
              {ditolakSesi && (
                <p className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">{ditolakSesi}</p>
              )}
              <div className="flex flex-wrap items-end gap-3">
                <label className="block">
                  <span className="text-isi font-medium text-jendela-teks">Tanggal</span>
                  <IsianTanggal
                    value={tanggal}
                    onChange={(v) => setTanggal(v)}
                    className={`${KELAS_ISIAN_JENDELA} mt-1 block`}
                  />
                </label>
                <label className="block">
                  <span className="text-isi font-medium text-jendela-teks">Jam</span>
                  <PilihJam nilai={jam} onUbah={setJam} menitAkhir />
                </label>
              </div>
              {sasaran.jenis === 'SESI' && sesi?.bisa && sesi.tetapTertutup.length > 0 && (
                <Info>
                  Tetap tertutup (sudah selesai): {sesi.tetapTertutup.join(', ')}. Yang bisa dikerjakan:{' '}
                  {sesi.akanTerbuka.join(', ')}.
                </Info>
              )}
              <Lipat ringkas="Tambah alasan (opsional)" terbuka={alasan.length > 0}>
                <textarea
                  value={alasan}
                  onChange={(e) => setAlasan(e.target.value)}
                  rows={2}
                  maxLength={BATAS_ALASAN_PERPANJANG + 50}
                  aria-label="Alasan memperpanjang"
                  className={`${KELAS_AREA_JENDELA} w-full`}
                />
              </Lipat>
            </Bagian>

            <YangAkanTerjadi>
              <li>
                {tenggatBaruTampil
                  ? `Link yang sama tetap berlaku sampai ${tenggatBaruTampil}.`
                  : 'Link yang sama tetap berlaku sampai tenggat baru.'}
              </li>
              <li>Tidak ada pesan yang dikirim ke kandidat.</li>
              <li>Tercatat otomatis: siapa, kapan, tenggat lama → baru.</li>
            </YangAkanTerjadi>
          </>
        )}
      </div>
    </JendelaKerja>
  );
}

/** "27 November 2026" dari `YYYY-MM-DD` — hanya tampilan. */
function tanggalTampil(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

/** `YYYY-MM-DD` sekian hari dari sekarang, menurut WIB. */
function tanggalWibPlus(hari: number): string {
  return new Date(Date.now() + hari * 86_400_000 + 7 * 3_600_000).toISOString().slice(0, 10);
}

function waktuWib(iso: string): string {
  return `${new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(iso))} WIB`;
}
