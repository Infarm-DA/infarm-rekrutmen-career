import { BRAND, PUTIH, TINTA, ZINC } from '@/lib/warna';
import { Lipat } from './Lipat';
/**
 * Hasil DISC: tiga grafik profil bersebelahan, mengikuti bentuk lembar kerja HRD
 * (GRAPH 1 MOST / GRAPH 2 LEAST / GRAPH 3 CHANGE) beserta rujukan kepribadiannya.
 *
 * Mockup `Hasil-DISC` (23 Oktober 2026, M3): grafik lebih pendek, label D/I/S/C
 * di sumbu bawah, NILAI tertulis di setiap titik, dan kartu profil berdiri
 * sendiri tepat di bawah grafiknya. Kalimat profil (kepribadian, ciri, profesi)
 * dari tafsir, apa adanya.
 *
 * Garisnya HIJAU mengikuti mockup (keputusan HRD 23 Oktober 2026): garis data
 * grafik, bukan penilaian — skor DISC tetap tidak punya baik/buruk.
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
const W = 330;
const H = 232;
const PAD = { top: 10, right: 30, bottom: 32, left: 44 };
const PLOT = {
  x0: PAD.left,
  x1: W - PAD.right,
  y0: PAD.top,
  y1: H - PAD.bottom,
};
const MAX = 8;
const TICKS = [8, 4, 0, -4, -8];

const SERIES = BRAND[600];
const GRID = ZINC[200];
const ZERO = TINTA.utama;
const MUTED = ZINC[500];

const yFor = (value: number) =>
  PLOT.y0 + ((MAX - value) / (MAX * 2)) * (PLOT.y1 - PLOT.y0);

/** Titik D/I/S/C diberi jarak dari tepi, supaya label nilainya tidak terpotong. */
const xFor = (index: number) => {
  const sisi = (PLOT.x1 - PLOT.x0) / (DIMENSIONS.length * 2);
  return PLOT.x0 + sisi + (index / (DIMENSIONS.length - 1)) * (PLOT.x1 - PLOT.x0 - sisi * 2);
};

/** "−0,7" — koma desimal dan tanda minus sungguhan, satu angka di belakang koma. */
const tulisNilai = (v: number) =>
  v.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace('-', '−');

const tickLabel = (v: number) => v.toLocaleString('id-ID').replace('-', '−');

/**
 * `tanpaProfil` = kalimat pengganti "—" untuk Line yang tidak cocok rumus mana
 * pun. Hanya halaman user (`/u`) yang mengisinya (keputusan HRD 22 Oktober
 * 2026): di sana peringatan engine sengaja disembunyikan, jadi "—" saja tidak
 * menerangkan apa pun. Layar HRD tetap "—" + peringatan "perlu penilaian psikolog".
 */
export function DiscProfileCards({
  profiles,
  tanpaProfil,
  tetap = false,
}: {
  profiles: LineProfile[];
  tanpaProfil?: string;
  /** /u (T100): "Profesi yang sesuai" langsung terbuka, tanpa buka-tutup. */
  tetap?: boolean;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {profiles.map((p) => {
        const panel = PANEL[p.line] ?? { title: `LINE ${p.line}`, self: p.self };
        return (
          // Satu kolom per Line: kartu grafik, lalu kartu profil TEPAT di
          // bawahnya — bukan satu kartu besar.
          <div key={p.line} className="flex flex-col gap-3">
            <article className="rounded-xl border border-zinc-100 bg-white px-4 py-3.5 shadow-kartu">
              <header className="text-center">
                <h3 className="text-isi font-semibold text-tinta">{panel.title}</h3>
                <p className="text-meta text-tinta-redup">{panel.self}</p>
              </header>
              <ProfileChart scores={p.scores} label={`${panel.title} — ${panel.self}`} />
            </article>

            <article className="flex-1 rounded-xl border border-zinc-100 bg-white p-4 shadow-kartu">
              <p className="text-label font-semibold uppercase tracking-label text-soil">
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
                <p className="mt-1 text-isi text-tinta">{tanpaProfil}</p>
              ) : (
                <p className="mt-1 text-dasar font-bold text-tinta">{p.personality ?? '—'}</p>
              )}

              {p.details.length > 0 && (
                <ul className="mt-2 space-y-1 text-isi leading-relaxed text-zinc-700">
                  {p.details.map((d, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-zinc-400">•</span>
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              )}

              {p.professions && (
                <Lipat
                  tetap={tetap}
                  className="group mt-3"
                  kelasRingkas="flex cursor-pointer list-none items-center gap-2 text-meta font-medium text-zinc-600 hover:text-tinta"
                  ringkas={
                    <>
                      {!tetap && (
                        <span aria-hidden className="text-zinc-400 transition group-open:rotate-90">
                          ▶
                        </span>
                      )}
                      Profesi yang sesuai
                    </>
                  }
                >
                  <p className="mt-1 text-meta leading-relaxed text-zinc-600">{p.professions}</p>
                </Lipat>
              )}
            </article>
          </div>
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

  /**
   * Label nilai di atas titik, kecuali titiknya di dekat batas atas (atau
   * tetangganya lebih tinggi) — di situ labelnya ditaruh di bawah supaya tidak
   * menabrak garis.
   */
  const labelDiBawah = (i: number) => {
    const v = points[i].value ?? 0;
    if (v >= MAX - 0.5) return true;
    const kiri = points[i - 1]?.value ?? null;
    const kanan = points[i + 1]?.value ?? null;
    return (kiri !== null && kiri > v) && (kanan === null || kanan > v);
  };

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="mt-1 h-auto w-full"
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
          strokeWidth={t === 0 ? 1.2 : 1}
        />
      ))}

      {/* label sumbu Y */}
      {TICKS.map((t) => (
        <text
          key={`tick-${t}`}
          x={PLOT.x0 - 8}
          y={yFor(t) + 4}
          textAnchor="end"
          fontSize="11"
          fill={TINTA.redup}
        >
          {tickLabel(t)}
        </text>
      ))}

      {/* garis profil */}
      {segments.map(([a, b]) => (
        <line
          key={`seg-${a.dim}-${b.dim}`}
          x1={a.x}
          y1={yFor(a.value!)}
          x2={b.x}
          y2={yFor(b.value!)}
          stroke={SERIES}
          strokeWidth="2.5"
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
            r="4.5"
            fill={SERIES}
            stroke={PUTIH}
            strokeWidth="1.5"
          >
            <title>{`${p.dim}: ${p.original?.toLocaleString('id-ID')}`}</title>
          </circle>
        ),
      )}

      {/* nilai di setiap titik (M3) — angka dari summary apa adanya */}
      {points.map((p, i) =>
        p.value === null || p.original === null ? null : (
          <text
            key={`val-${p.dim}`}
            x={p.x}
            y={labelDiBawah(i) ? yFor(p.value) + 17 : yFor(p.value) - 9}
            textAnchor="middle"
            fontSize="11"
            className="font-mono"
            fill={TINTA.utama}
          >
            {tulisNilai(p.original)}
          </text>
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
            fontSize="10"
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
          y={H - 8}
          textAnchor="middle"
          fontSize="13"
          fontWeight="600"
          fill={ZINC[700]}
        >
          {p.dim}
        </text>
      ))}
    </svg>
  );
}
