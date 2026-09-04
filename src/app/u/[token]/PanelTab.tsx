'use client';

import { useState } from 'react';
import { BilahTab } from '@/app/hrd/_ui/Tab';

/**
 * Bilah sub-tab pada halaman hasil untuk user departemen pengguna.
 *
 * **Menggantikan satu halaman yang digulir** (4 September 2026, permintaan HRD).
 * Sebabnya bukan kerapian: user membuka tautan ini berkali-kali — sebelum
 * wawancara, sesudahnya, lalu lagi saat keputusan diambil — dan yang dicarinya
 * tiap kali berbeda. Pada bentuk gulungan, membaca jawaban ujian berarti
 * melewati seluruh grafik psikotes lebih dulu, setiap kali, untuk setiap
 * kandidat.
 *
 * Isinya **dirakit di server** lalu diserahkan ke sini sebagai `isi`. Yang
 * pindah ke browser cuma penyimpan tab mana yang sedang terbuka; grafik dan
 * jawaban ujiannya tetap digambar server component, jadi tidak ada satu pun
 * kueri atau data tambahan yang ikut ke peramban.
 *
 * Seluruh tab **dirender sekaligus, hanya disembunyikan** — bukan dibuang dan
 * dipasang ulang. Berpindah tab jadi seketika, dan yang penting: gulungan tiap
 * tab tidak ikut dilempar ke atas saat orangnya bolak-balik membandingkan dua
 * bacaan.
 */

export type ButirHasil = {
  kunci: string;
  teks: string;
  isi: React.ReactNode;
};

export function PanelTab({ butir }: { butir: ButirHasil[] }) {
  const [aktif, setAktif] = useState(butir[0]?.kunci ?? '');

  // Satu tab saja tidak perlu bilah: bilah berisi satu tombol yang tidak bisa
  // ditekan ke mana-mana cuma memakan tempat dan mengesankan ada bacaan lain
  // yang tidak ketemu.
  if (butir.length === 1) return <div className="mt-4">{butir[0].isi}</div>;

  return (
    <div className="mt-4">
      <div className="rounded-t-xl border border-b-0 border-slate-200 bg-white px-2">
        <BilahTab
          butir={butir.map((b) => ({ kunci: b.kunci, teks: b.teks }))}
          aktif={aktif}
          onPilih={setAktif}
          label="Bagian hasil"
        />
      </div>
      {butir.map((b) => (
        <div key={b.kunci} hidden={b.kunci !== aktif} className="pt-4">
          {b.isi}
        </div>
      ))}
    </div>
  );
}
