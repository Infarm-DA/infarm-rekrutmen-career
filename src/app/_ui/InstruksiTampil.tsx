import { bacaInstruksi } from '@/lib/instruksi-format';
import type { PotonganNaskah } from '@/lib/naskah-format';

/**
 * Menampilkan petunjuk pengerjaan test beserta susunannya.
 *
 * TIDAK ADA `dangerouslySetInnerHTML` di sini, dan tidak boleh ditambahkan —
 * aturan yang sama dengan `NaskahTampil`. Yang tersimpan di database tetap teks
 * apa adanya; komponen ini membacanya jadi elemen React satu per satu.
 *
 * DIPAKAI DI DUA TEMPAT untuk satu test: layar "Mulai test sekarang"
 * (`StartPanel`) dan sekali lagi di atas soal pertama pada runner-nya. Satu
 * komponen, bukan dua: petunjuk yang tergambar berbeda di dua layar membuat
 * kandidat mengira isinya memang berbeda, lalu membaca ulang yang sudah
 * dibacanya — di dalam waktu yang sudah berjalan.
 *
 * Tanpa `'use client'` dengan sengaja: ia tidak memakai state maupun efek, jadi
 * server component bisa memakainya tanpa menarik apa pun ke bundel browser.
 */
export function InstruksiTampil({ teks, className }: { teks: string; className?: string }) {
  const baris = bacaInstruksi(teks);

  return (
    <div className={className}>
      {baris.map((b, i) => {
        if (b.jenis === 'KOSONG') return <div key={i} className="h-3" aria-hidden />;

        const isi = <Potongan isi={b.isi} />;

        if (b.jenis === 'NOMOR') {
          /**
           * Jorokan MENGGANTUNG: nomornya berdiri di lajurnya sendiri dan baris
           * kedua yang terlipat sejajar dengan hurufnya, bukan dengan nomornya.
           * Pada butir sepanjang dua baris, teks yang kembali ke tepi kiri
           * membuat nomor berikutnya tidak lagi terlihat sebagai nomor.
           *
           * Bukan `<ol>` bawaan: nomornya diambil dari teks yang diketik HRD,
           * dan `<ol>` menomori ulang sendiri dari 1 — jadi daftar yang sengaja
           * dimulai dari angka lain akan tergambar dengan angka yang tidak
           * pernah diketik siapa pun.
           */
          return (
            <div key={i} className="flex gap-2">
              <span className="shrink-0 tabular-nums">{b.nomor}.</span>
              <span className="min-w-0">{isi}</span>
            </div>
          );
        }

        // `whitespace-pre-wrap` menahan jorokan yang diketik di awal baris —
        // petunjuk CFIT memakainya untuk mendaftar lamanya tiap bagian, dan
        // tanpa ini keempat barisnya rata kiri jadi satu blok yang tidak
        // terbaca sebagai daftar.
        return (
          <p key={i} className="whitespace-pre-wrap">
            {isi}
          </p>
        );
      })}
    </div>
  );
}

function Potongan({ isi }: { isi: PotonganNaskah[] }) {
  return (
    <>
      {isi.map((p, j) => {
        if (!p.tebal && !p.miring) return <span key={j}>{p.teks}</span>;
        const kelas = [p.tebal ? 'font-semibold text-slate-900' : '', p.miring ? 'italic' : '']
          .filter(Boolean)
          .join(' ');
        return (
          <span key={j} className={kelas}>
            {p.teks}
          </span>
        );
      })}
    </>
  );
}
