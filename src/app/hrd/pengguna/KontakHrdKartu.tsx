'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { fetchAtauGagal } from '@/lib/fetch-aman';
import { PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { kontakUntukKandidat, periksaEmailKontak } from '@/lib/kontak-hrd';
import { BarisKontak } from '@/app/_ui/BarisKontak';
import { KELAS_ISIAN, KELAS_LABEL } from '../_ui/Isian';
import { Tombol } from '../_ui/Tombol';

/**
 * Isian kontak tim rekrutmen (admin saja; route-nya yang menjaga). Sementara EMAIL
 * saja (keputusan pemilik 25 November 2026). Contoh tampilan memakai `BarisKontak` +
 * `kontakUntukKandidat()` — penampil dan aturan yang sama dengan halaman link mati.
 */
export function KontakHrdKartu({
  emailAwal,
  sumber,
  diubah,
}: {
  emailAwal: string | null;
  sumber: 'ADMIN' | 'BERKAS';
  diubah: string | null;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(emailAwal ?? '');
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);

  const periksa = periksaEmailKontak(email);
  // Selama masih memakai cadangan berkas, Simpan selalu boleh (mengambil alih ke database).
  const berubah = sumber === 'BERKAS' || email.trim() !== (emailAwal ?? '');
  const contoh = kontakUntukKandidat({ email: periksa.ok ? periksa.email : null });

  async function simpan() {
    if (!periksa.ok) return;
    setSibuk(true);
    setGalat(null);
    setKabar(null);
    const res = await fetchAtauGagal('/api/hrd/kontak-hrd', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const json = await res.json().catch(() => ({}));
    setSibuk(false);
    if (!res.ok) {
      setGalat(json.message ?? PESAN_GAGAL_MENYIMPAN);
      return;
    }
    setKabar(json.email ? 'Tersimpan. Kandidat kini membaca alamat ini.' : 'Tersimpan kosong. Kandidat kini membaca kalimat netral.');
    router.refresh();
  }

  return (
    <div className="grid gap-6 p-6 md:grid-cols-2">
      <div>
        <label className={KELAS_LABEL} htmlFor="kontak-email">
          Email tim rekrutmen
        </label>
        <input
          id="kontak-email"
          type="email"
          inputMode="email"
          autoComplete="off"
          className={`${KELAS_ISIAN} mt-1 w-full`}
          placeholder="rekrutmen@infarm.co.id"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setKabar(null);
          }}
        />
        {!periksa.ok && <p className="m-0 mt-1 text-meta text-rose-700">{periksa.alasan}</p>}
        <p className="m-0 mt-2 text-meta text-jendela-abu">
          {sumber === 'ADMIN'
            ? `Terakhir diubah ${diubah ?? '—'}.`
            : emailAwal
              ? 'Belum pernah diisi di sini — yang tampil sekarang alamat cadangan dari berkas aplikasi.'
              : 'Belum pernah diisi — kandidat sekarang membaca kalimat netral tanpa alamat.'}{' '}
          Kosongkan lalu Simpan untuk menyembunyikan alamat.
        </p>
        <div className="mt-3 flex items-center gap-3">
          <Tombol varian="utama" ukuran="sedang" onClick={simpan} disabled={sibuk || !periksa.ok || !berubah}>
            {sibuk ? 'Menyimpan…' : 'Simpan'}
          </Tombol>
          {kabar && <span className="text-meta text-brand-800">{kabar}</span>}
          {galat && <span className="text-meta text-rose-700">{galat}</span>}
        </div>
      </div>
      <div>
        <p className={`${KELAS_LABEL} m-0`}>Contoh yang dibaca kandidat di halaman link yang sudah tidak berlaku</p>
        <div className="mt-1 rounded-xl border border-jendela-garis-kartu bg-zinc-50 p-4 text-dasar">
          <p className="m-0 font-semibold text-tinta">Tidak dapat melanjutkan</p>
          <p className="m-0 mt-1 text-zinc-600">Link ini sudah tidak berlaku.</p>
          <BarisKontak kontak={contoh} className="m-0 mt-2" />
        </div>
      </div>
    </div>
  );
}
