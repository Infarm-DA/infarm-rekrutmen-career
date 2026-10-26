'use client';

/**
 * Peringatan "cek nama" di jendela kirim (26 Oktober 2026) — semua jenis pesan,
 * satu maupun massal. Menyebut penerima yang namanya tampak seperti nama akun
 * email (`perluCekNama()`), beserta tautan ke Ubah data.
 *
 * TIDAK menghalangi pengiriman: nama itu dipakai {{nama}} di pesannya, jadi
 * HRD perlu tahu sebelum berangkat — tapi keputusannya tetap pada HRD.
 */
export function PeringatanCekNama({
  daftar,
  ubahData,
}: {
  daftar: { id: string; nama: string }[];
  /** Menutup jendela kirim lalu membuka Ubah data lamaran itu. */
  ubahData?: (id: string) => void;
}) {
  if (daftar.length === 0) return null;
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
      <p>
        <strong className="font-semibold">Cek nama:</strong>{' '}
        {daftar.length === 1 ? 'nama penerima ini' : `${daftar.length} nama penerima`} tampak seperti nama akun email —
        nama itulah yang muncul di pesannya. Pengiriman tidak dihalangi.
      </p>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {daftar.map((k) => (
          <li key={k.id} className="flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-meta">
            <span className="font-semibold">{k.nama}</span>
            {ubahData && (
              <button type="button" onClick={() => ubahData(k.id)} className="font-semibold text-brand-700 underline hover:text-brand-750">
                Ubah data
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
