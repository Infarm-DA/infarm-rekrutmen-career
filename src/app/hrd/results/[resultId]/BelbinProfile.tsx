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
const SIZE = 320;
const CENTER = SIZE / 2;
const RADIUS = 112;
const LABEL_GAP = 26;

const SERIES = '#4a3aa7';
const GRID = '#e1e0d9';
const AXIS = '#c3c2b7';
const MUTED = '#898781';

/**
 * Batas atas radar. Dibulatkan ke kelipatan 5 di atas skor tertinggi, dengan
 * lantai 20 supaya profil yang datar tidak terlihat seperti mengisi penuh.
 * Skor Belbin tidak punya batas teoretis per peran selain total 70.
 */
function scaleMax(roles: BelbinRole[]) {
  const highest = Math.max(0, ...roles.map((r) => r.total));
  return Math.max(20, Math.ceil(highest / 5) * 5);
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
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="mb-1 text-sm font-semibold">Profil sembilan peran</h3>
          <p className="mb-2 text-xs text-slate-500">
            Total {totalPoin} dari {totalPoinSeharusnya} poin
            {totalPoin !== totalPoinSeharusnya && ' — tidak genap, periksa peringatan di atas'}
          </p>
          <RadarChart roles={roles} />
        </section>

        <section className="overflow-x-auto rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-sm font-semibold">Skor & peringkat</h3>
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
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
                  <tr key={r.dimension} className="border-b border-slate-100 last:border-0">
                    <td className="py-2 pr-3 tabular-nums text-slate-500">{r.rank ?? '—'}</td>
                    <td className="py-2 pr-3">
                      <span className={isTop ? 'font-semibold' : ''}>{r.name}</span>{' '}
                      <span className="font-mono text-xs text-slate-400">{r.dimension}</span>
                    </td>
                    <td className="py-2 pr-3 text-right font-medium tabular-nums">{r.total}</td>
                    <td className="py-2">
                      <div className="h-2 w-full overflow-hidden rounded bg-slate-100">
                        <div
                          className="h-full rounded"
                          style={{
                            width: `${share}%`,
                            backgroundColor: isTop ? SERIES : '#c7c5dd',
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
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Tiga peran terkuat
        </h3>
        <div className="grid gap-4 lg:grid-cols-3">
          {topRoles.map((r, i) => (
            <article key={r.dimension} className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="text-base font-semibold">{r.name}</h4>
                <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                  {r.dimension}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Peringkat {r.rank ?? i + 1} · {r.total} poin
              </p>

              {r.strengths.length > 0 && (
                <>
                  <p className="mt-3 text-xs font-medium uppercase tracking-wide text-brand-700">
                    Kelebihan
                  </p>
                  <ul className="mt-1 space-y-1 text-sm text-slate-700">
                    {r.strengths.map((s, j) => (
                      <li key={j} className="flex gap-2">
                        <span className="text-brand-500">+</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {r.weaknesses.length > 0 && (
                <>
                  <p className="mt-3 text-xs font-medium uppercase tracking-wide text-amber-700">
                    Yang perlu diperhatikan
                  </p>
                  <ul className="mt-1 space-y-1 text-sm text-slate-700">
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

  const rings = [0.25, 0.5, 0.75, 1];
  const polygon = ordered
    .map((role, i) => {
      const p = pointAt(i, role.total);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  const description = ordered.map((r) => `${r.name} ${r.total}`).join(', ');

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className="h-auto w-full max-w-[320px]"
      role="img"
      aria-label={`Radar sembilan peran Belbin. ${description}.`}
    >
      {/* jaring */}
      {rings.map((ratio) => (
        <polygon
          key={ratio}
          points={ordered
            .map((_, i) => {
              const a = angleFor(i);
              const r = RADIUS * ratio;
              return `${(CENTER + r * Math.cos(a)).toFixed(1)},${(CENTER + r * Math.sin(a)).toFixed(1)}`;
            })
            .join(' ')}
          fill="none"
          stroke={ratio === 1 ? AXIS : GRID}
          strokeWidth={ratio === 1 ? 1 : 0.75}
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
      <polygon points={polygon} fill={SERIES} fillOpacity="0.18" stroke={SERIES} strokeWidth="2" />

      {/* titik data */}
      {ordered.map((role, i) => {
        const p = pointAt(i, role.total);
        return (
          <circle key={role.dimension} cx={p.x} cy={p.y} r="4" fill={SERIES} stroke="#ffffff" strokeWidth="1.5">
            <title>{`${role.name}: ${role.total} poin`}</title>
          </circle>
        );
      })}

      {/* label sumbu */}
      {ordered.map((role, i) => {
        const a = angleFor(i);
        const x = CENTER + (RADIUS + LABEL_GAP) * Math.cos(a);
        const y = CENTER + (RADIUS + LABEL_GAP) * Math.sin(a);
        const anchor = Math.abs(Math.cos(a)) < 0.3 ? 'middle' : Math.cos(a) > 0 ? 'start' : 'end';
        return (
          <text
            key={`label-${role.dimension}`}
            x={x}
            y={y + 3}
            textAnchor={anchor}
            fontSize="11"
            fontWeight="600"
            fill={MUTED}
          >
            {role.dimension}
          </text>
        );
      })}

      {/* nilai batas skala */}
      <text x={CENTER + 4} y={CENTER - RADIUS + 10} fontSize="9" fill={MUTED}>
        {max}
      </text>
    </svg>
  );
}
