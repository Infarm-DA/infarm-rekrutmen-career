'use client';

import { useState } from 'react';

/**
 * Hasil Kraepelin bentuk KOTAK.
 *
 * Yang dibaca lebih dulu adalah angka ketelitiannya (berapa persen benar dari
 * yang dikerjakan), bukan jumlah totalnya — kandidat yang mengerjakan 80 soal
 * dengan 40 benar tidak lebih baik daripada yang mengerjakan 45 dengan 40
 * benar. Jumlah total sangat bergantung pada seberapa lama pengawas menjalankan
 * tesnya, dan itu di luar kendali kandidat.
 *
 * Grafik per bagian menyusul di bawahnya. Ia hanya bisa digambar kalau pengawas
 * memberi aba-aba "pindah" — tanpa itu seluruh pengerjaan jadi satu bagian dan
 * naik-turunnya tidak terlihat.
 *
 * Semua angka di sini hitungan mentah. Penamaan panker/tianker/janker/hanker
 * menunggu lembar kerja resmi HRD.
 */

export type TitikSegmen = {
  nomor: number;
  dariSoal: number;
  sampaiSoal: number;
  dikerjakan: number;
  benar: number;
  salah: number;
};

/** Satu-satunya warna data. Lolos pemeriksaan kontras & chroma di atas latar terang. */
const WARNA = '#00843b';

const L = 800;
const T = 240;
const KIRI = 40;
const KANAN = 16;
const ATAS = 16;
const BAWAH = 34;

