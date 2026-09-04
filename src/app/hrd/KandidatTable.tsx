'use client';

import { useMemo, useState } from 'react';
import type { AttemptStatus, ResultStatus, SessionStatus } from '@prisma/client';
import type { Tahap } from '@/lib/tahap';
import { formatDateTime, sessionStatusLabel, tahapLabel } from '@/lib/labels';
import { IconCari } from './_ui/Icons';
import { Pil } from './_ui/Panel';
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
      return { text: 'belum dikerjakan', cls: 'bg-slate-100 text-slate-500' };
    case 'IN_PROGRESS':
      return { text: 'sedang dikerjakan', cls: 'bg-sky-100 text-sky-700' };
    case 'SUBMITTED':
      return { text: 'sudah dikirim', cls: 'bg-brand-100 text-brand-800' };
    case 'EXPIRED':
      return { text: 'waktunya habis', cls: 'bg-amber-100 text-amber-800' };
    default:
      return { text: String(status).toLowerCase(), cls: 'bg-slate-100 text-slate-500' };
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
      <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-5">
        <div className="border-b border-slate-100 p-4">
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex w-9 items-center justify-center text-slate-400">
              <IconCari className="h-4 w-4" />
            </span>
            <input
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              type="search"
              aria-label="Cari kandidat"
              placeholder="Cari nama, posisi, atau email…"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
            />
          </div>

          <p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Daftar kandidat ({tampil.length})
          </p>
        </div>

        {/* Tingginya dikunci supaya bidang kanan tidak ikut memanjang mengikuti
            daftar yang bisa seratus baris — kalau ikut, rincian yang sedang
            dibaca justru terdorong keluar layar. */}
        <div className="max-h-[60vh] flex-1 divide-y divide-slate-100 overflow-y-auto">
          {tampil.length === 0 && (
            <div className="p-8 text-center text-xs text-slate-400">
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
                className={`flex w-full items-center justify-between gap-3 border-l-4 p-4 text-left transition ${
                  dipilih
                    ? 'border-l-brand-600 bg-brand-50/40'
                    : 'border-l-transparent hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0 space-y-1 pr-3">
                  <h4 className="truncate text-xs font-bold text-slate-900">
                    {b.nama ?? b.email ?? 'Tanpa nama'}
                  </h4>
                  <p className="truncate text-[11px] font-medium text-slate-500">
                    {b.posisi ?? '—'}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <Pil {...sessionStatusLabel[b.status]} />
                    {!TAHAP_SEIRAMA_STATUS.has(b.tahap) && <Pil {...tahapLabel[b.tahap]} />}
                  </div>
                </div>
                <span aria-hidden className="shrink-0 text-slate-300">
                  ›
                </span>
              </button>
            );
          })}
        </div>

        {adaYangTidakDimuat && (
          <p className="border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 text-[11px] text-slate-400">
            Menampilkan {batasDaftar} sesi terbaru dari {totalSesi}. Pencarian hanya berlaku untuk
            yang sedang dimuat.
          </p>
        )}
      </div>

      {/* ================= KANAN: rincian ================= */}
      <div className="flex max-h-[85vh] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-7">
        {!terpilih ? (
          <p className="px-5 py-24 text-center text-sm text-slate-400">
            Pilih kandidat di sebelah kiri untuk melihat progresnya.
          </p>
        ) : (
          <div className="flex h-full flex-col overflow-y-auto">
            {/* --- Kepala: siapa orangnya --- */}
            <div className="border-b border-slate-100 bg-slate-50/60 p-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-base font-bold text-slate-900">
                  {terpilih.nama ?? 'Tanpa nama'}
                </h3>
                <Pil {...sessionStatusLabel[terpilih.status]} />
                {!TAHAP_SEIRAMA_STATUS.has(terpilih.tahap) && <Pil {...tahapLabel[terpilih.tahap]} />}
              </div>
              <p className="mt-1 text-xs font-semibold text-slate-500">
                {terpilih.posisi ?? 'Posisi belum dicatat'}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                HP/WA: <span className="font-mono text-slate-700">{terpilih.telepon ?? '—'}</span>
                {'  |  '}
                Email: <span className="font-medium text-slate-700">{terpilih.email ?? '—'}</span>
              </p>
            </div>

            <div className="flex-1 space-y-6 p-5">
              {/* --- Kemajuan pengerjaan --- */}
              <section>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Kemajuan test
                </p>
                <div className="mt-2 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-brand-500"
                      style={{
                        width: `${
                          terpilih.total > 0 ? (terpilih.selesai / terpilih.total) * 100 : 0
                        }%`,
                      }}
                    />
                  </div>
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-600">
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
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2"
                    >
                      <span className="text-sm text-slate-700">{sebutanTesHrd(t.nama, t.kode)}</span>
                      <Pil {...attemptLabel(t.status)} />
                    </li>
                  ))}
                  {terpilih.tes.length === 0 && (
                    <li className="text-sm text-slate-400">Tidak ada test di sesi ini.</li>
                  )}
                </ul>

                {terpilih.skorBermasalah && (
                  <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    Ada skor yang belum jadi — perhitungannya gagal atau masih menunggu.
                    Menghitung ulangnya dikerjakan dari halaman Progress rekrutmen.
                  </p>
                )}
              </section>

              {/* --- Riwayat --- */}
              <section>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Riwayat
                </p>
                <ol className="mt-2 space-y-2.5">
                  {riwayat(terpilih).map((r, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-slate-700">{r.teks}</p>
                        <p className="text-xs text-slate-400">{formatDateTime(new Date(r.pada))}</p>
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
