import { bacaNaskah, type RataNaskah } from '@/lib/naskah-format';

/**
 * Menampilkan naskah perjanjian beserta penanda susunannya.
 *
 * TIDAK ADA `dangerouslySetInnerHTML` di sini, dan tidak boleh ditambahkan.
 * Yang tersimpan di database tetap teks apa adanya; komponen ini membacanya
 * jadi elemen React satu per satu. Akibatnya `<script>` yang ikut tertempel
 * saat HRD menyalin dari Word tampil sebagai tulisan biasa — bukan dijalankan.
 *
 * DIPAKAI DUA LAYAR, dan memang harus satu komponen: halaman kandidat
 * (`/s/[token]`) dan pratinjau di penyunting HRD. Gunanya pratinjau adalah
 * memperlihatkan apa yang akan dibaca kandidat; kalau keduanya punya penampil
 * sendiri-sendiri, keduanya pasti berselisih suatu hari, dan yang menemukan
 * selisihnya adalah pelamar — bukan HRD yang masih bisa memperbaikinya.
 *
 * Ini TIDAK berbenturan dengan aturan "layar HRD dan halaman kandidat bukan
 * satu komponen". Yang dipisah di sana adalah formnya — kotak isian, tombol,
 * penanganan kiriman. Yang disatukan di sini cuma cara membaca naskah, dan
 * justru itulah satu-satunya bagian yang wajib sama persis.
 */

const KELAS_RATA: Record<RataNaskah, string> = {
  KIRI: 'text-left',
  TENGAH: 'text-center',
  KANAN: 'text-right',
  RATA: 'text-justify',
};

export function NaskahTampil({ naskah, className }: { naskah: string; className?: string }) {
  const baris = bacaNaskah(naskah);

  return (
    <div className={className}>
      {baris.map((b, i) => {
        // Baris kosong jadi jarak, bukan paragraf setinggi nol. Jarak antar
        // pasal adalah bagian dari naskahnya.
        if (b.isi.length === 0) return <div key={i} className="h-4" aria-hidden />;

        return (
          <p key={i} className={KELAS_RATA[b.rata]}>
            {b.isi.map((p, j) => {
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
          </p>
        );
      })}
    </div>
  );
}
