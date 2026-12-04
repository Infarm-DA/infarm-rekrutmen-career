'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChipSaring } from '../_ui/Chip';
import JendelaDaftarHitam, { type AwalDaftarHitam } from '../_ui/JendelaDaftarHitam';
import { labelAlasanDaftarHitam, samarkanNik, samarkanNomor, statusEntri, type BerlakuDaftarHitam, type StatusDaftarHitam } from '@/lib/daftar-hitam';

/**
 * Pengaturan → Daftar hitam (putaran 4, mockup DaftarHitam) — HANYA ADMIN: halaman ini
 * tidak digambar untuk HRD biasa, dan route `/api/hrd/daftar-hitam` menolak 403.
 * Chip Aktif · Kedaluwarsa · Dicabut; NIK & nomor HP TERSAMAR di tabel. Cabut = tidak
 * dicocokkan lagi, barisnya tetap (tidak ada hapus).
 */

export type BarisDaftarHitam = {
  id: string;
  nama: string;
  email: string | null;
  nomor: string | null;
  nik: string | null;
  alasan: string;
  catatan: string | null;
  berlakuSampai: string | null;
  dicabutPada: string | null;
  createdAt: string;
  dibuatOleh: string | null;
};

const KARTU = 'overflow-hidden rounded-xl border border-jendela-garis-kepala bg-white shadow';
const TH = 'border-b border-jendela-garis-kepala px-3.5 py-2.5 text-left text-label font-semibold uppercase tracking-label text-jendela-abu';
const TD = 'border-b border-zinc-100 px-3.5 py-3 align-top text-dasar text-jendela-teks';
const DS = 'mt-0.5 block text-isi text-jendela-abu';
const TOMBOL = 'rounded-lg border border-jendela-garis-tutup bg-white px-3 py-1.5 text-isi text-jendela-teks transition hover:bg-jendela-latar disabled:opacity-50';
const TOMBOL_UTAMA = 'ml-auto shrink-0 rounded-lg bg-jendela-hijau px-4 py-[9px] text-isi font-semibold text-white transition hover:bg-jendela-hijau-sentuh';
const TGL = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });

const LABEL_CHIP: Record<StatusDaftarHitam, string> = { AKTIF: 'Aktif', KEDALUWARSA: 'Kedaluwarsa', DICABUT: 'Dicabut' };

/** "email", lalu NIK & nomor tersamar (urutan mockup: email → NIK → HP). */
function jalur(b: BarisDaftarHitam): string[] {
  const nik = samarkanNik(b.nik);
  return [b.email, nik ? `NIK ${nik}` : null, samarkanNomor(b.nomor)].filter((x): x is string => Boolean(x));
}

/** Berlaku yang dipilih saat "Ubah" — tanggalnya tidak bisa dibalik jadi pilihan, jadi bawaannya 1 tahun dari sekarang. */
function berlakuAwal(b: BarisDaftarHitam): BerlakuDaftarHitam {
  return b.berlakuSampai === null ? 'TANPA' : '1T';
}

