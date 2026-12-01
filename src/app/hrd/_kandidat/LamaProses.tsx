import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import {
  bacaLamaProses,
  JUDUL_TAHAP_LAPORAN,
  ringkasPerTahap,
  tulisMenit,
} from '@/lib/laporan-lama-proses';
import { kelasTombol } from '../_ui/Tombol';
import { BagianHalaman, InfoHalaman, KELAS_KARTU_HALAMAN } from '../_ui/PolaHalaman';

/**
 * Kandidat → Laporan → "Lama proses per kandidat" (23 November 2026, permintaan
 * pemilik): tabel bergaya spreadsheet + unduh Excel (admin). Pembacanya SATU
 * dengan berkas Excel (`bacaLamaProses`). Satuan menit; di layar angka menit
 * diberi padanan "x hari y jam" sebagai tooltip.
 */

const BATAS_LAYAR = 300;
const angka = (m: number | null) => (m === null ? '' : m.toLocaleString('id-ID'));

export async function LamaProses({
  where,
  dari,
  sertakanUji,
  admin,
  alamat,
  unduh,
}: {
  where: Prisma.ApplicationWhereInput;
  dari: Date;
  sertakanUji: boolean;
  admin: boolean;
  /** Alamat halaman ini dengan `uji` diubah. */
  alamat: (uji: boolean) => string;
  /** Alamat unduh Excel dengan saringan yang sama. */
  unduh: string;
}) {
  const { baris, ujiDisaring } = await bacaLamaProses({ where, dari, sertakanUji });
  const ringkas = ringkasPerTahap(baris);
  const tampil = baris.slice(0, BATAS_LAYAR);
  const th = 'sticky top-0 z-10 whitespace-nowrap border-b border-r border-jendela-garis-kartu bg-jendela-latar px-2.5 py-2 text-left text-meta font-semibold text-jendela-abu';
  const td = 'whitespace-nowrap border-b border-r border-jendela-garis-bagian px-2.5 py-1.5 text-isi';

  return (
    <BagianHalaman
      skala="s05"
      className="mt-6"
      judul="Lama proses per kandidat"
      inti="Berapa menit tiap kandidat berada di setiap tahap, dari masuk ke tahap itu sampai pindah ke tahap berikutnya."
      kanan={
        <>
          <Link href={alamat(!sertakanUji)} className="text-isi font-medium text-brand-700">
            {sertakanUji ? 'Sembunyikan data uji' : `Sertakan data uji (${ujiDisaring})`}
          </Link>
          {admin && (
            <a href={unduh} className={kelasTombol('utama')} download>
              Unduh Excel
            </a>
          )}
        </>
      }
    >
      <div className={`${KELAS_KARTU_HALAMAN} overflow-x-auto`}>
        <table className="w-full border-collapse text-isi">
          <thead>
            <tr>
              {['Tahap', 'Kandidat', 'Median', 'Rata-rata', 'Terlama'].map((k) => (
                <th key={k} className="border-b border-jendela-garis-kepala px-4 py-2 text-left text-meta font-semibold text-jendela-abu">
                  {k}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ringkas.map((r) => (
              <tr key={r.judul}>
                <td className="border-b border-jendela-garis-bagian px-4 py-2 font-semibold text-jendela-teks">{r.judul}</td>
                <td className="border-b border-jendela-garis-bagian px-4 py-2 tabular-nums">{r.n}</td>
                {[r.median, r.rata, r.terlama].map((m, i) => (
                  <td key={i} className="border-b border-jendela-garis-bagian px-4 py-2 tabular-nums">
                    {m === null ? <span className="text-jendela-samar">—</span> : (
                      <>
                        {angka(m)} menit <span className="text-meta text-jendela-abu">({tulisMenit(m)})</span>
                      </>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={`${KELAS_KARTU_HALAMAN} mt-3 max-h-[560px] overflow-auto`}>
        {baris.length === 0 ? (
          <p className="m-0 p-6 text-isi text-jendela-abu">
            Tidak ada lamaran masuk dalam periode ini{!sertakanUji && ujiDisaring > 0 ? ` (selain ${ujiDisaring} data uji yang disaring)` : ''}.
          </p>
        ) : (
          // Tanpa gulir ke samping (permintaan pemilik 23 November 2026): teks digabung per kolom —
          // lowongan di bawah nama, sumber di bawah tanggal, status + alasan + jam riwayat satu kolom.
          // Berkas Excel tetap memuat setiap kolom terpisah.
          <table className="w-full table-fixed border-collapse">
            {/* Lebar kolom tetap (24 November 2026): tanpa ini kolom Kandidat mengambil sisa ruang
                dan angka menit terdorong jauh ke kanan. */}
            <colgroup>
              <col className="w-[24%]" />
              <col className="w-[9%]" />
              {JUDUL_TAHAP_LAPORAN.map((k) => (
                <col key={k} className="w-[7%]" />
              ))}
              <col className="w-[7%]" />
              <col className="w-[25%]" />
            </colgroup>
            <thead>
              <tr>
                <th className={th}>Kandidat</th>
                <th className={th}>Masuk</th>
                {JUDUL_TAHAP_LAPORAN.map((k) => (
                  <th key={k} className={`${th} text-right`}>
                    {k === 'Psikotes & tes teknis' ? 'Psikotes' : k}
                  </th>
                ))}
                <th className={`${th} text-right`}>Total</th>
                <th className={th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {tampil.map((b) => (
                <tr key={b.id} className="align-top hover:bg-jendela-panel">
                  <td className={`${td} whitespace-normal`}>
                    <span className="block font-semibold text-jendela-teks">
                      {b.nama}
                      {b.uji && <span className="ml-1.5 rounded bg-zinc-100 px-1.5 text-label font-semibold text-zinc-600">uji</span>}
                    </span>
                    <span className="block text-meta text-jendela-abu">
                      {b.lowongan}
                      {b.departemen ? ` · ${b.departemen}` : ''}
                    </span>
                  </td>
                  <td className={td}>
                    <span className="block tabular-nums">
                      {b.masuk.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Jakarta' })}
                    </span>
                    <span className="block text-meta text-jendela-abu">{b.sumber}</span>
                  </td>
                  {[...b.menit, b.total].map((m, i) => (
                    <td key={i} title={m === null ? undefined : tulisMenit(m)} className={`${td} text-right tabular-nums ${i === 5 ? 'font-semibold' : ''}`}>
                      {angka(m)}
                    </td>
                  ))}
                  <td className={`${td} whitespace-normal`}>
                    <span className="block">
                      {b.hasil === 'Keluar'
                        ? `Keluar${b.keluarDi ? ` di ${b.keluarDi}` : ''}`
                        : b.hasil === 'Bergabung'
                          ? 'Bergabung'
                          : b.tahapSekarang}
                    </span>
                    {(b.alasan || b.jam !== 'Tercatat') && (
                      <span className="block text-meta text-jendela-abu">
                        {b.alasan}
                        {b.alasan && b.jam !== 'Tercatat' ? ' · ' : ''}
                        {b.jam !== 'Tercatat' && <span className="text-amber-800">jam {b.jam.toLowerCase()}</span>}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <InfoHalaman>
        {baris.length > BATAS_LAYAR ? `Menampilkan ${BATAS_LAYAR} lamaran terbaru dari ${baris.length}; berkas Excel memuat semuanya. ` : ''}
        Kolom tahap dan Total dalam menit. Periode menurut tanggal lamaran masuk. 1 hari = 1.440 menit; arahkan tetikus ke angka untuk padanan hari & jam. Total proses bisa lebih panjang dari jumlah kolom tahap (waktu di Cadangan).
        {!admin && ' Unduh Excel khusus admin.'}
      </InfoHalaman>
    </BagianHalaman>
  );
}
