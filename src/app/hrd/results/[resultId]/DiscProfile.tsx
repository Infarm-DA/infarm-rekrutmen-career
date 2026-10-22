import { BRAND, PUTIH, TINTA, ZINC } from '@/lib/warna';
/**
 * Hasil DISC: tiga grafik profil bersebelahan, mengikuti bentuk lembar kerja HRD
 * (GRAPH 1 MOST / GRAPH 2 LEAST / GRAPH 3 CHANGE) beserta rujukan kepribadiannya.
 *
 * Server component murni — SVG dirender di server, tidak ada JavaScript yang
 * dikirim ke browser untuk menggambar grafik ini.
 */

export type LineProfile = {
  line: string;
  self: string;
  scores: Record<string, number | null>;
  profileNumber: number | null;
  discCode: string | null;
  personality: string | null;
  details: string[];
  professions: string | null;
  description: string | null;
};

const DIMENSIONS = ['D', 'I', 'S', 'C'];

/** Judul panel sesuai penamaan di lembar kerja HRD. */
const PANEL: Record<string, { title: string; self: string }> = {
  P: { title: 'GRAPH 1 MOST', self: 'Mask Public Self' },
  K: { title: 'GRAPH 2 LEAST', self: 'Core Private Self' },
  '-': { title: 'GRAPH 3 CHANGE', self: 'Mirror Perceived Self' },
};

// --- Geometri grafik. Skala Y dikunci -8..+8 supaya ketiga panel sebanding. ---
const W = 220;
const H = 250;
const PAD = { top: 12, right: 10, bottom: 24, left: 32 };
const PLOT = {
  x0: PAD.left,
  x1: W - PAD.right,
  y0: PAD.top,
  y1: H - PAD.bottom,
};
const MAX = 8;
const TICKS = [8, 6, 4, 2, 0, -2, -4, -6, -8];

/** Warna garis: hijau utama Infarm, kontras 4,8:1 terhadap permukaan kartu putih. */
const SERIES = BRAND[600];
const GRID = ZINC[200];
const AXIS = ZINC[300];
const ZERO = TINTA.utama;
const MUTED = ZINC[500];

const yFor = (value: number) =>
  PLOT.y0 + ((MAX - value) / (MAX * 2)) * (PLOT.y1 - PLOT.y0);

const xFor = (index: number) =>
  PLOT.x0 + (index / (DIMENSIONS.length - 1)) * (PLOT.x1 - PLOT.x0);

const tickLabel = (v: number) => `${v.toLocaleString('id-ID')},0`;

/**
 * `tanpaProfil` = kalimat pengganti "—" untuk Line yang tidak cocok rumus mana
 * pun. Hanya halaman user (`/u`) yang mengisinya (keputusan HRD 22 Oktober
 * 2026): di sana peringatan engine sengaja disembunyikan, jadi "—" saja tidak
 * menerangkan apa pun. Layar HRD tetap "—" + peringatan "perlu penilaian psikolog".
 */
