'use client';

/**
 * Jawaban yang tidak boleh hilang tanpa tanda — pola K8a untuk PAPI, DISC,
 * Belbin, dan CFIT (K05, 17 November 2026). Kraepelin kotak punya
 * `antrean-tersimpan.ts` sendiri (sudah di produksi) dan tidak disentuh.
 *
 * Tiga hal, semuanya di sini supaya keempat runner memakai SATU aturan:
 *
 * 1. SALINAN DI PERANGKAT. Setiap jawaban disalin ke `localStorage` sebelum
 *    dikirim, dan salinannya dihapus hanya kalau server sudah memutuskan isi
 *    YANG SAMA (jawaban yang lebih baru untuk soal itu tidak ikut terhapus).
 *    Halaman yang dimuat ulang di tengah pengiriman mengirim sisanya lebih dulu.
 * 2. TIKET. Jawaban 503 dari server membawa tiket (`tiket-jawaban.ts`); tiket
 *    disimpan bersama salinannya dan ikut dikirim ulang hanya selama isinya
 *    sama. Server menerimanya sampai 60 detik sesudah waktu habis.
 * 3. SELESAI YANG MENUNGGU. Saat waktu habis, halaman menunggu antrean kosong
 *    (paling lama `TUNGGU_ANTREAN_MS`) sambil menyebut berapa yang masih
 *    dikirim. Yang tetap tersisa = TIDAK TERKIRIM: jumlahnya ditulis di halaman
 *    selesai dan dilaporkan ke server sebagai keterangan untuk HRD (tidak
 *    mengubah skor). Laporan yang gagal tidak diulang — keterbatasan yang
 *    diterima.
 *
 * Setiap akses `localStorage` dibungkus try/catch: kalau ditolak (mode
 * penyamaran, kuota penuh), semuanya diam dan perilakunya kembali seperti
 * sebelum perbaikan ini.
 */
import { useCallback, useRef, useState, type MutableRefObject } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Lama menunggu antrean saat waktu habis. SAMA dengan `KELONGGARAN_TIKET_MS`
 * di `tiket-jawaban.ts` (60 detik, keputusan pemilik) — ditulis ulang karena
 * modul itu memakai `node:crypto` dan tidak boleh masuk bundel peramban.
 * `cek:sesi` mengunci keduanya sama.
 */
export const TUNGGU_ANTREAN_MS = 60_000;

const AWALAN = 'jawaban-antrean:';
type Salinan = { isi: string; jawaban: unknown; tiket?: string };
type Isi = Record<string, Salinan>;

function baca(attemptId: string): Isi {
  try {
    const mentah = window.localStorage.getItem(AWALAN + attemptId);
    const isi = mentah ? (JSON.parse(mentah) as Isi) : {};
    return isi && typeof isi === 'object' ? isi : {};
  } catch {
    return {};
  }
}

function tulis(attemptId: string, isi: Isi) {
  try {
    if (Object.keys(isi).length === 0) window.localStorage.removeItem(AWALAN + attemptId);
    else window.localStorage.setItem(AWALAN + attemptId, JSON.stringify(isi));
  } catch {
    // Penyimpanan ditolak: antrean tetap berjalan di memori seperti dulu.
  }
}

function ubah(attemptId: string, f: (isi: Isi) => void) {
  const isi = baca(attemptId);
  f(isi);
  tulis(attemptId, isi);
}

/** Jawaban yang belum dipastikan server, per id soal — untuk dikirim lebih dulu saat halaman dibuka lagi. */
export function salinanTersisa(attemptId: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(baca(attemptId)).map(([id, s]) => [id, s.jawaban]));
}

export function jumlahTersisa(attemptId: string): number {
  return Object.keys(baca(attemptId)).length;
}

export function kosongkanSalinan(attemptId: string) {
  try {
    window.localStorage.removeItem(AWALAN + attemptId);
  } catch {
    // diam
  }
}

/** 409 yang berarti jawaban ini memang tidak sampai karena waktunya (bukan keputusan atas isinya). */
const KODE_TERLAMBAT = new Set(['TIME_UP', 'CLOSED', 'BAGIAN_LEWAT']);

/**
 * Kirim satu jawaban lewat route `answer`. Mengembalikan Response apa adanya
 * (runner membaca kode 409-nya sendiri); jaringan putus tetap MELEMPAR, sama
 * seperti `fetch`, supaya antrean mengulangnya.
 */