export function DaftarHitamManager({ baris, terakhir, sekarangIso }: { baris: BarisDaftarHitam[]; terakhir: string | null; sekarangIso: string }) {
  const router = useRouter();
  const sekarang = new Date(sekarangIso);
  const [chip, setChip] = useState<StatusDaftarHitam>('AKTIF');
  const [jendela, setJendela] = useState<{ awal: AwalDaftarHitam | null } | null>(null);
  const [tanyaCabut, setTanyaCabut] = useState<string | null>(null);
  const [sedang, setSedang] = useState<string | null>(null);
  const [kabar, setKabar] = useState<{ teks: string; galat: boolean } | null>(null);

  const status = (b: BarisDaftarHitam) =>
    statusEntri({ berlakuSampai: b.berlakuSampai ? new Date(b.berlakuSampai) : null, dicabutPada: b.dicabutPada ? new Date(b.dicabutPada) : null }, sekarang);
  const jumlah = { AKTIF: 0, KEDALUWARSA: 0, DICABUT: 0 } as Record<StatusDaftarHitam, number>;
  for (const b of baris) jumlah[status(b)] += 1;
  const tampil = baris.filter((b) => status(b) === chip);
  /** Hanya entri AKTIF yang bisa diubah/dicabut — chip lain tanpa kolom Tindakan (uji Preview 17). */
  const adaTindakan = chip === 'AKTIF';

  async function cabut(id: string) {
    setSedang(id);
    setKabar(null);
    const res = await fetch('/api/hrd/daftar-hitam', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'CABUT', id }),
    }).catch(() => null);
    const j = res ? await res.json().catch(() => ({})) : {};
    setSedang(null);
    setTanyaCabut(null);
    if (!res?.ok) return setKabar({ teks: j.message ?? 'Gagal mencabut. Coba lagi.', galat: true });
    setKabar({ teks: 'Entri dicabut — tidak dicocokkan lagi; catatannya tetap tersimpan.', galat: false });
    router.refresh();
  }

  return (
    <section className={KARTU}>
      <div className="flex items-start gap-3 border-b border-jendela-garis-bagian px-5 py-4">
        <div>
          <h2 className="m-0 font-sans text-[15px] font-semibold text-jendela-teks">Daftar hitam</h2>
          <p className="m-0 mt-1 max-w-baca text-isi text-jendela-abu">
            Hanya admin yang melihat daftar ini. Lamaran yang cocok diberi kapsul merah sebagai peringatan — tidak ditolak otomatis, dan
            kandidat tidak diberi tahu.
          </p>
        </div>
        <button type="button" className={TOMBOL_UTAMA} onClick={() => (setKabar(null), setJendela({ awal: null }))}>
          + Tambah ke daftar hitam
        </button>
      </div>
      <div className="flex flex-wrap gap-2 px-5 py-3">
        {(['AKTIF', 'KEDALUWARSA', 'DICABUT'] as const).map((c) => (
          <ChipSaring key={c} aktif={chip === c} onClick={() => setChip(c)}>
            {LABEL_CHIP[c]} · {jumlah[c]}
          </ChipSaring>
        ))}
      </div>
      {kabar && (
        <p className={`mx-5 mb-3 rounded-lg px-3 py-2 text-isi ${kabar.galat ? 'border border-rose-200 bg-rose-50 text-jendela-merah' : 'bg-jendela-hijau-muda text-jendela-hijau'}`} role="status">
          {kabar.teks}
        </p>
      )}
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={TH}>Nama</th>
            <th className={TH}>Dicocokkan lewat</th>
            <th className={TH}>Alasan</th>
            <th className={TH}>Ditambah</th>
            <th className={TH}>{chip === 'DICABUT' ? 'Dicabut' : 'Berlaku sampai'}</th>
            {adaTindakan && <th className={`${TH} !text-right`}>Tindakan</th>}
          </tr>
        </thead>
        <tbody>
          {tampil.length === 0 && (
            <tr>
              <td colSpan={adaTindakan ? 6 : 5} className={`${TD} text-jendela-abu`}>
                {chip === 'AKTIF' ? 'Belum ada entri aktif.' : chip === 'KEDALUWARSA' ? 'Tidak ada entri yang lewat masa berlaku.' : 'Belum ada entri yang dicabut.'}
              </td>
            </tr>
          )}
          {tampil.map((b) => {
            const [utama, ...lain] = jalur(b);
            return (
              <tr key={b.id} data-baris-daftar-hitam={b.id}>
                <td className={TD}>{b.nama}</td>
                <td className={TD}>
                  {utama ?? '—'}
                  {lain.map((x) => (
                    <span key={x} className={DS}>
                      {x}
                    </span>
                  ))}
                </td>
                <td className={TD}>
                  {labelAlasanDaftarHitam(b.alasan)}
                  {b.catatan && <span className={DS}>{b.catatan}</span>}
                </td>
                <td className={TD}>
                  {b.dibuatOleh ?? 'admin'}
                  <span className={DS}>{TGL.format(new Date(b.createdAt))}</span>
                </td>
                <td className={TD}>
                  {chip === 'DICABUT' ? (
                    TGL.format(new Date(b.dicabutPada!))
                  ) : b.berlakuSampai ? (
                    TGL.format(new Date(b.berlakuSampai))
                  ) : (
                    <span className="rounded-full bg-zinc-100 px-2.5 py-[3px] text-meta text-zinc-700">Tanpa batas</span>
                  )}
                </td>
                {adaTindakan && (
                <td className={`${TD} whitespace-nowrap text-right`}>
                  {tanyaCabut === b.id ? (
                      <span className="inline-flex items-center gap-2">
                        <span className="text-isi text-jendela-abu">Cabut entri ini?</span>
                        <button type="button" className={TOMBOL} onClick={() => setTanyaCabut(null)} disabled={sedang === b.id}>
                          Batal
                        </button>
                        <button type="button" className={`${TOMBOL} !border-rose-300 !text-rose-700`} onClick={() => void cabut(b.id)} disabled={sedang === b.id}>
                          Ya, cabut
                        </button>
                      </span>
                    ) : (
                      <span className="inline-flex gap-2">
                        <button
                          type="button"
                          className={TOMBOL}
                          onClick={() =>
                            (setKabar(null),
                            setJendela({
                              awal: {
                                id: b.id,
                                nama: b.nama,
                                email: b.email ?? '',
                                nomor: b.nomor ?? '',
                                nik: b.nik ?? '',
                                alasan: b.alasan,
                                catatan: b.catatan ?? '',
                                berlaku: berlakuAwal(b),
                              },
                            }))
                          }
                        >
                          Ubah
                        </button>
                        <button type="button" className={TOMBOL} onClick={() => setTanyaCabut(b.id)}>
                          Cabut
                        </button>
                      </span>
                    )}
                </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="flex flex-wrap items-center gap-3 px-5 py-3 text-meta text-jendela-abu">
        <span>Cabut = tidak dicocokkan lagi; catatannya tetap tersimpan. Entri yang lewat masa berlaku pindah ke Kedaluwarsa.</span>
        {terakhir && <span className="ml-auto">Terakhir diubah {terakhir}</span>}
      </div>
      {jendela && (
        <JendelaDaftarHitam
          awal={jendela.awal}
          tutup={() => setJendela(null)}
          selesai={(teks) => {
            setJendela(null);
            setKabar({ teks, galat: false });
            router.refresh();
          }}
        />
      )}
    </section>
  );
}
