'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { bacaNomor } from '@/lib/whatsapp';
import PanelWaInterview from './PanelWaInterview';
import PilihJam from './PilihJam';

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
  users: { id: string; nama: string; email: string; peran: string | null }[];
  smtpSiap: boolean;
};

export default function InterviewLangsung({
  lamaranId,
  tutup,
}: {
  lamaranId: string;
  tutup: () => void;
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
  const [emailKandidat, setEmailKandidat] = useState(false);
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
      // Semua user tercentang lebih dulu — keputusan HRD; yang tidak ikut
      // interview dihapus centangnya.
      setUserIds(d.users.map((u) => u.id));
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
    <div className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {langkah === 'WA' ? 'Kirim undangan ke kandidat lewat WhatsApp' : 'Jadwalkan interview'}
          </h2>
          <p className="text-xs text-slate-500">
            {bahan?.nama ?? '—'}
            {bahan?.posisi ? ` · ${bahan.posisi}` : ''} · tanpa psikotes
          </p>
        </div>
        <button type="button" onClick={tutup} aria-label="Tutup" className="text-slate-400 hover:text-slate-700">
          ✕
        </button>
      </div>

      {galat && <p className="mt-3 rounded bg-red-50 p-3 text-sm text-red-800">{galat}</p>}
      {!bahan && !galat && <p className="mt-4 text-sm text-slate-500">Memuat…</p>}

      {bahan && langkah === 'ISI' && (
        <div className="mt-4 space-y-4">
          {bahan.sudahPunyaSesi && (
            <p className="rounded bg-amber-50 p-3 text-sm text-amber-900">
              Lamaran ini sudah punya sesi (link tes atau jadwal). Atur jadwalnya dari tab tempat
              orangnya sekarang.
            </p>
          )}
          {!bahan.adaLowongan && (
            <p className="rounded bg-amber-50 p-3 text-sm text-amber-900">
              Lamaran ini belum dipetakan ke lowongan. Tetapkan lowongannya dulu lewat &quot;Ubah
              data&quot; — daftar user dibaca dari lowongan.
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-xs font-medium text-slate-700">
              Tanggal <span className="text-red-600">*</span>
              <input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)}
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <div className="text-xs font-medium text-slate-700">
              Jam mulai <span className="text-red-600">*</span>
              {/* Dua dropdown 24 jam, bukan <input type="time">: kotak bawaan
                  peramban menampilkan AM/PM mengikuti bahasa perangkat. */}
              <PilihJam nilai={jam} onUbah={setJam} />
            </div>
            <label className="block text-xs font-medium text-slate-700">
              Perkiraan (menit)
              <input type="number" min={15} max={480} step={15} value={menit}
                onChange={(e) => setMenit(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm" />
            </label>
          </div>
          <label className="block text-xs font-medium text-slate-700">
            Tempat / tautan rapat daring
            <input value={lokasi} onChange={(e) => setLokasi(e.target.value)}
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm" />
          </label>
          <label className="block text-xs font-medium text-slate-700">
            Pewawancara
            <input value={pewawancara} onChange={(e) => setPewawancara(e.target.value)}
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm" />
            {/* Namanya hanya untuk pihak internal (23 September 2026, keputusan
                HRD): kandidat tidak perlu tahu siapa yang mewawancarainya, dan
                nama itu masih bisa berganti sampai hari H. */}
            <span className="mt-1 block text-xs text-slate-500">
              Hanya disebut di email untuk user; tidak dikirimkan ke kandidat.
            </span>
          </label>
          <label className="block text-xs font-medium text-slate-700">
            Catatan di email (opsional)
            <textarea value={catatan} onChange={(e) => setCatatan(e.target.value)} rows={2}
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm" />
          </label>

          <fieldset className="rounded-lg border border-slate-200 p-3">
            <legend className="px-1 text-xs font-semibold text-slate-700">
              Undangan email ke user lowongan
            </legend>
            {bahan.users.length === 0 ? (
              <p className="text-xs text-slate-500">
                Lowongan ini belum punya user. Tambahkan di halaman Lowongan → Rincian. Jadwal tetap
                bisa disimpan tanpa email ke user.
              </p>
            ) : (
              <ul className="space-y-1">
                {bahan.users.map((u) => (
                  <li key={u.id}>
                    <label className="flex items-center gap-2 text-sm text-slate-700">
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
                        <span className="text-xs text-slate-500">{u.email}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-slate-500">
              Email disertai undangan kalender supaya jadwalnya masuk ke kalender user.
            </p>
          </fieldset>

          <fieldset className="rounded-lg border border-slate-200 p-3">
            <legend className="px-1 text-xs font-semibold text-slate-700">Kandidat</legend>
            <label className="block text-xs font-medium text-slate-700">
              Nomor WhatsApp (dikirimi lewat WA sesudah disimpan)
              <input value={telepon} onChange={(e) => setTelepon(e.target.value)} placeholder="08…"
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm" />
              {nomorBaca === null ? (
                <span className="mt-1 block text-xs text-amber-700">
                  Nomor kosong — jadwal tetap tersimpan, tapi pesan WA baru bisa dikirim setelah nomornya diisi.
                </span>
              ) : nomorBaca.ok ? (
                <span className="mt-1 block text-xs text-brand-700">Terbaca sebagai <strong>{nomorBaca.tampil}</strong>.</span>
              ) : (
                <span className="mt-1 block text-xs text-amber-700">{nomorBaca.alasan}</span>
              )}
            </label>
            <label className="mt-3 flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={emailKandidat} onChange={(e) => setEmailKandidat(e.target.checked)} />
              Kirim juga undangan lewat email ke kandidat ({bahan.email})
            </label>
          </fieldset>

          {!bahan.smtpSiap && penerimaEmail.length > 0 && (
            <p className="rounded bg-amber-50 p-3 text-xs text-amber-900">
              Pengaturan pengiriman email belum diisi — jadwal tetap tersimpan, emailnya tercatat gagal.
            </p>
          )}
          {masalah.length > 0 && (tanggal || jam) && (
            <ul className="list-disc rounded bg-amber-50 p-2.5 pl-6 text-xs text-amber-900">
              {masalah.map((m) => <li key={m}>{m}</li>)}
            </ul>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={tutup} className="px-3 py-2 text-sm text-slate-600 underline">
              Batal
            </button>
            <button
              type="button"
              disabled={masalah.length > 0 || !bahan.adaLowongan || bahan.sudahPunyaSesi}
              onClick={() => (penerimaEmail.length > 0 ? setLangkah('TANYA') : void simpan())}
              className="rounded bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {penerimaEmail.length > 0 ? 'Lanjut' : 'Simpan jadwal'}
            </button>
          </div>
        </div>
      )}

      {bahan && langkah === 'TANYA' && (
        <div className="mt-4 space-y-3">
          <p className="text-sm font-medium text-slate-800">Simpan jadwal dan kirim undangan email?</p>
          <p className="text-xs text-slate-600">Undangan interview + berkas kalender akan dikirim ke:</p>
          <ul className="space-y-1 rounded bg-slate-50 p-3 text-sm">
            {penerimaEmail.map((p) => (
              <li key={`${p.peran}-${p.email}`}>
                <span className="text-xs text-slate-500">{p.peran}:</span> {p.nama} —{' '}
                <span className="font-mono text-xs">{p.email}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500">
            Periksa alamatnya — email yang sudah berangkat tidak bisa ditarik kembali.
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setLangkah('ISI')} disabled={sibuk}
              className="px-3 py-2 text-sm text-slate-600 underline">
              Kembali
            </button>
            <button type="button" onClick={() => void simpan()} disabled={sibuk}
              className="rounded bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              {sibuk ? 'Menyimpan…' : 'Ya, simpan & kirim'}
            </button>
          </div>
        </div>
      )}

      {langkah === 'WA' && hasil && (
        <div className="mt-4 space-y-3">
          <p className="rounded bg-brand-50 p-3 text-sm text-brand-800">
            Jadwal tersimpan — kandidat sekarang ada di tab <strong>Interview</strong>.
            {hasil.catatan ? ` ${hasil.catatan}` : ''}
          </p>
          <PanelWaInterview sessionId={hasil.sessionId} />
          <div className="text-right">
            <button type="button" onClick={tutup} className="px-3 py-2 text-sm text-slate-600 underline">
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
