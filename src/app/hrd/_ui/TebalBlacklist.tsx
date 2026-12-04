import { Fragment } from 'react';

/**
 * "Blacklist" → **BLACKLIST** (KAPITAL & tebal) — keputusan pemilik K1, 4 Desember 2026.
 *
 * HANYA dua tempat di Progress rekrutmen: kapsul merah di baris ("BLACKLIST · cocok
 * nomor HP") dan kotak kuning jendela Pindahkan ke Lolos CV ("… — BLACKLIST (cocok nomor
 * HP)"). Teks sumbernya (`kapsulDaftarHitam()`, `sebabDaftarHitam()`) tetap huruf biasa
 * "Blacklist", karena Detail kandidat & tooltip memakai teks yang sama dan di sana
 * istilahnya ditulis biasa. Yang diubah hanya kata yang diikuti " ·" atau " (" — bentuk
 * kedua penyusun itu, bukan kata "blacklist" di kalimat lain.
 */
export function TebalBlacklist({ teks }: { teks: string }) {
  return (
    <>
      {teks.split(/(Blacklist)(?= [·(])/).map((b, i) =>
        i % 2 === 1 ? (
          <strong key={i} className="font-bold" data-blacklist-kapital>
            BLACKLIST
          </strong>
        ) : (
          <Fragment key={i}>{b}</Fragment>
        ),
      )}
    </>
  );
}
