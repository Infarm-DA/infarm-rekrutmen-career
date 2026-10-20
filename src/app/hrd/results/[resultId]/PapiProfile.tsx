import { BRAND, PUTIH, ZINC } from '@/lib/warna';
/**
 * Hasil PAPI Kostick: radar dua puluh faktor, lalu kartu per kelompok berisi
 * skor dan deskripsi hasil tiap faktor. Server component murni — SVG dirender
 * di server.
 *
 * PAPI tidak memakai kategori Rendah/Sedang/Tinggi (11 Agustus 2026), jadi
 * warna tidak menyampaikan tingkatan apa pun — lihat `fillFor()`.
 *
 * `category`, `categoryLabel`, dan `deskripsiSumber: 'arti-skor'` tetap ada di
 * tipe karena `summary` hasil lama masih memuatnya; engine sekarang tidak
 * pernah mengisinya. Hasil lama harus tetap terbaca apa adanya.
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

const SERIES = BRAND[600];
const SERIES_MID = BRAND[400];
const SERIES_LIGHT = BRAND[300];
const GRID = ZINC[200];
const AXIS = ZINC[300];
const MUTED = ZINC[500];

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
  soalDijawab,
  soalTotal,
}: {
  factors: PapiFactor[];
  groups: PapiGroup[];
  soalDijawab: number;
  soalTotal: number;
}) {
  const byCode = new Map(factors.map((f) => [f.dimension, f]));
  const maksimal = factors[0]?.maksimal ?? 9;

  return (
    <div className="space-y-4">
      {/**
       * Radar berdiri SENDIRI di tengah atas (2 September 2026, keputusan HRD).
       *
       * Kartu "Lima faktor tertinggi" & "Lima faktor terendah" di sebelahnya
       * dibuang. Keduanya tidak menambah satu keterangan pun — kedua puluh
       * faktornya sudah tergambar di radar dan tertulis lengkap beserta skornya
       * di bawah — sementara keberadaannya di sebelah radar menyiratkan
       * peringkat yang tidak dimaksudkan tes ini.
       *
       * Itu bukan sekadar soal ruang: **skor PAPI ipsatif**, bermakna relatif
       * antar faktor pada satu orang. "Lima tertinggi" mudah dibaca sebagai
       * kekuatan dan "lima terendah" sebagai kelemahan, padahal keduanya cuma
       * urutan di dalam diri orang itu sendiri — dan pada skala 0–9 selisih satu
       * angka bisa memindahkan satu faktor dari daftar yang satu ke yang lain.
       */}
      <section className="mx-auto w-fit rounded-xl border border-zinc-100 bg-white shadow-kartu p-5">
        <h3 className="mb-1 text-isi font-semibold">Profil dua puluh faktor</h3>
        <p className="mb-2 text-meta text-tinta-redup">
          {soalDijawab} dari {soalTotal} soal dijawab · skala 0–{maksimal}
          {soalDijawab !== soalTotal && ' — belum lengkap, periksa peringatan di atas'}
        </p>
        <RadarChart factors={factors} maksimal={maksimal} />
      </section>

      {groups.map((group) => {
        const members = group.factors.map((c) => byCode.get(c)).filter(Boolean) as PapiFactor[];
        if (members.length === 0) return null;

        return (
          <section key={group.name} className="rounded-xl border border-zinc-100 bg-white shadow-kartu p-5">
            <h3 className="text-label font-semibold uppercase tracking-label text-soil">
              {group.name}
            </h3>
            {group.description && (
              <p className="mt-1 text-isi leading-relaxed text-zinc-600">{group.description}</p>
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

function FactorCard({ factor: f }: { factor: PapiFactor }) {
  const share = f.maksimal > 0 ? (f.score / f.maksimal) * 100 : 0;

  return (
    <article className="border-t border-zinc-100 pt-4 first:border-0 first:pt-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h4 className="text-[15px] font-semibold">
          {f.name} <span className="font-mono text-meta font-normal text-zinc-400">{f.dimension}</span>
        </h4>
        <p className="shrink-0 text-isi tabular-nums text-zinc-600">
          Skor {f.score} dari {f.maksimal}
          {f.categoryLabel && (
            <span className="ml-2 rounded-full bg-zinc-100 px-2 py-0.5 text-label font-semibold text-zinc-700">
              {f.categoryLabel}
            </span>
          )}
        </p>
      </div>

      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-100">
        <div
          className="h-full rounded-full"
          style={{ width: `${share}%`, backgroundColor: fillFor() }}
        />
      </div>

      {f.keterangan && <p className="mt-2 text-isi leading-relaxed text-zinc-600">{f.keterangan}</p>}

      {f.deskripsi.length > 0 && (
        <>
          <p className="mt-3 text-label font-semibold uppercase tracking-label text-soil">
            Deskripsi hasil
          </p>
          <ul className="mt-1 space-y-1 text-isi text-tinta">
            {f.deskripsi.map((d, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-zinc-300">•</span>
                <span>{d}</span>
              </li>
            ))}
          </ul>
          {f.deskripsiSumber === 'arti-skor' && (
            <p className="mt-1 text-meta text-amber-700">
              Teks di atas diambil dari “arti skor {f.category === 'HIGH' ? 'tinggi' : 'rendah'}”
              karena deskripsi untuk rentang skor ini belum diisi di tabel norma.
            </p>
          )}
        </>
      )}

      {/**
       * Peringatan "deskripsi untuk rentang skor ini belum ada di tabel norma"
       * DIBUANG (2 September 2026, keputusan HRD).
       *
       * Ia benar secara teknis tapi tidak menuntut tindakan siapa pun: kolom
       * deskripsi per rentang skor memang tidak dipakai Infarm — yang dibaca
       * arti skor rendah & tinggi di bawah, dan itu selalu ada. Peringatan yang
       * muncul pada keadaan yang memang biasa membuat orang berhenti membaca
       * peringatan, dan yang ikut berhenti dibaca adalah yang benar-benar
       * menuntut tindakan.
       *
       * Yang TIDAK ikut dibuang: catatan `deskripsiSumber === 'arti-skor'` di
       * atas. Di sana ada teks yang benar-benar ditampilkan, dan pembacanya
       * berhak tahu teks itu bukan berasal dari rentang skornya sendiri.
       */}

      {/**
       * Arti skor rendah & tinggi TERBUKA TERUS, tidak lagi di balik `<details>`.
       *
       * Inilah satu-satunya keterangan yang benar-benar dibaca HRD pada tiap
       * faktor — kolom deskripsi per rentang skor tidak dipakai. Menaruhnya di
       * balik tombol berarti dua puluh kali menekan untuk membaca satu hasil,
       * dan keterangan yang harus ditekan dulu adalah keterangan yang tidak
       * dibaca siapa pun.
       */}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Meaning title="Kalau skornya rendah" items={f.artiSkorRendah} />
        <Meaning title="Kalau skornya tinggi" items={f.artiSkorTinggi} />
      </div>
    </article>
  );
}

function Meaning({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-lg bg-zinc-50 p-3">
      <p className="text-label font-semibold uppercase tracking-label text-soil">{title}</p>
      {items.length === 0 ? (
        <p className="mt-1 text-meta text-tinta-redup">Belum diisi.</p>
      ) : (
        <ul className="mt-1 space-y-1 text-isi text-zinc-700">
          {items.map((s, i) => (
            <li key={i} className="flex gap-2">
              <span className="text-zinc-300">•</span>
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
            stroke={PUTIH}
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
