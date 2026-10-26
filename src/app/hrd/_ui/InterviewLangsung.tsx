'use client';

import { useEffect, useState } from 'react';
import { KepalaModal } from './Modal';
import { useRouter } from 'next/navigation';
import { bacaNomor } from '@/lib/whatsapp';
import PanelWaInterview from './PanelWaInterview';
import PilihJam from './PilihJam';
import { kelasTombol } from './Tombol';
import { KELAS_ISIAN } from './Isian';
import { SaklarSegmen } from './SaklarSegmen';

/**
 * Jendela "Jadwalkan interview (tanpa psikotes)" untuk kandidat Lolos CV
 * (22 September 2026, keputusan HRD).
 *
 * Tiga langkah dalam satu jendela, dan urutannya disengaja:
 *
 *   1. ISI    — jadwal, user yang diundang lewat email, nomor WA kandidat
 *   2. TANYA  — daftar SIAPA dikirimi email, sebelum berangkat
 *   3. WA     — jadwal tersimpan; pilih template lalu buka WhatsApp
 *
 * Langkah 2 ada karena aturan aplikasi ini: setiap tombol yang langsung
 * mengirim email menyebut surat apa dan ke alamat mana sebelum ditekan. Ia
 * inline, bukan `KonfirmasiKirim` — jendela kedua di atas jendela ini membuat
 * Esc menutup yang salah.
 *
 * Langkah 3 MENGGANTIKAN formulirnya, tidak muncul di atasnya: orangnya sudah
 * pindah ke tab Interview begitu jadwalnya tersimpan, dan formulir yang masih
 * terpampang mengajak menekan Simpan kedua kalinya.
 */

type Bahan = {
  nama: string | null;
  email: string;
  telepon: string | null;
  posisi: string | null;
  adaLowongan: boolean;
  sudahPunyaSesi: boolean;
  users: { id: string; nama: string; email: string; peran: string | null; ikutInterview: boolean }[];
  smtpSiap: boolean;
};

