'use client';

import { useMemo, useState } from 'react';
import type { AttemptStatus, ResultStatus, SessionStatus } from '@prisma/client';
import type { Tahap } from '@/lib/tahap';
import { formatDateTime, sessionStatusLabel, tahapLabel } from '@/lib/labels';
import { IconCari } from './_ui/Icons';
import { Pil } from './_ui/Panel';
import { KELAS_KARTU } from './_ui/Kartu';
import { KELAS_ISIAN, KELAS_LABEL } from './_ui/Isian';
import { sebutanTesHrd } from '@/lib/nama-tes';

/**
 * Halaman Kandidat: DUA BIDANG, dan HANYA MEMANTAU (29 Agustus 2026).
 *
 * Mengikuti `ui-reference/src/components/HRDashboard.tsx` — daftar di kiri,
 * rincian orang yang dipilih di kanan.
 *
 * **TIDAK ADA SATU PUN JALAN KELUAR dari halaman ini**, dan itu keputusan HRD,
 * bukan kelalaian. Tidak ada "Buka sesinya", tidak ada "Lihat hasil", tidak ada
 * tombol yang mengubah keadaan. Halaman ini dibuka untuk melihat sejauh mana
 * orang sudah berjalan, titik — dan tombol yang mengubah keadaan di layar
 * pantau adalah cara paling mudah mengubah sesuatu tanpa sadar. Seluruh
 * tindakan ada di **Progress rekrutmen**.
 *
 * **Saringan status juga dibuang** ("Semua · Belum mulai · Sedang test · …").
 * Pertanyaan yang dijawabnya — siapa ada di tahap apa — sudah dijawab corong di
 * atas dan tab di halaman Progress. Dua tempat yang menjawab pertanyaan yang
 * sama pasti berselisih angkanya suatu hari, dan yang membacanya tidak punya
 * cara tahu mana yang benar.
 *
 * Pencarian TETAP ada: mencari satu nama di antara seratus baris bukan
 * penyaringan tahap, dan tidak ada layar lain yang mengerjakannya.
 */

export type TesKandidat = {
  kode: string;
  nama: string;
  status: AttemptStatus;
  dikirimPada: string | null;
  hasilId: string | null;
  hasilStatus: ResultStatus | null;
};

export type BarisKandidat = {
  id: string;
  nama: string | null;
  email: string | null;
  telepon: string | null;
  posisi: string | null;
  status: SessionStatus;
  /** Tahap di corong rekrutmen — dihitung, tidak disimpan. Lihat src/lib/tahap.ts. */
  tahap: Tahap;
  perluReview: boolean;
  skorBermasalah: boolean;
  selesai: number;
  total: number;
  kode: string[];
  terakhirAktif: string | null;
  dibuat: string;
  mulai: string | null;
  tes: TesKandidat[];
  /**
   * Perjalanan kandidat (M2b) — selang per bagian dari riwayat tahap
   * lamarannya, aturan yang sama dengan "Waktu per tahap". Kosong = sesi tanpa
   * lamaran.
   */
  perjalanan: { pada: string; teks: string; durasi: string }[];
};

/**
 * Tahap yang isinya sudah tergambar oleh lencana status sesi di sebelahnya.
 * Untuk yang ini lencana tahapnya tidak digambar — bukan disembunyikan, memang
 * tidak menambah kabar apa pun.
 */
const TAHAP_SEIRAMA_STATUS: ReadonlySet<Tahap> = new Set<Tahap>([
  'BELUM_MULAI',
  'TEST_BERJALAN',
  'TEST_SELESAI',
  'KEDALUWARSA',
  'DIBATALKAN',
]);

/** Keadaan satu test di bidang rincian. */
function attemptLabel(status: AttemptStatus): { text: string; cls: string } {
  switch (status) {
    case 'NOT_STARTED':
      return { text: 'belum dikerjakan', cls: 'bg-zinc-100 text-zinc-600' };
    case 'IN_PROGRESS':
      return { text: 'sedang dikerjakan', cls: 'bg-zinc-100 text-zinc-600' };
    case 'SUBMITTED':
      return { text: 'sudah dikirim', cls: 'bg-brand-100 text-brand-800' };
    case 'EXPIRED':
      return { text: 'waktunya habis', cls: 'bg-amber-100 text-amber-800' };
    default:
      return { text: String(status).toLowerCase(), cls: 'bg-zinc-100 text-zinc-600' };
  }
}

/**
 * Riwayat satu sesi, disusun dari waktu yang BENAR-BENAR tercatat.
 *
 * Tidak ada satu baris pun yang dikarang. Mockup memasang "Screening CV — dalam
 * proses peninjauan oleh HRD" beserta jamnya sebagai contoh; menampilkan yang
 * seperti itu berarti menuliskan kejadian yang tidak pernah ada catatannya, dan
 * yang membacanya tidak punya cara membedakan mana yang sungguhan.
 *
 * Yang bisa ditulis cuma empat: kapan linknya dibuat, kapan mulai dikerjakan,
 * kapan tiap test dikirim, dan kapan terakhir dibuka.
 */
