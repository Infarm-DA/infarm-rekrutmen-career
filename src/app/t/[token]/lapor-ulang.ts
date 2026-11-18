/**
 * Laporan peramban kandidat ke route `tidak-terkirim` yang DIULANG sampai
 * diterima server (J2, audit 18 November 2026). Dulu satu kali kirim, gagal =
 * diam: kandidat melihat "N jawaban tidak terkirim" di halaman selesai, tapi HRD
 * tidak pernah menerima catatannya.
 *
 * Jeda 2 / 5 / 10 / 30 detik, lalu tiap 30 detik selama halamannya terbuka.
 * Berhenti begitu server menjawab 2xx, atau menjawab 4xx (keputusan atas isinya,
 * mengulang tidak mengubah apa pun). `berhenti()` dipanggil saat halaman ditutup.
 * Murni peramban, tanpa impor.
 */
export const JEDA_LAPOR_MS = [2_000, 5_000, 10_000, 30_000] as const;

export function laporSampaiDiterima(url: string, badan: unknown): { berhenti: () => void } {
  let henti = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const coba = async (ke: number) => {
    if (henti) return;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(badan),
      keepalive: true,
    }).catch(() => null);
    if (henti) return;
    if (res && res.status < 500 && res.status !== 408 && res.status !== 429) return; // diterima / diputuskan
    const jeda = JEDA_LAPOR_MS[Math.min(ke, JEDA_LAPOR_MS.length - 1)];
    timer = setTimeout(() => void coba(ke + 1), jeda);
  };
  void coba(0);
  return {
    berhenti: () => {
      henti = true;
      if (timer) clearTimeout(timer);
    },
  };
}
