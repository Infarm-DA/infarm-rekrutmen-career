'use client';

/**
 * Garis waktu satu lamaran — skala huruf S-03 (27 November 2026). Dari
 * `riwayat_tahap`, terbaru di atas, DIKELOMPOKKAN PER BULAN (penanda kecil cokelat),
 * tiga kolom: tanggal+jam (12,5px abu) · titik & garis · kejadian (14,5px 600) +
 * lencana tahap + baris "oleh …". Enam kejadian lebih dulu.
 *
 * Kalimatnya `labelRiwayat()` yang sama dengan rincian di halaman Kandidat. Pelakunya
 * "oleh {nama HRD}" sejak 27 November 2026 (keputusan pemilik; 9d hanya melarang ANGKA
 * per HRD) — `tulisOleh()`. Datanya dibaca DetailKandidat saat jendela dibuka.
 */

import { Fragment, useState } from 'react';
import { labelRiwayat, tulisOleh } from '@/lib/label-riwayat';
import { tabLamaranLabel } from '@/lib/labels';
import { HURUF } from '../_ui/SkalaHuruf';
import type { TabLamaran } from '@/lib/tahap';

export type ButirRiwayatLamaran = {
  keadaan: string;
  asal: string | null;
  tujuan: string | null;
  pada: string;
  jadwal: string | null;
  olehHrd: boolean;
  /** Nama akun HRD pelakunya (27 November 2026); null = kandidat/sistem, perkiraan, akun terhapus. */
  oleh: string | null;
  perkiraan: boolean;
  /**
   * Kalimat jadi untuk kejadian di luar `riwayat_tahap` — perpanjang link & kirim
   * ulang undangan (10 Desember 2026, `teksKejadianLink()`); null/kosong = baris
   * riwayat tahap, kalimatnya dari `labelRiwayat()`.
   */
  teks?: string | null;
};

const AWAL = 6;
const WIB = 'Asia/Jakarta';
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('id-ID', { ...o, timeZone: WIB });
const bulan = (iso: string) => fmt({ month: 'long', year: 'numeric' }).format(new Date(iso));
const hariJam = (iso: string) =>
  `${fmt({ weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(iso))} · ${fmt({ hour: '2-digit', minute: '2-digit' }).format(new Date(iso))}`;
const lengkap = (iso: string) =>
  `${fmt({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso))}, ${fmt({ hour: '2-digit', minute: '2-digit' }).format(new Date(iso))}`;
/** Bergabung hanya mencatat TANGGAL — jamnya (00.00) bukan jam sungguhan (review lanjutan #8). */
const tanggalSaja = (iso: string) => fmt({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));

/** Nama tab untuk lencana perpindahan; kunci lama yang sudah tidak ada (HASIL_INTERVIEW) tidak dilencanai. */
function namaTab(t: string | null): string | null {
  if (!t) return null;
  const l = (tabLamaranLabel as Record<string, { text: string } | undefined>)[t as TabLamaran];
  return l?.text ?? null;
}

export function GarisWaktuLamaran({
  isi,
  galat,
  ulang,
  tabSekarang,
}: {
  isi: ButirRiwayatLamaran[] | null;
  galat: boolean;
  ulang: () => void;
  /** Lencana tahap yang sama dengan tahap kandidat sekarang berwarna hijau, sisanya abu. */
  tabSekarang: TabLamaran;
}) {
  const [semua, setSemua] = useState(false);

  if (galat) {
    return (
      <p className="m-0 text-[12.5px] text-rose-700">
        Riwayat gagal dimuat.{' '}
        <button type="button" onClick={ulang} className="underline">
          Coba lagi
        </button>
      </p>
    );
  }
  if (!isi) return <p className={HURUF.keterangan}>Memuat riwayat…</p>;
  if (isi.length === 0) return <p className={HURUF.keterangan}>Belum ada riwayat tercatat (lamaran sebelum 23 Oktober 2026).</p>;

  const tampil = semua ? isi : isi.slice(0, AWAL);
  const kelompok: { bulan: string; butir: { b: ButirRiwayatLamaran; ke: number }[] }[] = [];
  tampil.forEach((b, ke) => {
    const k = bulan(b.pada);
    const akhir = kelompok[kelompok.length - 1];
    if (akhir && akhir.bulan === k) akhir.butir.push({ b, ke });
    else kelompok.push({ bulan: k, butir: [{ b, ke }] });
  });

  return (
    <div>
      {kelompok.map((g, gi) => (
        <Fragment key={g.bulan}>
          <p className={`${HURUF.penanda} text-soil-600 ${gi === 0 ? 'mb-1.5' : 'mb-1.5 mt-1'}`}>{g.bulan}</p>
          <div className="grid grid-cols-[120px_18px_minmax(0,1fr)] gap-x-3 max-sm:grid-cols-[86px_18px_minmax(0,1fr)]">
            {g.butir.map(({ b, ke }, i) => {
              // Lencana tahap hanya kalau kejadiannya MEMINDAHKAN kandidat.
              const pindah = b.tujuan && b.tujuan !== b.asal ? namaTab(b.tujuan) : null;
              const terakhirKelompok = i === g.butir.length - 1 && gi === kelompok.length - 1;
              return (
                <Fragment key={`${b.pada}-${ke}`}>
                  <p className="m-0 pt-0.5 text-[12.5px] text-zinc-500">{hariJam(b.pada)}</p>
                  <div className="flex flex-col items-center" aria-hidden>
                    <span
                      className={`mt-1 h-3 w-3 shrink-0 rounded-full ${ke === 0 ? 'bg-brand-600' : 'box-border border-2 border-zinc-400 bg-white'}`}
                    />
                    {!terakhirKelompok && <span className="w-0.5 flex-1 bg-zinc-200" />}
                  </div>
                  <div className={terakhirKelompok ? 'pb-2.5' : 'pb-3.5'}>
                    <p className="m-0 text-[14.5px] font-semibold text-zinc-900">
                      {b.teks || labelRiwayat(b)}
                      {pindah && (
                        <span
                          className={`ml-1 inline-block rounded-full px-2 py-px align-middle text-[11.5px] font-semibold ${b.tujuan === tabSekarang ? 'bg-brand-100 text-brand-800' : 'bg-zinc-100 text-zinc-600'}`}
                        >
                          {pindah}
                        </span>
                      )}
                    </p>
                    <p className={`${HURUF.keterangan} mt-0.5`}>
                      {b.jadwal && b.keadaan === 'dijadwalkan' && <>{lengkap(b.jadwal)} · </>}
                      {b.jadwal && b.keadaan.startsWith('bergabung') && <>{tanggalSaja(b.jadwal)} · </>}
                      {tulisOleh(b)}
                      {b.perkiraan && ' · jam dari data lama'}
                    </p>
                  </div>
                </Fragment>
              );
            })}
          </div>
        </Fragment>
      ))}
      {isi.length > AWAL && (
        <button
          type="button"
          onClick={() => setSemua((v) => !v)}
          className="ml-[150px] p-0 text-[13.5px] font-semibold text-brand-600 hover:text-brand-700 max-sm:ml-0"
        >
          {semua ? 'Ringkas' : `Tampilkan ${isi.length - AWAL} kejadian sebelumnya`}
        </button>
      )}
    </div>
  );
}
