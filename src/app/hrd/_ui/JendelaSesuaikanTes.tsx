'use client';

import { useEffect, useState } from 'react';
import { MIN_ALASAN_BUKA, type RencanaSesuaikan } from '@/lib/sesi-buka';
import { KELAS_ISIAN } from './Isian';
import Modal from './Modal';
import { kelasTombol } from './Tombol';
import { Lencana } from './Lencana';
import { KotakPeringatan } from './KotakPeringatan';
import { PeringatanDuaHrd } from './PeringatanDuaHrd';

/**
 * "Sesuaikan tes" untuk SATU kandidat yang link psikotesnya sudah terbit
 * (keputusan HRD 21 Oktober 2026).
 *
 * Sejak keputusan itu penyesuaian MENERBITKAN LINK BARU — link lama mati
 * seketika. Karena itu jendela ini tidak pernah langsung menjalankan apa pun:
 * ia lebih dulu menyebut persis tes mana yang ditambah, dibuang, dan tetap
 * (yang sudah dikerjakan ditandai "tidak hilang"), lalu MENUNTUT centang bahwa
 * HRD akan memberi tahu kandidat. Sesudah berhasil, pemanggilnya langsung
 * membuka jendela kirim bersama untuk link barunya.
 *
 * Pratinjau dibaca server (`PRATINJAU_SESUAIKAN`) dengan aturan yang SAMA
 * dengan pelaksananya (`rencanaSesuaikanTes()`), dan sidik link yang dibaca di
 * sini dikirim balik: kalau HRD lain mengganti linknya di antara keduanya,
 * penyesuaian ini ditolak, bukan menimpa.
 */
