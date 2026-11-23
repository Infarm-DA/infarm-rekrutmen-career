import { PUTIH, ZINC } from '@/lib/warna';
import { Lipat } from './Lipat';
import { IconSaring } from '../../_ui/Icons';
/**
 * Hasil PAPI Kostick (mockup `Hasil-PAPI`, 23 Oktober 2026 — M3).
 *
 * Tiga lapis, dari yang dipindai ke yang dibaca:
 *
 *  1. **Tabel dua puluh faktor per area** — kode, nama, bilah, skor. Radarnya
 *     tetap ada tapi dilipat ("Tampilkan radar"): yang dicari orang hampir
 *     selalu skor satu faktor, dan radar dua puluh sumbu tidak menjawabnya.
 *  2. **Rincian per area** — area pertama terbuka, sisanya terlipat; di dalam
 *     area, faktor PERTAMA (urutan data) terbuka.
 *  3. **"Kalau skornya rendah" / "Kalau skornya tinggi"** — KEDUANYA terlipat,
 *     tanpa lencana "berlaku untuk skor ini". PAPI tidak punya batas rendah/
 *     tinggi (keputusan HRD 11 Agustus 2026, `papi-norms.csv`), jadi memilih
 *     mana yang "berlaku" sama dengan mengarang batasnya. Keputusan HRD
 *     23 Oktober 2026.
 *
 * Area dan nama faktor DIBACA dari `summary.groups`/`factors` (tafsir berversi),
 * bukan dari mockup — nama area mockup ("Gaya kerja", "Ketaatan", …) cuma
 * contoh. Semua kalimat tafsir ditampilkan apa adanya; yang dilipat tetap ada
 * di DOM (`<details>`), jadi ikut tercetak dan ikut terbaca uji.
 *
 * Bilah ABU-ABU (aturan F): PAPI tidak punya skor baik/buruk. Hijau berarti
 * merek dan tombol utama, bukan penilaian.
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

// Netral, bukan hijau: PAPI tidak punya skor baik/buruk (aturan F, M3).
const SERIES = ZINC[600];
const GRID = ZINC[200];
const AXIS = ZINC[300];
const MUTED = ZINC[500];

const KELAS_LABEL = 'text-label font-semibold uppercase tracking-label text-soil';

type Area = { name: string; description: string | null; members: PapiFactor[] };

/**
 * Area dari `summary.groups`, urut seperti datanya. Faktor yang tidak masuk
 * area mana pun (hasil lama tanpa `groups`, atau kelompok yang terhapus) tidak
 * dihilangkan: ia dikumpulkan di "Faktor lain" — sebutan layar, bukan nama area.
 */
function susunArea(factors: PapiFactor[], groups: PapiGroup[]): Area[] {
  const byCode = new Map(factors.map((f) => [f.dimension, f]));
  const terpakai = new Set<string>();
  const area: Area[] = [];
  for (const g of groups) {
    const members = g.factors
      .map((c) => byCode.get(c))
      .filter((f): f is PapiFactor => f !== undefined && !terpakai.has(f.dimension));
    if (members.length === 0) continue;
    members.forEach((f) => terpakai.add(f.dimension));
    area.push({ name: g.name, description: g.description, members });
  }
  const sisa = factors.filter((f) => !terpakai.has(f.dimension));
  if (sisa.length > 0) {
    area.push({ name: area.length === 0 ? 'Faktor' : 'Faktor lain', description: null, members: sisa });
  }
  return area;
}

function persen(f: PapiFactor): number {
  return f.maksimal > 0 ? Math.min(100, Math.max(0, (f.score / f.maksimal) * 100)) : 0;
}

function Bilah({ f }: { f: PapiFactor }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100" aria-hidden>
      <div className="h-full rounded-full bg-zinc-500" style={{ width: `${persen(f)}%` }} />
    </div>
  );
}

function Kode({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block rounded bg-zinc-100 px-1.5 py-px font-mono text-meta text-zinc-600">
      {children}
    </span>
  );
}

/** Panah lipatan — satu bentuk untuk semua `<details>` di kartu ini. */
function Panah({ grup, tetap = false }: { grup: 'group-open:rotate-90' | 'group-open/f:rotate-90' | 'group-open/m:rotate-90'; tetap?: boolean }) {
  // /u (T100): tanpa buka-tutup, jadi tanpa panah.
  if (tetap) return null;
  return (
    <span aria-hidden className={`text-meta text-zinc-400 transition ${grup}`}>
      ▶
    </span>
  );
}

