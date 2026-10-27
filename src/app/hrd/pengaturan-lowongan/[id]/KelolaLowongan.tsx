'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { RingkasGabung } from '@/lib/posisi';
import { kelasTombol } from '../../_ui/Tombol';
import { KELAS_ISIAN } from '../../_ui/Isian';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';

/**
 * Buka/tutup, Gabungkan, dan Hapus SATU lowongan — di kepala Rincian lowongan
 * (M1b, 24 Oktober 2026, keputusan K-L). Dulu ketiganya di kartu tab Lowongan;
 * kartunya sekarang ringkasan saja (mockup `PL-Lowongan-Ditutup`).
 *
 * Aturannya dipindahkan apa adanya:
 *
 *  - **Tutup** lowongan yang masih punya kandidat berjalan DITEGASKAN dulu,
 *    menyebut jumlahnya (keputusan HRD 21 Oktober 2026). Proses mereka tetap
 *    jalan; barisnya bertanda "lowongan ditutup". Membuka lagi tidak ditanyakan.
 *  - **Gabungkan** (admin) — pratinjau dibaca server begitu tujuan dipilih, dan
 *    tombolnya mati sampai pratinjau terbaca tanpa halangan. Tidak bisa dibatalkan.
 *  - **Hapus** (admin) SELALU tampil walau nanti ditolak: alasan penolakannya
 *    yang perlu dibaca. Server tetap yang menjaga (409).
 */
