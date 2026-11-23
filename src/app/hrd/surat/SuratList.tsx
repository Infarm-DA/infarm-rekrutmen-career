'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { JenisSurat } from '@prisma/client';
import KonfirmasiKirim from '../_ui/KonfirmasiKirim';
import { sebabSuratGagal } from '@/lib/sebab-surat';
import { kelasTombol } from '../_ui/Tombol';
import { useTahanKeluar } from '../_ui/useTahanKeluar';
import { fetchAtauGagal } from '@/lib/fetch-aman';

/**
 * Daftar surat yang gagal terkirim, beserta tombol kirim ulang.
 *
 * Pengiriman berkelompok dijalankan SATU PER SATU dari sini, bukan dititipkan
 * ke server sekaligus. Alasannya batas umur function di Vercel: seratus surat
 * lewat SMTP jauh melewatinya, dan yang terpotong di tengah meninggalkan
 * separuh antrean tanpa kejelasan sudah terkirim atau belum. Dengan dicicil,
 * setiap surat punya hasilnya sendiri dan berhentinya proses tidak pernah
 * merusak apa pun.
 */

export type BarisSurat = {
  id: string;
  jenis: JenisSurat;
  judulJenis: string;
  /** Alamat yang akan dipakai Kirim ulang — alamat terkini (hotfix T001). */
  tujuan: string;
  /** Alamat yang dulu gagal, hanya kalau berbeda dari `tujuan`. */
  tujuanLama: string | null;
  percobaan: number;
  alasan: string | null;
  sebab: string | null;
  terakhirDicoba: string;
  testSessionId: string | null;
  nama: string | null;
  posisi: string | null;
  terbitkanLinkBaru: boolean;
};

type Hasil = { terkirim: boolean; catatan: string; linkBaruGagal?: boolean };