export function PapiProfile({
  factors,
  groups,
  soalDijawab,
  soalTotal,
  semuaTerbuka = false,
  onPilihFaktor,
  catatanIpsatif,
}: {
  factors: PapiFactor[];
  groups: PapiGroup[];
  soalDijawab: number;
  soalTotal: number;
  /**
   * Halaman user (`/u`): semua area & faktor terbuka — user membaca hasilnya
   * dari atas ke bawah, bukan mencari satu faktor. Rendah/tinggi tetap
   * terlipat (batasnya tidak ada, sama seperti di layar HRD).
   */
  semuaTerbuka?: boolean;
  /**
   * Tampilan Jawaban (M4): nama faktor jadi tombol yang membuka Jawaban
   * tersaring ke soal penyumbang faktor itu. Hanya diisi di layar HRD; `/u`
   * tidak pernah mengisinya, jadi di sana tabelnya tetap tulisan biasa.
   */
  onPilihFaktor?: (kode: string) => void;
  /** Kalimat ipsatif di bawah judul kartu — hanya jendela Tinjau hasil (M3c). */
  catatanIpsatif?: string;
}) {
  const maksimal = factors[0]?.maksimal ?? 9;
  const area = susunArea(factors, groups);
  const tengah = Math.ceil(area.length / 2);
  const kolom = [area.slice(0, tengah), area.slice(tengah)];

  return (
    <div className="space-y-4">
      {/**
       * Kartu "Lima faktor tertinggi" & "Lima faktor terendah" TETAP dibuang
       * (2 September 2026, keputusan HRD): skor PAPI ipsatif, dan daftar
       * tertinggi/terendah menyiratkan kekuatan/kelemahan yang tidak dimaksudkan
       * tes ini. Tabel di bawah urut AREA, bukan skor.
       */}
      <section className="rounded-xl border border-zinc-100 bg-white p-5 shadow-kartu">
        <h3 className="text-[15px] font-semibold text-tinta">Profil dua puluh faktor</h3>
        <p className="mt-0.5 text-meta text-tinta-redup">
          {soalDijawab} dari {soalTotal} soal dijawab · skala 0–{maksimal}
          {soalDijawab !== soalTotal && ' (belum lengkap)'}
        </p>
        {catatanIpsatif && <p className="mt-0.5 text-meta text-tinta-redup">{catatanIpsatif}</p>}

        {/*
          Tabel 20 faktor (M3c, 23 Oktober 2026): nama AREA jadi judul baris di
          atas kelompoknya — dulu kolom kiri 150px, yang membuat sebagian besar
          nama faktor terlipat dua baris. Kolom: kode · nama (sisa lebar) ·
          bilah 160px · skor; tinggi baris rata.

          Di bawah 640px (audit tampilan ponsel, 30 Oktober 2026) bilahnya turun
          ke baris kedua di bawah nama: empat kolom di layar 320px menyisakan
          ±40px untuk nama, dan kata panjang ("Penempatan") meluber menimpa
          bilahnya — angka tetap terbaca, namanya tidak.
        */}
        <div className="mt-3 grid gap-x-10 lg:grid-cols-2">
          {kolom.map((daftar, k) => (
            <div key={k}>
              {daftar.map((a) => (
                <div key={a.name} className="border-t border-zinc-100 pb-1.5 pt-2.5">
                  <p className="text-isi font-semibold text-tinta">{a.name}</p>
                  {a.members.map((f) => (
                    <div
                      key={f.dimension}
                      className="grid min-h-[34px] grid-cols-[28px_minmax(0,1fr)_32px] items-center gap-x-3 gap-y-1 py-1 text-isi sm:grid-cols-[28px_minmax(0,1fr)_minmax(96px,160px)_32px] sm:gap-3 sm:py-0"
                    >
                      <Kode>{f.dimension}</Kode>
                      {onPilihFaktor ? (
                        // Garis bawah hanya saat disentuh/fokus, plus ikon
                        // saring kecil (M3c) — tetap <button>, terjangkau papan ketik.
                        <button
                          type="button"
                          onClick={() => onPilihFaktor(f.dimension)}
                          title={`Lihat soal yang menyumbang poin ke ${f.name}`}
                          className="group/faktor inline-flex items-center gap-1.5 justify-self-start rounded-sm text-left text-zinc-700 hover:text-brand-750 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40"
                        >
                          <span className="underline-offset-2 group-hover/faktor:underline group-focus-visible/faktor:underline">
                            {f.name}
                          </span>
                          {/* Hanya saat disorot / difokus (23 November 2026, tampilan bersih). */}
                          <IconSaring className="h-3.5 w-3.5 shrink-0 text-brand-600 opacity-0 transition-opacity group-hover/faktor:opacity-100 group-focus-visible/faktor:opacity-100" />
                        </button>
                      ) : (
                        <span className="text-zinc-700">{f.name}</span>
                      )}
                      <div className="col-start-2 row-start-2 sm:col-start-3 sm:row-start-1">
                        <Bilah f={f} />
                      </div>
                      <span className="col-start-3 row-start-1 text-right font-semibold tabular-nums text-tinta sm:col-start-4">{f.score}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>

        <Lipat
          tetap={semuaTerbuka}
          className="group mt-2"
          kelasRingkas="flex cursor-pointer list-none items-center gap-2 text-isi font-medium text-zinc-600 hover:text-tinta"
          ringkas={
            <>
              <Panah grup="group-open:rotate-90" tetap={semuaTerbuka} />
              {semuaTerbuka ? 'Grafik profil' : 'Tampilkan radar'}
            </>
          }
        >
          <div className="mt-2 flex justify-center">
            <RadarChart factors={factors} maksimal={maksimal} />
          </div>
        </Lipat>
      </section>

      {area.map((a, i) => (
        <Lipat
          key={a.name}
          tetap={semuaTerbuka}
          terbuka={i === 0}
          className="group rounded-xl border border-zinc-100 bg-white shadow-kartu"
          kelasRingkas="flex cursor-pointer list-none items-center gap-2 px-5 py-3.5"
          ringkas={
            <>
              <Panah grup="group-open:rotate-90" tetap={semuaTerbuka} />
              <span className={`flex-auto ${KELAS_LABEL}`}>{a.name}</span>
              <span className="text-meta text-tinta-redup">{a.members.map((f) => f.dimension).join(' · ')}</span>
            </>
          }
        >
          <div className="space-y-2 border-t border-zinc-100 px-5 pb-4 pt-3">
            {a.description && (
              <p className="max-w-[110ch] text-isi leading-relaxed text-zinc-700">{a.description}</p>
            )}
            <div>
              {a.members.map((f, j) => (
                <FactorCard key={f.dimension} factor={f} terbuka={j === 0} tetap={semuaTerbuka} />
              ))}
            </div>
          </div>
        </Lipat>
      ))}
    </div>
  );
}

function FactorCard({ factor: f, terbuka, tetap }: { factor: PapiFactor; terbuka: boolean; tetap: boolean }) {
  return (
    <Lipat
      tetap={tetap}
      terbuka={terbuka}
      className="group/f border-t border-zinc-100 first:border-0"
      kelasRingkas="flex cursor-pointer list-none flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3"
      ringkas={
        <>
        <span className="flex items-center gap-2">
          <Panah grup="group-open/f:rotate-90" tetap={tetap} />
          <span className="text-[15px] font-semibold text-tinta">{f.name}</span>
          <Kode>{f.dimension}</Kode>
        </span>
        <span className="shrink-0 text-isi tabular-nums text-zinc-600">
          Skor <strong className="text-tinta">{f.score}</strong> dari {f.maksimal}
          {f.categoryLabel && (
            <span className="ml-2 rounded-full bg-zinc-100 px-2 py-0.5 text-label font-semibold text-zinc-700">
              {f.categoryLabel}
            </span>
          )}
        </span>
        </>
      }
    >
      <div className="space-y-3 pb-4">
        <Bilah f={f} />

        {f.keterangan && <p className="text-isi leading-relaxed text-zinc-700">{f.keterangan}</p>}

        {f.deskripsi.length > 0 && (
          <div>
            <p className={KELAS_LABEL}>Deskripsi hasil</p>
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
          </div>
        )}

        {/**
         * Arti skor rendah & tinggi: KEDUANYA terlipat (keputusan HRD 23 Oktober
         * 2026, M3) — tidak ada batas yang bisa memilih salah satunya, jadi
         * tidak ada yang ditandai "berlaku". Isinya tidak berubah, hanya dilipat.
         */}
        <div className="space-y-2">
          <Meaning title="Kalau skornya rendah" items={f.artiSkorRendah} tetap={tetap} />
          <Meaning title="Kalau skornya tinggi" items={f.artiSkorTinggi} tetap={tetap} />
        </div>
      </div>
    </Lipat>
  );
}

function Meaning({ title, items, tetap }: { title: string; items: string[]; tetap: boolean }) {
  return (
    <Lipat
      tetap={tetap}
      className="group/m rounded-lg border border-zinc-200 bg-zinc-50"
      kelasRingkas="flex cursor-pointer list-none items-center gap-2 px-3.5 py-2.5"
      ringkas={
        <>
          <Panah grup="group-open/m:rotate-90" tetap={tetap} />
          <span className={KELAS_LABEL}>{title}</span>
        </>
      }
    >
      <div className="px-3.5 pb-3">
        {items.length === 0 ? (
          <p className="text-meta text-tinta-redup">Belum diisi.</p>
        ) : (
          <ul className="space-y-1 text-isi text-zinc-700">
            {items.map((s, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-zinc-300">•</span>
                <span>{s}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Lipat>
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
