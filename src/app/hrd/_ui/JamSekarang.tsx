'use client';

import { useEffect, useState } from 'react';
import { ZONA_WIB } from '@/lib/kalender';

/**
 * Tanggal & jam sekarang di bilah atas, selalu dalam WIB.
 *
 * ## Kenapa perlu ada
 *
 * Hampir semua tanggal di aplikasi ini ditulis dalam WIB — batas berlaku link,
 * jadwal interview, tanggal masuk proses — sementara servernya berjam UTC.
 * Selisih tujuh jam itu sudah beberapa kali muncul sebagai keluhan yang
 * kelihatan seperti kerusakan lain: "kenapa jamnya 07.00 semua", "kenapa
 * tanggal hari ini ditolak". Jam yang terpampang di layar membuat selisih
 * semacam itu langsung terlihat, bukan ditebak.
 *
 * ## Tiga hal yang jangan diubah tanpa membaca ini
 *
 * - **Kosong dulu, baru terisi setelah komponennya terpasang di browser.**
 *   Jam tidak boleh dirender di server: yang tergambar di sana adalah jam saat
 *   halamannya disusun, dan React akan mengeluh karena hasil server berbeda
 *   dari hasil browser. Ruangnya tetap disediakan supaya bilahnya tidak
 *   bergeser saat jamnya muncul.
 *
 * - **Zonanya DIPASANG TEGAS ke WIB**, bukan mengikuti jam laptop yang membuka.
 *   Seluruh angka waktu di aplikasi ini WIB; jam bilah atas yang mengikuti zona
 *   laptop akan berselisih dengan semua yang lain begitu ada satu komputer yang
 *   zonanya belum dibetulkan — dan yang membacanya tidak punya cara tahu mana
 *   yang benar. Karena itu tulisan "WIB" ikut ditampilkan.
 *
 * - **Berdetak tiap detik, dan detiknya ditampilkan.** Jam yang hanya
 *   menampilkan menit terlihat menggantung selama satu menit penuh, dan yang
 *   melihatnya mengira layarnya berhenti memuat.
 *
 * Sejak 20 Oktober 2026 bentuknya SATU BARIS ("Sel, 20 Okt 2026 · 13.48.13
 * WIB"), karena bilah atasnya dikunci satu baris setinggi 56px. Di ponsel jam
 * disembunyikan — wordmark dan tombol nama yang didahulukan.
 */
export function JamSekarang() {
  const [sekarang, setSekarang] = useState<Date | null>(null);

  useEffect(() => {
    setSekarang(new Date());
    const id = setInterval(() => setSekarang(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <p
      /* Ruangnya selebar tulisan terpanjang ("Sab, 30 Agu 2026 · 23.59.59 WIB")
         sejak sebelum jamnya muncul. Angka tabular, bukan huruf mono: detik yang
         berganti tidak menggeser tulisan di sebelahnya, tanpa memasang huruf
         ketiga di bilah atas. */
      /* T056 (18 November 2026): di layar < 1500px (mis. 1366) jam disembunyikan —
         menu pil enam butir lebih penting daripada jam, dan dulu menunya terpotong. */
      className="m-0 hidden min-w-[31ch] shrink-0 whitespace-nowrap text-right text-meta tabular-nums text-brand-100 min-[1500px]:block"
      /* Dibacakan sekali saja, bukan tiap detik: pembaca layar yang mengumumkan
         perubahan tiap detik menutupi seluruh isi halaman. */
      aria-live="off"
    >
      {sekarang ? tulisJam(sekarang) : ' '}
    </p>
  );
}

const FORMAT_JAM = new Intl.DateTimeFormat('id-ID', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
  timeZone: ZONA_WIB,
});

/**
 * Disusun dari bagian-bagiannya, bukan memakai keluaran `format()` apa adanya:
 * tanda baca di antara tanggal dan jam berbeda antar mesin JavaScript (koma,
 * "pukul", atau spasi saja), dan bilah atas yang bunyinya berganti tergantung
 * peramban membuat orang mengira ada dua jam yang berbeda.
 */
function tulisJam(d: Date): string {
  const b: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {};
  for (const p of FORMAT_JAM.formatToParts(d)) b[p.type] = p.value;
  // Sebagian mesin menulis tengah malam sebagai "24"; jam dinding menulis "00".
  const jam = b.hour === '24' ? '00' : b.hour;
  return `${b.weekday}, ${b.day} ${b.month} ${b.year} · ${jam}.${b.minute}.${b.second} WIB`;
}
