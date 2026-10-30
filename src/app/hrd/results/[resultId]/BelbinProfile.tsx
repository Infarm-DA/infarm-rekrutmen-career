import { BRAND, PUTIH, ZINC } from '@/lib/warna';
/**
 * Hasil Belbin: radar sembilan peran, tabel skor, dan keterangan tiga peran
 * teratas. Server component murni — SVG dirender di server.
 *
 * Mockup `Hasil-Belbin` (23 Oktober 2026, M3):
 *
 *  - **Garis LURUS antar sumbu**, cincin segi sembilan. Kurva Catmull-Rom yang
 *    dulu dipakai menggambar lengkungan di antara dua peran — padahal di antara
 *    dua peran tidak ada nilai, dan karena itu kartunya dulu butuh kalimat
 *    penjelas. Kalimat itu teks UI komponen ini (bukan tafsir), dan dibuang
 *    bersama lengkungannya.
 *  - **Label sumbu tidak terpotong**: kanvasnya diberi ruang di kiri-kanan, dan
 *    skornya ditulis di sebelah nama peran.
 *  - **Poligon HIJAU** mengikuti mockup (keputusan HRD 23 Oktober 2026);
 *    bilah proporsi tetap netral — skor Belbin ipsatif, tidak punya baik/buruk.
 *
 * Nama peran, kelebihan, dan "yang perlu diperhatikan" dari tafsir, apa adanya.
 */

export type BelbinRole = {
  dimension: string;
  name: string;
  total: number;
  rank: number | null;
};

export type BelbinTopRole = BelbinRole & {
  strengths: string[];
  weaknesses: string[];
};

// --- Geometri radar ---
const SIZE = 420;
const CENTER = SIZE / 2;
const RADIUS = 140;
const LABEL_GAP = 18;
const RING_STEP = 5;
/** Ruang di kiri & kanan kanvas untuk nama peran yang panjang. */
const TEPI = 90;

const SERIES = BRAND[600];
const GRID = ZINC[200];
const AXIS = ZINC[300];
const MUTED = ZINC[500];

/**
 * Batas atas radar. Dibulatkan ke kelipatan 5 di atas skor tertinggi, dengan
 * lantai 15 supaya profil yang datar tidak terlihat seperti mengisi penuh.
 * Skor Belbin tidak punya batas teoretis per peran selain total 70.
 */
function scaleMax(roles: BelbinRole[]) {
  const highest = Math.max(0, ...roles.map((r) => r.total));
  return Math.max(15, Math.ceil(highest / RING_STEP) * RING_STEP);
}

/** Nama panjang dipecah dua baris supaya tidak saling menabrak di tepi radar. */
function labelLines(name: string): string[] {
  if (name.length <= 13 || !name.includes(' ')) return [name];
  const parts = name.split(' ');
  const mid = Math.ceil(parts.length / 2);
  return [parts.slice(0, mid).join(' '), parts.slice(mid).join(' ')];
}

