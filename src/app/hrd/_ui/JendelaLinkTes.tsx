'use client';

/**
 * Satu jendela "Link tes" (mockup M-04, 27 Nov 2026) — menggantikan tiga butir
 * menu ⋯ yang berdampingan di tab Psikotes: Perpanjang link · Salin link ·
 * Kirim ulang undangan. HRD tidak lagi harus menebak butir mana yang dipakai
 * untuk "kandidat kehilangan linknya".
 *
 * Tidak ada jalan server baru — tiga yang sudah ada:
 * - `LIHAT_LINK` (POST, TERCATAT siapa yang membuka) — link yang SAMA, tidak
 *   ada link baru; harus ada yang menekan tombolnya, dan jendela ini memang
 *   dibuka dengan menekan "Link tes…".
 * - `PERPANJANG` — tanggal + jam WIB (bawaan 23.59), alasan opsional; aturannya
 *   tetap `periksaTenggatBaru()` dan server (`perpanjangSesi()`).
 * - Kirim ulang undangan lewat Email — penegasan & pengiriman milik LamaranList
 *   (`kirimUlang`), sama dengan butir lama.
 * - Kirim ulang lewat WhatsApp — jendela kirim mode `sama` (antrean WA, link yang
 *   sama, dicatat `TAHAP_KIRIM_ULANG`); tombol kirim terakhirnya ditekan orang.
 *
 * Menyalin link TIDAK mengubah tenggat (keluhan 10 November 2026 yang dulu
 * membuat "Salin link" dipisah dari Perpanjang).
 */

import { useEffect, useState } from 'react';
import { IsianTanggal } from '@/app/_ui/IsianTanggal';
import { PESAN_KONEKSI_PUTUS } from '@/lib/galat-klien';
import { BATAS_ALASAN_PERPANJANG, JAM_TENGGAT_BAWAAN, periksaTenggatBaru } from '@/lib/sesi-buka';
import Modal from './Modal';
import PilihJam from './PilihJam';
import { KELAS_AREA_JENDELA, KELAS_ISIAN_JENDELA, tombolJendelaKecil } from './PolaJendela';

type KeadaanSesi = {
  expiresAt: string;
  kedaluwarsa: boolean;
} & ({ bisa: true; akanTerbuka: string[]; tetapTertutup: string[] } | { bisa: false; pesan: string });

