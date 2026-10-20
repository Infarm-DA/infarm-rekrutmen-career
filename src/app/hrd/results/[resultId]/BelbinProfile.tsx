import { BRAND, PUTIH, ZINC } from '@/lib/warna';
/**
 * Hasil Belbin: radar chart sembilan peran, tabel skor, dan keterangan tiga
 * peran teratas. Server component murni — SVG dirender di server.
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
// Ukuran dinaikkan dari 320 supaya nama peran lengkap muat di tepi radar.
const SIZE = 460;
const CENTER = SIZE / 2;
const RADIUS = 132;
const LABEL_GAP = 20;
const RING_STEP = 5;

const SERIES = BRAND[600];
/** Peran di luar tiga besar — warna muda dari palet yang sama, bukan abu-abu. */
const SERIES_LIGHT = BRAND[300];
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

/**
 * Jalur tertutup melengkung (Catmull-Rom yang diubah ke kurva Bezier) melewati
 * kesembilan titik skor.
 *
 * Lengkungannya murni tampilan: garis di ANTARA dua sumbu tidak mewakili nilai
 * apa pun, karena di antara dua peran memang tidak ada nilai. Karena itu titik
 * data di tiap sumbu tetap digambar dan tabel skor di sebelahnya tetap menjadi
 * rujukan angka yang sebenarnya.
 */
