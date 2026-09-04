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
 */
export function JamSekarang() {
  const [sekarang, setSekarang] = useState<Date | null>(null);

  useEffect(() => {
    setSekarang(new Date());
    const id = setInterval(() => setSekarang(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const tanggal = sekarang
    ? new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: ZONA_WIB,
      }).format(sekarang)
    : '';

  const jam = sekarang
    ? new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
        timeZone: ZONA_WIB,
      }).format(sekarang)
    : '';

  return (
    <div
      className="hidden shrink-0 text-right leading-tight md:block"
      /* Dibacakan sekali saja, bukan tiap detik: pembaca layar yang mengumumkan
         perubahan tiap detik menutupi seluruh isi halaman. */
      aria-live="off"
    >
      <p className="text-xs font-medium text-slate-600">{tanggal || ' '}</p>
      <p className="font-mono text-xs tabular-nums text-slate-400">
        {jam ? `${jam} WIB` : ' '}
      </p>
    </div>
  );
}
