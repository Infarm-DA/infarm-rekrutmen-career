import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { bacaKataCari } from '@/lib/cari-lamaran';
import { keadaanBarisLabel, tabLamaranLabel } from '@/lib/labels';
import { LABEL_SUMBER, type SumberLamaran } from '@/lib/sumber-lamaran';
import {
  bacaPipeline,
  bacaRincianPipeline,
  TAHAP_PIPELINE,
  TERTUTUP_PIPELINE,
  type TahapPipeline,
} from '@/lib/pipeline-kandidat';
import type { RingkasanKandidat } from '@/lib/ringkasan-kandidat';
import { kelasTombol } from '../_ui/Tombol';
import { KELAS_ISIAN } from '../_ui/Isian';
import { KELAS_KARTU_HALAMAN } from '../_ui/PolaHalaman';

/**
 * Tab "Pipeline" halaman Kandidat (23 November 2026, referensi pemilik —
 * mockup D-02). Server component tanpa JavaScript klien: kartu tahap, kotak
 * cari, dan butir daftar adalah TAUTAN/FORM GET; pilihan tinggal di alamat
 * (`?tahap=&cari=&kandidat=`).
 *
 * HANYA MEMANTAU. Tindakan atas kandidat tetap di Progress rekrutmen — rincian
 * menautkan ke sana. Warna hijau/abu (tanpa biru), nama tahap = tab Progress,
 * riwayat menulis "oleh HRD / oleh kandidat", bukan nama HRD.
 */

const BATAS = 50;

const IKON: Record<string, string> = {
  orang: 'M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 3.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M22 19v-1a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  jalan: 'M9 3.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M2 19v-1a4 4 0 0 1 4-4h5M15 16l2 2 4-4',
  gabung: 'M9 3.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M2 19v-1a4 4 0 0 1 4-4h6M19 8v6M16 11h6',
  silang: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M15 9l-6 6M9 9l6 6',
  mundur: 'M9 3.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M2 19v-1a4 4 0 0 1 4-4h6M17 9l4 4M21 9l-4 4',
  BELUM_SCREENING: 'M4 4h16v12H4zM4 13h4l1 2h6l1-2h4',
  LOLOS_CV: 'M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6',
  PSIKOTES: 'M8 4h8a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M9 4V3h6v1M9 11l2 2 4-4M9 17h6',
  INTERVIEW: 'M4 5h16v11H8l-4 4z',
  OFFERING: 'M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2M8 7V5h8v2',
  BERGABUNG: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M8 12l3 3 5-6',
  TIDAK_LOLOS: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M15 9l-6 6M9 9l6 6',
  MENGUNDURKAN_DIRI: 'M9 3.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M2 19v-1a4 4 0 0 1 4-4h6M17 9l4 4M21 9l-4 4',
  CADANGAN: 'M6 3h12v18l-6-4-6 4z',
};
function Ikon({ k, ukuran = 20 }: { k: string; ukuran?: number }) {
  return (
    <svg aria-hidden width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d={IKON[k]} />
    </svg>
  );
}

const KETERANGAN: Record<TahapPipeline, string> = {
  BELUM_SCREENING: 'Email, ketik manual, Glints',
  LOLOS_CV: 'Prescreening & SoW',
  PSIKOTES: 'Link tes & hasilnya',
  INTERVIEW: 'Jadwal & keputusan',
  OFFERING: 'Penawaran kerja',
  BERGABUNG: 'Sudah mulai bekerja',
  TIDAK_LOLOS: 'Digugurkan di tahap mana pun',
  MENGUNDURKAN_DIRI: 'Berhenti atau menolak tawaran',
  CADANGAN: 'Ditahan untuk dipertimbangkan lagi',
};