export default function SuratList({ baris }: { baris: BarisSurat[] }) {
  const router = useRouter();
  const [sedang, setSedang] = useState<string | null>(null);
  const [antre, setAntre] = useState<{ selesai: number; total: number } | null>(null);
  // C3 (audit 18 November 2026): pindah halaman di tengah "Kirim ulang semua"
  // menghentikan perulangannya tanpa kabar.
  useTahanKeluar(antre !== null, 'Surat sedang dikirim ulang. Tinggalkan halaman ini dan hentikan sisanya?');
  const [hasil, setHasil] = useState<Record<string, Hasil>>({});
  const [error, setError] = useState<string | null>(null);
  /**
   * Penegasan sebelum surat benar-benar dikirim ulang.
   *
   * `null` = tidak ada; `'SEMUA'` = seluruh daftar; selain itu id satu barisnya.
   * Lihat `KonfirmasiKirim`.
   */
  const [tanya, setTanya] = useState<string | null>(null);

  async function ulang(id: string): Promise<boolean> {
    setSedang(id);
    setError(null);

    const res = await fetchAtauGagal(`/api/hrd/surat/${id}`, { method: 'POST' });
    const json = await res.json().catch(() => ({}));
    setSedang(null);

    if (!res.ok) {
      setError(json.message ?? 'Pengiriman ulang gagal.');
      return false;
    }

    setHasil((h) => ({
      ...h,
      [id]: { terkirim: json.terkirim, catatan: json.catatan, linkBaruGagal: json.linkBaruGagal },
    }));
    return Boolean(json.terkirim);
  }

  async function ulangSemua() {
    setError(null);
    setAntre({ selesai: 0, total: baris.length });

    for (const [i, b] of baris.entries()) {
      // Yang sudah berhasil pada putaran ini dilewati kalau tombol ditekan dua
      // kali — mengulangi undangan tes yang sudah sampai berarti mematikan link
      // yang baru saja diterima kandidat.
      if (hasil[b.id]?.terkirim) {
        setAntre({ selesai: i + 1, total: baris.length });
        continue;
      }
      await ulang(b.id);
      setAntre({ selesai: i + 1, total: baris.length });
    }

    setAntre(null);
    router.refresh();
  }

  const sisa = baris.filter((b) => !hasil[b.id]?.terkirim).length;

  return (
    <div className="mt-6 flex flex-col gap-4">
      {/* Contoh pola halaman 23 November 2026: peringatan "link baru" disebut
          SEKALI di sini (beserta jumlahnya), bukan kotak kuning di tiap kartu.
          Tiap kartu tetap memberi tanda kecil di samping tombolnya, jadi
          peringatannya masih terbaca SEBELUM tombol ditekan. */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-jendela-garis-kartu bg-white px-6 py-5">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="text-[28px] font-bold leading-8 tabular-nums text-jendela-teks">{sisa}</span>
            <span className="text-dasar text-jendela-abu">surat menunggu dikirim ulang</span>
          </div>
          {baris.some((b) => b.terbitkanLinkBaru && !hasil[b.id]) && (
            <p className="m-0 mt-1 text-isi text-jendela-kurang">
              <strong>{baris.filter((b) => b.terbitkanLinkBaru && !hasil[b.id]).length} di antaranya membuat link baru</strong>{' '}
              saat dikirim ulang, dan link lamanya langsung mati. Jangan kirim ulang kalau kandidat sudah menerima linknya lewat
              jalan lain.
            </p>
          )}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {antre && (
            <span className="text-isi text-tinta-redup tabular-nums">
              {antre.selesai} dari {antre.total}…
            </span>
          )}
          <button
            onClick={() => setTanya('SEMUA')}
            disabled={Boolean(sedang) || Boolean(antre) || sisa === 0}
            className={kelasTombol('utama', 'sedang')}
          >
            {antre ? 'Mengirim…' : 'Kirim ulang semua'}
          </button>
          <button
            onClick={() => router.refresh()}
            disabled={Boolean(antre)}
            className={kelasTombol('sekunder', 'sedang')}
          >
            Muat ulang
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">
          {error}
        </p>
      )}

      <ul className="flex flex-col gap-3">
        {baris.map((b) => {
          const h = hasil[b.id];
          return (
            <li
              key={b.id}
              className={`rounded-xl border bg-white p-4 shadow-kartu ${
                h?.terkirim ? 'border-brand-200' : 'border-zinc-100'
              }`}
            >
              <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
                <div className="min-w-0 flex-1">
                  <p className="m-0 text-[15px] font-semibold leading-[22px] text-jendela-teks">
                    {b.nama ?? b.tujuan}
                    {b.posisi && (
                      <span className="ml-2 font-normal text-tinta-redup">· {b.posisi}</span>
                    )}
                  </p>
                  <p className="mt-0.5 text-isi text-tinta-redup">
                    {b.judulJenis} → <span className="break-all">{b.tujuan}</span>
                  </p>
                  {b.tujuanLama && (
                    <p className="mt-0.5 text-meta text-tinta-redup">
                      Sebelumnya gagal ke <span className="break-all">{b.tujuanLama}</span>.
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {b.terbitkanLinkBaru && !h && (
                    <span className="text-meta font-semibold text-jendela-kurang">membuat link baru</span>
                  )}
                  {b.testSessionId && (
                    <Link
                      href={`/hrd/sessions/${b.testSessionId}`}
                      className={kelasTombol('sekunder')}
                    >
                      Buka sesinya
                    </Link>
                  )}
                  <button
                    onClick={() => setTanya(b.id)}
                    disabled={Boolean(sedang) || Boolean(antre) || h?.terkirim}
                    className={kelasTombol('utama')}
                  >
                    {sedang === b.id ? 'Mengirim…' : h?.terkirim ? 'Terkirim' : 'Kirim ulang'}
                  </button>
                </div>
              </div>

              <p className="mt-2 text-meta text-tinta-redup">
                Percobaan ke-{b.percobaan} · terakhir {b.terakhirDicoba}
              </p>

              <div className="mt-2 rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 text-meta text-zinc-600">
                {b.sebab === 'BELUM_DIATUR' ? (
                  'Pengaturan pengiriman email belum diisi.'
                ) : b.sebab === 'DITAHAN_UJI' ? (
                  // A8: surat ditahan staging bukan penolakan server — kalimat
                  // aplikasinya (siapa ditahan, daftar izin yang berlaku) langsung
                  // terbaca, tidak disembunyikan sebagai "rincian teknis".
                  <>
                    <p className="font-semibold">{sebabSuratGagal(b.alasan, b.sebab).ringkas}</p>
                    {/* Contoh 23 Nov: daftar izin staging (4 baris alamat) dilipat. */}
                    {b.alasan && (
                      <details className="mt-1">
                        <summary className="cursor-pointer text-tinta-redup">Kenapa ditahan</summary>
                        <p className="mt-1">{b.alasan}</p>
                      </details>
                    )}
                  </>
                ) : b.alasan ? (
                  // T004: kalimat Indonesia; galat SMTP aslinya tetap bisa dibaca.
                  <>
                    <p>{sebabSuratGagal(b.alasan, b.sebab).ringkas}</p>
                    {sebabSuratGagal(b.alasan, b.sebab).teknis && (
                      <details className="mt-1">
                        <summary className="cursor-pointer text-tinta-redup">Rincian teknis</summary>
                        <p className="mt-1 break-all font-mono text-label">{sebabSuratGagal(b.alasan, b.sebab).teknis}</p>
                      </details>
                    )}
                  </>
                ) : (
                  'Penyebabnya tidak tercatat.'
                )}
              </div>

              {/* Peringatan ini muncul SEBELUM ditekan, bukan sesudah — sekali
                  link baru terbit, yang lama mati dan tidak bisa dikembalikan. */}
              {/* Kotak kuning "Kirim ulang membuat link baru…" di tiap kartu
                  dipindah ke ringkasan atas + tanda di samping tombol (contoh 23 Nov). */}

              {h && (
                <div
                  className={`mt-2 rounded-lg border p-2.5 text-meta ${
                    h.terkirim
                      ? 'border-brand-200 bg-brand-50 text-brand-800'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  <p>{h.catatan}</p>
                  {/* T006: link tes adalah kunci — tidak ditampilkan di sini. Di tab
                      Psikotes barisnya "Kirim link baru", dan Salin link tercatat. */}
                  {h.linkBaruGagal && (
                    <p className="mt-2 font-semibold">
                      Link baru sudah dibuat, tapi emailnya gagal. Kirim lewat WhatsApp dari tab Psikotes.
                    </p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {/**
       * Penegasan sebelum surat berangkat lagi.
       *
       * Di halaman ini ia menjawab pertanyaan yang lain daripada di layar
       * keputusan: seluruh baris di sini SUDAH pernah gagal, dan sebagian
       * gagalnya karena alamatnya memang keliru. Mengirim ulang ke alamat yang
       * sama akan gagal lagi — daftar penerimanya di jendela ini tempat
       * kekeliruan itu terlihat sebelum tombolnya ditekan.
       */}
      {tanya && (
        <KonfirmasiKirim
          judul={tanya === 'SEMUA' ? 'Kirim ulang semua surat?' : 'Kirim ulang surat ini?'}
          jenisSurat={
            tanya === 'SEMUA'
              ? 'surat yang sebelumnya gagal'
              : (baris.find((b) => b.id === tanya)?.judulJenis ?? 'surat')
          }
          penerima={(tanya === 'SEMUA'
            ? baris.filter((b) => !hasil[b.id]?.terkirim)
            : baris.filter((b) => b.id === tanya)
          ).map((b) => ({ nama: b.nama ?? '(nama belum tercatat)', email: b.tujuan }))}
          catatan={
            <>
              Seluruh surat ini <strong>pernah gagal terkirim</strong>. Kalau alasannya alamat yang
              keliru, mengirim ulang ke alamat yang sama akan gagal lagi. Betulkan dulu lewat
              Detail kandidat → Edit di Progress rekrutmen.
              {(tanya === 'SEMUA'
                ? baris.some((b) => b.terbitkanLinkBaru)
                : Boolean(baris.find((b) => b.id === tanya)?.terbitkanLinkBaru)) && (
                <>
                  {' '}
                  Sebagian di antaranya <strong>membuat link tes baru</strong>, dan link lama
                  ikut mati.
                </>
              )}
            </>
          }
          sedang={Boolean(sedang) || Boolean(antre)}
          labelLanjut={tanya === 'SEMUA' ? 'Ya, kirim ulang semua' : 'Ya, kirim ulang'}
          onBatal={() => setTanya(null)}
          onLanjut={() => {
            const pilih = tanya;
            setTanya(null);
            if (pilih === 'SEMUA') void ulangSemua();
            else if (pilih) void ulang(pilih).then(() => router.refresh());
          }}
        />
      )}
    </div>
  );
}
