'use client';

import { useEffect, useState } from 'react';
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
 *
 * Mockup `Hasil-User` (23 Oktober 2026, M3): bilahnya MENEMPEL saat digulir,
 * dengan logo kecil + nama kandidat di kirinya (`kepala`). Saat DICETAK bilahnya
 * disembunyikan, SEMUA panel tercetak berurutan (tiap panel diberi judulnya
 * sendiri), dan setiap `<details>` dibuka — yang terlipat ikut tercetak.
 */

export type ButirHasil = {
  kunci: string;
  teks: string;
  isi: React.ReactNode;
};

/**
 * Buka semua `<details>` sebelum dicetak, kembalikan sesudahnya. Peramban tidak
 * mencetak isi lipatan yang tertutup; tanpa ini kalimat tafsir yang dilipat
 * hilang dari kertasnya.
 */
function useBukaSaatCetak() {
  useEffect(() => {
    let dibuka: HTMLDetailsElement[] = [];
    const sebelum = () => {
      dibuka = Array.from(document.querySelectorAll('details')).filter((d) => !d.open);
      dibuka.forEach((d) => (d.open = true));
    };
    const sesudah = () => {
      dibuka.forEach((d) => (d.open = false));
      dibuka = [];
    };
    window.addEventListener('beforeprint', sebelum);
    window.addEventListener('afterprint', sesudah);
    return () => {
      window.removeEventListener('beforeprint', sebelum);
      window.removeEventListener('afterprint', sesudah);
    };
  }, []);
}

export function PanelTab({ butir, kepala }: { butir: ButirHasil[]; kepala?: React.ReactNode }) {
  const [aktif, setAktif] = useState(butir[0]?.kunci ?? '');
  useBukaSaatCetak();
  const satu = butir.length === 1;

  return (
    <div>
      {/* Bilah menempel di atas saat digulir. Satu tab saja tidak perlu tombol
          tab: bilah berisi satu tombol yang tidak bisa ditekan ke mana-mana
          mengesankan ada bacaan lain yang tidak ketemu — yang tinggal cuma
          logo + nama. */}
      <div className="sticky top-0 z-10 flex items-center gap-4 rounded-b-xl border border-t-0 border-zinc-200 bg-white px-6 shadow-kartu print:hidden">
        {/* Di ponsel (< 640px) logo + nama disembunyikan selama ada tab: namanya
            sudah besar di kepala halaman, dan blok ini dulu `shrink-0` — nama
            yang panjang mendorong tab KELUAR layar sehingga tab lain tidak bisa
            dibuka sama sekali (audit tampilan ponsel, 30 Oktober 2026). Di layar
            lebar namanya dipotong, tidak lagi mendesak tab. */}
        {kepala && (
          <div className={`min-w-0 items-center gap-3 py-2.5 ${satu ? 'flex' : 'hidden max-w-[40%] sm:flex'}`}>
            {kepala}
          </div>
        )}
        {!satu && (
          <div className="min-w-0 flex-1">
            <BilahTab
              butir={butir.map((b) => ({ kunci: b.kunci, teks: b.teks }))}
              aktif={aktif}
              onPilih={setAktif}
              label="Bagian hasil"
            />
          </div>
        )}
      </div>
      {butir.map((b) => (
        <div
          key={b.kunci}
          hidden={!satu && b.kunci !== aktif}
          data-panel-hasil
          className="cetak-panel pt-5"
        >
          {/* Judul panel hanya di kertas — di layar namanya sudah di bilah tab. */}
          <h2 className="mb-3 hidden text-judul-modal font-bold text-tinta print:block">{b.teks}</h2>
          {b.isi}
        </div>
      ))}
    </div>
  );
}