export default function KelolaLowongan({
  id,
  nama,
  aktif,
  berjalan,
  lamaran,
  sesi,
  admin,
  daftarLain,
}: {
  id: string;
  nama: string;
  aktif: boolean;
  berjalan: number;
  lamaran: number;
  sesi: number;
  admin: boolean;
  daftarLain: { id: string; nama: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);
  const [tanya, setTanya] = useState<'TUTUP' | 'BUKA' | 'GABUNG' | 'HAPUS' | null>(null);
  const [gabungKe, setGabungKe] = useState('');
  const [pratinjau, setPratinjau] = useState<RingkasGabung | 'memuat' | { galat: string } | null>(null);

  async function panggil(init: RequestInit, tag: string) {
    setBusy(tag);
    setError(null);
    setKabar(null);
    const res = await fetch(`/api/hrd/lowongan/${id}`, { headers: { 'Content-Type': 'application/json' }, ...init });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setError(json.message ?? 'Tindakan gagal.');
      return null;
    }
    return json as Record<string, unknown>;
  }

  async function ubahAktif(nilai: boolean) {
    const out = await panggil({ method: 'POST', body: JSON.stringify({ action: 'AKTIF', aktif: nilai }) }, 'aktif');
    if (!out) return;
    setTanya(null);
    setKabar(nilai ? 'Lowongan dibuka lagi.' : 'Lowongan ditutup. Proses kandidat yang berjalan tetap jalan.');
    router.refresh();
  }

  async function pilihTujuan(keId: string) {
    setGabungKe(keId);
    if (!keId) return setPratinjau(null);
    setPratinjau('memuat');
    const res = await fetch(`/api/hrd/lowongan/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'PRATINJAU_GABUNG', keId }),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    setPratinjau(res?.ok ? (json as RingkasGabung) : { galat: json.message ?? 'Pratinjau gagal dibaca.' });
  }

  async function gabung() {
    const out = await panggil({ method: 'POST', body: JSON.stringify({ action: 'GABUNG', keId: gabungKe }) }, 'gabung');
    if (!out) return;
    // Lowongan ini sudah tidak ada — lanjut ke Rincian lowongan tujuannya.
    router.push(`/hrd/pengaturan-lowongan/${gabungKe}`);
  }

  async function hapus() {
    const out = await panggil({ method: 'DELETE' }, 'hapus');
    if (!out) return;
    router.push('/hrd/pengaturan-lowongan?tab=lowongan');
  }

  const terpakai = lamaran + sesi;
  const pratinjauSiap =
    pratinjau !== null && pratinjau !== 'memuat' && !('galat' in pratinjau) && pratinjau.halangan === null;

  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-meta text-tinta-redup">Lowongan {aktif ? 'dibuka' : 'ditutup'}</span>
        <button
          type="button"
          // Menutup DAN membuka lagi sama-sama ditegaskan (27 Oktober 2026,
          // permintaan HRD) — saklar mudah tersentuh tanpa sengaja, dan keduanya
          // mengubah apa yang ditawarkan ke lamaran baru.
          onClick={() => {
            const mau = aktif ? 'TUTUP' : 'BUKA';
            setTanya(tanya === mau ? null : mau);
          }}
          disabled={busy === 'aktif'}
          aria-pressed={aktif}
          title={aktif ? 'Tutup lowongan' : 'Buka lagi'}
          className={`relative h-5 w-[34px] shrink-0 rounded-full transition disabled:opacity-50 ${
            aktif ? 'bg-brand-600' : 'bg-zinc-300'
          }`}
        >
          <span className="sr-only">{aktif ? 'Tutup lowongan' : 'Buka lagi'}</span>
          <span
            className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${aktif ? 'left-4' : 'left-0.5'}`}
          />
        </button>
        {admin && daftarLain.length > 0 && (
          <button type="button" onClick={() => setTanya(tanya === 'GABUNG' ? null : 'GABUNG')} className={kelasTombol('sekunder')}>
            Gabungkan…
          </button>
        )}
        {admin && (
          <button type="button" onClick={() => setTanya(tanya === 'HAPUS' ? null : 'HAPUS')} className={kelasTombol('bahayaGaris')}>
            Hapus…
          </button>
        )}
      </div>

      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-meta font-semibold text-rose-700">{error}</p>
      )}
      {kabar && (
        <p className="rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-meta font-semibold text-brand-800">{kabar}</p>
      )}

      {tanya === 'BUKA' && !aktif && (
        <div className="max-w-baca rounded-lg border border-zinc-200 bg-zinc-50 p-3">
          <p className="text-meta leading-relaxed text-tinta">
            Buka lagi lowongan <strong>{nama}</strong>? Lowongan ini kembali muncul di pilihan posisi dan
            ditawarkan lagi saat memilih posisi kandidat.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button type="button" onClick={() => void ubahAktif(true)} disabled={busy === 'aktif'} className={kelasTombol('utama')}>
              Buka lagi
            </button>
            <button type="button" onClick={() => setTanya(null)} className={kelasTombol('sekunder')}>
              Batal
            </button>
          </div>
        </div>
      )}

      {tanya === 'TUTUP' && aktif && (
        <div className="max-w-baca rounded-lg border border-amber-200 bg-amber-50 p-3">
          <p className="text-meta leading-relaxed text-amber-900">
            {berjalan > 0 ? (
              <>
                <strong className="tabular-nums">{berjalan} kandidat</strong> lowongan ini masih berjalan. Menutupnya{' '}
                <strong>tidak menghentikan</strong> proses mereka — tes, interview, dan penawaran tetap jalan — tapi
                barisnya di Progress rekrutmen akan bertanda <strong>“lowongan ditutup”</strong>, dan lowongan ini
                berhenti diusulkan untuk lamaran baru.
              </>
            ) : (
              <>
                Tutup lowongan <strong>{nama}</strong>? Lowongan ini berhenti diusulkan untuk lamaran baru dan
                hilang dari pilihan posisi. Tidak ada kandidat yang sedang berjalan.
              </>
            )}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button type="button" onClick={() => void ubahAktif(false)} disabled={busy === 'aktif'} className={kelasTombol('utama')}>
              Tutup lowongan
            </button>
            <button type="button" onClick={() => setTanya(null)} className={kelasTombol('sekunder')}>
              Batal
            </button>
          </div>
        </div>
      )}

      {tanya === 'HAPUS' &&
        (terpakai === 0 ? (
          <div className="max-w-baca rounded-lg border border-rose-300 bg-rose-50 p-3">
            <p className="text-meta leading-relaxed text-rose-900">
              <strong>{nama}</strong> dihapus dari daftar. Lowongan ini <strong>belum pernah dipakai</strong> — tidak ada
              lamaran maupun kandidat yang terpengaruh. <strong>Tidak bisa dibatalkan.</strong>
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button type="button" onClick={() => void hapus()} disabled={busy === 'hapus'} className={kelasTombol('bahaya')}>
                {busy === 'hapus' ? 'Menghapus…' : 'Hapus sekarang'}
              </button>
              <button type="button" onClick={() => setTanya(null)} className={kelasTombol('sekunder')}>
                Batal
              </button>
            </div>
          </div>
        ) : (
          <div className="max-w-baca rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="text-meta leading-relaxed text-amber-900">
              <strong>Tidak bisa dihapus.</strong> Ada <strong className="tabular-nums">{lamaran} lamaran</strong> dan{' '}
              <strong className="tabular-nums">{sesi} kandidat</strong> yang menunjuk lowongan ini. Yang benar:{' '}
              <strong>tutup</strong> lowongannya lewat saklar — data lamanya utuh dan bisa dibuka lagi. Kalau ini lowongan
              yang sama dengan yang lain, pakai <strong>Gabungkan</strong>.
            </p>
            <button type="button" onClick={() => setTanya(null)} className={`${kelasTombol('sekunder')} mt-2`}>
              Mengerti
            </button>
          </div>
        ))}

      {tanya === 'GABUNG' && (
        <div className="max-w-baca rounded-lg border border-amber-200 bg-amber-50 p-3">
          <p className="text-meta leading-relaxed text-amber-900">
            Seluruh lamaran, kandidat, catatan prescreening, user peminta beserta tautan hasilnya, dan template{' '}
            <strong>{nama}</strong> dipindahkan ke lowongan yang dipilih, lalu <strong>{nama}</strong> dihapus. Paket
            tes, dokumen, SoW, departemen, dan anggaran yang berlaku milik lowongan <strong>tujuan</strong>.{' '}
            <strong>Tidak bisa dibatalkan.</strong>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Pilihan
              value={gabungKe}
              onChange={(e) => void pilihTujuan(e.target.value)}
              aria-label="Gabungkan ke lowongan"
              className={`${KELAS_ISIAN} min-w-0 flex-1`}
            >
              <option value="">— pilih lowongan tujuan —</option>
              {daftarLain.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nama}
                </option>
              ))}
            </Pilihan>
            <button
              type="button"
              onClick={() => void gabung()}
              disabled={!gabungKe || busy === 'gabung' || !pratinjauSiap}
              className={kelasTombol('bahaya')}
            >
              {busy === 'gabung' ? 'Menggabungkan…' : 'Gabungkan'}
            </button>
            <button type="button" onClick={() => setTanya(null)} className={kelasTombol('sekunder')}>
              Batal
            </button>
          </div>
          {gabungKe && <IsiPratinjauGabung p={pratinjau} />}
        </div>
      )}
    </div>
  );
}