export default function InterviewLangsung({
  lamaranId,
  tutup,
  peringatan,
}: {
  lamaranId: string;
  tutup: () => void;
  /** Peringatan di awal isi — mis. "cek nama" (26 Oktober 2026). */
  peringatan?: React.ReactNode;
}) {
  const router = useRouter();
  const [bahan, setBahan] = useState<Bahan | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [langkah, setLangkah] = useState<'ISI' | 'TANYA' | 'WA'>('ISI');
  const [sibuk, setSibuk] = useState(false);

  const [tanggal, setTanggal] = useState('');
  const [jam, setJam] = useState('09:00');
  const [menit, setMenit] = useState(60);
  const [lokasi, setLokasi] = useState('');
  const [pewawancara, setPewawancara] = useState('');
  const [catatan, setCatatan] = useState('');
  const [userIds, setUserIds] = useState<string[]>([]);
  const [telepon, setTelepon] = useState('');
  /**
   * Kabari kandidat lewat (26 Oktober 2026) — saklar yang sama dengan pop-up
   * kirim lain. Bawaannya WhatsApp: jalur ini sejak 22 September 2026 memang
   * mengabari kandidat lewat WA; email kandidat memakai template undangan
   * interview versi email.
   */
  const [kabar, setKabar] = useState<'EMAIL' | 'WHATSAPP' | 'TIDAK'>('WHATSAPP');
  const emailKandidat = kabar === 'EMAIL';
  const [hasil, setHasil] = useState<{ sessionId: string; catatan: string } | null>(null);

  useEffect(() => {
    let batal = false;
    void (async () => {
      const res = await fetch(`/api/hrd/lamaran/${lamaranId}/interview`).catch(() => null);
      const d = (await res?.json().catch(() => null)) as (Bahan & { message?: string }) | null;
      if (batal) return;
      if (!res?.ok || !d) {
        setGalat(d?.message ?? 'Data lamaran gagal dibaca.');
        return;
      }
      setBahan(d);
      // Tercentang lebih dulu: user yang bertanda "ikut interview" di Rincian
      // lowongan (Tahap H2). Bawaan migrasinya `true` untuk semua user lama,
      // jadi hasilnya sama dengan "semua tercentang" yang diputuskan HRD dulu.
      setUserIds(d.users.filter((u) => u.ikutInterview).map((u) => u.id));
      setTelepon(d.telepon ?? '');
    })();
    return () => {
      batal = true;
    };
  }, [lamaranId]);

  const mulai = tanggal && jam ? `${tanggal}T${jam}` : '';
  const masalah: string[] = [];
  if (!tanggal) masalah.push('Tanggal interview wajib diisi.');
  if (!jam) masalah.push('Jam interview wajib diisi.');
  if (mulai && new Date(`${mulai}:00+07:00`).getTime() <= Date.now()) {
    masalah.push('Waktu interview harus setelah saat ini.');
  }
  if (menit < 15 || menit > 480) masalah.push('Durasi antara 15 dan 480 menit.');

  const penerimaEmail = [
    ...(bahan?.users.filter((u) => userIds.includes(u.id)).map((u) => ({ nama: u.nama, email: u.email, peran: 'User' })) ?? []),
    ...(emailKandidat && bahan ? [{ nama: bahan.nama ?? 'Kandidat', email: bahan.email, peran: 'Kandidat' }] : []),
  ];

  async function simpan() {
    setSibuk(true);
    setGalat(null);
    const res = await fetch(`/api/hrd/lamaran/${lamaranId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'INTERVIEW_LANGSUNG',
        mulai,
        menit,
        lokasi,
        pewawancara,
        catatan,
        userIds,
        kirimEmailKandidat: emailKandidat,
        telepon,
      }),
    }).catch(() => null);
    const d = (await res?.json().catch(() => null)) as
      | { sessionId?: string; catatan?: string; message?: string }
      | null;
    setSibuk(false);
    if (!res?.ok || !d?.sessionId) {
      setGalat(d?.message ?? 'Gagal menyimpan jadwal.');
      setLangkah('ISI');
      return;
    }
    setHasil({ sessionId: d.sessionId, catatan: d.catatan ?? '' });
    setLangkah('WA');
    router.refresh();
  }

  const nomorBaca = telepon.trim() ? bacaNomor(telepon) : null;

  return (
    <>
    {/* Kepala baku pop-up (mockup Oktober 2026). */}
    <KepalaModal
      judul={langkah === 'WA' ? 'Kirim undangan ke kandidat lewat WhatsApp' : 'Jadwalkan interview'}
      tutup={tutup}
      keterangan={`${bahan?.nama ?? '—'}${bahan?.posisi ? ` · ${bahan.posisi}` : ''} · tanpa psikotes`}
    />
    <div className="px-6 pb-5 pt-1">
      {peringatan && <div className="mt-3">{peringatan}</div>}

      {galat && <p className="mt-3 rounded-lg bg-rose-50 p-3 text-isi text-rose-800">{galat}</p>}
      {!bahan && !galat && <p className="mt-4 text-isi text-tinta-redup">Memuat…</p>}

      {bahan && langkah === 'ISI' && (
        <div className="mt-4 space-y-4">
          {bahan.sudahPunyaSesi && (
            <p className="rounded-lg bg-amber-50 p-3 text-isi text-amber-900">
              Lamaran ini sudah punya sesi (link tes atau jadwal). Atur jadwalnya dari tab tempat
              orangnya sekarang.
            </p>
          )}
          {!bahan.adaLowongan && (
            <p className="rounded-lg bg-amber-50 p-3 text-isi text-amber-900">
              Lamaran ini belum dipetakan ke lowongan. Tetapkan lowongannya dulu lewat &quot;Ubah
              data&quot; — daftar user dibaca dari lowongan.
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-meta font-medium text-zinc-700">
              Tanggal <span className="text-rose-600">*</span>
              <input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)}
                className={`${KELAS_ISIAN} mt-1 w-full`} />
            </label>
            <div className="text-meta font-medium text-zinc-700">
              Jam mulai <span className="text-rose-600">*</span>
              {/* Dua dropdown 24 jam, bukan <input type="time">: kotak bawaan
                  peramban menampilkan AM/PM mengikuti bahasa perangkat. */}
              <PilihJam nilai={jam} onUbah={setJam} />
            </div>
            <label className="block text-meta font-medium text-zinc-700">
              Perkiraan (menit)
              <input type="number" min={15} max={480} step={15} value={menit}
                onChange={(e) => setMenit(Number(e.target.value) || 0)}
                className={`${KELAS_ISIAN} mt-1 w-full`} />
            </label>
          </div>
          <label className="block text-meta font-medium text-zinc-700">
            Tempat / tautan rapat daring
            <input value={lokasi} onChange={(e) => setLokasi(e.target.value)}
              className={`${KELAS_ISIAN} mt-1 w-full`} />
          </label>
          <label className="block text-meta font-medium text-zinc-700">
            Pewawancara
            <input value={pewawancara} onChange={(e) => setPewawancara(e.target.value)}
              className={`${KELAS_ISIAN} mt-1 w-full`} />
            {/* Namanya hanya untuk pihak internal (23 September 2026, keputusan
                HRD): kandidat tidak perlu tahu siapa yang mewawancarainya, dan
                nama itu masih bisa berganti sampai hari H. */}
            <span className="mt-1 block text-meta text-tinta-redup">
              Hanya disebut di email untuk user; tidak dikirimkan ke kandidat.
            </span>
          </label>
          <label className="block text-meta font-medium text-zinc-700">
            Catatan di email (opsional)
            <textarea value={catatan} onChange={(e) => setCatatan(e.target.value)} rows={2}
              className={`${KELAS_ISIAN} mt-1 w-full`} />
          </label>

          <fieldset className="rounded-lg border border-zinc-200 p-3">
            <legend className="px-1 text-meta font-semibold text-zinc-700">
              Undangan email ke user lowongan
            </legend>
            {bahan.users.length === 0 ? (
              <p className="text-meta text-tinta-redup">
                Lowongan ini belum punya user. Tambahkan di Pengaturan lowongan → Rincian. Jadwal tetap
                bisa disimpan tanpa email ke user.
              </p>
            ) : (
              <ul className="space-y-1">
                {bahan.users.map((u) => (
                  <li key={u.id}>
                    <label className="flex items-center gap-2 text-isi text-zinc-700">
                      <input
                        type="checkbox"
                        checked={userIds.includes(u.id)}
                        onChange={(e) =>
                          setUserIds((ids) => (e.target.checked ? [...ids, u.id] : ids.filter((x) => x !== u.id)))
                        }
                      />
                      <span>
                        {u.nama}
                        {u.peran ? ` · ${u.peran}` : ''}{' '}
                        <span className="text-meta text-tinta-redup">{u.email}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-meta text-tinta-redup">
              Email disertai undangan kalender supaya jadwalnya masuk ke kalender user.
            </p>
          </fieldset>

          <fieldset className="rounded-lg border border-zinc-200 p-3">
            <legend className="px-1 text-meta font-semibold text-zinc-700">Kandidat</legend>
            <label className="block text-meta font-medium text-zinc-700">
              Nomor WhatsApp (dikirimi lewat WA sesudah disimpan)
              <input value={telepon} onChange={(e) => setTelepon(e.target.value)} placeholder="08…"
                className={`${KELAS_ISIAN} mt-1 w-full`} />
              {nomorBaca === null ? (
                <span className="mt-1 block text-meta text-amber-700">
                  Nomor kosong — jadwal tetap tersimpan, tapi pesan WA baru bisa dikirim setelah nomornya diisi.
                </span>
              ) : nomorBaca.ok ? (
                <span className="mt-1 block text-meta text-brand-800">Terbaca sebagai <strong>{nomorBaca.tampil}</strong>.</span>
              ) : (
                <span className="mt-1 block text-meta text-amber-700">{nomorBaca.alasan}</span>
              )}
            </label>
            <p className="mt-3 text-meta font-medium text-zinc-700">Kabari kandidat lewat</p>
            <div className="mt-1">
              <SaklarSegmen
                label="Kabari kandidat lewat"
                nilai={kabar}
                onPilih={setKabar}
                pilihan={[
                  { kunci: 'EMAIL', teks: 'Email' },
                  { kunci: 'WHATSAPP', teks: 'WhatsApp' },
                  { kunci: 'TIDAK', teks: 'Tidak dikabari' },
                ]}
              />
            </div>
            <p className="mt-1 text-meta text-tinta-redup">
              {kabar === 'EMAIL'
                ? `Email ke ${bahan.email} dari template undangan interview — tercatat terkirim atau gagal.`
                : kabar === 'WHATSAPP'
                  ? 'Panel WhatsApp terbuka sesudah disimpan — Anda yang menekan kirim.'
                  : 'Kandidat tidak dikabari dari sini; user yang dicentang tetap menerima undangan.'}
            </p>
          </fieldset>

          {!bahan.smtpSiap && penerimaEmail.length > 0 && (
            <p className="rounded-lg bg-amber-50 p-3 text-meta text-amber-900">
              Pengaturan pengiriman email belum diisi — jadwal tetap tersimpan, emailnya tercatat gagal.
            </p>
          )}
          {masalah.length > 0 && (tanggal || jam) && (
            <ul className="list-disc rounded-lg bg-amber-50 p-2.5 pl-6 text-meta text-amber-900">
              {masalah.map((m) => <li key={m}>{m}</li>)}
            </ul>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={tutup} className={kelasTombol('sekunder', 'sedang')}>
              Batal
            </button>
            <button
              type="button"
              disabled={masalah.length > 0 || !bahan.adaLowongan || bahan.sudahPunyaSesi}
              onClick={() => (penerimaEmail.length > 0 ? setLangkah('TANYA') : void simpan())}
              className={kelasTombol('utama', 'sedang')}
            >
              {penerimaEmail.length > 0 ? 'Lanjut' : 'Simpan jadwal'}
            </button>
          </div>
        </div>
      )}

      {bahan && langkah === 'TANYA' && (
        <div className="mt-4 space-y-3">
          <p className="text-isi font-medium text-tinta">Simpan jadwal dan kirim undangan email?</p>
          <p className="text-meta text-zinc-600">Undangan interview + berkas kalender akan dikirim ke:</p>
          <ul className="space-y-1 rounded-lg bg-zinc-50 p-3 text-isi">
            {penerimaEmail.map((p) => (
              <li key={`${p.peran}-${p.email}`}>
                <span className="text-meta text-tinta-redup">{p.peran}:</span> {p.nama} —{' '}
                <span className="font-mono text-meta">{p.email}</span>
              </li>
            ))}
          </ul>
          <p className="text-meta text-tinta-redup">
            Periksa alamatnya — email yang sudah berangkat tidak bisa ditarik kembali.
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setLangkah('ISI')} disabled={sibuk}
              className={kelasTombol('sekunder', 'sedang')}>
              Kembali
            </button>
            <button type="button" onClick={() => void simpan()} disabled={sibuk}
              className={kelasTombol('utama', 'sedang')}>
              {sibuk ? 'Menyimpan…' : 'Ya, simpan & kirim'}
            </button>
          </div>
        </div>
      )}

      {langkah === 'WA' && hasil && (
        <div className="mt-4 space-y-3">
          <p className="rounded-lg bg-brand-50 p-3 text-isi text-brand-800">
            Jadwal tersimpan — kandidat sekarang ada di tab <strong>Interview</strong>.
            {hasil.catatan ? ` ${hasil.catatan}` : ''}
          </p>
          {kabar === 'WHATSAPP' && <PanelWaInterview sessionId={hasil.sessionId} />}
          <div className="text-right">
            <button type="button" onClick={tutup} className={kelasTombol('sekunder', 'sedang')}>
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
    </>
  );
}
