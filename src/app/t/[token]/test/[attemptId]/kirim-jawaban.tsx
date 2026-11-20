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
 *    mengubah skor). Sejak J2 (18 November 2026) laporannya dikirim halaman
 *    selesai dan diulang sampai diterima (`lapor-ulang.ts`).
 *
 * Setiap akses `localStorage` dibungkus try/catch: kalau ditolak (mode
 * penyamaran, kuota penuh), antrean berjalan di memori seperti sebelum K05.
 * Sejak J1 (18 November 2026) keadaan itu tidak lagi diam: HRD mendapat catatan
 * "Perangkat kandidat tidak bisa menyimpan cadangan jawaban.", dan menutup
 * halaman selagi antrean berisi ditanyakan dulu.
 */
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { useRouter } from 'next/navigation';
import { laporSampaiDiterima } from '../../lapor-ulang';
import { bacaPerangkatLain, headerPerangkat } from './perangkat';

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
    // A7: id perangkat per tab — server menandai kalau attempt ini juga dikerjakan dari tab/perangkat lain.
    headers: { 'Content-Type': 'application/json', ...headerPerangkat() },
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
  bacaPerangkatLain(body);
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

/**
 * Apakah perangkat menerima salinan jawaban (J1b). Ditolak di mode penyamaran
 * sebagian peramban, kuota penuh, atau penyimpanan situs diblokir.
 */
export function penyimpananBisa(): boolean {
  try {
    const k = `${AWALAN}uji`;
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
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

  // J1a (audit 18 November 2026): selama antrean jawaban belum kosong, menutup
  // atau memuat ulang halaman ditanyakan dulu — tanpa salinan di perangkat
  // (J1b), jawaban yang belum sampai hilang bersama halamannya.
  useEffect(() => {
    const tahan = (e: BeforeUnloadEvent) => {
      if ((antrean.current?.sisa() ?? 0) > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', tahan);
    return () => window.removeEventListener('beforeunload', tahan);
  }, [antrean]);

  // J1b: penyimpanan perangkat ditolak saat tes dimulai → catatan untuk HRD
  // ("Perangkat kandidat tidak bisa menyimpan cadangan jawaban."). Keterangan
  // saja: skor tidak disentuh, tidak pernah ke /u. Server mencatatnya sekali.
  useEffect(() => {
    if (penyimpananBisa()) return;
    const l = laporSampaiDiterima(`/api/candidate/${token}/attempt/${attemptId}/tidak-terkirim`, { tanpaCadangan: true });
    return l.berhenti;
  }, [attemptId, token]);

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
      // J2: laporan "tidak terkirim" dikirim halaman SELESAI (`tt`), diulang di
      // sana sampai diterima server — bukan sekali dari sini lalu hilang.
      kosongkanSalinan(attemptId);
      router.replace(`/t/${token}/done?reason=${alasan}&a=${attemptId}${n > 0 ? `&tt=${n}` : ''}`);
    },
    [antrean, attemptId, closedRef, router, token],
  );

  return { selesai, sisaKirim };
}

/**
 * A6: menunggu koneksi kembali — selesai pada peristiwa `online` atau sesudah
 * `ms`, mana yang lebih dulu. Dipakai tombol kirim DISC/PAPI/Belbin.
 */
export function tungguKoneksi(ms: number): Promise<void> {
  return new Promise((ok) => {
    const selesai = () => {
      window.removeEventListener('online', selesai);
      clearTimeout(jam);
      ok();
    };
    const jam = setTimeout(selesai, ms);
    window.addEventListener('online', selesai);
  });
}

/**
 * A12 (uji manual 20 November 2026): halaman tes dibuka SESUDAH waktunya habis.
 * Server sudah menutup attempt-nya (`page.tsx`); di sini jawaban yang masih
 * tersalin di perangkat dikirim sekali lagi (bertiket, diterima server sampai
 * 60 dtk sesudah batas), sisanya disebut tidak terkirim, lalu pindah ke halaman
 * selesai — persis jalan yang ditempuh runner saat waktunya habis.
 */
export function AlihWaktuHabis({ token, attemptId }: { token: string; attemptId: string }) {
  const router = useRouter();
  const jalan = useRef(false);
  useEffect(() => {
    if (jalan.current) return;
    jalan.current = true;
    void (async () => {
      const sisa = salinanTersisa(attemptId);
      const kirim = Object.entries(sisa).map(([testItemId, jawaban]) =>
        kirimJawaban({ token, attemptId, testItemId, jawaban }).catch(() => null),
      );
      if (kirim.length > 0) {
        await Promise.race([Promise.allSettled(kirim), new Promise((ok) => setTimeout(ok, 10_000))]);
      }
      const n = jumlahTersisa(attemptId);
      kosongkanSalinan(attemptId);
      router.replace(`/t/${token}/done?reason=timeup&a=${attemptId}${n > 0 ? `&tt=${n}` : ''}`);
    })();
  }, [attemptId, router, token]);
  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center p-6">
      <p role="status" className="w-full text-center text-sm text-zinc-600">
        Waktu tes sudah habis. Membuka halaman selesai…
      </p>
    </main>
  );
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
