import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import {
  bacaLamaProses,
  JUDUL_TAHAP_LAPORAN,
  ringkasPerTahap,
  tulisJamKerja,
} from '@/lib/laporan-lama-proses';
import { kalimatHitungJamKerja } from '@/lib/pengaturan-aturan';
import { kelasTombol } from '../_ui/Tombol';
import { BagianHalaman, InfoHalaman, KELAS_KARTU_HALAMAN } from '../_ui/PolaHalaman';

/**
 * Kandidat → Laporan → "Lama proses per kandidat" (23 November 2026, permintaan
 * pemilik): tabel bergaya spreadsheet + unduh Excel (admin). Pembacanya SATU
 * dengan berkas Excel (`bacaLamaProses`). Satuan JAM KERJA (review HRD 1 Desember
 * 2026, #7 — dulu menit): di layar "2 hari 3 jam kerja", angka jamnya di tooltip.
 */

const BATAS_LAYAR = 300;
/** Angka jam kerja untuk tooltip — sama dengan kolom Excel. */
const angkaJam = (j: number) => `${j.toLocaleString('id-ID', { maximumFractionDigits: 1 })} jam kerja`;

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
  const { baris, ujiDisaring, kalimatLibur, jamKerja } = await bacaLamaProses({ where, dari, sertakanUji });
  const ringkas = ringkasPerTahap(baris);
  const tampil = baris.slice(0, BATAS_LAYAR);
  const th = 'sticky top-0 z-10 whitespace-nowrap border-b border-r border-jendela-garis-kartu bg-jendela-latar px-2.5 py-2 text-left text-meta font-semibold text-jendela-abu';
  // Sel yang boleh turun baris memakai `tdBungkus`, bukan `${tdBungkus}`: di Tailwind
  // `whitespace-nowrap` ditulis sesudah `whitespace-normal`, jadi yang kedua kalah dan "kurang dari 1
  // jam kerja" meluber ke kolom Status (temuan pemilik di produksi, 2 Desember 2026).
  const tdBungkus = 'border-b border-r border-jendela-garis-bagian px-2.5 py-1.5 text-isi';
  const td = `whitespace-nowrap ${tdBungkus}`;

  return (
    <BagianHalaman
      skala="s05"
      className="mt-6"
      judul="Lama proses per kandidat"
      inti="Berapa lama tiap kandidat berada di setiap tahap, dalam jam kerja, dari masuk ke tahap itu sampai pindah ke tahap berikutnya."
      kanan={
        <>
          <Link href={alamat(!sertakanUji)} className="text-isi font-medium text-brand-700">
            {sertakanUji ? 'Sembunyikan data uji' : `Sertakan data uji (${ujiDisaring} lamaran)`}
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
                  <td key={i} title={m === null ? undefined : angkaJam(m)} className="border-b border-jendela-garis-bagian px-4 py-2 tabular-nums">
                    {m === null ? <span className="text-jendela-samar">—</span> : tulisJamKerja(m, jamKerja)}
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
            {/* Review HRD 10 Desember 2026: laporan yang kosong KARENA semuanya data uji
                (staging) menyebut sebabnya dan jalan keluarnya, bukan "tidak ada lamaran". */}
            {!sertakanUji && ujiDisaring > 0
              ? `Semua ${ujiDisaring} lamaran di periode ini terhitung data uji, jadi laporannya kosong. Pilih "Sertakan data uji" di atas untuk melihatnya.`
              : 'Tidak ada lamaran masuk dalam periode ini.'}
          </p>
        ) : (
          // Tanpa gulir ke samping (permintaan pemilik 23 November 2026): teks digabung per kolom —
          // lowongan di bawah nama, sumber di bawah tanggal, status + alasan + jam riwayat satu kolom.
          // Berkas Excel tetap memuat setiap kolom terpisah.
          <table className="w-full table-fixed border-collapse">
            {/* Lebar kolom tetap (24 November 2026): tanpa ini kolom Kandidat mengambil sisa ruang
                dan angka terdorong jauh ke kanan. */}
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
                  <td className={`${tdBungkus}`}>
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
                  {[...b.jam, b.total].map((m, i) => (
                    <td key={i} title={m === null ? undefined : angkaJam(m)} className={`${tdBungkus} text-right text-meta ${i === 5 ? 'font-semibold' : ''}`}>
                      {m === null ? '' : tulisJamKerja(m, jamKerja)}
                    </td>
                  ))}
                  <td className={`${tdBungkus}`}>
                    <span className="block">
                      {b.hasil === 'Keluar'
                        ? `Keluar${b.keluarDi ? ` di ${b.keluarDi}` : ''}`
                        : b.hasil === 'Bergabung'
                          ? 'Bergabung'
                          : b.tahapSekarang}
                    </span>
                    {(b.alasan || b.riwayatJam !== 'Tercatat') && (
                      <span className="block text-meta text-jendela-abu">
                        {b.alasan}
                        {b.alasan && b.riwayatJam !== 'Tercatat' ? ' · ' : ''}
                        {b.riwayatJam !== 'Tercatat' && <span className="text-amber-800">jam {b.riwayatJam.toLowerCase()}</span>}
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
        Kolom tahap dan Total dalam jam kerja: {kalimatHitungJamKerja(jamKerja, ',')}. Periode menurut tanggal lamaran masuk. Arahkan tetikus ke angka untuk jam kerjanya. Total proses bisa lebih panjang dari jumlah kolom tahap (waktu di Cadangan). {kalimatLibur}
        {!admin && ' Unduh Excel khusus admin.'}
      </InfoHalaman>
    </BagianHalaman>
  );
}