export default function JendelaSesuaikanTes({
  sesiId,
  lamaranId,
  nama,
  tutup,
  berhasil,
}: {
  sesiId: string;
  /** Untuk peringatan dua HRD (H7c). */
  lamaranId: string;
  nama: string;
  tutup: () => void;
  /** Link baru sudah terbit — pemanggil membuka jendela kirim. */
  berhasil: (r: { ditambah: string[]; dibuang: string[] }) => void;
}) {
  const [data, setData] = useState<{ lowongan: string; rencana: RencanaSesuaikan; sidik: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paham, setPaham] = useState(false);
  /** Wajib (khusus admin, 9i C7) — tercatat apa adanya. */
  const [alasan, setAlasan] = useState('');
  const [sibuk, setSibuk] = useState(false);

  useEffect(() => {
    let batal = false;
    void fetch(`/api/hrd/sessions/${sesiId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'PRATINJAU_SESUAIKAN' }),
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (batal) return;
        if (!res.ok) setError(json.message ?? 'Gagal membaca paket tes.');
        else setData(json);
      })
      .catch(() => !batal && setError('Jaringan terputus.'));
    return () => {
      batal = true;
    };
  }, [sesiId]);

  async function jalankan() {
    if (!data) return;
    setSibuk(true);
    setError(null);
    const res = await fetch(`/api/hrd/sessions/${sesiId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'SESUAIKAN_TES', sidik: data.sidik, alasan: alasan.trim() }),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : { message: 'Jaringan terputus.' };
    setSibuk(false);
    if (!res?.ok) {
      setError(json.message ?? 'Gagal menyesuaikan tesnya.');
      return;
    }
    berhasil({ ditambah: json.ditambah ?? [], dibuang: json.dibuang ?? [] });
  }

  const r = data?.rencana;
  const bisa = r && !r.sudahCocok && r.tertahan.length === 0;

  return (
    <Modal
      tutup={tutup}
      judul={`Sesuaikan tes — ${nama}`}
      keterangan={data ? `Mengikuti paket lowongan ${data.lowongan}` : 'Memuat…'}
      keteranganKaki="Link lama mati seketika. Link baru dikirim di langkah berikutnya."
      kaki={
        <>
          <button type="button" onClick={tutup} className={kelasTombol('sekunder')}>
            {bisa ? 'Batal' : 'Tutup'}
          </button>
          {bisa && (
            <button
              type="button"
              onClick={() => void jalankan()}
              disabled={!paham || sibuk || alasan.trim().length < MIN_ALASAN_BUKA}
              className={kelasTombol('utama')}
            >
              {sibuk ? 'Menyesuaikan…' : 'Sesuaikan & terbitkan link baru'}
            </button>
          )}
        </>
      }
    >
      <PeringatanDuaHrd lamaranIds={[lamaranId]} jendela="SESUAIKAN_TES" className="mb-3" />
      {error && (
        <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{error}</p>
      )}
      {!data && !error && <p className="text-isi text-tinta-redup">Membaca paket tes…</p>}
      {r && r.sudahCocok && (
        <p className="text-isi text-tinta">
          Paket tesnya sudah sesuai dengan lowongan orang ini — tidak ada yang perlu diubah, dan
          linknya tidak diganti.
        </p>
      )}
      {r && !r.sudahCocok && (
        <div className="space-y-3">
          <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 text-isi">
            {r.tetap.map((t) => (
              <li key={t.kode} className="flex items-center justify-between gap-3 px-3.5 py-2">
                <span className="text-tinta">{t.nama}</span>
                <Lencana nada={t.disentuh ? 'hijau' : 'netral'}>
                  {t.disentuh ? 'tetap — sudah dikerjakan, tidak hilang' : 'tetap'}
                </Lencana>
              </li>
            ))}
            {r.ditambah.map((t) => (
              <li key={t.kode} className="flex items-center justify-between gap-3 px-3.5 py-2">
                <span className="text-tinta">{t.nama}</span>
                <Lencana nada="amber">ditambahkan</Lencana>
              </li>
            ))}
            {r.dibuang.map((t) => (
              <li key={t.kode} className="flex items-center justify-between gap-3 px-3.5 py-2">
                <span className="text-tinta-redup line-through">{t.nama}</span>
                <Lencana nada="netral">dikeluarkan — belum dikerjakan</Lencana>
              </li>
            ))}
          </ul>

          {r.tertahan.length > 0 ? (
            <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">
              Tidak bisa disesuaikan: <strong>{r.tertahan.join(', ')}</strong> sudah dikerjakan
              kandidat, sementara paket lowongan yang baru tidak memuatnya. Kalau memang harus
              diganti, buat sesi baru — hasil yang sudah ada tetap tersimpan.
            </p>
          ) : (
            <>
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-800">
                <p>
                  <strong>Link lama langsung MATI.</strong> Menyesuaikan tes menerbitkan link baru —
                  kandidat yang membuka link lamanya akan ditolak, termasuk kalau dia sedang
                  mengerjakan. <strong>HRD WAJIB memberi tahu kandidat link barunya.</strong>
                </p>
              </div>
              <KotakPeringatan>
                <p>
                  Sesudah ini jendela kirim terbuka untuk link barunya (email, atau antrean
                  WhatsApp). Kalau ditutup tanpa mengirim, link baru tetap bisa dikirim lewat “Kirim
                  link baru” di barisnya.
                </p>
              </KotakPeringatan>
              <label className="block text-isi text-tinta">
                <span className="font-semibold">Alasan (wajib, khusus admin — tercatat)</span>
                <textarea
                  value={alasan}
                  onChange={(e) => setAlasan(e.target.value)}
                  rows={2}
                  placeholder="mis. lowongan keliru dipetakan saat link dibuat"
                  className={`${KELAS_ISIAN} mt-1 w-full`}
                />
                {alasan.trim().length < MIN_ALASAN_BUKA && (
                  <span className="mt-1 block text-meta text-tinta-redup">Minimal {MIN_ALASAN_BUKA} huruf.</span>
                )}
              </label>
              <label className="flex items-start gap-2 text-isi text-tinta">
                <input
                  type="checkbox"
                  checked={paham}
                  onChange={(e) => setPaham(e.target.checked)}
                  className="mt-0.5"
                />
                <span>Saya akan memberi tahu kandidat link barunya.</span>
              </label>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
