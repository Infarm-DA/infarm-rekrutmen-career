/**
 * Pilihan tanggal CEPAT untuk jendela jadwal interview (pola B putaran 3,
 * 20 November 2026). MURNI: "sekarang" diterima sebagai argumen, hari libur
 * dibaca dari `kalender-kerja.ts` — satu sumber dengan halaman Kandidat, supaya
 * chip "Senin" tidak jatuh di hari yang di layar lain terhitung libur.
 */
import { KALENDER_BAWAAN, hariKerja, tanggalWib, type KalenderKerja } from './kalender-kerja';

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/** `YYYY-MM-DD` + n hari kalender. */
export function tambahHari(tanggal: string, n: number): string {
  const d = new Date(`${tanggal}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Hari ini menurut WIB — bukan zona mesin yang membuka halaman. */
export function hariIniWib(sekarang: Date): string {
  return tanggalWib(sekarang);
}

/**
 * `jumlah` hari kerja pertama SESUDAH `tanggal` (tanggal itu sendiri tidak
 * ikut). Dibatasi 60 langkah: berkas libur yang keliru tidak boleh membuat
 * layar berputar tanpa akhir — yang tidak ketemu cukup tidak dikembalikan.
 */
export function hariKerjaSesudah(tanggal: string, jumlah: number, k: KalenderKerja = KALENDER_BAWAAN): string[] {
  const hasil: string[] = [];
  let t = tanggal;
  for (let i = 0; i < 60 && hasil.length < jumlah; i++) {
    t = tambahHari(t, 1);
    if (hariKerja(t, k)) hasil.push(t);
  }
  return hasil;
}

/** Nama hari ("Senin") untuk `YYYY-MM-DD`. */
export function namaHari(tanggal: string): string {
  return HARI[new Date(`${tanggal}T00:00:00.000Z`).getUTCDay()];
}

/**
 * Tanggal chip cepat: besok, lalu hari kerja SESUDAH besok. Dihitung dari besok
 * (bukan hari ini) supaya chip kedua tidak menggandakan "Besok" kalau besok
 * memang hari kerja; pada Jumat hasilnya Besok · Senin · Selasa (mockup J09).
 */
export function tanggalCepat(sekarang: Date, jumlahHariKerja: number, k: KalenderKerja = KALENDER_BAWAAN): { tanggal: string; sebutan: string }[] {
  const besok = tambahHari(hariIniWib(sekarang), 1);
  return [
    // Uji akhir 21 Nov 2026 (T11): pada Sabtu "Besok" = Minggu — tanggalnya tetap (mockup J09),
    // tapi harinya DISEBUT supaya interview hari libur tidak terjadwal tanpa disadari.
    { tanggal: besok, sebutan: hariKerja(besok, k) ? 'Besok' : `Besok (${namaHari(besok)})` },
    ...hariKerjaSesudah(besok, jumlahHariKerja, k).map((t) => ({ tanggal: t, sebutan: namaHari(t) })),
  ];
}

/** Jam `"HH:mm"` → sebutan layar "09.00". */
export function sebutJam(jam: string): string {
  return jam.replace(':', '.');
}

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/**
 * Isian kotak `"YYYY-MM-DDTHH:mm"` (WIB) → "Kam, 19 Nov 2026 · 15.55 WIB".
 * Ringkas untuk baris "Jadwal lama" di jendela jadwalkan ulang; bentuk panjang
 * dari server (`tulisWaktuWib`) tetap dipakai sebagai tooltip. Isian rusak →
 * null, supaya pemanggil jatuh ke bentuk panjang alih-alih menulis "NaN".
 */
export function ringkasWaktu(kotak: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(kotak);
  if (!m) return null;
  const tanggal = `${m[1]}-${m[2]}-${m[3]}`;
  return `${namaHari(tanggal).slice(0, 3)}, ${Number(m[3])} ${BULAN[Number(m[2]) - 1]} ${m[1]} · ${m[4]}.${m[5]} WIB`;
}
