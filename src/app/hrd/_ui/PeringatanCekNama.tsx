'use client';

import { useState } from 'react';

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
  // P1 uji Preview (20 November 2026): pada kiriman massal (mis. 20 kandidat) daftar
  // nama memanjangkan kolom kiri jendela. Lebih dari dua nama → SATU baris
  // "N nama perlu dicek · Lihat", daftarnya dibuka bila diminta.
  const [buka, setBuka] = useState(false);
  if (daftar.length === 0) return null;
  if (daftar.length > 2 && !buka) {
    return (
      <p className="m-0 text-meta text-tinta-redup">
        <strong className="font-semibold text-tinta">Cek nama:</strong> {daftar.length} nama perlu dicek — mirip nama akun
        email dan akan muncul di pesan ·{' '}
        <button type="button" onClick={() => setBuka(true)} className="font-semibold text-brand-700 underline hover:text-brand-750">
          Lihat
        </button>
      </p>
    );
  }
  return (
    // Baris abu-abu tanpa kotak (audit copy batch 2): tidak menghalangi apa pun,
    // jadi kotak berwarna jendela ini disisakan untuk yang menuntut tindakan.
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-meta text-tinta-redup">
      <p>
        <strong className="font-semibold text-tinta">Cek nama:</strong>{' '}
        {daftar.length === 1 ? 'nama ini' : `${daftar.length} nama ini`} mirip nama akun email dan akan muncul di
        pesan.
      </p>
      <ul className="flex flex-wrap gap-x-3 gap-y-1">
        {daftar.map((k) => (
          <li key={k.id} className="flex items-center gap-1.5">
            <span className="font-semibold text-tinta">{k.nama}</span>
            {ubahData && (
              <button type="button" onClick={() => ubahData(k.id)} className="font-semibold text-brand-700 underline hover:text-brand-750">
                Edit data
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