const LABEL_RIWAYAT: Record<string, string> = {
  diterima: 'Lamaran dicatat',
  lolos_cv: 'Lolos CV',
  link_terbit: 'Link dikirim ke kandidat',
  link_diganti: 'Link diganti',
  link_terkirim: 'Link baru sampai ke kandidat',
  wa_dibuka: 'Prescreening dikirim lewat WhatsApp',
  menjawab: 'Kandidat menjawab',
  mulai: 'Kandidat mulai mengerjakan tes',
  selesai: 'Kandidat selesai mengerjakan tes',
  tes_dibuka_lagi: 'Tes dibuka lagi',
  diputuskan: 'Keputusan dicatat',
  diperpanjang: 'Masa berlaku diperpanjang',
  dijadwalkan: 'Interview dijadwalkan',
  penawaran_disiapkan: 'Penawaran disiapkan',
  penawaran_dikirim: 'Penawaran dikirim',
  penawaran_dijawab: 'Penawaran dijawab',
  bergabung_dijadwalkan: 'Tanggal bergabung dicatat',
  bergabung: 'Bergabung',
  tidak_lolos: 'Tidak lolos',
  sesi_dibatalkan: 'Sesi dibatalkan',
  cadangan: 'Dicadangkan',
  batal_cadangan: 'Cadangan dibatalkan',
  mundur: 'Mengundurkan diri',
  batal_mundur: 'Mengundurkan diri dibatalkan',
  batal_tolak_tawaran: 'Penolakan tawaran dibatalkan',
  dibuka_lagi: 'Dibuka lagi',
  pemetaan_berubah: 'Pemetaan lowongan berubah',
  dicabut: 'Catatan tahap dicabut',
  tidak_hadir: 'Ditandai tidak hadir',
  tidak_hadir_dihapus: 'Tanda tidak hadir dihapus',
};

/**
 * "Link dikirim" saja tidak menyebut link APA (permintaan pemilik 26 November 2026).
 * Riwayat tidak menyimpan jenis link, tapi tahap asal → tujuan sudah membedakannya,
 * sesuai penulis `link_terbit` (dicocokkan ke data staging, 26 Nov):
 *  - Lolos CV → Lolos CV       : tautan prescreening lewat aplikasi (`terbitkanTautan`)
 *  - Tes teknis → Tes teknis   : tautan tes teknis alur lama `/s/`
 *  - Tes teknis → Psikotes     : "Tambahkan tes teknis ke link" (route lamaran)
 *  - … → Psikotes (selain itu) : link tes psikotes (`terbitkanLinkTes`, juga Input lamaran)
 *  - … → Interview             : formulir data diri (hanya tercatat kalau memindahkan tab)
 * Pasangan lain jatuh ke label umum — tidak ditebak.
 */
function labelRiwayat(x: { keadaan: string; asal: string | null; tujuan: string | null }): string {
  if (x.keadaan === 'link_terbit') {
    if (x.tujuan === 'LOLOS_CV') return 'Link prescreening dikirim ke kandidat';
    if (x.tujuan === 'TES_TEKNIS') return 'Link tes teknis dikirim ke kandidat';
    if (x.tujuan === 'PSIKOTES') {
      return x.asal === 'TES_TEKNIS' ? 'Tes teknis ditambahkan ke link tes kandidat' : 'Link tes psikotes dikirim ke kandidat';
    }
    if (x.tujuan === 'INTERVIEW') return 'Link formulir data diri dikirim ke kandidat';
  }
  return LABEL_RIWAYAT[x.keadaan] ?? x.keadaan.replace(/_/g, ' ');
}

const wib = (iso: string, tahun = false) =>
  new Date(iso).toLocaleString('id-ID', {
    day: 'numeric', month: 'short', ...(tahun ? { year: 'numeric' } : {}), hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
  });

const labelTahap = (t: TahapPipeline) => (t === 'PSIKOTES' ? 'Psikotes & tes teknis' : tabLamaranLabel[t].text);