export function JendelaLinkTes({
  sesiId,
  nama,
  sub,
  keadaan,
  ringkas,
  bolehPerpanjang,
  kirimUlang,
  kirimUlangWa,
  tutup,
}: {
  sesiId: string;
  nama: string;
  /** "Posisi · tahap" di bawah nama. */
  sub: string;
  /** Kata lencana keadaan (mis. "Menunggu kandidat"). */
  keadaan: string;
  /** "2 dari 5 tes selesai · dikirim lewat email 28 Nov". */
  ringkas: string | null;
  bolehPerpanjang: boolean;
  /** Kirim ulang undangan lewat email; null = tidak berlaku di keadaan ini. */
  kirimUlang: (() => void) | null;
  /** Kirim ulang link yang SAMA lewat antrean WhatsApp (jendela kirim mode `sama`). */
  kirimUlangWa: (() => void) | null;
  /** `berubah` = tenggat diperpanjang → daftar perlu dimuat ulang. */
  tutup: (berubah: string | null) => void;
}) {
  const [link, setLink] = useState<string | null>(null);
  const [tenggat, setTenggat] = useState<string | null>(null);
  const [sesi, setSesi] = useState<KeadaanSesi | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [tersalin, setTersalin] = useState(false);
  const [formTerbuka, setFormTerbuka] = useState(false);
  const [tanggal, setTanggal] = useState(tanggalWibPlus(7));
  const [jam, setJam] = useState(JAM_TENGGAT_BAWAAN);
  const [alasan, setAlasan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [galatSimpan, setGalatSimpan] = useState<string | null>(null);
  const [diperpanjang, setDiperpanjang] = useState<string | null>(null);

  useEffect(() => {
    let batal = false;
    // POST, bukan GET: pembukaannya DICATAT beserta nama HRD.
    void fetch(`/api/hrd/sessions/${sesiId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'LIHAT_LINK' }),
    })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (batal) return;
        if (!r.ok) setGalat(j.message ?? 'Gagal membaca linknya.');
        else {
          setLink(String(j.link));
          setTenggat(j.expiresAt ? String(j.expiresAt) : null);
        }
      })
      .catch(() => !batal && setGalat(PESAN_KONEKSI_PUTUS));
    if (bolehPerpanjang) {
      void fetch(`/api/hrd/sessions/${sesiId}`)
        .then(async (r) => {
          const j = await r.json().catch(() => ({}));
          if (batal || !r.ok) return;
          setSesi(j as KeadaanSesi);
        })
        .catch(() => undefined);
    }
    return () => {
      batal = true;
    };
  }, [sesiId, bolehPerpanjang]);

  const lewat = tenggat !== null && new Date(tenggat).getTime() <= Date.now();
  // Kedaluwarsa: formulir perpanjang langsung terbuka — itulah yang dicari.
  useEffect(() => {
    if (lewat && bolehPerpanjang) setFormTerbuka(true);
  }, [lewat, bolehPerpanjang]);

  const cek = periksaTenggatBaru(tanggal, jam, new Date());
  const ditolakSesi = sesi && !sesi.bisa ? sesi.pesan : null;
  const terlaluPanjang = alasan.trim().length > BATAS_ALASAN_PERPANJANG;
  const sebabMati = ditolakSesi ? 'Link ini tidak bisa diperpanjang.' : !cek.ok ? cek.pesan : terlaluPanjang ? `Alasan paling panjang ${BATAS_ALASAN_PERPANJANG} huruf.` : null;

  async function simpan() {
    setSibuk(true);
    setGalatSimpan(null);
    const r = await fetch(`/api/hrd/sessions/${sesiId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'PERPANJANG', tanggal, jam, alasan: alasan.trim() || undefined }),
    }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setSibuk(false);
    if (!r || !r.ok) {
      setGalatSimpan(j.message ?? (r ? 'Gagal memperpanjang link.' : PESAN_KONEKSI_PUTUS));
      return;
    }
    setTenggat(String(j.expiresAt));
    if (j.link) setLink(String(j.link));
    setFormTerbuka(false);
    setAlasan('');
    setDiperpanjang(`Link ${nama} diperpanjang sampai ${waktuWib(String(j.expiresAt))}. Tidak ada pesan yang dikirim.`);
  }

  async function salin() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setTersalin(true);
    } catch {
      setGalat('Gagal menyalin otomatis. Pilih linknya lalu salin manual.');
    }
  }

  return (
    <Modal
      lebar="kecil"
      tahan={sibuk}
      tutup={() => !sibuk && tutup(diperpanjang)}
      label={`Link tes · ${nama}`}
      judul={
        <>
          <span className="block text-meta font-normal text-jendela-abu">Link tes</span>
          {nama}
        </>
      }
      keterangan={sub}
    >
      <div className="space-y-4 text-isi">
        {lewat && !diperpanjang && (
          <p className="m-0 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-amber-900">
            <strong>Link sudah kedaluwarsa</strong> sejak {waktuWib(tenggat!)}. Kandidat tidak bisa membukanya sampai
            diperpanjang.
          </p>
        )}
        {diperpanjang && (
          <p className="m-0 rounded-xl border border-jendela-garis-hijau-muda bg-jendela-kartu-aktif px-3.5 py-3 text-jendela-hijau">
            ✓ {diperpanjang}
          </p>
        )}

        <p className="m-0 flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2 py-0.5 text-meta font-medium ${lewat ? 'bg-amber-100 text-amber-900' : 'bg-jendela-hijau-muda text-jendela-hijau'}`}
          >
            {lewat ? 'Kedaluwarsa' : keadaan}
          </span>
          {ringkas && <span className="text-jendela-abu">{ringkas}</span>}
        </p>

        {galat && <p className="m-0 rounded-xl border border-rose-200 bg-rose-50 p-3 text-jendela-merah">{galat}</p>}
        {!galat && !link && <p className="m-0 text-meta text-jendela-abu">Memuat link…</p>}
        {link && (
          <div>
            <div className="flex items-center gap-2 rounded-xl border border-jendela-garis-kartu bg-jendela-panel p-1.5 pl-3">
              <code className="min-w-0 flex-1 truncate font-mono text-meta text-jendela-isi" title={link}>
                {link}
              </code>
              <button type="button" onClick={() => void salin()} className={tombolJendelaKecil('sekunder')}>
                {tersalin ? 'Tersalin' : 'Salin link'}
              </button>
            </div>
            <p className="m-0 mt-1.5 text-meta text-jendela-abu">
              {tersalin && <strong className="text-jendela-hijau">✓ Link disalin. </strong>}
              Link yang sama dengan yang dipegang kandidat — tidak ada link baru, tenggatnya tidak berubah. Setiap kali
              jendela ini dibuka tercatat di riwayat.
            </p>
          </div>
        )}

        {bolehPerpanjang && (
          <div className="border-t border-jendela-garis-bagian pt-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="m-0 text-meta text-jendela-abu">Masa berlaku</p>
                <p className="m-0 font-medium text-jendela-teks">
                  {tenggat ? waktuWib(tenggat) : '—'}
                  {lewat && !diperpanjang && (
                    <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-meta font-medium text-amber-900">lewat</span>
                  )}
                </p>
              </div>
              {!formTerbuka && (
                <button type="button" onClick={() => setFormTerbuka(true)} className={tombolJendelaKecil('sekunder')}>
                  Perpanjang
                </button>
              )}
            </div>
            {formTerbuka && (
              <div className="mt-3 space-y-3 rounded-xl border border-jendela-garis-kartu bg-jendela-latar p-3.5">
                {ditolakSesi && (
                  <p className="m-0 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-900">{ditolakSesi}</p>
                )}
                <div className="flex flex-wrap items-end gap-3">
                  <label className="block min-w-0 flex-1">
                    <span className="text-meta text-jendela-abu">Berlaku sampai tanggal</span>
                    <IsianTanggal value={tanggal} onChange={(v) => setTanggal(v)} className={`${KELAS_ISIAN_JENDELA} mt-1 block w-full`} />
                  </label>
                  <label className="block">
                    <span className="text-meta text-jendela-abu">Jam (WIB)</span>
                    <PilihJam nilai={jam} onUbah={setJam} menitAkhir />
                  </label>
                </div>
                <label className="block">
                  <span className="text-meta text-jendela-abu">Alasan (opsional)</span>
                  <textarea
                    value={alasan}
                    onChange={(e) => setAlasan(e.target.value)}
                    rows={2}
                    maxLength={BATAS_ALASAN_PERPANJANG + 50}
                    placeholder="mis. kandidat minta waktu tambahan karena sakit"
                    className={`${KELAS_AREA_JENDELA} mt-1 w-full`}
                  />
                </label>
                {galatSimpan && <p className="m-0 text-meta text-jendela-merah">{galatSimpan}</p>}
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {sebabMati && <span className="mr-auto text-meta text-jendela-kurang">{sebabMati}</span>}
                  {!lewat && (
                    <button type="button" onClick={() => setFormTerbuka(false)} disabled={sibuk} className={tombolJendelaKecil('sekunder')}>
                      Batal
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void simpan()}
                    disabled={sibuk || sebabMati !== null}
                    className={tombolJendelaKecil('utama')}
                  >
                    {sibuk ? 'Menyimpan…' : 'Simpan tanggal baru'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {kirimUlang && (
          <div className="flex flex-wrap items-center gap-3 border-t border-jendela-garis-bagian pt-4">
            <div className="min-w-0 flex-1">
              <p className="m-0 text-meta text-jendela-abu">Kirim ulang ke kandidat</p>
              <p className="m-0 text-meta text-jendela-abu">Link yang sama, pesan undangan psikotes</p>
            </div>
            <button type="button" onClick={kirimUlang} disabled={sibuk} className={tombolJendelaKecil('sekunder')}>
              Email
            </button>
            {kirimUlangWa && (
              <button type="button" onClick={kirimUlangWa} disabled={sibuk} className={tombolJendelaKecil('sekunder')}>
                WhatsApp
              </button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

/** `YYYY-MM-DD` sekian hari dari sekarang, menurut WIB. */
function tanggalWibPlus(hari: number): string {
  return new Date(Date.now() + hari * 86_400_000 + 7 * 3_600_000).toISOString().slice(0, 10);
}

function waktuWib(iso: string): string {
  return `${new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).format(new Date(iso))} WIB`;
}
