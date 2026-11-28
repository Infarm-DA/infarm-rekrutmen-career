'use client';

import { BilahTab, type ButirTab } from './Tab';

/**
 * Bilah sub-tab untuk halaman yang tabnya tinggal di ALAMAT (`?tab=…`).
 *
 * Ada karena `BilahTab` menuntut `onPilih`, dan fungsi tidak bisa dikirim dari
 * server component ke komponen klien. Di halaman yang tabnya berupa alamat,
 * yang berpindah adalah halamannya sendiri lewat `href` tiap butir — jadi tidak
 * ada keadaan apa pun yang perlu dibereskan saat tab ditekan.
 *
 * Dipakai tiga halaman penunjang (20 Oktober 2026): Pengaturan lowongan,
 * Template pesan, dan Psikotes.
 */
export default function SubTabHalaman<K extends string>({
  butir,
  aktif,
  label,
  pola = false,
}: {
  butir: (ButirTab<K> & { href: string })[];
  aktif: K;
  label: string;
  /** Bentuk pola halaman 28 November 2026 — lihat `BilahTab`. */
  pola?: boolean;
}) {
  return <BilahTab<K> butir={butir} aktif={aktif} onPilih={() => {}} label={label} pola={pola} />;
}
