/**
 * Hasil PAPI Kostick: radar dua puluh faktor, lalu kartu per kelompok berisi
 * skor, kategori, dan deskripsi hasil tiap faktor. Server component murni —
 * SVG dirender di server.
 *
 * Warna hanya dipakai untuk MAGNITUDO (satu warna, tiga tingkat kepekatan).
 * Kategori Rendah/Sedang/Tinggi selalu ditulis sebagai teks, tidak pernah
 * disampaikan lewat warna saja.
 */

export type PapiFactor = {
  dimension: string;
  name: string;
  group: string | null;
  keterangan: string | null;
  score: number;
  maksimal: number;
  category: 'LOW' | 'MEDIUM' | 'HIGH' | null;
  categoryLabel: string | null;
  deskripsi: string[];
  deskripsiSumber: 'norma' | 'arti-skor' | null;
  artiSkorRendah: string[];
  artiSkorTinggi: string[];
  rank: number | null;
};

export type PapiGroup = {
  name: string;
  description: string | null;
  factors: string[];
};

// --- Geometri radar ---
const SIZE = 380;
const CENTER = SIZE / 2;
const RADIUS = 130;
const LABEL_GAP = 22;

const SERIES = '#00843b';
const SERIES_MID = '#5eb86b';
const SERIES_LIGHT = '#96d296';
const GRID = '#e1e0d9';
const AXIS = '#c3c2b7';
const MUTED = '#898781';

/**
 * Satu warna untuk semua batang.
 *
 * Dulu kepekatannya mengikuti kategori Rendah/Sedang/Tinggi. PAPI tidak lagi
 * memakai kategori itu, dan mewarnai berdasarkan skor akan membuat pembaca
 * menyimpulkan ada tingkatan yang sebenarnya tidak ada. Besarnya skor sudah
 * terbaca dari panjang batangnya, dan angkanya selalu tertulis di sebelahnya.
 */
function fillFor() {
  return SERIES;
}

