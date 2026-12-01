import { LABEL_ALASAN_TIDAK_LOLOS } from '@/lib/alasan-tidak-lolos';
import { tabLamaranLabel } from '@/lib/labels';
import type { RingkasanKandidat } from '@/lib/ringkasan-kandidat';
import type { TabLamaran } from '@/lib/tahap';
import { BagianHalaman, InfoHalaman, KELAS_KARTU_HALAMAN } from '../_ui/PolaHalaman';

/**
 * Kandidat → Laporan → "Keluar dari proses" (tampilan baru 24 November 2026,
 * permintaan pemilik: lebih menarik & mudah dipahami). Angka dan aturannya
 * TIDAK berubah — `bacaRingkasanKandidat().keluar`; yang baru hanya cara
 * menyajikannya:
 *  1. satu kalimat kesimpulan yang disusun dari angka (tanpa tafsiran);
 *  2. tiga kartu berikon dengan angka besar;
 *  3. per kartu: satu bilah bersegmen "berhenti di tahap mana" (warna hijau
 *     makin tua mengikuti urutan corong, selalu disertai nama tahap — warna
 *     bukan satu-satunya penanda) dan daftar alasan berperingkat + persen.
 */

type Keluar = RingkasanKandidat['keluar'][number];

/** Urutan corong → hijau makin tua. Tahap tidak tercatat = abu. */
const WARNA_TAHAP: Partial<Record<TabLamaran, string>> = {
  BELUM_SCREENING: 'bg-brand-200',
  LOLOS_CV: 'bg-brand-300',
  PSIKOTES: 'bg-brand-400',
  TES_TEKNIS: 'bg-brand-500',
  INTERVIEW: 'bg-brand-600',
  OFFERING: 'bg-brand-800',
  BERGABUNG: 'bg-brand-900',
};
const warnaTahap = (t: TabLamaran | null) => (t ? (WARNA_TAHAP[t] ?? 'bg-zinc-400') : 'bg-zinc-300');
const namaTahap = (t: TabLamaran | null) =>
  t === null ? 'tahap tidak tercatat' : t === 'PSIKOTES' ? 'Psikotes & tes teknis' : tabLamaranLabel[t].text;
const persen = (n: number, dari: number) => (dari ? `${Math.round((n / dari) * 100)}%` : '—');

const IKON = {
  TIDAK_LOLOS: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M15 9l-6 6M9 9l6 6',
  MENGUNDURKAN_DIRI: 'M9 3.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M2 19v-1a4 4 0 0 1 4-4h6M17 9l4 4M21 9l-4 4',
  CADANGAN: 'M6 3h12v18l-6-4-6 4z',
} as const;
const GAYA = {
  TIDAK_LOLOS: { kotak: 'border-rose-200 bg-rose-50 text-rose-700', bilah: 'bg-rose-400', judul: 'Tidak lolos', ket: 'digugurkan HRD' },
  MENGUNDURKAN_DIRI: { kotak: 'border-zinc-200 bg-zinc-100 text-zinc-700', bilah: 'bg-zinc-500', judul: 'Mengundurkan diri', ket: 'berhenti atau menolak tawaran' },
  CADANGAN: { kotak: 'border-soil-100 bg-soil-100 text-soil-700', bilah: 'bg-soil-600', judul: 'Cadangan', ket: 'ditahan untuk dipertimbangkan lagi' },
} as const;

function labelAlasanTidakLolos(a: Keluar['perAlasan'][number]['alasan']): string {
  return a === 'TANPA' ? 'alasan tidak tercatat' : a === 'SESI_DIBATALKAN' ? 'Sesi dibatalkan' : LABEL_ALASAN_TIDAK_LOLOS[a];
}