function riwayat(b: BarisKandidat): { teks: string; pada: string }[] {
  const out: { teks: string; pada: string }[] = [{ teks: 'Link test dibuat', pada: b.dibuat }];

  if (b.mulai) out.push({ teks: 'Kandidat mulai mengerjakan', pada: b.mulai });

  for (const t of b.tes) {
    if (t.dikirimPada) out.push({ teks: `${t.nama} dikirim`, pada: t.dikirimPada });
  }

  // "Terakhir dibuka" hanya ditulis kalau ia benar-benar SESUDAH kejadian
  // terakhir. Kalau tidak, ia cuma mengulang baris di atasnya dengan kata lain.
  const terakhir = out.reduce((m, r) => (r.pada > m ? r.pada : m), out[0].pada);
  if (b.terakhirAktif && b.terakhirAktif > terakhir) {
    out.push({ teks: 'Terakhir membuka halaman test', pada: b.terakhirAktif });
  }

  return out.sort((a, z) => a.pada.localeCompare(z.pada));
}

export default function KandidatTable({
  baris,
  totalSesi,
  batasDaftar,
}: {
  baris: BarisKandidat[];
  /** Jumlah sesi di database, bisa lebih banyak dari yang dimuat. */
  totalSesi: number;
  batasDaftar: number;
}) {
  const [cari, setCari] = useState('');
  const [pilih, setPilih] = useState<string | null>(null);

  const tampil = useMemo(() => {
    const kunci = cari.trim().toLowerCase();
    if (!kunci) return baris;
    return baris.filter((b) =>
      [b.nama, b.email, b.posisi].some((v) => v?.toLowerCase().includes(kunci)),
    );
  }, [baris, cari]);

  /**
   * Kandidat yang sedang dibaca di bidang kanan.
   *
   * Dicari dari daftar yang SEDANG TAMPIL, bukan dari seluruh baris: kalau dari
   * seluruh baris, rinciannya tetap terbuka setelah orangnya tersaring keluar
   * oleh pencarian — dan yang terbaca adalah rincian orang yang namanya sudah
   * tidak ada di daftar sebelahnya.
   */
  const terpilih = tampil.find((b) => b.id === pilih) ?? null;

  const adaYangTidakDimuat = totalSesi > batasDaftar;

  return (
    <div className="mt-5 grid gap-4 lg:grid-cols-12">
      {/* ================= KIRI: daftar ================= */}
      <div className={`${KELAS_KARTU} flex flex-col overflow-hidden lg:col-span-5`}>
        <div className="border-b border-zinc-100 p-4">
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex w-9 items-center justify-center text-zinc-400">
              <IconCari className="h-4 w-4" />
            </span>
            <input
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              type="search"
              aria-label="Cari kandidat"
              placeholder="Cari nama, posisi, atau email…"
              className={`${KELAS_ISIAN} w-full pl-9`}
            />
          </div>

          <p className={`mt-3 ${KELAS_LABEL}`}>
            Daftar kandidat ({tampil.length})
          </p>
        </div>

        {/* Tingginya dikunci supaya bidang kanan tidak ikut memanjang mengikuti
            daftar yang bisa seratus baris — kalau ikut, rincian yang sedang
            dibaca justru terdorong keluar layar. */}
        <div className="max-h-[60vh] flex-1 divide-y divide-zinc-100 overflow-y-auto">
          {tampil.length === 0 && (
            <div className="p-8 text-center text-meta text-tinta-redup">
              {baris.length === 0 ? (
                <>
                  Belum ada sesi test. Link test dibuat di halaman Progress rekrutmen, tab
                  &ldquo;Lolos CV&rdquo;.
                </>
              ) : (
                <>
                  Tidak ada kandidat yang cocok.
                  {adaYangTidakDimuat && (
                    <span className="mt-1 block">
                      Pencarian hanya mencakup {batasDaftar} sesi terbaru dari {totalSesi}.
                    </span>
                  )}
                </>
              )}
            </div>
          )}

          {tampil.map((b) => {
            const dipilih = b.id === terpilih?.id;
            return (
              <button
                key={b.id}
                onClick={() => setPilih(b.id)}
                // BUG-031: yang dipilih diumumkan ke pembaca layar, bukan warna bingkai saja.
                aria-current={dipilih ? true : undefined}
                className={`flex w-full items-center justify-between gap-3 border-l-4 p-4 text-left transition ${
                  dipilih
                    ? 'border-l-brand-600 bg-brand-25'
                    : 'border-l-transparent hover:bg-zinc-50'
                }`}
              >
                <div className="min-w-0 space-y-1 pr-3">
                  <h4 className="truncate text-isi font-semibold text-tinta">
                    {b.nama ?? b.email ?? 'Tanpa nama'}
                  </h4>
                  <p className="truncate text-meta text-tinta-redup">
                    {b.posisi ?? '—'}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <Pil {...sessionStatusLabel[b.status]} />
                    {!TAHAP_SEIRAMA_STATUS.has(b.tahap) && <Pil {...tahapLabel[b.tahap]} />}
                  </div>
                </div>
                <span aria-hidden className="shrink-0 text-zinc-300">
                  ›
                </span>
              </button>
            );
          })}
        </div>

        {adaYangTidakDimuat && (
          <p className="border-t border-zinc-100 bg-zinc-50 px-4 py-2.5 text-meta text-tinta-redup">
            Menampilkan {batasDaftar} sesi terbaru dari {totalSesi}. Pencarian hanya berlaku untuk
            yang sedang dimuat.
          </p>
        )}
      </div>

      {/* ================= KANAN: rincian ================= */}
      <div className={`${KELAS_KARTU} flex max-h-[85vh] flex-col overflow-hidden lg:col-span-7`}>
        {!terpilih ? (
          <p className="px-5 py-24 text-center text-isi text-tinta-redup">
            Pilih kandidat di sebelah kiri untuk melihat progresnya.
          </p>
        ) : (
          <div className="flex h-full flex-col overflow-y-auto">
            {/* --- Kepala: siapa orangnya --- */}
            <div className="border-b border-zinc-100 bg-zinc-50 p-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="m-0 font-judul text-judul-modal font-bold text-tinta">
                  {terpilih.nama ?? 'Tanpa nama'}
                </h3>
                <Pil {...sessionStatusLabel[terpilih.status]} />
                {!TAHAP_SEIRAMA_STATUS.has(terpilih.tahap) && <Pil {...tahapLabel[terpilih.tahap]} />}
              </div>
              <p className="mt-1 text-isi font-medium text-tinta-redup">
                {terpilih.posisi ?? 'Posisi belum dicatat'}
              </p>
              <p className="mt-1 text-meta text-tinta-redup">
                HP/WA: <span className="tabular-nums text-tinta">{terpilih.telepon ?? '—'}</span>
                {'  |  '}
                Email: <span className="font-medium text-tinta">{terpilih.email ?? '—'}</span>
              </p>
            </div>

            <div className="flex-1 space-y-6 p-5">
              {/* --- Perjalanan kandidat (M2b) --- */}
              <section>
                <p className={KELAS_LABEL}>Perjalanan kandidat</p>
                {terpilih.perjalanan.length === 0 ? (
                  <p className="mt-2 text-isi text-tinta-redup">Belum ada selang waktu yang tercatat.</p>
                ) : (
                  <ol className="mt-2 space-y-1.5">
                    {terpilih.perjalanan.map((p, i) => (
                      <li key={i} className="flex flex-wrap justify-between gap-2 text-meta">
                        <span className="text-tinta">{p.teks}</span>
                        <span className="tabular-nums text-tinta-redup">{p.durasi}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              {/* --- Kemajuan pengerjaan --- */}
              <section>
                <p className={KELAS_LABEL}>
                  Kemajuan test
                </p>
                <div className="mt-2 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-100">
                    <div
                      className="h-full rounded-full bg-brand-600"
                      style={{
                        width: `${
                          terpilih.total > 0 ? (terpilih.selesai / terpilih.total) * 100 : 0
                        }%`,
                      }}
                    />
                  </div>
                  <span className="shrink-0 text-meta font-semibold tabular-nums text-tinta-redup">
                    {terpilih.selesai}/{terpilih.total} test
                  </span>
                </div>

                {/* Test yang BENAR-BENAR ada di sesi ini — tidak dilengkapi
                    daftar test baku. Paket test berbeda per lowongan, dan
                    menampilkan test yang tidak pernah diberikan kepada orangnya
                    membuat sesi yang utuh terbaca seolah ada yang belum
                    dikerjakan.

                    Tanpa tautan ke lembar hasil: halaman ini tidak punya jalan
                    keluar ke mana pun. */}
                <ul className="mt-3 space-y-1.5">
                  {terpilih.tes.map((t) => (
                    <li
                      key={t.kode}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-100 px-3 py-2"
                    >
                      <span className="text-isi text-tinta">{sebutanTesHrd(t.nama, t.kode)}</span>
                      <Pil {...attemptLabel(t.status)} />
                    </li>
                  ))}
                  {terpilih.tes.length === 0 && (
                    <li className="text-isi text-tinta-redup">Tidak ada test di sesi ini.</li>
                  )}
                </ul>

                {terpilih.skorBermasalah && (
                  <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-meta text-amber-900">
                    Ada skor yang belum jadi — perhitungannya gagal atau masih menunggu.
                    Menghitung ulangnya dikerjakan dari halaman Progress rekrutmen.
                  </p>
                )}
              </section>

              {/* --- Riwayat --- */}
              <section>
                <p className={KELAS_LABEL}>
                  Riwayat
                </p>
                <ol className="mt-2 space-y-2.5">
                  {riwayat(terpilih).map((r, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />
                      <div className="min-w-0 flex-1">
                        <p className="text-isi text-tinta">{r.teks}</p>
                        <p className="text-meta text-tinta-redup">{formatDateTime(new Date(r.pada))}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