function smoothClosedPath(points: Array<{ x: number; y: number }>): string {
  const n = points.length;
  if (n < 3) return '';

  const at = (i: number) => points[((i % n) + n) % n];
  let d = `M ${at(0).x.toFixed(1)},${at(0).y.toFixed(1)}`;

  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);

    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;

    d +=
      ` C ${c1x.toFixed(1)},${c1y.toFixed(1)}` +
      ` ${c2x.toFixed(1)},${c2y.toFixed(1)}` +
      ` ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }

  return `${d} Z`;
}

export function BelbinProfile({
  roles,
  topRoles,
  totalPoin,
  totalPoinSeharusnya,
}: {
  roles: BelbinRole[];
  topRoles: BelbinTopRole[];
  totalPoin: number;
  totalPoinSeharusnya: number;
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
        <section className="rounded-xl border border-zinc-100 bg-white shadow-kartu p-5">
          <h3 className="mb-1 text-isi font-semibold">Profil sembilan peran</h3>
          <p className="mb-2 text-meta text-tinta-redup">
            Total {totalPoin} dari {totalPoinSeharusnya} poin
            {totalPoin !== totalPoinSeharusnya && ' — tidak genap, periksa peringatan di atas'}
          </p>
          <RadarChart roles={roles} />
          <p className="mt-2 max-w-[460px] text-meta text-tinta-redup">
            Angka yang sebenarnya hanya ada pada titik di tiap sumbu. Lengkungan di antara
            dua peran sekadar bentuk garis — di antara dua peran memang tidak ada nilai.
          </p>
        </section>

        <section className="overflow-x-auto rounded-xl border border-zinc-100 bg-white shadow-kartu p-5">
          <h3 className="mb-3 text-isi font-semibold">Skor & peringkat</h3>
          <table className="w-full text-isi">
            <thead className="border-b border-zinc-200 text-left text-label font-semibold uppercase tracking-kolom text-tinta-redup">
              <tr>
                <th className="py-2 pr-3">Peringkat</th>
                <th className="py-2 pr-3">Peran</th>
                <th className="py-2 pr-3 text-right">Poin</th>
                <th className="py-2 w-1/3">Proporsi</th>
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
                    <td className="py-2 pr-3 text-right font-medium tabular-nums">{r.total}</td>
                    <td className="py-2">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${share}%`,
                            backgroundColor: isTop ? SERIES : SERIES_LIGHT,
                          }}
                        />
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
            <article key={r.dimension} className="rounded-xl border border-zinc-100 bg-white shadow-kartu p-5">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="text-dasar font-semibold">{r.name}</h4>
                <span className="shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-meta text-zinc-600">
                  {r.dimension}
                </span>
              </div>
              <p className="mt-0.5 text-meta text-tinta-redup">
                Peringkat {r.rank ?? i + 1} · {r.total} poin
              </p>

              {r.strengths.length > 0 && (
                <>
                  <p className="mt-3 text-meta font-medium uppercase tracking-label text-brand-800">
                    Kelebihan
                  </p>
                  <ul className="mt-1 space-y-1 text-isi text-zinc-700">
                    {r.strengths.map((s, j) => (
                      <li key={j} className="flex gap-2">
                        <span className="text-brand-600">+</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {r.weaknesses.length > 0 && (
                <>
                  <p className="mt-3 text-meta font-medium uppercase tracking-label text-amber-700">
                    Yang perlu diperhatikan
                  </p>
                  <ul className="mt-1 space-y-1 text-isi text-zinc-700">
                    {r.weaknesses.map((s, j) => (
                      <li key={j} className="flex gap-2">
                        <span className="text-amber-600">−</span>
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

  // Sumbu pertama menunjuk ke atas.
  const angleFor = (i: number) => (i / n) * Math.PI * 2 - Math.PI / 2;
  const pointAt = (i: number, value: number) => {
    const r = (Math.min(value, max) / max) * RADIUS;
    const a = angleFor(i);
    return { x: CENTER + r * Math.cos(a), y: CENTER + r * Math.sin(a) };
  };

  // Cincin pada setiap kelipatan 5, supaya angkanya bisa dibaca dari grafik.
  const ringValues: number[] = [];
  for (let v = RING_STEP; v <= max; v += RING_STEP) ringValues.push(v);

  const dataPoints = ordered.map((role, i) => pointAt(i, role.total));
  const curve = smoothClosedPath(dataPoints);

  const description = ordered.map((r) => `${r.name} ${r.total}`).join(', ');

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className="h-auto w-full max-w-[460px]"
      role="img"
      aria-label={`Radar sembilan peran Belbin. ${description}.`}
    >
      {/* jaring — lingkaran, mengikuti bentuk garis profil yang melengkung */}
      {ringValues.map((value) => (
        <circle
          key={value}
          cx={CENTER}
          cy={CENTER}
          r={(value / max) * RADIUS}
          fill="none"
          stroke={value === max ? AXIS : GRID}
          strokeWidth={value === max ? 1 : 0.75}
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
            strokeWidth="0.75"
          />
        );
      })}

      {/* area profil */}
      <path d={curve} fill={SERIES} fillOpacity="0.18" stroke={SERIES} strokeWidth="2" strokeLinejoin="round" />

      {/* titik data — nilai sebenarnya hanya ada di sumbu, bukan di lengkungan */}
      {dataPoints.map((p, i) => (
        <circle
          key={ordered[i].dimension}
          cx={p.x}
          cy={p.y}
          r="4"
          fill={SERIES}
          stroke={PUTIH}
          strokeWidth="1.5"
        >
          <title>{`${ordered[i].name}: ${ordered[i].total} poin`}</title>
        </circle>
      ))}

      {/* label sumbu — nama peran lengkap, dipecah dua baris kalau panjang */}
      {ordered.map((role, i) => {
        const a = angleFor(i);
        const x = CENTER + (RADIUS + LABEL_GAP) * Math.cos(a);
        const y = CENTER + (RADIUS + LABEL_GAP) * Math.sin(a);
        const anchor = Math.abs(Math.cos(a)) < 0.3 ? 'middle' : Math.cos(a) > 0 ? 'start' : 'end';
        const lines = labelLines(role.name);
        // Blok dua baris digeser ke atas separuh tingginya supaya tetap
        // terpusat pada arah sumbunya.
        const firstY = y + 4 - (lines.length - 1) * 6;

        return (
          <text
            key={`label-${role.dimension}`}
            x={x}
            y={firstY}
            textAnchor={anchor}
            fontSize="11"
            fontWeight="600"
            fill={MUTED}
          >
            {lines.map((line, j) => (
              <tspan key={j} x={x} dy={j === 0 ? 0 : 12}>
                {line}
              </tspan>
            ))}
          </text>
        );
      })}

      {/* skala angka pada sumbu atas */}
      <text x={CENTER - 6} y={CENTER + 4} textAnchor="end" fontSize="9" fill={MUTED}>
        0
      </text>
      {ringValues.map((value) => (
        <text
          key={`tick-${value}`}
          x={CENTER - 6}
          y={CENTER - (value / max) * RADIUS + 4}
          textAnchor="end"
          fontSize="9"
          fill={MUTED}
        >
          {value}
        </text>
      ))}
    </svg>
  );
}
