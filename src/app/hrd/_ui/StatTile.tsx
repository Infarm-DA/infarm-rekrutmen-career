/**
 * Kartu metrik untuk baris ringkasan dashboard.
 *
 * SENGAJA TANPA "naik/turun sekian persen". Aplikasi ini belum menyimpan
 * riwayat per periode, jadi angka pembanding apa pun akan mengarang. Referensi
 * tampilan yang dipakai memang menampilkannya — tapi mereka punya datanya.
 * Begitu ada data periode, delta ditambahkan di sini.
 *
 * `nada` hanya boleh dipakai kalau angkanya memang bermakna keadaan, bukan
 * sekadar untuk memberi warna. Warnanya tidak pernah berdiri sendiri —
 * labelnya selalu menyebutkan artinya.
 */

type Nada = 'netral' | 'baik' | 'perhatian' | 'genting';

const nadaCls: Record<Nada, { kotak: string; angka: string }> = {
  netral: { kotak: 'bg-zinc-100 text-zinc-600', angka: 'text-tinta' },
  baik: { kotak: 'bg-brand-100 text-brand-800', angka: 'text-tinta' },
  perhatian: { kotak: 'bg-amber-100 text-amber-700', angka: 'text-tinta' },
  genting: { kotak: 'bg-rose-100 text-status-critical', angka: 'text-status-critical' },
};

export function StatTile({
  label,
  nilai,
  keterangan,
  icon,
  nada = 'netral',
}: {
  label: string;
  nilai: number | string;
  keterangan?: string;
  icon: React.ReactNode;
  nada?: Nada;
}) {
  const c = nadaCls[nada];
  return (
    <div className="rounded-xl border border-zinc-100 bg-white p-4 shadow-kartu">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-meta font-medium text-tinta-redup">{label}</p>
          {/* Angka besar memakai lebar digit alami — tabular-nums membuatnya
              terlihat renggang pada ukuran display. */}
          <p className={`mt-1 text-judul font-semibold leading-none ${c.angka}`}>{nilai}</p>
          {keterangan && <p className="mt-1.5 text-meta text-tinta-redup">{keterangan}</p>}
        </div>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${c.kotak}`}>
          {icon}
        </span>
      </div>
    </div>
  );
}

/** Judul halaman yang seragam di seluruh dashboard. */
export function PageHeader({
  judul,
  keterangan,
  lencana,
  aksi,
  bantuan,
  penanda,
}: {
  judul: string;
  keterangan?: React.ReactNode;
  /**
   * Kata kecil di samping judul, misalnya "penyiapan".
   *
   * Gunanya menyebut PERAN halaman, bukan mengulang judulnya: halaman yang
   * dipakai menyiapkan sesuatu berbeda dari halaman yang dipakai setiap hari,
   * dan bedanya tidak terbaca dari nama menu. Bentuknya diambil dari
   * `ui-reference/`.
   */
  lencana?: string;
  aksi?: React.ReactNode;
  /**
   * Tombol "Cara kerja" (`CaraKerja.tsx`), sejajar dengan judul dan rata kanan
   * (21 Oktober 2026). Berbeda dari `aksi`, yang rata bawah dengan keterangan.
   */
  bantuan?: React.ReactNode;
  /**
   * Keadaan ringkas yang perlu terus terlihat (mis. "Surat penolakan
   * menyala"), di kelompok tombol kanan sebelum "Cara kerja", dipisah "|"
   * (27 Oktober 2026, permintaan HRD) — menggantikan kotak amber selebar
   * halaman yang mendorong tabel ke bawah. Hanya dipakai bersama `aksi`.
   */
  penanda?: React.ReactNode;
}) {
  const pemisah = (
    <span aria-hidden className="select-none text-zinc-300">
      |
    </span>
  );
  return (
    // Mockup Oktober 2026: judul Montserrat 24/700, keterangan 12px abu, tombol
    // rata bawah dengan judulnya.
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="m-0 flex flex-wrap items-center gap-2 font-judul text-judul font-bold text-tinta">
            {/* Judul halaman lebih tebal (Montserrat 900, permintaan pemilik 23 November 2026). */}
            <span className="font-black">{judul}</span>
            {/* Lencana huruf biasa, bukan kapital (mockup halaman 28 November 2026: "Penyiapan"). */}
            {lencana && (
              <span className="rounded-full bg-jendela-hijau-muda px-[9px] py-0.5 font-sans text-meta font-semibold leading-[18px] text-jendela-hijau">
                {lencana.charAt(0).toUpperCase() + lencana.slice(1)}
              </span>
            )}
          </h1>
          {/* Tanpa `aksi`, tombol bantuan sejajar judul; dengan `aksi`, ia ikut
              berjajar di kelompok tombol kanan (lihat di bawah). */}
          {!aksi && bantuan}
        </div>
        {/* Tanpa `max-w-baca` (21 Oktober 2026, permintaan HRD): keterangan
            judul cuma satu-dua kalimat, dan yang muat satu baris dibiarkan
            satu baris alih-alih dipatahkan di 75 huruf. */}
        {keterangan && <p className="mt-1 text-meta text-tinta-redup">{keterangan}</p>}
      </div>
      {/* Halaman bertombol (Progress rekrutmen): "Cara kerja" sebaris dengan
          tombolnya, dipisah "|" — keterangan dan tindakan tetap terbaca dua
          kelompok (21 Oktober 2026, permintaan HRD). */}
      {aksi && (bantuan || penanda) ? (
        <div className="flex flex-wrap items-center gap-3">
          {penanda}
          {penanda && bantuan && pemisah}
          {bantuan}
          {pemisah}
          {aksi}
        </div>
      ) : (
        aksi
      )}
    </div>
  );
}