export function DiscProfileCards({ profiles, tanpaProfil }: { profiles: LineProfile[]; tanpaProfil?: string }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {profiles.map((p) => {
        const panel = PANEL[p.line] ?? { title: `LINE ${p.line}`, self: p.self };
        return (
          <article key={p.line} className="rounded-xl border border-zinc-100 bg-white shadow-kartu p-4">
            <header className="text-center">
              <h3 className="text-isi font-semibold text-tinta">{panel.title}</h3>
              <p className="text-isi text-zinc-600">{panel.self}</p>
            </header>

            <ProfileChart scores={p.scores} label={`${panel.title} — ${panel.self}`} />

            <div className="mt-3 border-t border-zinc-100 pt-3">
              <p className="text-label font-semibold uppercase tracking-kolom text-tinta-redup">
                {p.profileNumber !== null ? (
                  <>
                    No Profil {p.profileNumber}
                    {p.discCode && <> · kode {p.discCode}</>}
                  </>
                ) : (
                  'Tidak ada rumus yang cocok'
                )}
              </p>
              {p.profileNumber === null && tanpaProfil ? (
                <p className="text-isi text-tinta">{tanpaProfil}</p>
              ) : (
                <p className="text-dasar font-semibold">{p.personality ?? '—'}</p>
              )}

              {p.details.length > 0 && (
                <ul className="mt-2 space-y-1 text-isi text-zinc-700">
                  {p.details.map((d, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-zinc-400">•</span>
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              )}

              {p.professions && (
                <details className="mt-3">
                  <summary className="cursor-pointer text-meta font-medium text-tinta-redup">
                    Profesi yang sesuai
                  </summary>
                  <p className="mt-1 text-meta leading-relaxed text-zinc-600">{p.professions}</p>
                </details>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

/**
 * Grafik profil satu line. Nilai yang belum tersedia (norma bolong) memutus
 * garis, bukan digambar sebagai nol — supaya tidak terbaca sebagai skor nol.
 */
function ProfileChart({
  scores,
  label,
}: {
  scores: Record<string, number | null>;
  label: string;
}) {
  const points = DIMENSIONS.map((dim, i) => {
    const raw = scores[dim];
    const value = raw === null || raw === undefined ? null : Math.max(-MAX, Math.min(MAX, raw));
    return { dim, index: i, value, original: raw ?? null, x: xFor(i) };
  });

  // Ruas garis hanya digambar antara dua titik yang sama-sama punya nilai.
  const segments: Array<[typeof points[number], typeof points[number]]> = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (a.value !== null && b.value !== null) segments.push([a, b]);
  }

  const description = points
    .map((p) => `${p.dim} ${p.original === null ? 'tidak tersedia' : p.original.toLocaleString('id-ID')}`)
    .join(', ');

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="mt-3 h-auto w-full"
      role="img"
      aria-label={`${label}. ${description}.`}
    >
      {/* garis bantu horizontal */}
      {TICKS.map((t) => (
        <line
          key={`grid-${t}`}
          x1={PLOT.x0}
          x2={PLOT.x1}
          y1={yFor(t)}
          y2={yFor(t)}
          stroke={t === 0 ? ZERO : GRID}
          strokeWidth={t === 0 ? 1 : 0.75}
        />
      ))}

      {/* label sumbu Y */}
      {TICKS.map((t) => (
        <text
          key={`tick-${t}`}
          x={PLOT.x0 - 6}
          y={yFor(t) + 3}
          textAnchor="end"
          fontSize="9"
          fill={MUTED}
        >
          {tickLabel(t)}
        </text>
      ))}

      {/* bingkai area plot */}
      <rect
        x={PLOT.x0}
        y={PLOT.y0}
        width={PLOT.x1 - PLOT.x0}
        height={PLOT.y1 - PLOT.y0}
        fill="none"
        stroke={AXIS}
        strokeWidth="1"
      />

      {/* garis profil */}
      {segments.map(([a, b]) => (
        <line
          key={`seg-${a.dim}-${b.dim}`}
          x1={a.x}
          y1={yFor(a.value!)}
          x2={b.x}
          y2={yFor(b.value!)}
          stroke={SERIES}
          strokeWidth="2"
          strokeLinecap="round"
        />
      ))}

      {/* titik data — cincin putih memisahkannya dari garis bantu */}
      {points.map((p) =>
        p.value === null ? null : (
          <circle
            key={`dot-${p.dim}`}
            cx={p.x}
            cy={yFor(p.value)}
            r="4"
            fill={SERIES}
            stroke={PUTIH}
            strokeWidth="1.5"
          >
            <title>{`${p.dim}: ${p.original?.toLocaleString('id-ID')}`}</title>
          </circle>
        ),
      )}

      {/* penanda nilai yang tidak tersedia */}
      {points.map((p) =>
        p.value !== null ? null : (
          <text
            key={`na-${p.dim}`}
            x={p.x}
            y={yFor(0) - 6}
            textAnchor="middle"
            fontSize="9"
            fill={MUTED}
          >
            n/a
          </text>
        ),
      )}

      {/* label sumbu X */}
      {points.map((p) => (
        <text
          key={`x-${p.dim}`}
          x={p.x}
          y={PLOT.y1 + 15}
          textAnchor="middle"
          fontSize="11"
          fontWeight="600"
          fill={MUTED}
        >
          {p.dim}
        </text>
      ))}
    </svg>
  );
}
