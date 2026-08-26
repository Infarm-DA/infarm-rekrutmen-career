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
  netral: { kotak: 'bg-slate-100 text-slate-600', angka: 'text-slate-900' },
  baik: { kotak: 'bg-brand-100 text-brand-700', angka: 'text-slate-900' },
  perhatian: { kotak: 'bg-amber-100 text-amber-700', angka: 'text-slate-900' },
  genting: { kotak: 'bg-red-100 text-status-critical', angka: 'text-status-critical' },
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
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
          {/* Angka besar memakai lebar digit alami — tabular-nums membuatnya
              terlihat renggang pada ukuran display. */}
          <p className={`mt-1 text-2xl font-semibold leading-none ${c.angka}`}>{nilai}</p>
          {keterangan && <p className="mt-1.5 text-xs text-slate-500">{keterangan}</p>}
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
}: {
  judul: string;
  keterangan?: string;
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
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
          {judul}
          {lencana && (
            <span className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-700">
              {lencana}
            </span>
          )}
        </h1>
        {keterangan && <p className="mt-1 text-sm text-slate-500">{keterangan}</p>}
      </div>
      {aksi}
    </div>
  );
}