export function BelbinProfile({
  roles,
  topRoles,
  totalPoin,
  totalPoinSeharusnya,
  catatanIpsatif,
}: {
  roles: BelbinRole[];
  topRoles: BelbinTopRole[];
  totalPoin: number;
  totalPoinSeharusnya: number;
  /** Kalimat ipsatif di bawah judul kartu — hanya jendela Tinjau hasil (M3c). */
  catatanIpsatif?: string;
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
        <section className="rounded-xl border border-zinc-100 bg-white p-5 shadow-kartu">
          <h3 className="text-[15px] font-semibold text-tinta">Profil sembilan peran</h3>
          <p className="mt-0.5 text-meta text-tinta-redup">
            Total {totalPoin} dari {totalPoinSeharusnya} poin
            {totalPoin !== totalPoinSeharusnya && ' — tidak genap, periksa peringatan di atas'}
          </p>
          {catatanIpsatif && <p className="mt-0.5 text-meta text-tinta-redup">{catatanIpsatif}</p>}
          <RadarChart roles={roles} />
        </section>

        <section className="overflow-x-auto rounded-xl border border-zinc-100 bg-white p-5 shadow-kartu">
          <h3 className="mb-3 text-[15px] font-semibold text-tinta">Skor &amp; peringkat</h3>
          <table className="w-full text-isi">
            <thead className="border-b border-zinc-200 text-left text-label font-semibold uppercase tracking-kolom text-tinta-redup">
              <tr>
                <th className="py-2 pr-3">Peringkat</th>
                <th className="py-2 pr-3">Peran</th>
                <th className="py-2 pr-3 text-right">Poin</th>
                {/* Kolom bilah hilang di bawah 640px (audit tampilan ponsel,
                    30 Oktober 2026): ia mengulang angka Poin, dan di layar 320px
                    ia mendorong tabel lebih lebar dari kartunya. */}
                <th className="hidden w-[38%] py-2 sm:table-cell">Proporsi</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((r) => {
                const share = totalPoin > 0 ? (r.total / totalPoin) * 100 : 0;
                const isTop = (r.rank ?? 99) <= 3;
                return (
                  <tr key={r.dimension} className="border-b border-zinc-100 last:border-0">
                    <td className="py-2 pr-3 tabular-nums text-tinta-redup">{r.rank ?? '—'}</td>
                    <td className="py-2 pr-3">
                      <span className={isTop ? 'font-semibold' : ''}>{r.name}</span>{' '}
                      <span className="font-mono text-meta text-tinta-redup">{r.dimension}</span>
                    </td>
                    <td className={`py-2 pr-3 text-right tabular-nums ${isTop ? 'font-semibold' : 'font-medium'}`}>
                      {r.total}
                    </td>
                    <td className="hidden py-2 sm:table-cell">
                      {/* Bilah netral (aturan F) — satu warna untuk semua peran;
                          tiga teratas cukup ditandai huruf tebal. */}
                      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100" aria-hidden>
                        <div className="h-full rounded-full bg-zinc-500" style={{ width: `${share}%` }} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>

      <section>
        <h3 className="mb-3 text-label font-semibold uppercase tracking-label text-soil">
          Tiga peran terkuat
        </h3>
        <div className="grid gap-4 lg:grid-cols-3">
          {topRoles.map((r, i) => (
            <article key={r.dimension} className="rounded-xl border border-zinc-100 bg-white p-5 shadow-kartu">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="text-dasar font-semibold">{r.name}</h4>
                <span className="shrink-0 font-mono text-meta text-zinc-600">{r.dimension}</span>
              </div>
              <p className="mt-0.5 text-meta text-tinta-redup">
                Peringkat {r.rank ?? i + 1} · {r.total} poin
              </p>

              {r.strengths.length > 0 && (
                <>
                  <p className="mt-3 text-label font-semibold uppercase tracking-label text-zinc-700">
                    Kelebihan
                  </p>
                  <ul className="mt-1 space-y-1 text-isi text-zinc-700">
                    {r.strengths.map((s, j) => (
                      <li key={j} className="flex gap-2">
                        <span aria-hidden className="text-zinc-500">+</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {r.weaknesses.length > 0 && (
                <>
                  <p className="mt-3 text-label font-semibold uppercase tracking-label text-amber-800">
                    Yang perlu diperhatikan
                  </p>
                  <ul className="mt-1 space-y-1 text-isi text-zinc-700">
                    {r.weaknesses.map((s, j) => (
                      <li key={j} className="flex gap-2">
                        <span aria-hidden className="text-amber-700">−</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

/** Radar sembilan sumbu. Urutannya mengikuti urutan peran, bukan peringkat. */
function RadarChart({ roles }: { roles: BelbinRole[] }) {
  const ordered = [...roles].sort((a, b) => a.dimension.localeCompare(b.dimension));
  const max = scaleMax(ordered);
  const n = ordered.length;
  if (n < 3) return null;

  // Sumbu pertama menunjuk ke atas.
  const angleFor = (i: number) => (i / n) * Math.PI * 2 - Math.PI / 2;
  const pointAt = (i: number, value: number, radius = RADIUS) => {
    const r = (Math.min(value, max) / max) * radius;
    const a = angleFor(i);
    return { x: CENTER + r * Math.cos(a), y: CENTER + r * Math.sin(a) };
  };
  const poligon = (pts: Array<{ x: number; y: number }>) =>
    pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  // Cincin pada setiap kelipatan 5, supaya angkanya bisa dibaca dari grafik.
  const ringValues: number[] = [];
  for (let v = RING_STEP; v <= max; v += RING_STEP) ringValues.push(v);

  const dataPoints = ordered.map((role, i) => pointAt(i, role.total));
  const description = ordered.map((r) => `${r.name} ${r.total}`).join(', ');

  return (
    <svg
      viewBox={`${-TEPI} 0 ${SIZE + TEPI * 2} ${SIZE}`}
      className="mx-auto mt-2 h-auto w-full max-w-[560px]"
      role="img"
      aria-label={`Radar sembilan peran Belbin. ${description}.`}
    >
      {/* jaring — segi sembilan, sama lurusnya dengan garis profil */}
      {ringValues.map((value) => (
        <polygon
          key={value}
          points={poligon(ordered.map((_, i) => pointAt(i, value)))}
          fill="none"
          stroke={value === max ? AXIS : GRID}
          strokeWidth="1"
        />
      ))}

      {/* jari-jari */}
      {ordered.map((_, i) => {
        const a = angleFor(i);
        return (
          <line
            key={`spoke-${i}`}
            x1={CENTER}
            y1={CENTER}
            x2={CENTER + RADIUS * Math.cos(a)}
            y2={CENTER + RADIUS * Math.sin(a)}
            stroke={GRID}
            strokeWidth="1"
          />
        );
      })}

      {/* area profil — garis lurus antar titik skor */}
      <polygon
        points={poligon(dataPoints)}
        fill={SERIES}
        fillOpacity="0.14"
        stroke={SERIES}
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {dataPoints.map((p, i) => (
        <circle key={ordered[i].dimension} cx={p.x} cy={p.y} r="4" fill={SERIES} stroke={PUTIH} strokeWidth="1.5">
          <title>{`${ordered[i].name}: ${ordered[i].total} poin`}</title>
        </circle>
      ))}

      {/* label sumbu — nama peran lengkap + skornya */}
      {ordered.map((role, i) => {
        const a = angleFor(i);
        const x = CENTER + (RADIUS + LABEL_GAP) * Math.cos(a);
        const y = CENTER + (RADIUS + LABEL_GAP) * Math.sin(a);
        const anchor = Math.abs(Math.cos(a)) < 0.3 ? 'middle' : Math.cos(a) > 0 ? 'start' : 'end';
        const lines = labelLines(role.name);
        // Blok dua baris digeser ke atas separuh tingginya supaya tetap
        // terpusat pada arah sumbunya.
        const firstY = y + 4 - (lines.length - 1) * 7;

        return (
          <text
            key={`label-${role.dimension}`}
            x={x}
            y={firstY}
            textAnchor={anchor}
            fontSize="12"
            fontWeight="600"
            fill={ZINC[700]}
            // Di bawah 640px kanvas 600 satuan menyusut jadi ±250px dan huruf
            // 12 satuan tinggal ±5px; 18 satuan ≈ 7,5px dan masih muat di tepi
            // kanvas (audit tampilan ponsel, 30 Oktober 2026). Jarak baris
            // dalam `em` supaya ikut membesar; 1.1667em = 14 pada huruf 12.
            className="max-sm:text-[18px]"
          >
            {lines.map((line, j) => (
              <tspan key={j} x={x} dy={j === 0 ? 0 : '1.1667em'}>
                {line}
                {j === lines.length - 1 && <tspan fontWeight="400" fill={MUTED}>{` ${role.total}`}</tspan>}
              </tspan>
            ))}
          </text>
        );
      })}

      {/* skala angka di sebelah sumbu atas */}
      {ringValues.map((value) => (
        <text
          key={`tick-${value}`}
          x={CENTER + 5}
          y={CENTER - (value / max) * RADIUS + 11}
          fontSize="10"
          fill={MUTED}
        >
          {value}
        </text>
      ))}
    </svg>
  );
}