export async function Pipeline({
  where,
  ringkasan,
  sp,
}: {
  where: Prisma.ApplicationWhereInput;
  ringkasan: RingkasanKandidat;
  sp: Record<string, string | undefined>;
}) {
  const semuaTahap: readonly string[] = [...TAHAP_PIPELINE, ...TERTUTUP_PIPELINE];
  const tahap = semuaTahap.includes(sp.tahap ?? '') ? (sp.tahap as TahapPipeline) : null;
  const kataCari = bacaKataCari(sp.cari);
  const p = await bacaPipeline({ where, tahap, cari: kataCari, batas: BATAS });
  const pilihId = sp.kandidat && p.baris.some((b) => b.id === sp.kandidat) ? sp.kandidat : (sp.kandidat ?? p.baris[0]?.id ?? null);
  const rincian = pilihId ? await bacaRincianPipeline(pilihId) : null;

  const alamat = (ubah: Record<string, string | null>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (v) q.set(k, v);
    for (const [k, v] of Object.entries(ubah)) (v ? q.set(k, v) : q.delete(k));
    const s = q.toString();
    return `/hrd${s ? `?${s}` : ''}`;
  };

  // Kartu tahap membuka tab yang sama di Progress rekrutmen (permintaan pemilik 23 November 2026).
  const keProgress = (k: TahapPipeline) => {
    const q = new URLSearchParams();
    if (k !== 'BELUM_SCREENING') q.set('tab', k);
    if (sp.posisi) q.set('posisi', sp.posisi);
    const s = q.toString();
    return `/hrd/lamaran${s ? `?${s}` : ''}`;
  };
  const j = p.jumlah;
  const diproses = TAHAP_PIPELINE.filter((t) => t !== 'BERGABUNG').reduce((a, t) => a + j[t], 0);
  const total = semuaTahap.reduce((a, t) => a + j[t as TahapPipeline], 0);
  const t = ringkasan.perluTindakan;
  // Baris jingga di kartu = kartu "Perlu tindakan" lama (angka & aturan yang sama).
  const desak: Partial<Record<TahapPipeline, string>> = {
    BELUM_SCREENING: t.inbox.lewat > 0 ? `${t.inbox.lewat} lebih dari 3 hari kerja` : '',
    LOLOS_CV: [t.ditinjau.prescreening > 0 && `${t.ditinjau.prescreening} perlu ditinjau`, t.wa.lewat > 0 && `${t.wa.lewat} WA diam > 3 hari kerja`].filter(Boolean).join(' · '),
    PSIKOTES: t.psikotes.jumlah > 0 ? `${t.psikotes.jumlah} perlu ditinjau` : '',
    INTERVIEW: t.hasilInterview.jumlah > 0 ? `${t.hasilInterview.jumlah} menunggu keputusan` : '',
  };

  const kpi: { judul: string; n: number; ikon: string; gaya: string }[] = [
    { judul: 'Total pelamar', n: total, ikon: 'orang', gaya: 'border-brand-200 bg-brand-50 text-brand-700' },
    { judul: 'Sedang diproses', n: diproses, ikon: 'jalan', gaya: 'border-brand-600 bg-brand-600 text-white' },
    { judul: 'Bergabung', n: j.BERGABUNG, ikon: 'gabung', gaya: 'border-brand-200 bg-brand-50 text-brand-700' },
    { judul: 'Tidak lolos', n: j.TIDAK_LOLOS, ikon: 'silang', gaya: 'border-rose-200 bg-rose-50 text-rose-700' },
    { judul: 'Mengundurkan diri', n: j.MENGUNDURKAN_DIRI, ikon: 'mundur', gaya: 'border-zinc-200 bg-zinc-100 text-zinc-700' },
  ];

  return (
    <>
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        {kpi.map((k) => (
          <div key={k.judul} className={`${KELAS_KARTU_HALAMAN} px-5 py-4`}>
            <p className="m-0 text-meta font-semibold text-jendela-abu">{k.judul}</p>
            <div className="mt-2.5 flex items-center gap-3.5">
              <span className={`inline-flex h-11 w-11 items-center justify-center rounded-[10px] border ${k.gaya}`}>
                <Ikon k={k.ikon} />
              </span>
              <span className="text-[28px] font-bold leading-8 tabular-nums text-jendela-teks">{k.n}</span>
            </div>
          </div>
        ))}
      </div>

      <section className={`${KELAS_KARTU_HALAMAN} mt-6 p-6`}>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="m-0 font-sans text-[17px] font-semibold leading-6 text-jendela-teks">Alur rekrutmen</h2>
            <p className="m-0 mt-1 text-isi text-jendela-abu">
              Klik tahap untuk membukanya di Progress rekrutmen. Angka = kandidat yang sekarang di tahap itu.
            </p>
          </div>
          <span className="text-isi text-jendela-abu">
            <span className="font-semibold tabular-nums text-jendela-kurang">{t.ditinjau.total}</span> perlu ditinjau HRD
          </span>
        </div>
        <div className="mt-4 flex flex-wrap items-stretch gap-1.5 lg:flex-nowrap">
          {TAHAP_PIPELINE.map((k, i) => {
            const d = desak[k];
            return (
              <div key={k} className="flex min-w-[150px] flex-1 items-stretch">
                {i > 0 && (
                  <span aria-hidden className="hidden self-center px-0.5 text-jendela-samar lg:inline">
                    ›
                  </span>
                )}
                <Link
                  href={keProgress(k)}
                  className={`block flex-1 rounded-xl px-2.5 py-4 text-center no-underline transition ${
                    'border border-jendela-garis-kartu bg-white hover:bg-jendela-panel'
                  } ${d ? 'shadow-[inset_0_3px_0_theme(colors.jendela.kurang)]' : ''}`}
                >
                  <span className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-[10px] border border-jendela-garis-kartu bg-white text-brand-700">
                    <Ikon k={k} />
                  </span>
                  <span className="mt-2.5 block text-[15px] font-semibold text-jendela-teks">{labelTahap(k)}</span>
                  <span className="block text-meta text-jendela-abu">{KETERANGAN[k]}</span>
                  <span className={`mt-2 block text-[24px] font-bold leading-8 tabular-nums ${j[k] ? 'text-jendela-teks' : 'text-jendela-samar'}`}>{j[k]}</span>
                  <span className="block min-h-[16px] text-meta font-semibold text-jendela-kurang">{d}</span>
                </Link>
              </div>
            );
          })}
        </div>
        <div className="mt-4 grid gap-3 border-t border-jendela-garis-bagian pt-4 md:grid-cols-3">
          {TERTUTUP_PIPELINE.map((k) => {
            return (
              <Link
                key={k}
                href={keProgress(k)}
                className={`flex items-center gap-3.5 rounded-xl px-4 py-3 no-underline ${
                  'border border-jendela-garis-kartu bg-white hover:bg-jendela-panel'
                } ${k === 'TIDAK_LOLOS' ? 'text-rose-700' : k === 'CADANGAN' ? 'text-soil-600' : 'text-zinc-700'}`}
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-jendela-garis-kartu bg-white">
                  <Ikon k={k} />
                </span>
                <span className="flex-1">
                  <span className="block font-semibold">{tabLamaranLabel[k].text}</span>
                  <span className="block text-meta text-jendela-abu">{KETERANGAN[k]}</span>
                </span>
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-isi font-semibold tabular-nums text-zinc-700">{j[k]}</span>
              </Link>
            );
          })}
        </div>
        <p className="m-0 mt-3 text-meta text-jendela-abu">
          ⓘ Surat belum terkirim ({t.surat}) dan pengaturan belum lengkap ({t.pengaturan}) tetap di menu masing-masing.
          Angka sama dengan tab Progress rekrutmen.
        </p>
      </section>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[420px_minmax(0,1fr)]">
        <div className={`${KELAS_KARTU_HALAMAN} overflow-hidden`}>
          <div className="border-b border-jendela-garis-bagian p-4">
            <form method="get" action="/hrd">
              {Object.entries(sp)
                .filter(([k, v]) => v && k !== 'cari' && k !== 'kandidat')
                .map(([k, v]) => (
                  <input key={k} type="hidden" name={k} value={v} />
                ))}
              <input
                name="cari"
                defaultValue={kataCari?.teks ?? ''}
                placeholder="Cari nama, email, atau No. HP"
                aria-label="Cari kandidat"
                className={`${KELAS_ISIAN} w-full`}
              />
            </form>
            {/* Saringan tahap daftar ini — kartu Alur rekrutmen di atas membuka Progress rekrutmen. */}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {[null, ...TAHAP_PIPELINE, ...TERTUTUP_PIPELINE].map((k) => {
                const aktif = tahap === k;
                return (
                  <Link
                    key={k ?? 'semua'}
                    href={alamat({ tahap: k, kandidat: null })}
                    scroll={false}
                    aria-current={aktif ? 'true' : undefined}
                    className={`rounded-full border px-2.5 py-0.5 text-meta font-medium no-underline ${
                      aktif ? 'border-brand-600 bg-jendela-kartu-aktif text-brand-700' : 'border-jendela-garis-isian bg-white text-jendela-abu hover:text-jendela-teks'
                    }`}
                  >
                    {k ? (k === 'PSIKOTES' ? 'Psikotes' : tabLamaranLabel[k].text) : 'Semua berjalan'} <span className="tabular-nums">{k ? j[k] : diproses + j.BERGABUNG}</span>
                  </Link>
                );
              })}
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2 text-meta">
              <span className="font-semibold text-jendela-abu">
                {tahap ? labelTahap(tahap) : 'Semua tahap berjalan'} · {p.cocok} kandidat
              </span>
              {(tahap || kataCari) && (
                <Link href={alamat({ tahap: null, cari: null, kandidat: null })} className="font-medium text-brand-700">
                  Hapus saringan
                </Link>
              )}
            </div>
          </div>
          {p.baris.length === 0 ? (
            <p className="m-0 p-6 text-isi text-jendela-abu">
              {kataCari
                ? `Tidak ada yang cocok dengan “${kataCari.teks}”${tahap ? ' di tahap ini' : ''}.`
                : 'Belum ada kandidat di tahap ini.'}
            </p>
          ) : (
            <ul className="m-0 max-h-[760px] list-none overflow-y-auto p-0">
              {p.baris.map((b) => {
                const dipilih = b.id === pilihId;
                const lk = b.keadaan ? keadaanBarisLabel[b.keadaan] : null;
                return (
                  <li key={b.id}>
                    <Link
                      href={alamat({ kandidat: b.id })}
                      scroll={false}
                      className={`block border-b border-l-[3px] border-b-jendela-garis-bagian px-4 py-3.5 no-underline ${
                        dipilih ? 'border-l-brand-600 bg-jendela-kartu-aktif' : 'border-l-transparent hover:bg-jendela-panel'
                      }`}
                    >
                      <span className="flex justify-between gap-2">
                        <span className="truncate text-dasar font-semibold text-jendela-teks">{b.nama ?? b.email}</span>
                        <span aria-hidden className="text-jendela-samar">›</span>
                      </span>
                      <span className="block truncate text-meta text-jendela-abu">{b.lowongan ?? 'belum dipetakan'}</span>
                      <span className="mt-1.5 flex flex-wrap gap-1.5">
                        {!tahap && (
                          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-label font-semibold text-brand-700">{labelTahap(b.tahap)}</span>
                        )}
                        {lk && <span className={`rounded-full px-2 py-0.5 text-label font-semibold ${lk.cls}`}>{lk.text}</span>}
                        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-label font-semibold text-zinc-600">
                          {LABEL_SUMBER[b.sumber as SumberLamaran] ?? b.sumber}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {p.cocok > p.baris.length && (
            <p className="m-0 border-t border-jendela-garis-bagian px-4 py-2.5 text-meta text-jendela-abu">
              Menampilkan {p.baris.length} dari {p.cocok}. Pakai kotak cari untuk menemukan yang lain.
            </p>
          )}
        </div>

        {rincian ? (
          // Menempel saat halaman digulir: kandidat yang diklik jauh di bawah daftar tetap terlihat rinciannya.
          <div className="lg:sticky lg:top-[72px]">
            <Rincian r={rincian} />
          </div>
        ) : (
          <div className={`${KELAS_KARTU_HALAMAN} p-6 text-isi text-jendela-abu`}>Pilih kandidat di daftar kiri.</div>
        )}
      </div>
    </>
  );
}

function Rincian({ r }: { r: NonNullable<Awaited<ReturnType<typeof bacaRincianPipeline>>> }) {
  const tahap: TahapPipeline = r.tab === 'TES_TEKNIS' ? 'PSIKOTES' : (r.tab as TahapPipeline);
  const lk = r.keadaan ? keadaanBarisLabel[r.keadaan] : null;
  const progress = `/hrd/lamaran?${new URLSearchParams({ ...(r.tab !== 'BELUM_SCREENING' ? { tab: r.tab } : {}), cari: r.email }).toString()}`;
  const hariDiTahap = r.riwayat.find((x) => x.tujuan === r.tab)?.pada ?? r.diterima;
  const hari = Math.floor((Date.now() - new Date(hariDiTahap).getTime()) / 86_400_000);
  const sumber = `${LABEL_SUMBER[r.sumber as SumberLamaran] ?? r.sumber}${r.sumberLain ? ` (${r.sumberLain})` : ''}`;
  return (
    <div className={KELAS_KARTU_HALAMAN}>
      <div className="flex flex-wrap justify-between gap-4 border-b border-jendela-garis-bagian px-6 py-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[20px] font-bold text-jendela-teks">{r.nama ?? r.email}</span>
            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-meta font-semibold text-brand-700">{labelTahap(tahap)}</span>
            {lk && <span className={`rounded-full px-2.5 py-0.5 text-meta font-semibold ${lk.cls}`}>{lk.text}</span>}
          </div>
          <p className="m-0 mt-1 font-medium text-jendela-teks">
            {r.lowongan ?? 'Lowongan belum dipetakan'} · melamar lewat {sumber}
          </p>
          <p className="m-0 mt-0.5 text-meta text-jendela-abu">
            {r.telepon ? `HP/WA ${r.telepon} · ` : ''}
            {r.email}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <Link href={progress} className={kelasTombol('utama')}>
            Tindak lanjuti di Progress rekrutmen
          </Link>
          <span className="text-meta text-jendela-abu">Tombol tahapnya ada di baris kandidat itu.</span>
        </div>
      </div>
      <div className="px-6 py-4">
        <div className={`${KELAS_KARTU_HALAMAN} flex items-center gap-3 px-4 py-3`}>
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-brand-200 bg-brand-50 text-brand-700">
            <Ikon k="LOLOS_CV" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="m-0 font-semibold text-jendela-teks">CV</p>
            {r.lampiran.length === 0 ? (
              <p className="m-0 text-meta text-jendela-abu">Tidak ada lampiran.</p>
            ) : (
              r.lampiran.map((l) => (
                <a key={l.id} href={`/api/hrd/lamaran/${r.id}/lampiran/${l.id}`} target="_blank" rel="noreferrer" className="block truncate text-meta font-medium text-brand-700">
                  {l.nama}
                </a>
              ))
            )}
          </div>
        </div>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
          <Kecil judul="Tes" isi={r.tes ? `${r.tes.selesai}/${r.tes.total} selesai` : '—'} />
          <Kecil judul="Diterima" isi={wib(r.diterima, true)} />
          <Kecil judul="Lama di tahap ini" isi={hari < 1 ? 'kurang dari 1 hari' : `${hari} hari`} />
        </div>
        <p className="m-0 mt-5 text-meta font-semibold text-jendela-abu">Riwayat</p>
        {r.riwayat.length === 0 ? (
          <p className="m-0 mt-1 text-isi text-jendela-abu">Belum ada riwayat tercatat (lamaran sebelum 23 Oktober 2026).</p>
        ) : (
          <ol className="m-0 mt-1 list-none p-0">
            {r.riwayat.map((x, i) => (
              <li key={`${x.pada}-${i}`} className="flex gap-3 py-2">
                <span
                  aria-hidden
                  className={`mt-1 h-3 w-3 shrink-0 rounded-full border-2 ${i === 0 ? 'border-brand-600 bg-brand-600' : 'border-zinc-300 bg-white'}`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-3">
                    <span className="font-semibold text-jendela-teks">{labelRiwayat(x)}</span>
                    <span className="shrink-0 text-meta tabular-nums text-jendela-abu">{wib(x.pada)}</span>
                  </div>
                  <span className="mt-1 inline-block rounded-md bg-zinc-100 px-2 py-0.5 text-label font-semibold text-zinc-600">
                    {x.olehHrd ? 'oleh HRD' : 'oleh kandidat / sistem'}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function Kecil({ judul, isi }: { judul: string; isi: string }) {
  return (
    <div className={`${KELAS_KARTU_HALAMAN} px-3 py-2.5`}>
      <p className="m-0 text-meta text-jendela-abu">{judul}</p>
      <p className="m-0 font-semibold text-jendela-teks">{isi}</p>
    </div>
  );
}
