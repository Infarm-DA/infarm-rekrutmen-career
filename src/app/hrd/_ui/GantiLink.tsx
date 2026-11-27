'use client';

import { useState } from 'react';
import { MIN_ALASAN_BUKA, periksaGantiLink } from '@/lib/sesi-buka';
import { kelasTombol } from './Tombol';
import { KELAS_ISIAN, KELAS_LABEL } from './Isian';
import { fetchAtauGagal } from '@/lib/fetch-aman';

/**
 * "Ganti link" di Detail kandidat (9i butir 9, 31 Oktober 2026) — mematikan link
 * psikotes yang bocor atau salah kirim. KHUSUS ADMIN (route memeriksa peran dari
 * guard), alasan wajib, konfirmasi sebelum jalan. Sesudahnya link baru tampil
 * dengan Salin dan pilihan kirim ulang (jendela kirim link baru yang sudah ada).
 */
export function GantiLink({
  sesiId,
  nama,
  kirimUlang,
  sesudah,
}: {
  sesiId: string;
  nama: string;
  /** Membuka jendela kirim link baru untuk kandidat ini. */
  kirimUlang: () => void;
  /** Dipanggil sesudah link berganti (menyegarkan daftar). */
  sesudah: () => void;
}) {
  const [tahap, setTahap] = useState<'TUTUP' | 'ISI' | 'YAKIN' | 'SELESAI'>('TUTUP');
  const [alasan, setAlasan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [tersalin, setTersalin] = useState(false);
  const salahAlasan = periksaGantiLink({ admin: true, alasan });

  async function jalankan() {
    setSibuk(true);
    setGalat(null);
    const res = await fetchAtauGagal(`/api/hrd/sessions/${sesiId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'GANTI_LINK', alasan: alasan.trim() }),
    });
    const out = (await res.json().catch(() => ({}))) as { message?: string; link?: string };
    setSibuk(false);
    if (!res.ok || !out.link) {
      setGalat(out.message ?? 'Link baru gagal dibuat.');
      setTahap('ISI');
      return;
    }
    setLink(out.link);
    setTahap('SELESAI');
    sesudah();
  }

  async function salin() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setTersalin(true);
    } catch {
      setGalat('Peramban menolak menyalin. Pilih linknya lalu salin manual.');
    }
  }

  if (tahap === 'TUTUP') {
    return (
      // Skala huruf S-03 (27 Nov 2026): tombol + keterangan sebaris; kotak merah mudanya
      // digambar Detail kandidat.
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setTahap('ISI')}
          className="shrink-0 rounded-[9px] border border-rose-200 bg-white px-[13px] py-[7px] text-[13px] font-semibold text-rose-700 transition hover:bg-rose-50"
        >
          Ganti link psikotes
        </button>
        <p className="m-0 min-w-0 flex-1 text-[12.5px] text-rose-800">
          <span className="font-semibold">Khusus admin.</span> Untuk link yang bocor atau salah kirim; link lama langsung mati.
        </p>
      </div>
    );
  }

  if (tahap === 'SELESAI' && link) {
    return (
      <div className="space-y-2 rounded-lg border border-zinc-200 bg-white p-3 text-isi">
        <p className="m-0 font-semibold text-tinta">Link lama sudah mati. Ini link baru {nama}:</p>
        <p className="m-0 break-all rounded border border-zinc-200 bg-zinc-50 px-2 py-1 font-mono text-meta">{link}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void salin()} className={kelasTombol('sekunder', 'kecil')}>
            {tersalin ? 'Tersalin' : 'Salin'}
          </button>
          <button type="button" onClick={kirimUlang} className={kelasTombol('utama', 'kecil')}>
            Kirim ulang ke kandidat
          </button>
        </div>
        <p className="m-0 text-meta text-amber-800">
          Kandidat belum tahu linknya berganti. Barisnya bertanda “link baru belum dikirim” sampai link ini
          terkirim lewat aplikasi. Menyalin lalu mengirim sendiri tidak menghapus tanda itu.
        </p>
        {galat && <p className="m-0 text-meta text-rose-700">{galat}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-isi">
      {tahap === 'ISI' ? (
        <>
          <label className={`block ${KELAS_LABEL}`}>
            Alasan mengganti link <span className="text-rose-600">*</span>
            <textarea
              value={alasan}
              onChange={(e) => setAlasan(e.target.value)}
              rows={2}
              maxLength={2000}
              className={`mt-1 w-full ${KELAS_ISIAN}`}
            />
          </label>
          <p className="m-0 text-meta text-tinta-redup">Minimal {MIN_ALASAN_BUKA} huruf. Tercatat beserta nama Anda.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setTahap('TUTUP')} className={kelasTombol('sekunder', 'kecil')}>
              Batal
            </button>
            <button
              type="button"
              onClick={() => setTahap('YAKIN')}
              disabled={salahAlasan !== null}
              title={salahAlasan ?? undefined}
              className={kelasTombol('bahaya', 'kecil')}
            >
              Lanjut
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="m-0 font-semibold text-rose-900">Ganti link {nama}?</p>
          <p className="m-0 text-meta text-rose-900">
            Link lama langsung mati, juga saat kandidat sedang mengerjakan tes. Jawaban yang sudah
            tersimpan tidak hilang. Kandidat harus dikirimi link baru.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setTahap('ISI')} disabled={sibuk} className={kelasTombol('sekunder', 'kecil')}>
              Kembali
            </button>
            <button type="button" onClick={() => void jalankan()} disabled={sibuk} className={kelasTombol('bahaya', 'kecil')}>
              {sibuk ? 'Mengganti…' : 'Ya, ganti link'}
            </button>
          </div>
        </>
      )}
      {galat && <p className="m-0 text-meta text-rose-700">{galat}</p>}
    </div>
  );
}