/** Apa yang ikut pindah kalau digabung — dibaca server, sebelum tombolnya ditekan. */
function IsiPratinjauGabung({ p }: { p: RingkasGabung | 'memuat' | { galat: string } | null }) {
  if (p === null) return null;
  if (p === 'memuat') return <p className="mt-2 text-meta text-amber-900">Membaca yang akan ikut pindah…</p>;
  if ('galat' in p) return <p className="mt-2 text-meta text-rose-700">{p.galat}</p>;
  const user = p.userPindah.length + p.userDigabung.length;
  return (
    <div className="mt-2 rounded-md border border-amber-200 bg-white p-2.5 text-meta leading-relaxed text-tinta">
      <p>
        Ikut pindah ke <strong>{p.ke}</strong>: <span className="tabular-nums">{p.lamaran}</span> lamaran ·{' '}
        <span className="tabular-nums">{p.sesi}</span> kandidat · <span className="tabular-nums">{p.prescreening}</span>{' '}
        catatan prescreening · <span className="tabular-nums">{user}</span> user peminta ·{' '}
        <span className="tabular-nums">{p.tautanHasil}</span> tautan hasil
        {p.templatePindah > 0 && <> · {p.templatePindah} template</>}.
      </p>
      {p.userDigabung.length > 0 && (
        <p className="mt-1">
          Sudah ada di tujuan (alamat sama) — digabung jadi satu baris, izin “ikut interview” &amp; “terima hasil”
          diambil yang paling luas: {p.userDigabung.join(', ')}.
        </p>
      )}
      {p.templateDibuang > 0 && (
        <p className="mt-1 text-amber-900">
          {p.templateDibuang} template lowongan asal <strong>dibuang</strong> — lowongan tujuan sudah punya template
          jenis yang sama, dan itu yang dipakai.
        </p>
      )}
      {p.halangan && <p className="mt-1 font-medium text-rose-700">{p.halangan}</p>}
    </div>
  );
}
