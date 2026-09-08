'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { JenisSurat } from '@prisma/client';
import KonfirmasiKirim from '../_ui/KonfirmasiKirim';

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
  tujuan: string;
  percobaan: number;
  alasan: string | null;
  sebab: string | null;
  terakhirDicoba: string;
  testSessionId: string | null;
  nama: string | null;
  posisi: string | null;
  terbitkanLinkBaru: boolean;
};

type Hasil = { terkirim: boolean; catatan: string; linkBaru?: string };

export default function SuratList({ baris }: { baris: BarisSurat[] }) {
  const router = useRouter();
  const [sedang, setSedang] = useState<string | null>(null);
  const [antre, setAntre] = useState<{ selesai: number; total: number } | null>(null);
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

    const res = await fetch(`/api/hrd/surat/${id}`, { method: 'POST' });
    const json = await res.json().catch(() => ({}));
    setSedang(null);

    if (!res.ok) {
      setError(json.message ?? 'Pengiriman ulang gagal.');
      return false;
    }

    setHasil((h) => ({
      ...h,
      [id]: { terkirim: json.terkirim, catatan: json.catatan, linkBaru: json.linkBaru },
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
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold tabular-nums text-slate-800">{sisa}</span>
          <span className="text-sm text-slate-500">surat menunggu</span>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {antre && (
            <span className="text-sm text-slate-500 tabular-nums">
              {antre.selesai} dari {antre.total}…
            </span>
          )}
          <button
            onClick={() => setTanya('SEMUA')}
            disabled={Boolean(sedang) || Boolean(antre) || sisa === 0}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
          >
            {antre ? 'Mengirim…' : 'Kirim ulang semua'}
          </button>
          <button
            onClick={() => router.refresh()}
            disabled={Boolean(antre)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-slate-400 disabled:opacity-50"
          >
            Muat ulang
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <ul className="flex flex-col gap-3">
        {baris.map((b) => {
          const h = hasil[b.id];
          return (
            <li
              key={b.id}
              className={`rounded-2xl border bg-white p-4 shadow-sm ${
                h?.terkirim ? 'border-brand-300' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-800">
                    {b.nama ?? b.tujuan}
                    {b.posisi && (
                      <span className="ml-2 font-normal text-slate-500">· {b.posisi}</span>
                    )}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-500">
                    {b.judulJenis} → <span className="break-all">{b.tujuan}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {b.testSessionId && (
                    <Link
                      href={`/hrd/sessions/${b.testSessionId}`}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:text-brand-700"
                    >
                      Buka sesinya
                    </Link>
                  )}
                  <button
                    onClick={() => setTanya(b.id)}
                    disabled={Boolean(sedang) || Boolean(antre) || h?.terkirim}
                    className="rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
                  >
                    {sedang === b.id ? 'Mengirim…' : h?.terkirim ? 'Terkirim' : 'Kirim ulang'}
                  </button>
                </div>
              </div>

              <p className="mt-2 text-xs text-slate-500">
                Percobaan ke-{b.percobaan} · terakhir {b.terakhirDicoba}
              </p>

              <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-600">
                {b.sebab === 'BELUM_DIATUR'
                  ? 'Pengaturan pengiriman email belum diisi.'
                  : (b.alasan ?? 'Penyebabnya tidak tercatat.')}
              </p>

              {/* Peringatan ini muncul SEBELUM ditekan, bukan sesudah — sekali
                  link baru terbit, yang lama mati dan tidak bisa dikembalikan. */}
              {b.terbitkanLinkBaru && !h && (
                <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900">
                  Mengirim ulang undangan tes berarti <strong>menerbitkan link baru</strong>. Link
                  lama langsung tidak berlaku. Aman untuk surat yang gagal — kandidat memang belum
                  pernah memegangnya — tapi jangan ditekan kalau ternyata dia sudah menerimanya
                  lewat jalan lain.
                </p>
              )}

              {h && (
                <div
                  className={`mt-2 rounded-lg border p-2.5 text-xs ${
                    h.terkirim
                      ? 'border-brand-200 bg-brand-50 text-brand-700'
                      : 'border-amber-300 bg-amber-50 text-amber-900'
                  }`}
                >
                  <p>{h.catatan}</p>
                  {h.linkBaru && (
                    <>
                      <p className="mt-2 font-semibold">
                        Link baru sudah terbit tapi suratnya tetap gagal. Salin sekarang — link ini
                        tidak akan ditampilkan lagi:
                      </p>
                      <code className="mt-1 block break-all rounded border border-amber-300 bg-white p-2 text-[11px] text-slate-700">
                        {h.linkBaru}
                      </code>
                    </>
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
              keliru, mengirim ulang ke alamat yang sama akan gagal lagi — betulkan dulu lewat
              “Ubah data” di Progress rekrutmen.
              {(tanya === 'SEMUA'
                ? baris.some((b) => b.terbitkanLinkBaru)
                : Boolean(baris.find((b) => b.id === tanya)?.terbitkanLinkBaru)) && (
                <>
                  {' '}
                  Sebagian di antaranya <strong>menerbitkan link tes baru</strong>, dan link lama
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