export async function kirimJawaban(o: {
  token: string;
  attemptId: string;
  testItemId: string;
  jawaban: unknown;
  timeSpentMs?: number;
}): Promise<Response> {
  const isi = JSON.stringify(o.jawaban);
  let tiket: string | undefined;
  ubah(o.attemptId, (s) => {
    const lama = s[o.testItemId];
    tiket = lama && lama.isi === isi ? lama.tiket : undefined;
    s[o.testItemId] = { isi, jawaban: o.jawaban, ...(tiket ? { tiket } : {}) };
  });

  const res = await fetch(`/api/candidate/${o.token}/attempt/${o.attemptId}/answer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      testItemId: o.testItemId,
      answer: o.jawaban,
      ...(o.timeSpentMs !== undefined ? { timeSpentMs: o.timeSpentMs } : {}),
      ...(tiket ? { tiket } : {}),
    }),
  });

  const body = (await res
    .clone()
    .json()
    .catch(() => ({}))) as { code?: string; tiket?: string; tersimpan?: boolean };
  const hapusKalauSama = () =>
    ubah(o.attemptId, (s) => {
      if (s[o.testItemId]?.isi === isi) delete s[o.testItemId];
    });

  if (res.ok) hapusKalauSama();
  else if (res.status === 503 && body.tiket) {
    ubah(o.attemptId, (s) => {
      if (s[o.testItemId]?.isi === isi) s[o.testItemId].tiket = body.tiket;
    });
  } else if (res.status === 409 && body.tersimpan === true) hapusKalauSama();
  else if (res.status === 409 && body.code && KODE_TERLAMBAT.has(body.code)) {
    // Tidak sampai karena waktunya: salinannya TINGGAL dan terhitung "tidak terkirim".
  } else if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
    // Server memutuskan atas isinya (bukan koneksi): tidak terhitung hilang karena koneksi.
    hapusKalauSama();
  }
  return res;
}

/** Laporan jumlah yang tidak terkirim — keterangan untuk HRD. Gagal = diam. */
function laporkan(token: string, attemptId: string, jumlah: number) {
  void fetch(`/api/candidate/${token}/attempt/${attemptId}/tidak-terkirim`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jumlah }),
    keepalive: true,
  }).catch(() => undefined);
}

type Antrean = { sisa: () => number; selesai: (batasMs: number) => Promise<boolean> };

/**
 * Pindah ke halaman selesai SESUDAH antrean kosong (atau `TUNGGU_ANTREAN_MS`
 * habis). `a` = attempt ini — halaman selesai membaca statusnya dari server
 * (T037); `tt` = jumlah yang tidak terkirim.
 */
export function useSelesaiAman(o: {
  token: string;
  attemptId: string;
  antrean: MutableRefObject<Antrean | null>;
  /** Sudah pernah ditutup — dijaga di sini, dipakai runner juga. */
  closedRef: MutableRefObject<boolean>;
}) {
  const router = useRouter();
  const [sisaKirim, setSisaKirim] = useState(0);
  const jalan = useRef(false);
  const { token, attemptId, antrean, closedRef } = o;

  const selesai = useCallback(
    async (alasan: 'submitted' | 'timeup', sebelumPindah?: () => Promise<void>) => {
      if (jalan.current) return;
      jalan.current = true;
      closedRef.current = true;
      const a = antrean.current;
      if (a && a.sisa() > 0) {
        setSisaKirim(a.sisa());
        const t = window.setInterval(() => setSisaKirim(a.sisa()), 500);
        await a.selesai(TUNGGU_ANTREAN_MS);
        window.clearInterval(t);
        setSisaKirim(0);
      }
      await sebelumPindah?.();
      const n = jumlahTersisa(attemptId);
      if (n > 0) laporkan(token, attemptId, n);
      kosongkanSalinan(attemptId);
      router.replace(`/t/${token}/done?reason=${alasan}&a=${attemptId}${n > 0 ? `&tt=${n}` : ''}`);
    },
    [antrean, attemptId, closedRef, router, token],
  );

  return { selesai, sisaKirim };
}

/** Kotak di atas layar selama menunggu antrean sesudah waktu habis. */
export function KotakMasihDikirim({ sisa }: { sisa: number }) {
  if (sisa <= 0) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-50 border-b border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm text-amber-900"
    >
      <p className="m-0 font-semibold">{sisa} jawaban masih dikirim.</p>
      <p className="m-0">Jangan tutup halaman ini.</p>
    </div>
  );
}