export function PapiProfile({
  factors,
  groups,
  tertinggi,
  terendah,
  soalDijawab,
  soalTotal,
}: {
  factors: PapiFactor[];
  groups: PapiGroup[];
  tertinggi: Array<{ dimension: string; name: string; score: number; categoryLabel: string | null }>;
  terendah: Array<{ dimension: string; name: string; score: number; categoryLabel: string | null }>;
  soalDijawab: number;
  soalTotal: number;
}) {
  const byCode = new Map(factors.map((f) => [f.dimension, f]));
  const maksimal = factors[0]?.maksimal ?? 9;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="mb-1 text-sm font-semibold">Profil dua puluh faktor</h3>
          <p className="mb-2 text-xs text-slate-500">
            {soalDijawab} dari {soalTotal} soal dijawab · skala 0–{maksimal}
            {soalDijawab !== soalTotal && ' — belum lengkap, periksa peringatan di atas'}
          </p>
          <RadarChart factors={factors} maksimal={maksimal} />
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <Highlight title="Lima faktor tertinggi" items={tertinggi} maksimal={maksimal} />
          <Highlight title="Lima faktor terendah" items={terendah} maksimal={maksimal} />
        </section>
      </div>

      {groups.map((group) => {
        const members = group.factors.map((c) => byCode.get(c)).filter(Boolean) as PapiFactor[];
        if (members.length === 0) return null;

        return (
          <section key={group.name} className="rounded-lg border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              {group.name}
            </h3>
            {group.description && (
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{group.description}</p>
            )}

            <div className="mt-4 space-y-4">
              {members.map((f) => (
                <FactorCard key={f.dimension} factor={f} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Highlight({
  title,
  items,
  maksimal,
}: {
  title: string;
  items: Array<{ dimension: string; name: string; score: number; categoryLabel: string | null }>;
  maksimal: number;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <h3 className="mb-3 text-sm font-semibold">{title}</h3>
      <ul className="space-y-2 text-sm">
        {items.map((f) => (
          <li key={f.dimension} className="flex items-baseline justify-between gap-3">
            <span className="truncate">
              {f.name} <span className="font-mono text-xs text-slate-400">{f.dimension}</span>
            </span>
            <span className="shrink-0 tabular-nums text-slate-600">
              {f.score}/{maksimal}
              {f.categoryLabel && <span className="ml-1 text-xs text-slate-400">{f.categoryLabel}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FactorCard({ factor: f }: { factor: PapiFactor }) {
  const share = f.maksimal > 0 ? (f.score / f.maksimal) * 100 : 0;

  return (
    <article className="border-t border-slate-100 pt-4 first:border-0 first:pt-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h4 className="text-[15px] font-semibold">
          {f.name} <span className="font-mono text-xs font-normal text-slate-400">{f.dimension}</span>
        </h4>
        <p className="shrink-0 text-sm tabular-nums text-slate-600">
          Skor {f.score} dari {f.maksimal}
          {f.categoryLabel && (
            <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
              {f.categoryLabel}
            </span>
          )}
        </p>
      </div>

      <div className="mt-2 h-2 w-full overflow-hidden rounded bg-slate-100">
        <div
          className="h-full rounded"
          style={{ width: `${share}%`, backgroundColor: fillFor() }}
        />
      </div>

      {f.keterangan && <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.keterangan}</p>}

      {f.deskripsi.length > 0 && (
        <>
          <p className="mt-3 text-xs font-medium uppercase tracking-wide text-slate-500">
            Deskripsi hasil
          </p>
          <ul className="mt-1 space-y-1 text-sm text-slate-800">
            {f.deskripsi.map((d, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-slate-300">•</span>
                <span>{d}</span>
              </li>
            ))}
          </ul>
          {f.deskripsiSumber === 'arti-skor' && (
            <p className="mt-1 text-xs text-amber-700">
              Teks di atas diambil dari “arti skor {f.category === 'HIGH' ? 'tinggi' : 'rendah'}”
              karena deskripsi untuk rentang skor ini belum diisi di tabel norma.
            </p>
          )}
        </>
      )}

      {f.deskripsi.length === 0 && (
        <p className="mt-2 text-xs text-amber-700">
          Deskripsi hasil untuk rentang skor ini belum tersedia di tabel norma.
        </p>
      )}

      <details className="mt-2">
        <summary className="cursor-pointer text-xs text-slate-500">
          Arti skor rendah &amp; tinggi
        </summary>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <Meaning title="Kalau skornya rendah" items={f.artiSkorRendah} />
          <Meaning title="Kalau skornya tinggi" items={f.artiSkorTinggi} />
        </div>
      </details>
    </article>
  );
}

function Meaning({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded bg-slate-50 p-3">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{title}</p>
      {items.length === 0 ? (
        <p className="mt-1 text-xs text-slate-400">Belum diisi.</p>
      ) : (
        <ul className="mt-1 space-y-1 text-sm text-slate-700">
          {items.map((s, i) => (
            <li key={i} className="flex gap-2">
              <span className="text-slate-300">•</span>
              <span>{s}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Radar dua puluh sumbu, skala tetap 0..maksimal. Skalanya sengaja TIDAK
 * menyesuaikan skor tertinggi kandidat: batas atasnya punya arti tetap (jumlah
 * kemunculan faktor di bank soal), sehingga dua kandidat bisa dibandingkan
 * bentuk profilnya.
 */
function RadarChart({ factors, maksimal }: { factors: PapiFactor[]; maksimal: number }) {
  const n = factors.length;
  if (n === 0) return null;

  // Sumbu pertama menunjuk ke atas.
  const angleFor = (i: number) => (i / n) * Math.PI * 2 - Math.PI / 2;
  const pointAt = (i: number, value: number) => {
    const r = (Math.min(Math.max(value, 0), maksimal) / maksimal) * RADIUS;
    const a = angleFor(i);
    return { x: CENTER + r * Math.cos(a), y: CENTER + r * Math.sin(a) };
  };

  const rings = [0.25, 0.5, 0.75, 1];
  const polygon = factors
    .map((f, i) => {
      const p = pointAt(i, f.score);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  const description = factors.map((f) => `${f.name} ${f.score}`).join(', ');

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className="h-auto w-full max-w-[380px]"
      role="img"
      aria-label={`Radar dua puluh faktor PAPI Kostick, skala 0 sampai ${maksimal}. ${description}.`}
    >
      {rings.map((ratio) => (
        <polygon
          key={ratio}
          points={factors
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

      {factors.map((_, i) => {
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

      <polygon points={polygon} fill={SERIES} fillOpacity="0.18" stroke={SERIES} strokeWidth="2" />

      {factors.map((f, i) => {
        const p = pointAt(i, f.score);
        return (
          <circle
            key={f.dimension}
            cx={p.x}
            cy={p.y}
            r="3.5"
            fill={SERIES}
            stroke="#ffffff"
            strokeWidth="1.5"
          >
            <title>{`${f.name} (${f.dimension}): ${f.score} dari ${maksimal}`}</title>
          </circle>
        );
      })}

      {factors.map((f, i) => {
        const a = angleFor(i);
        const x = CENTER + (RADIUS + LABEL_GAP) * Math.cos(a);
        const y = CENTER + (RADIUS + LABEL_GAP) * Math.sin(a);
        const anchor = Math.abs(Math.cos(a)) < 0.3 ? 'middle' : Math.cos(a) > 0 ? 'start' : 'end';
        return (
          <text
            key={`label-${f.dimension}`}
            x={x}
            y={y + 3}
            textAnchor={anchor}
            fontSize="11"
            fontWeight="600"
            fill={MUTED}
          >
            {f.dimension}
          </text>
        );
      })}

      <text x={CENTER + 4} y={CENTER - RADIUS + 10} fontSize="9" fill={MUTED}>
        {maksimal}
      </text>
    </svg>
  );
}
