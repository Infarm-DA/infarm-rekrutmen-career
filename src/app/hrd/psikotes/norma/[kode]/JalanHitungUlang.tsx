'use client';

import { Tombol } from '../../../_ui/Tombol';
import { useHitungUlang } from './useHitungUlang';

/**
 * Bilah "hitung ulang belum selesai" + "Lanjutkan" di kepala halaman Norma &
 * tafsir. Jalannya dibaca server (`jalanTerbuka()`); yang dilanjutkan adalah
 * jalan YANG SAMA, dengan rentang & pilihan yang tercatat saat ia dimulai.
 */
export default function JalanHitungUlang({
  kode,
  bolehUbah,
  jalan,
}: {
  kode: string;
  bolehUbah: boolean;
  jalan: { id: string; dari: string; sampai: string; perbaruiTerkirim: boolean; sisa: number; oleh: string; versi: string };
}) {
  const h = useHitungUlang(kode);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-isi text-amber-900">
      <span>
        {h.kemajuan
          ? h.berjalan
            ? `Menghitung ulang… ${h.kemajuan.diproses} hasil selesai.`
            : h.kemajuan.selesai
              ? `Hitung ulang selesai: ${h.kemajuan.diproses} hasil.`
              : `Dihentikan setelah ${h.kemajuan.diproses} hasil — sisanya bisa dilanjutkan.`
          : `Hitung ulang ke ${jalan.versi} oleh ${jalan.oleh} (selesai dikerjakan ${jalan.dari} s.d. ${jalan.sampai}) belum selesai — ` +
            `${jalan.sisa} hasil belum memakai versi ini. Hasil yang sudah dikirim ke user ${jalan.perbaruiTerkirim ? 'ikut diperbarui' : 'tidak diubah'}.`}
        {h.galat && <span className="block text-rose-700">{h.galat}</span>}
        {(h.kemajuan?.gagal.length ?? 0) > 0 && <span className="block text-rose-700">Gagal: {h.kemajuan!.gagal.join(', ')}.</span>}
      </span>
      {bolehUbah &&
        (h.berjalan ? (
          <Tombol onClick={h.hentikan}>Hentikan</Tombol>
        ) : (
          !h.kemajuan?.selesai && (
            <Tombol varian="utama" onClick={() => h.jalankan(jalan.id)}>
              Lanjutkan hitung ulang
            </Tombol>
          )
        ))}
    </div>
  );
}
