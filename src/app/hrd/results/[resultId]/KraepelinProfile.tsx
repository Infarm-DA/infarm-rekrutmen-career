'use client';

import { useState } from 'react';
import { PUTIH, ZINC } from '@/lib/warna';

/**
 * Hasil Kraepelin: grafik kerja beserta angka ringkasnya.
 *
 * Grafiknya yang utama, bukan pelengkap. Kraepelin tidak menghasilkan satu
 * angka yang bisa dibaca sendirian — yang dibaca psikolog adalah BENTUKNYA:
 * naik di awal (pemanasan), turun di akhir (kelelahan), atau naik-turun liar
 * (kestabilan). Karena itu ia digambar besar di atas, dan angka-angkanya
 * menyusul di bawah sebagai pendukung.
 *
 * Semua angka di sini adalah hitungan mentah. Penamaan panker/tianker/janker/
 * hanker menunggu lembar kerja resmi HRD — engine sengaja tidak memilih sendiri
 * di antara definisi yang berbeda-beda antar sumber.
 */

export type TitikKurva = {
  kolom: number;
  benar: number;
  salah: number;
  dikerjakan: number;
};

/** Satu-satunya warna data. Lolos pemeriksaan kontras & chroma di atas latar terang. */
// Netral, bukan hijau (aturan F, M3): hijau berarti merek & tombol utama.
const WARNA = ZINC[600];

// Bidang gambar. Ruang bawah menyediakan tempat label sumbu X, supaya kartunya
// tidak perlu menggulir sendiri untuk menampilkan angka kolom.
const L = 800;
const T = 260;
const KIRI = 40;
const KANAN = 16;
const ATAS = 16;
const BAWAH = 30;

