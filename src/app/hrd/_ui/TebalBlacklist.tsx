import { Fragment } from 'react';

/**
 * "Blacklist (cocok …)" → **BLACKLIST** (KAPITAL & tebal, tanpa keterangan) di kotak kuning
 * jendela Pindahkan ke Lolos CV — keputusan pemilik 7 Desember 2026. Teks sumbernya
 * (`sebabDaftarHitam()`) tetap lengkap: tombol "Sudah dicek" dan menu ⋯ memakainya.
 * Kapsul merah di baris menulis BLACKLIST sendiri (`KapsulOrang`).
 */
export function TebalBlacklist({ teks }: { teks: string }) {
  return (
    <>
      {teks.split(/(Blacklist \(cocok [^)]*\))/).map((b, i) =>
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
