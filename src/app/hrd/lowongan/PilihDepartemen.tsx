'use client';

import { tombolJendela, tombolJendelaKecil, KELAS_ISIAN_JENDELA } from '@/app/hrd/_ui/PolaJendela';
import { useRouter } from 'next/navigation';
import { PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { useMemo, useState } from 'react';
import Modal from '../_ui/Modal';
import { kelasTombol } from '../_ui/Tombol';
import { KELAS_ISIAN } from '../_ui/Isian';
import {
  BATAS_NAMA_DEPARTEMEN,
  periksaNamaDepartemen,
  type DepartemenPilihan,
} from '@/lib/departemen';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';
import { fetchAtauGagal } from '@/lib/fetch-aman';

/**
 * Dropdown departemen + tombol "Kelola" (Tahap H2, 23 Oktober 2026).
 *
 * Daftarnya dikelola HRD sendiri, pola yang sama dengan jenis form: dipilih,
 * bukan diketik — "Gudang" dan "gudang" akan jadi dua departemen yang tampak
 * sama di laporan. Daftarnya berangkat kosong; nama departemen bukan hal yang
 * boleh dikarang aplikasi.
 *
 * Dipakai formulir "Buka lowongan baru" DAN halaman Rincian lowongan — satu
 * komponen, supaya kedua tempat menawarkan daftar dan aturan nama yang sama.
 */
export function PilihDepartemen({
  daftar,
  nilai,
  ubah,
  id,
}: {
  daftar: DepartemenPilihan[];
  /** Id departemen, atau '' untuk "belum dipilih". */
  nilai: string;
  ubah: (id: string) => void;
  id?: string;
}) {
  const [kelola, setKelola] = useState(false);

  return (
    <>
      <div className="mt-1 flex gap-2">
        <Pilihan
          id={id}
          value={nilai}
          onChange={(e) => ubah(e.target.value)}
          className={`${KELAS_ISIAN} min-w-0 flex-1`}
        >
          <option value="">— belum dipilih —</option>
          {daftar.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nama}
            </option>
          ))}
        </Pilihan>
        <button type="button" onClick={() => setKelola(true)} className={kelasTombol('sekunder')}>
          Kelola
        </button>
      </div>
      {kelola && <KelolaDepartemen daftar={daftar} tutup={() => setKelola(false)} />}
    </>
  );
}

function KelolaDepartemen({
  daftar,
  tutup,
}: {
  daftar: DepartemenPilihan[];
  tutup: () => void;
}) {
  const router = useRouter();
  const [nama, setNama] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /**
   * Hapus dua langkah (27 Oktober 2026, permintaan HRD): departemen yang belum
   * dipakai langsung hilang begitu ditekan. Yang masih dipakai tetap langsung
   * dikirim — penolakan server (berapa lowongan) justru yang perlu dibaca.
   */
  const [yakinHapus, setYakinHapus] = useState<string | null>(null);

  // Aturan yang SAMA dengan server — supaya nama kembar terbaca sebelum ditekan.
  const masalah = useMemo(
    () => (nama.trim() === '' ? [] : periksaNamaDepartemen(nama, daftar.map((d) => d.nama))),
    [nama, daftar],
  );

  async function panggil(init: RequestInit, url = '/api/hrd/departemen') {
    setBusy(true);
    setError(null);
    const res = await fetchAtauGagal(url, { headers: { 'Content-Type': 'application/json' }, ...init });
    const json = (await res.json().catch(() => ({}))) as { message?: string };
    setBusy(false);
    if (!res.ok) {
      setError(json.message ?? PESAN_GAGAL_MENYIMPAN);
      return false;
    }
    router.refresh();
    return true;
  }

  return (
    <Modal
      tutup={tutup}
      judul="Kelola departemen"
      keterangan="Dipakai di semua lowongan. Yang masih dipakai lowongan tidak bisa dihapus."
      kaki={
        <button type="button" onClick={tutup} className={tombolJendela('sekunder')}>
          Selesai
        </button>
      }
    >
      {daftar.length === 0 ? (
        <p className="rounded-lg border border-dashed border-jendela-garis-kartu px-3 py-4 text-center text-meta text-jendela-abu">
          Belum ada departemen. Tambahkan yang pertama di bawah.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {daftar.map((d) => (
            <li
              key={d.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-jendela-garis-kartu px-3 py-2"
            >
              <span className="min-w-0">
                <span className="block truncate text-isi font-semibold text-jendela-teks">{d.nama}</span>
                <span className="text-meta text-jendela-abu">
                  {d.dipakai === 0 ? 'belum dipakai lowongan' : `dipakai ${d.dipakai} lowongan`}
                </span>
              </span>
              {/* Tombol hapus TETAP muncul walau departemennya dipakai — alasan
                  penolakannya (berapa lowongan) justru yang perlu dibaca. */}
              {yakinHapus === d.id ? (
                <span className="flex shrink-0 items-center gap-1.5">
                  <span className="text-meta text-jendela-merah">Hapus “{d.nama}”?</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (await panggil({ method: 'DELETE' }, `/api/hrd/departemen?id=${encodeURIComponent(d.id)}`)) setYakinHapus(null);
                    }}
                    className={tombolJendelaKecil('bahaya')}
                  >
                    Ya, hapus
                  </button>
                  <button type="button" onClick={() => setYakinHapus(null)} className={tombolJendelaKecil('sekunder')}>
                    Batal
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    d.dipakai > 0
                      ? void panggil({ method: 'DELETE' }, `/api/hrd/departemen?id=${encodeURIComponent(d.id)}`)
                      : setYakinHapus(d.id)
                  }
                  className={kelasTombol('bahayaGaris', 'kecil', 'shrink-0')}
                >
                  Hapus
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex gap-2">
        <input
          value={nama}
          onChange={(e) => setNama(e.target.value)}
          maxLength={BATAS_NAMA_DEPARTEMEN}
          placeholder="Nama departemen, mis. Gudang"
          aria-label="Nama departemen baru"
          className={`${KELAS_ISIAN_JENDELA} min-w-0 flex-1`}
        />
        <button
          type="button"
          disabled={busy || nama.trim() === '' || masalah.length > 0}
          onClick={async () => {
            if (await panggil({ method: 'POST', body: JSON.stringify({ nama: nama.trim() }) })) setNama('');
          }}
          className={tombolJendelaKecil('utama')}
        >
          Tambah
        </button>
      </div>
      {masalah.length > 0 && <p className="mt-1.5 text-meta text-jendela-amber-teks">{masalah.join(' ')}</p>}
      {error && (
        <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-meta text-amber-900">
          {error}
        </p>
      )}
    </Modal>
  );
}
