import type { ReactNode } from 'react';

/**
 * Seluruh soal ditumpuk di SATU sel grid, dan hanya yang aktif terlihat
 * (27 Oktober 2026, permintaan HRD).
 *
 * Panjang pernyataan berbeda tiap soal, jadi tinggi bidang soal ikut berubah
 * dan tombol Sebelumnya/Berikutnya di bawahnya melompat tiap kali pindah soal —
 * yang hendak menekan "Berikutnya" dua kali berturut-turut menekan tempat yang
 * sudah kosong. Dengan ditumpuk, tinggi bidangnya = soal TERTINGGI, dihitung
 * peramban sendiri pada lebar layar apa pun; yang berganti cuma isinya.
 *
 * `invisible` (visibility: hidden), bukan `hidden`: elemennya tetap memakan
 * tempat — itulah gunanya — tapi tidak bisa ditekan, tidak bisa difokus lewat
 * Tab, dan tidak dibacakan pembaca layar. Soal yang tersembunyi tetap digambar
 * dengan jawabannya sendiri, jadi tingginya sama dengan saat ia aktif.
 */
export function TumpukSoal<T extends { id: string }>({
  daftar,
  aktif,
  isi,
}: {
  daftar: T[];
  aktif: T;
  isi: (soal: T) => ReactNode;
}) {
  return (
    <div className="grid">
      {daftar.map((soal) => {
        const ini = soal.id === aktif.id;
        return (
          <div
            key={soal.id}
            aria-hidden={ini ? undefined : true}
            className={`[grid-area:1/1] ${ini ? '' : 'invisible'}`}
          >
            {isi(soal)}
          </div>
        );
      })}
    </div>
  );
}