export function KraepelinProfile({
  kurva,
  rataRata,
  puncak,
  terendah,
  rentang,
  totalBenar,
  totalSalah,
  totalDikerjakan,
  persenBenar,
  kolomTersedia,
  kolomDikerjakan,
  tempoDetik,
}: {
  kurva: TitikKurva[];
  rataRata: number;
  puncak: number;
  terendah: number;
  rentang: number;
  totalBenar: number;
  totalSalah: number;
  totalDikerjakan: number;
  persenBenar: number | null;
  kolomTersedia: number;
  kolomDikerjakan: number;
  tempoDetik: number | null;
}) {
  const [sorot, setSorot] = useState<number | null>(null);
  const [tabel, setTabel] = useState(false);

  if (kurva.length === 0) {
    return (
      <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-isi text-amber-900">
        Tidak ada kolom yang terhitung, jadi grafik kerjanya tidak bisa digambar.
      </p>
    );
  }

  // Sumbu Y dibulatkan ke atas ke kelipatan 5 supaya garis bantunya jatuh di
  // angka bulat — pembaca tidak perlu menaksir posisi 17,5.
  const atasSkala = Math.max(5, Math.ceil(puncak / 5) * 5);
  const lebar = L - KIRI - KANAN;
  const tinggi = T - ATAS - BAWAH;

  const x = (i: number) =>
    KIRI + (kurva.length === 1 ? lebar / 2 : (i / (kurva.length - 1)) * lebar);
  const y = (v: number) => ATAS + tinggi - (v / atasSkala) * tinggi;

  const garis = kurva.map((t, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(t.benar)}`).join(' ');

  const iPuncak = kurva.findIndex((t) => t.benar === puncak);
  const iTerendah = kurva.findIndex((t) => t.benar === terendah);

  const tikY = [0, atasSkala / 4, atasSkala / 2, (atasSkala * 3) / 4, atasSkala];

  // Label sumbu X dijarangkan supaya tidak bertumpuk pada 50 kolom.
  const langkahX = Math.max(1, Math.ceil(kurva.length / 10));

  const titikSorot = sorot === null ? null : kurva[sorot];

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-zinc-100 bg-white shadow-kartu p-5">
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-semibold text-tinta">Grafik kerja</h3>
          <p className="text-meta text-tinta-redup">
            Jumlah jawaban benar tiap kolom, kolom 1 sampai {kurva.length}
            {tempoDetik ? ` · ${tempoDetik} detik per kolom` : ''}
          </p>
        </div>
        <p className="mb-4 text-isi text-tinta-redup">
          Yang dibaca dari sini bentuknya, bukan satu titiknya: naik di awal berarti pemanasan,
          menurun di akhir berarti kelelahan, naik-turun tajam berarti kerjanya kurang stabil.
        </p>

        <div className="relative">
          <svg
            viewBox={`0 0 ${L} ${T}`}
            className="w-full"
            role="img"
            aria-label={`Grafik kerja: jumlah benar per kolom, dari ${terendah} sampai ${puncak}, rata-rata ${rataRata}`}
          >
            {/* Garis bantu — tipis, solid, satu langkah dari latar. */}
            {tikY.map((v) => (
              <g key={v}>
                <line
                  x1={KIRI}
                  x2={L - KANAN}
                  y1={y(v)}
                  y2={y(v)}
                  stroke={ZINC[200]}
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
                <text
                  x={KIRI - 8}
                  y={y(v) + 4}
                  textAnchor="end"
                  className="fill-zinc-400 text-label tabular-nums"
                >
                  {Math.round(v)}
                </text>
              </g>
            ))}

            {/* Garis rata-rata. Putus-putus DENGAN SENGAJA: ia memang ambang
                rujukan, bukan garis bantu — dan itulah satu-satunya hal yang
                boleh digambar putus-putus di sini. */}
            <line
              x1={KIRI}
              x2={L - KANAN}
              y1={y(rataRata)}
              y2={y(rataRata)}
              stroke={ZINC[400]}
              strokeWidth={1}
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />
            <text
              x={L - KANAN}
              y={y(rataRata) - 6}
              textAnchor="end"
              className="fill-zinc-500 text-label"
            >
              rata-rata {rataRata}
            </text>

            {/* Label kolom di sumbu X. */}
            {kurva.map((t, i) =>
              i % langkahX === 0 || i === kurva.length - 1 ? (
                <text
                  key={t.kolom}
                  x={x(i)}
                  y={T - 10}
                  textAnchor="middle"
                  className="fill-zinc-400 text-label tabular-nums"
                >
                  {t.kolom}
                </text>
              ) : null,
            )}

            <path
              d={garis}
              fill="none"
              stroke={WARNA}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />

            {/* Hanya dua titik yang diberi penanda tetap: yang tertinggi dan
                yang terendah. Titik pada setiap kolom akan jadi kekacauan dan
                tidak terbaca siapa pun. Cincin putih menjaganya tetap terlihat
                saat bersinggungan dengan garisnya. */}
            {[iPuncak, iTerendah].map((i, n) =>
              i >= 0 ? (
                <circle
                  key={n}
                  cx={x(i)}
                  cy={y(kurva[i].benar)}
                  r={4.5}
                  fill={WARNA}
                  stroke={PUTIH}
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                />
              ) : null,
            )}

            {/* Garis bidik saat ditunjuk. */}
            {sorot !== null && (
              <>
                <line
                  x1={x(sorot)}
                  x2={x(sorot)}
                  y1={ATAS}
                  y2={ATAS + tinggi}
                  stroke={ZINC[300]}
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
                <circle
                  cx={x(sorot)}
                  cy={y(kurva[sorot].benar)}
                  r={4.5}
                  fill={WARNA}
                  stroke={PUTIH}
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                />
              </>
            )}

            {/* Bidang tangkap menutupi seluruh plot, jadi tidak perlu membidik
                titik selebar 9px. */}
            <rect
              x={KIRI}
              y={ATAS}
              width={lebar}
              height={tinggi}
              fill="transparent"
              onMouseMove={(e) => {
                const kotak = e.currentTarget.getBoundingClientRect();
                const bagian = (e.clientX - kotak.left) / kotak.width;
                const i = Math.round(bagian * (kurva.length - 1));
                setSorot(Math.max(0, Math.min(kurva.length - 1, i)));
              }}
              onMouseLeave={() => setSorot(null)}
            />
          </svg>

          {titikSorot && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-xl border border-zinc-100 bg-white shadow-kartu px-2.5 py-1.5 text-meta"
              style={{
                left: `${(x(sorot!) / L) * 100}%`,
                top: `${((y(titikSorot.benar) - 10) / T) * 100}%`,
              }}
            >
              <p className="font-semibold text-tinta">Kolom {titikSorot.kolom}</p>
              <p className="tabular-nums text-zinc-600">
                {titikSorot.benar} benar · {titikSorot.salah} salah
              </p>
            </div>
          )}
        </div>

        {/* Tampilan tabel wajib ada: nilainya tidak boleh hanya bisa diraih
            lewat menunjuk dengan tetikus. */}
        <button
          onClick={() => setTabel((v) => !v)}
          className="mt-3 text-meta font-medium text-tinta-redup underline"
        >
          {tabel ? 'Sembunyikan tabel' : 'Lihat sebagai tabel'}
        </button>

        {tabel && (
          <div className="mt-3 max-h-72 overflow-y-auto rounded-lg border border-zinc-200">
            <table className="w-full text-isi">
              <thead className="sticky top-0 bg-zinc-50 text-left text-label font-semibold uppercase tracking-kolom text-tinta-redup">
                <tr>
                  <th className="px-3 py-2 font-bold">Kolom</th>
                  <th className="px-3 py-2 font-bold">Dikerjakan</th>
                  <th className="px-3 py-2 font-bold">Benar</th>
                  <th className="px-3 py-2 font-bold">Salah</th>
                </tr>
              </thead>
              <tbody>
                {kurva.map((t) => (
                  <tr key={t.kolom} className="border-t border-zinc-100">
                    <td className="px-3 py-1.5 tabular-nums text-tinta-redup">{t.kolom}</td>
                    <td className="px-3 py-1.5 tabular-nums text-zinc-700">{t.dikerjakan}</td>
                    <td className="px-3 py-1.5 tabular-nums font-medium text-tinta">
                      {t.benar}
                    </td>
                    <td className="px-3 py-1.5 tabular-nums text-tinta-redup">{t.salah}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-zinc-100 bg-white shadow-kartu p-5">
        <h3 className="mb-1 font-semibold text-tinta">Angka ringkas</h3>
        <p className="mb-4 text-isi text-tinta-redup">
          Hitungan mentah, belum dinamai panker/tianker/janker/hanker — penamaannya menunggu
          lembar kerja HRD.
        </p>

        <dl className="grid gap-3 sm:grid-cols-3">
          <Angka label="Rata-rata per kolom" nilai={rataRata} />
          <Angka label="Kolom tertinggi" nilai={puncak} />
          <Angka label="Kolom terendah" nilai={terendah} />
          <Angka label="Selisih tertinggi–terendah" nilai={rentang} />
          <Angka label="Total benar" nilai={totalBenar} />
          <Angka label="Total salah" nilai={totalSalah} />
        </dl>

        <p className="mt-4 border-t border-zinc-100 pt-3 text-isi text-zinc-600">
          Dikerjakan <strong>{totalDikerjakan.toLocaleString('id-ID')}</strong> penjumlahan pada{' '}
          <strong>
            {kolomDikerjakan} dari {kolomTersedia}
          </strong>{' '}
          kolom
          {persenBenar !== null && (
            <>
              , <strong>{persenBenar}%</strong> di antaranya benar
            </>
          )}
          .
        </p>
      </section>
    </div>
  );
}

/**
 * Angka besar memakai lebar digit alami — `tabular-nums` membuat angka seperti
 * 121 terlihat renggang pada ukuran display. Lebar seragam hanya dipakai di
 * tempat angka berjajar tegak: tabel dan sumbu grafik.
 */
function Angka({ label, nilai }: { label: string; nilai: number }) {
  return (
    <div className="rounded-lg bg-zinc-50 p-3">
      <dt className="text-meta text-tinta-redup">{label}</dt>
      <dd className="mt-0.5 text-judul font-semibold leading-none text-tinta">
        {nilai.toLocaleString('id-ID')}
      </dd>
    </div>
  );
}
