/**
 * Jadwal interview sebagaimana dibaca KANDIDAT — "Rabu, 3 Desember 2026 ·
 * 09.00 WIB - Selesai". Tanpa jam berakhir, sama dengan undangannya (22 Sep 2026:
 * kandidat menerima "08.00 - Selesai"). Murni; null kalau belum dijadwalkan.
 */
export function jadwalUntukKandidat(waktu: Date | null): string | null {
  if (!waktu) return null;
  const hari = waktu.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
  const jam = waktu
    .toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' })
    .replace(':', '.');
  return `${hari} · ${jam} WIB – selesai`;
}
