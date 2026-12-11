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
import { KELAS_AREA_JENDELA, KELAS_ISIAN_JENDELA } from './PolaJendela';
import { GARIS_BAGIAN, HURUF, KARTU_STATUS, TOMBOL_BARIS, TOMBOL_STATUS } from './SkalaHuruf';

type KeadaanSesi = {
  expiresAt: string;
  kedaluwarsa: boolean;
} & ({ bisa: true; akanTerbuka: string[]; tetapTertutup: string[] } | { bisa: false; pesan: string });

export function JendelaLinkTes({
  sesiId,
  nama,
  sub,
  tahap,
  keadaan,
  ringkas,
  bolehPerpanjang,
  kirimUlang,
  kirimUlangWa,
  tutup,
}: {
  sesiId: string;
  nama: string;
  /** Posisi di bawah nama. */
  sub: string;
  /** Lencana tahap di samping posisi (mis. "Psikotes & Tes teknis"). */
  tahap?: string | null;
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

  const sisaHari = tenggat ? Math.ceil((new Date(tenggat).getTime() - Date.now()) / 86_400_000) : null;
  const kartu = lewat && !diperpanjang ? KARTU_STATUS.kuning : KARTU_STATUS.hijau;

  return (
    <Modal
      lebar="link"
      skala="nama"
      tahan={sibuk}
      tutup={() => !sibuk && tutup(diperpanjang)}
      label={`Link tes · ${nama}`}
      judulKecil="Link tes"
      judul={nama}
      keterangan={
        <span className="flex flex-wrap items-center gap-2">
          {sub}
          {tahap && (
            <>
              <span className="text-zinc-300">·</span>
              <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-[12px] font-semibold text-brand-800">{tahap}</span>
            </>
          )}
        </span>
      }
    >
      <div className="flex flex-col gap-[22px] pb-1.5 pt-0.5">
        {/* Kartu status (S-04): kuning = kedaluwarsa (perlu tindakan), hijau selebihnya. */}
        <div className={`rounded-xl px-[18px] py-3.5 ${kartu.latar}`}>
          <p className={`${HURUF.judulStatus} ${kartu.judul}`}>{lewat && !diperpanjang ? 'Link sudah kedaluwarsa' : keadaan}</p>
          <p className={`m-0 mt-0.5 text-[13px] ${kartu.isi}`}>
            {lewat && !diperpanjang
              ? `Sejak ${waktuWib(tenggat!)}. Kandidat tidak bisa membukanya sampai diperpanjang.`
              : (diperpanjang ?? ringkas ?? '—')}
          </p>
        </div>

        <section>
          <h3 className={`${HURUF.judulBagian} mb-2.5`}>Link</h3>
          {galat && <p className="m-0 rounded-[10px] bg-rose-50 p-3 text-[13px] text-rose-700">{galat}</p>}
          {!galat && !link && <p className={HURUF.keterangan}>Memuat link…</p>}
          {link && (
            <>
              <div className="flex items-center gap-2 rounded-[10px] border border-zinc-200 py-1.5 pl-3 pr-1.5">
                <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-zinc-700" title={link}>
                  {link}
                </code>
                <button type="button" onClick={() => void salin()} className={`${TOMBOL_STATUS} !rounded-lg !px-3.5 !py-2 !text-[13px]`}>
                  {tersalin ? 'Tersalin' : 'Salin link'}
                </button>
              </div>
              <p className={`${HURUF.keterangan} mt-1.5`}>
                {tersalin && <strong className="font-semibold text-brand-800">✓ Link disalin. </strong>}
                {/* "Tenggat tidak berubah" dibuang (review HRD 9 Desember 2026): hanya benar
                    sampai tombol Perpanjang ditekan, lalu membantah kabar di atasnya. */}
                {diperpanjang ? (
                  <>
                    Link yang sama — kandidat tidak perlu link baru. <strong className="font-semibold text-tinta">Masa berlakunya
                    baru diperpanjang sampai {waktuWib(tenggat!)}.</strong>
                  </>
                ) : (
                  <>Link yang sama dengan yang dipegang kandidat — tidak ada link baru. Setiap kali jendela ini dibuka tercatat di riwayat.</>
                )}
              </p>
            </>
          )}
        </section>

        {bolehPerpanjang && (
          <>
            <div className={GARIS_BAGIAN} />
            <section>
              <div className="flex flex-wrap items-center gap-4">
                <div className="min-w-0 flex-1">
                  <h3 className={HURUF.judulBagian}>Masa berlaku</h3>
                  <p className={`${HURUF.judulBaris} mt-1.5`}>{tenggat ? waktuWib(tenggat) : '—'}</p>
                  {sisaHari !== null && (
                    <p className={`${HURUF.keterangan} mt-0.5 ${lewat ? '!text-amber-800' : ''}`}>
                      {lewat ? 'Sudah lewat' : sisaHari <= 1 ? 'Berakhir dalam 1 hari' : `Sisa ${sisaHari} hari`}
                    </p>
                  )}
                </div>
                {!formTerbuka && (
                  <button type="button" onClick={() => setFormTerbuka(true)} className={`${TOMBOL_BARIS} !px-3.5 !py-2`}>
                    Perpanjang
                  </button>
                )}
              </div>
              {formTerbuka && (
                <div className="mt-3 space-y-3 rounded-xl bg-zinc-50 p-3.5">
                  {ditolakSesi && <p className="m-0 rounded-lg bg-amber-100 p-2.5 text-[13px] text-amber-900">{ditolakSesi}</p>}
                  <div className="flex flex-wrap items-end gap-3">
                    <label className="block min-w-0 flex-1">
                      <span className={HURUF.label}>Berlaku sampai tanggal</span>
                      <IsianTanggal value={tanggal} onChange={(v) => setTanggal(v)} className={`${KELAS_ISIAN_JENDELA} mt-1 block w-full`} />
                    </label>
                    <label className="block">
                      <span className={HURUF.label}>Jam (WIB)</span>
                      <PilihJam nilai={jam} onUbah={setJam} menitAkhir />
                    </label>
                  </div>
                  <label className="block">
                    <span className={HURUF.label}>Alasan (opsional)</span>
                    <textarea
                      value={alasan}
                      onChange={(e) => setAlasan(e.target.value)}
                      rows={2}
                      maxLength={BATAS_ALASAN_PERPANJANG + 50}
                      placeholder="mis. kandidat minta waktu tambahan karena sakit"
                      className={`${KELAS_AREA_JENDELA} mt-1 w-full`}
                    />
                  </label>
                  {galatSimpan && <p className="m-0 text-[12.5px] text-rose-700">{galatSimpan}</p>}
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {sebabMati && <span className="mr-auto text-[12.5px] text-amber-800">{sebabMati}</span>}
                    {!lewat && (
                      <button type="button" onClick={() => setFormTerbuka(false)} disabled={sibuk} className={`${TOMBOL_BARIS} !px-3.5 !py-2`}>
                        Batal
                      </button>
                    )}
                    <button type="button" onClick={() => void simpan()} disabled={sibuk || sebabMati !== null} className={`${TOMBOL_STATUS} !px-3.5 !py-2 !text-[13px]`}>
                      {sibuk ? 'Menyimpan…' : 'Simpan tanggal baru'}
                    </button>
                  </div>
                </div>
              )}
            </section>
          </>
        )}

        {(kirimUlang || kirimUlangWa) && (
          <>
            <div className={GARIS_BAGIAN} />
            <section className="flex flex-wrap items-center gap-4">
              <div className="min-w-0 flex-1">
                <h3 className={HURUF.judulBagian}>Kirim ulang ke kandidat</h3>
                <p className={`${HURUF.keterangan} mt-1`}>Link yang sama, pesan undangan psikotes</p>
              </div>
              {kirimUlang && (
                <button type="button" onClick={kirimUlang} disabled={sibuk} className={`${TOMBOL_BARIS} !px-3.5 !py-2`}>
                  Email
                </button>
              )}
              {kirimUlangWa && (
                <button type="button" onClick={kirimUlangWa} disabled={sibuk} className={`${TOMBOL_BARIS} !px-3.5 !py-2`}>
                  WhatsApp
                </button>
              )}
            </section>
          </>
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
