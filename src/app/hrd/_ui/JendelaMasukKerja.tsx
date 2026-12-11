'use client';

import { useState } from 'react';
import { IsianTanggal } from '@/app/_ui/IsianTanggal';
import { PESAN_GAGAL_MENYIMPAN, PESAN_KONEKSI_PUTUS } from '@/lib/galat-klien';
import { JendelaKerja } from './JendelaKerja';
import { Bagian, Info, KartuPilih, SebabMati, tombolJendela, KELAS_ISIAN_JENDELA, KELAS_AREA_JENDELA, KELAS_LABEL_JENDELA, KELAS_ISI_BERBAGIAN } from './PolaJendela';

/**
 * Jendela "Catat masuk kerja" dari baris tab Offering (review HRD 9 Desember 2026).
 *
 * Dulu tombolnya membawa HRD ke halaman sesi, lalu antrean tab Offering hilang —
 * pola yang sama dengan "Siapkan penawaran" (UX5). Isinya formulir yang SAMA
 * dengan `TahapanPanel` di halaman sesi, dikirim ke route yang sama
 * (`POST /api/hrd/sessions/[id]`, `action: 'ONBOARDING'`) dengan badan yang
 * sama — tidak ada jalan tulis baru, dan aturan tanggal tetap dijaga server.
 *
 * ONBOARDING menulis ulang tanggal rencana dan catatan apa adanya, jadi nilai
 * lamanya WAJIB ikut (`awal`) — jendela yang berangkat kosong akan menghapus
 * tanggal yang sudah disepakati tanpa satu pun error.
 */

type StatusMasuk = 'SCHEDULED' | 'JOINED' | 'NO_SHOW' | 'CANCELLED';

const STATUS: { key: StatusMasuk; judul: string; ket: string }[] = [
  { key: 'SCHEDULED', judul: 'Tanggal masuk disepakati', ket: 'Isi tanggal mulai bekerja yang disepakati.' },
  { key: 'JOINED', judul: 'Sudah bergabung', ket: 'Isi tanggal kandidat benar-benar masuk.' },
  { key: 'NO_SHOW', judul: 'Tidak masuk di hari pertama', ket: 'Kandidat tidak datang di hari yang disepakati.' },
  { key: 'CANCELLED', judul: 'Batal sebelum masuk', ket: 'Kandidat membatalkan sebelum hari pertama.' },
];

export default function JendelaMasukKerja({
  sessionId,
  nama,
  posisi,
  awal,
  tutup,
  selesai,
}: {
  sessionId: string;
  nama: string;
  posisi: string | null;
  awal: { status: StatusMasuk | null; rencana: string | null; masuk: string | null; catatan: string | null };
  tutup: () => void;
  selesai: (kabar: string) => void;
}) {
  const [status, setStatus] = useState<StatusMasuk | null>(awal.status);
  const [rencana, setRencana] = useState(awal.rencana ?? '');
  const [masuk, setMasuk] = useState(awal.masuk ?? '');
  const [catatan, setCatatan] = useState(awal.catatan ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Aturan yang sama dengan halaman sesi: tanggal masuk adalah kejadian, bukan rencana.
  const hariIniWib = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
  const mendatang = status === 'JOINED' && masuk !== '' && masuk > hariIniWib;
  const sebab = !status
    ? 'Pilih statusnya dulu.'
    : status === 'SCHEDULED' && !rencana
      ? 'Isi tanggal mulai bekerja yang disepakati.'
      : status === 'JOINED' && !masuk
        ? 'Isi tanggal kandidat benar-benar masuk.'
        : mendatang
          ? 'Tanggalnya belum tiba. Pilih “Tanggal masuk disepakati”.'
          : null;

  async function simpan() {
    if (!status || sebab) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/hrd/sessions/${sessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'ONBOARDING',
        status,
        rencanaMasuk: rencana || null,
        tanggalMasuk: status === 'JOINED' ? masuk || null : null,
        catatan: catatan.trim() || undefined,
      }),
    }).catch(() => null);
    const json: { message?: string } = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res) return setError(PESAN_KONEKSI_PUTUS);
    if (!res.ok) return setError(json.message ?? PESAN_GAGAL_MENYIMPAN);
    selesai(`Masuk kerja ${nama} tercatat: ${STATUS.find((s) => s.key === status)?.judul.toLowerCase()}. Tidak ada pesan yang dikirim.`);
  }

  return (
    <JendelaKerja
      judul="Catat masuk kerja"
      sub={[nama, posisi].filter(Boolean).join(' · ')}
      tutup={tutup}
      tahan={busy}
      kaki={
        <>
          <SebabMati>{sebab}</SebabMati>
          <button type="button" onClick={tutup} className={tombolJendela('sekunder')}>
            Batal
          </button>
          <button type="button" onClick={() => void simpan()} disabled={Boolean(sebab) || busy} className={tombolJendela('utama')}>
            {busy ? 'Menyimpan…' : 'Simpan'}
          </button>
        </>
      }
    >
      <div className={KELAS_ISI_BERBAGIAN}>
        <Bagian nomor={1} judul="Status" inti="Pilih yang sedang terjadi sekarang.">
          <div role="radiogroup" aria-label="Status masuk kerja" className="grid gap-2 sm:grid-cols-2">
            {STATUS.map((s) => (
              <KartuPilih key={s.key} aktif={status === s.key} onPilih={() => setStatus(s.key)} judul={s.judul} ket={s.ket} />
            ))}
          </div>
        </Bagian>

        <Bagian nomor={2} judul="Tanggal" inti="Dua tanggal: selisihnya menunjukkan berapa sering hari pertama bergeser.">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={`mb-1 block ${KELAS_LABEL_JENDELA}`} htmlFor="jm-rencana">
                Tanggal mulai bekerja (disepakati)
              </label>
              <IsianTanggal id="jm-rencana" value={rencana} onChange={(v) => setRencana(v)} className={`${KELAS_ISIAN_JENDELA} w-full`} />
            </div>
            <div>
              <label className={`mb-1 block ${KELAS_LABEL_JENDELA}`} htmlFor="jm-masuk">
                Tanggal benar-benar masuk
              </label>
              <IsianTanggal
                id="jm-masuk"
                value={status === 'JOINED' ? masuk : ''}
                onChange={(v) => setMasuk(v)}
                max={hariIniWib}
                disabled={status !== 'JOINED'}
                className={`${KELAS_ISIAN_JENDELA} w-full`}
              />
              <p className="mt-1 text-meta text-jendela-abu">
                {status === 'JOINED' ? 'Isi tanggal sebenarnya walau berbeda dari yang disepakati.' : 'Diisi setelah statusnya “Sudah bergabung”.'}
              </p>
            </div>
          </div>
          <label className={`mb-1 mt-3 block ${KELAS_LABEL_JENDELA}`} htmlFor="jm-catatan">
            Catatan
          </label>
          <textarea id="jm-catatan" value={catatan} onChange={(e) => setCatatan(e.target.value)} rows={2} className={`${KELAS_AREA_JENDELA} w-full`} />
          <Info>Aplikasi tidak mengirim apa pun ke kandidat. Anda hanya mencatat tanggal masuknya.</Info>
        </Bagian>

        {error && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah" role="alert">
            {error}
          </p>
        )}
      </div>
    </JendelaKerja>
  );
}