export function KraepelinGridProfile({
  segmen,
  jumlahSoal,
  dikerjakan,
  benar,
  salah,
  akurasi,
  belumDijawab,
  jumlahPindah,
  soalTerakhir,
}: {
  segmen: TitikSegmen[];
  jumlahSoal: number;
  dikerjakan: number;
  benar: number;
  salah: number;
  akurasi: number;
  belumDijawab: number;
  jumlahPindah: number;
  soalTerakhir: number;
}) {
  const [lihatTabel, setLihatTabel] = useState(false);
  const [sorot, setSorot] = useState<number | null>(null);

  const adaGrafik = segmen.length >= 2;

  const nilai = segmen.map((s) => s.benar);
  const maks = Math.max(1, ...nilai);
  const rata = nilai.length > 0 ? nilai.reduce((a, b) => a + b, 0) / nilai.length : 0;

  const lebarPlot = L - KIRI - KANAN;
  const tinggiPlot = T - ATAS - BAWAH;
  const lebarSlot = lebarPlot / Math.max(1, segmen.length);
  // Jarak 2px antar batang; batang tipis lebih mudah dibandingkan daripada blok
  // tebal yang saling menempel.
  const lebarBatang = Math.max(3, Math.min(48, lebarSlot - 2));

  const y = (v: number) => ATAS + tinggiPlot - (v / maks) * tinggiPlot;
  const xSlot = (i: number) => KIRI + i * lebarSlot;

  // Garis bantu sumbu Y: 4 tingkat, dibulatkan supaya angkanya tidak berkoma.
  const tingkat = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maks * f));
  const tingkatUnik = [...new Set(tingkat)];

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">Hasil Kraepelin (bentuk kotak)</h2>
      <p className="mt-1 text-xs text-slate-500">
        Yang diukur adalah ketelitian membaca: menemukan dua angka bergaris bawah di antara
        pengecoh, lalu menjumlahkannya.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Angka besar label="Ketelitian" nilai={`${akurasi}%`} catatan={`${benar} dari ${dikerjakan}`} />
        <Angka label="Dikerjakan" nilai={String(dikerjakan)} catatan={`dari ${jumlahSoal} soal`} />
        <Angka label="Benar" nilai={String(benar)} />
        <Angka label="Salah" nilai={String(salah)} />
      </div>

      {adaGrafik ? (
        <>
          <h3 className="mt-6 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Jumlah benar per bagian
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Satu bagian = jarak antara dua aba-aba &quot;pindah&quot; dari pengawas. Yang dibaca
            bentuknya: naik di awal berarti pemanasan, turun di akhir berarti kelelahan,
            naik-turun tak beraturan berarti kurang stabil.
          </p>

          <div className="mt-3 overflow-x-auto">
            <svg
              viewBox={`0 0 ${L} ${T}`}
              className="h-auto w-full min-w-[480px]"
              role="img"
              aria-label={`Grafik jumlah benar pada ${segmen.length} bagian pengerjaan.`}
            >
              {tingkatUnik.map((v) => (
                <g key={v}>
                  <line
                    x1={KIRI}
                    x2={L - KANAN}
                    y1={y(v)}
                    y2={y(v)}
                    stroke="#e2e8f0"
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                  />
                  <text
                    x={KIRI - 8}
                    y={y(v) + 4}
                    textAnchor="end"
                    className="fill-slate-400"
                    style={{ fontSize: 11, fontVariantNumeric: 'tabular-nums' }}
                  >
                    {v}
                  </text>
                </g>
              ))}

              {/* Garis putus-putus khusus untuk rujukan, bukan untuk data. */}
              <line
                x1={KIRI}
                x2={L - KANAN}
                y1={y(rata)}
                y2={y(rata)}
                stroke="#94a3b8"
                strokeWidth={1}
                strokeDasharray="5 4"
                vectorEffect="non-scaling-stroke"
              />
              <text
                x={L - KANAN}
                y={y(rata) - 5}
                textAnchor="end"
                className="fill-slate-500"
                style={{ fontSize: 11 }}
              >
                rata-rata {Math.round(rata * 10) / 10}
              </text>

              {segmen.map((s, i) => {
                const tinggi = Math.max(0, ATAS + tinggiPlot - y(s.benar));
                return (
                  <rect
                    key={s.nomor}
                    x={xSlot(i) + (lebarSlot - lebarBatang) / 2}
                    y={y(s.benar)}
                    width={lebarBatang}
                    height={tinggi}
                    rx={Math.min(4, lebarBatang / 2)}
                    fill={WARNA}
                    opacity={sorot === null || sorot === i ? 1 : 0.45}
                  />
                );
              })}

              {/* Bidang tangkap menutupi seluruh slot, bukan cuma batangnya —
                  batang pendek nyaris tidak bisa disentuh kalau tidak begini. */}
              {segmen.map((s, i) => (
                <rect
                  key={`hit-${s.nomor}`}
                  x={xSlot(i)}
                  y={ATAS}
                  width={lebarSlot}
                  height={tinggiPlot}
                  fill="transparent"
                  onMouseEnter={() => setSorot(i)}
                  onMouseLeave={() => setSorot(null)}
                >
                  <title>
                    {`Bagian ${s.nomor} (soal ${s.dariSoal}–${s.sampaiSoal}): ` +
                      `${s.benar} benar, ${s.salah} salah, ${s.dikerjakan} dikerjakan`}
                  </title>
                </rect>
              ))}

              {segmen.map((s, i) =>
                // Label langsung hanya pada bagian pertama, terakhir, dan yang
                // sedang disorot. Angka di setiap batang membuat grafiknya jadi
                // tabel yang sulit dibaca.
                i === 0 || i === segmen.length - 1 || sorot === i ? (
                  <text
                    key={`lbl-${s.nomor}`}
                    x={xSlot(i) + lebarSlot / 2}
                    y={T - BAWAH + 16}
                    textAnchor="middle"
                    className="fill-slate-500"
                    style={{ fontSize: 11, fontVariantNumeric: 'tabular-nums' }}
                  >
                    {s.nomor}
                  </text>
                ) : null,
              )}

              <text
                x={KIRI + lebarPlot / 2}
                y={T - 4}
                textAnchor="middle"
                className="fill-slate-400"
                style={{ fontSize: 10 }}
              >
                bagian ke-
              </text>
            </svg>
          </div>

          <button
            type="button"
            onClick={() => setLihatTabel((v) => !v)}
            className="mt-2 text-xs text-slate-500 underline"
          >
            {lihatTabel ? 'Sembunyikan tabel' : 'Lihat sebagai tabel'}
          </button>

          {lihatTabel ? (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-1 pr-3 font-medium">Bagian</th>
                    <th className="py-1 pr-3 font-medium">Soal</th>
                    <th className="py-1 pr-3 text-right font-medium">Dikerjakan</th>
                    <th className="py-1 pr-3 text-right font-medium">Benar</th>
                    <th className="py-1 text-right font-medium">Salah</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {segmen.map((s) => (
                    <tr key={s.nomor} className="border-b border-slate-100">
                      <td className="py-1 pr-3">{s.nomor}</td>
                      <td className="py-1 pr-3">
                        {s.dariSoal}–{s.sampaiSoal}
                      </td>
                      <td className="py-1 pr-3 text-right">{s.dikerjakan}</td>
                      <td className="py-1 pr-3 text-right">{s.benar}</td>
                      <td className="py-1 text-right">{s.salah}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </>
      ) : (
        <p className="mt-6 rounded border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          Grafik per bagian tidak bisa dibuat: kandidat menandai &quot;pindah&quot;{' '}
          {jumlahPindah === 0 ? 'nol kali' : `hanya ${jumlahPindah} kali`}. Grafik butuh minimal dua
          bagian. Periksa apakah pengawas memberi aba-aba selama tes berlangsung.
        </p>
      )}

      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-1 border-t border-slate-200 pt-3 text-xs sm:grid-cols-3">
        <Baris label="Soal tersedia" nilai={String(jumlahSoal)} />
        <Baris label="Soal terakhir dibuka" nilai={soalTerakhir > 0 ? String(soalTerakhir) : '—'} />
        <Baris label="Belum dibuka" nilai={String(belumDijawab)} />
        <Baris label="Aba-aba pindah" nilai={`${jumlahPindah} kali`} />
        <Baris label="Jumlah bagian" nilai={String(Math.max(1, segmen.length))} />
      </dl>

      <p className="mt-4 rounded border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
        Belum ada tabel norma untuk bentuk ini, jadi tidak ada kategori tinggi/sedang/rendah.
        Bandingkan antar kandidat pada lowongan dan sesi yang sama — jumlah soal yang sempat
        dikerjakan sangat bergantung pada berapa lama pengawas menjalankan tesnya.
      </p>
    </div>
  );
}

function Angka({
  label,
  nilai,
  catatan,
  besar,
}: {
  label: string;
  nilai: string;
  catatan?: string;
  besar?: boolean;
}) {
  return (
    <div className="rounded border border-slate-200 p-3">
      <p className="text-xs text-slate-500">{label}</p>
      {/* Angka utama sengaja TANPA tabular-nums: bentuk proporsional lebih enak
          dibaca saat berdiri sendiri; tabular hanya untuk yang berjajar. */}
      <p className={`mt-1 font-semibold text-slate-900 ${besar ? 'text-2xl' : 'text-xl'}`}>
        {nilai}
      </p>
      {catatan ? <p className="mt-0.5 text-xs text-slate-400">{catatan}</p> : null}
    </div>
  );
}

function Baris({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-slate-500">{label}</dt>
      <dd className="tabular-nums text-slate-900">{nilai}</dd>
    </div>
  );
}