/** Daftar berperingkat: label · jumlah · persen, dengan bilah tipis. */
function Peringkat({ judul, baris, total, bilah }: { judul: string; baris: { label: string; jumlah: number; redup?: boolean }[]; total: number; bilah: string }) {
  if (!baris.length) return null;
  const urut = [...baris].sort((a, b) => b.jumlah - a.jumlah);
  return (
    <div className="mt-4">
      <p className="m-0 text-meta font-semibold text-jendela-abu">{judul}</p>
      <ul className="m-0 mt-1.5 list-none space-y-2 p-0">
        {urut.map((x) => (
          <li key={x.label}>
            <div className="flex items-baseline justify-between gap-3 text-isi">
              <span className={x.redup ? 'text-jendela-samar' : 'text-jendela-teks'}>{x.label}</span>
              <span className="shrink-0 tabular-nums text-jendela-teks">
                <span className="font-semibold">{x.jumlah}</span>{' '}
                <span className="text-meta text-jendela-abu">({persen(x.jumlah, total)})</span>
              </span>
            </div>
            <div className="mt-1 h-1.5 rounded-full bg-jendela-garis-bagian" aria-hidden>
              <div className={`h-full rounded-full ${x.redup ? 'bg-zinc-300' : bilah}`} style={{ width: `${Math.max(3, (x.jumlah / total) * 100)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Kartu({ k, totalKeluar }: { k: Keluar; totalKeluar: number }) {
  const g = GAYA[k.kelompok];
  const kosong = k.total === 0;
  const tahap = k.perTahap.filter((x) => x.jumlah > 0);
  return (
    <div className={`${KELAS_KARTU_HALAMAN} flex flex-col p-5 ${kosong ? 'opacity-60' : ''}`}>
      <div className="flex items-center gap-3.5">
        <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border ${g.kotak}`}>
          <svg aria-hidden width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d={IKON[k.kelompok]} />
          </svg>
        </span>
        <div className="min-w-0">
          <p className="m-0 text-dasar font-semibold text-jendela-teks">{g.judul}</p>
          <p className="m-0 text-meta text-jendela-abu">{g.ket}</p>
        </div>
        <span className="ml-auto text-[32px] font-bold leading-9 tabular-nums text-jendela-teks">{k.total}</span>
      </div>

      {kosong ? (
        <p className="m-0 mt-4 text-isi text-jendela-abu">Belum ada.</p>
      ) : (
        <>
          {k.kelompok !== 'CADANGAN' && totalKeluar > 0 && (
            <p className="m-0 mt-1 text-right text-meta text-jendela-abu">{persen(k.total, totalKeluar)} dari yang keluar</p>
          )}
          {/* Berhenti di tahap mana: satu bilah bersegmen + keterangan bernama. */}
          <p className="m-0 mt-4 text-meta font-semibold text-jendela-abu">
            {k.kelompok === 'CADANGAN' ? 'Dicadangkan di tahap' : 'Berhenti di tahap'}
          </p>
          <div className="mt-1.5 flex h-3 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={tahap.map((x) => `${namaTahap(x.tahap)} ${x.jumlah}`).join(', ')}>
            {tahap.map((x) => (
              <div key={x.tahap ?? 'kosong'} className={warnaTahap(x.tahap)} style={{ width: `${(x.jumlah / k.total) * 100}%` }} title={`${namaTahap(x.tahap)}: ${x.jumlah}`} />
            ))}
          </div>
          <ul className="m-0 mt-2 grid list-none grid-cols-2 gap-x-4 gap-y-1 p-0">
            {tahap.map((x) => (
              <li key={x.tahap ?? 'kosong'} className="flex items-center gap-2 text-meta">
                <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-sm ${warnaTahap(x.tahap)}`} />
                <span className={`truncate ${x.tahap ? 'text-jendela-teks' : 'text-jendela-samar'}`}>{namaTahap(x.tahap)}</span>
                <span className="ml-auto tabular-nums font-semibold text-jendela-teks">{x.jumlah}</span>
              </li>
            ))}
          </ul>

          {k.kelompok === 'TIDAK_LOLOS' && (
            <Peringkat
              judul="Alasan"
              total={k.total}
              bilah={g.bilah}
              baris={k.perAlasan.map((x) => ({ label: labelAlasanTidakLolos(x.alasan), jumlah: x.jumlah, redup: x.alasan === 'TANPA' }))}
            />
          )}
          {k.kelompok === 'MENGUNDURKAN_DIRI' &&
            k.rincianMundur.map((r) => (
              <Peringkat
                key={r.judul}
                judul={`${r.judul === 'MENOLAK_TAWARAN' ? 'Menolak tawaran kerja' : 'Mundur di tengah proses'} · ${r.jumlah}`}
                total={r.jumlah}
                bilah={g.bilah}
                baris={r.perAlasan.map((x) => ({ label: x.label ?? 'alasan tidak tercatat', jumlah: x.jumlah, redup: !x.label }))}
              />
            ))}
        </>
      )}
    </div>
  );
}

export function KeluarProses({
  ringkasan,
  sertakanUji,
}: {
  ringkasan: Pick<RingkasanKandidat, 'keluar' | 'dataUjiDisaring' | 'emailTerusanHrd'>;
  sertakanUji: boolean;
}) {
  const kel = (x: Keluar['kelompok']) => ringkasan.keluar.find((k) => k.kelompok === x);
  const tl = kel('TIDAK_LOLOS');
  const md = kel('MENGUNDURKAN_DIRI');
  const totalKeluar = (tl?.total ?? 0) + (md?.total ?? 0);

  // Kesimpulan — disusun dari angka saja: tahap & alasan terbanyak (tahap tak tercatat tidak dipilih).
  const perTahap = new Map<TabLamaran, number>();
  for (const k of [tl, md]) for (const x of k?.perTahap ?? []) if (x.tahap) perTahap.set(x.tahap, (perTahap.get(x.tahap) ?? 0) + x.jumlah);
  const urutTahap = [...perTahap.entries()].sort((a, b) => b[1] - a[1]);
  // Seri di puncak disebut semua — menyebut satu saja terbaca seolah tahap itu lebih buruk.
  const tahapTeratas = urutTahap.length
    ? ([urutTahap.filter((x) => x[1] === urutTahap[0][1]).map((x) => x[0]), urutTahap[0][1]] as const)
    : null;
  const alasanTeratas = [...(tl?.perAlasan ?? [])].filter((x) => x.alasan !== 'TANPA').sort((a, b) => b.jumlah - a.jumlah)[0];

  return (
    <BagianHalaman
      skala="s05"
      judul="Keluar dari proses"
      inti="Di tahap mana kandidat berhenti, dan kenapa — untuk melihat di mana rekrutmen paling banyak kehilangan kandidat."
      kanan={<span>semua waktu</span>}
    >
      <div className={`${KELAS_KARTU_HALAMAN} border-l-[3px] border-l-brand-600 px-5 py-4`}>
        {totalKeluar === 0 ? (
          <p className="m-0 text-dasar text-jendela-teks">Belum ada kandidat yang keluar dari proses.</p>
        ) : (
          <p className="m-0 text-dasar leading-6 text-jendela-teks">
            <strong className="text-[18px] tabular-nums">{totalKeluar}</strong> kandidat keluar dari proses:{' '}
            {tl?.total ?? 0} tidak lolos dan {md?.total ?? 0} mengundurkan diri.
            {tahapTeratas && (
              <>
                {' '}Paling banyak berhenti di tahap{' '}
                <strong>{tahapTeratas[0].map(namaTahap).join(' dan ')}</strong> (
                {tahapTeratas[0].length > 1 ? `masing-masing ${tahapTeratas[1]}` : `${tahapTeratas[1]} kandidat`}).
              </>
            )}
            {alasanTeratas && (
              <>
                {' '}Alasan tidak lolos terbanyak: <strong>{labelAlasanTidakLolos(alasanTeratas.alasan)}</strong> ({alasanTeratas.jumlah}).
              </>
            )}
          </p>
        )}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        {ringkasan.keluar.map((k) => (
          <Kartu key={k.kelompok} k={k} totalKeluar={totalKeluar} />
        ))}
      </div>

      <InfoHalaman>
        Dihitung dari semua waktu (periode tidak berlaku di bagian ini). Penolakan sebelum 20 Oktober 2026 tidak mencatat tahapnya (&ldquo;tahap tidak tercatat&rdquo;).
        {!sertakanUji && ringkasan.dataUjiDisaring > 0 && ` Data uji/percobaan tidak ikut dihitung (${ringkasan.dataUjiDisaring}).`}
        {ringkasan.emailTerusanHrd > 0 &&
          ` ${ringkasan.emailTerusanHrd} lamaran beralamat hrd@infarm.co.id (kemungkinan CV terusan). Betulkan email kandidatnya lewat Detail kandidat → Edit.`}
      </InfoHalaman>
    </BagianHalaman>
  );
}
