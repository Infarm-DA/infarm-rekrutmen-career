'use client';

import { useState } from 'react';
import { bacaNomor } from '@/lib/whatsapp';
import { sebutanLowongan } from '@/lib/lowongan';
import { SUMBER_PILIHAN, perluKeterangan, type SumberPilihan } from '@/lib/sumber-lamaran';
import { periksaSunting } from '@/lib/lamaran-sunting';
import type { LamaranItem, LowonganPilihan } from './LamaranList';

/**
 * Membetulkan data lamaran yang salah ketik (7 September 2026, permintaan HRD).
 *
 * Sebelum ini tidak ada cara membetulkan apa pun — satu-satunya jalan mencatat
 * lamaran BARU, yang meninggalkan dua baris untuk satu orang di dua tab berbeda
 * dan dua-duanya kelihatan benar.
 *
 * Isinya TIDAK dibaca dari server: seluruh bidang yang bisa disunting sudah ikut
 * termuat bersama daftarnya, jadi formulir ini terisi seketika. Route baca kedua
 * cuma menambah satu jalan yang bisa menyimpang dari daftarnya.
 *
 * Aturannya `periksaSunting()` — fungsi yang SAMA dengan yang dipakai server.
 * Kalau layar memakai aturannya sendiri, keduanya pasti menyimpang, dan
 * penyimpangannya muncul sebagai "sudah saya betulkan kok ditolak".
 */
export function SuntingLamaran({
  lamaran,
  lowongan,
  batal,
  selesai,
}: {
  lamaran: LamaranItem;
  lowongan: LowonganPilihan[];
  batal: () => void;
  /** Pesan susulan yang perlu dibaca HRD, kalau ada. */
  selesai: (kabar?: string) => void;
}) {
  /**
   * Tanggalnya dipotong jadi `YYYY-MM-DD` menurut WIB, bukan menurut zona
   * peramban. Baris yang tersimpan pukul 00.00 WIB adalah 17.00 UTC hari
   * sebelumnya; dipotong dengan `toISOString()` apa adanya, kotak tanggalnya
   * terisi mundur SATU HARI — dan yang menyimpannya lagi menggeser tanggalnya
   * tanpa ada yang meminta.
   */
  const tanggalAwal = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
  }).format(new Date(lamaran.receivedAt));

  const [nama, setNama] = useState(lamaran.applicantName ?? '');
  const [email, setEmail] = useState(lamaran.applicantEmail);
  const [telepon, setTelepon] = useState(lamaran.phone ?? '');
  const [posisiId, setPosisiId] = useState(lamaran.positionId ?? '');
  const [sumber, setSumber] = useState<SumberPilihan>(
    // Lamaran dari email (dan baris lama bertanda MANUAL) tidak punya padanan
    // di daftar pilihan — keduanya ditetapkan mesin. Kotaknya diisi Referensi
    // supaya formulirnya bisa dipakai, dan layar mengatakan sumber aslinya.
    (SUMBER_PILIHAN.find((s) => s.kunci === lamaran.source)?.kunci ?? 'REFERENSI') as SumberPilihan,
  );
  const [sumberLain, setSumberLain] = useState(lamaran.sourceLain ?? '');
  const [tautanCv, setTautanCv] = useState(lamaran.sourceUrl ?? '');
  const [tanggal, setTanggal] = useState(tanggalAwal);
  const [catatan, setCatatan] = useState(lamaran.note ?? '');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const daftarPosisi = [...lowongan].sort((a, b) =>
    sebutanLowongan(a).localeCompare(sebutanLowongan(b), 'id-ID'),
  );

  const isian = {
    applicantName: nama,
    applicantEmail: email,
    phone: telepon,
    positionId: posisiId || null,
    source: sumber,
    sourceLain: sumberLain,
    sourceUrl: tautanCv,
    receivedAt: tanggal,
    note: catatan,
  };
  const masalah = periksaSunting(isian, new Date());
  const nomor = bacaNomor(telepon);

  /**
   * Sumber aslinya BUKAN salah satu yang bisa dipilih.
   *
   * `EMAIL` ditetapkan mesin saat lamarannya ditarik dari mailbox, dan `MANUAL`
   * nilai lama yang tidak ditawarkan lagi. Menyimpan formulir ini akan
   * MENGGANTI keduanya dengan pilihan di kotak — dan itu menghapus keterangan
   * bahwa lamarannya datang lewat email. Dikatakan, bukan didiamkan.
   */
  const sumberAsliHilang = !SUMBER_PILIHAN.some((s) => s.kunci === lamaran.source);

  async function simpan() {
    setBusy(true);
    setError(null);

    const res = await fetch(`/api/hrd/lamaran/${lamaran.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'SUNTING', ...isian }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);

    if (!res.ok) {
      setError(json.message ?? 'Gagal menyimpan.');
      return;
    }
    /**
     * Kalau lowongannya berubah pada orang yang SUDAH punya sesi, paket tesnya
     * tidak ikut berubah — ia dibekukan saat link dibuat. Dikatakan sekarang,
     * bukan didiamkan: tanpa ini HRD membetulkan lowongannya lalu mengira
     * selesai, dan kandidatnya mengerjakan paket lowongan yang lain.
     */
    selesai(
      json.tesPerluDisesuaikan
        ? 'Data lamaran tersimpan. Lowongannya berubah, tapi paket TESNYA belum — ia dibekukan saat link dibuat. Tekan “Sesuaikan tes” pada baris orangnya di tab Psikotes.'
        : undefined,
    );
  }

  return (
    <div className="space-y-4 p-5">
      <div>
        <h2 className="font-semibold text-slate-900">Ubah data lamaran</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Yang bisa diubah di sini hanya keterangan yang diketik orang. Tahap, sesi tes, dan
          jawaban kandidat tidak ikut — masing-masing punya tombolnya sendiri.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Kotak label="Nama pelamar">
          <input value={nama} onChange={(e) => setNama(e.target.value)} className={KELAS_ISIAN} />
        </Kotak>

        <Kotak label="Email" wajib>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={KELAS_ISIAN}
          />
        </Kotak>

        <Kotak label="No. HP / WhatsApp">
          <input
            value={telepon}
            onChange={(e) => setTelepon(e.target.value)}
            className={KELAS_ISIAN}
          />
          {/* Nomornya dibacakan kembali dalam bentuk internasional — itulah
              bentuk yang benar-benar dipakai membuka WhatsApp. Kalau layar
              menampilkan 08… sementara yang dikirim 62…, tidak ada cara
              memeriksa nomornya tertukar atau tidak. */}
          {telepon.trim() !== '' && (
            <p className={`mt-1 text-xs ${nomor.ok ? 'text-brand-700' : 'text-amber-800'}`}>
              {nomor.ok ? `Terbaca: ${nomor.tampil}` : nomor.alasan}
            </p>
          )}
        </Kotak>

        <Kotak label="Tanggal lamaran" wajib>
          <input
            type="date"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
            className={KELAS_ISIAN}
          />
          {/* Jam yang sudah tersimpan tidak ikut berubah. Pada lamaran email jam
              itu waktu sungguhan dari pesannya, dan membetulkan tanggal yang
              salah ketik tidak boleh membuangnya. */}
          <p className="mt-1 text-xs text-slate-400">Jam yang tersimpan tidak ikut berubah.</p>
        </Kotak>

        <Kotak label="Lowongan yang dilamar">
          <select
            value={posisiId}
            onChange={(e) => setPosisiId(e.target.value)}
            className={KELAS_ISIAN}
          >
            <option value="">— belum dipetakan —</option>
            {daftarPosisi.map((l) => (
              <option key={l.id} value={l.id}>
                {sebutanLowongan(l)}
              </option>
            ))}
          </select>
        </Kotak>

        <Kotak label="Dari mana pelamarnya datang">
          <select
            value={sumber}
            onChange={(e) => setSumber(e.target.value as SumberPilihan)}
            className={KELAS_ISIAN}
          >
            {SUMBER_PILIHAN.map((s) => (
              <option key={s.kunci} value={s.kunci}>
                {s.label}
              </option>
            ))}
          </select>
        </Kotak>

        {perluKeterangan(sumber) && (
          <Kotak label="Sebutkan salurannya" wajib>
            <input
              value={sumberLain}
              onChange={(e) => setSumberLain(e.target.value)}
              placeholder="mis. Job fair UGM"
              className={KELAS_ISIAN}
            />
          </Kotak>
        )}

        <Kotak label="Link CV atau profil">
          <input
            value={tautanCv}
            onChange={(e) => setTautanCv(e.target.value)}
            placeholder="https://…"
            className={KELAS_ISIAN}
          />
        </Kotak>
      </div>

      <Kotak label="Catatan HRD">
        <textarea
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          rows={3}
          className={KELAS_ISIAN}
        />
      </Kotak>

      {sumberAsliHilang && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          Lamaran ini tercatat berasal dari <strong>{lamaran.source}</strong>, yang ditetapkan
          aplikasi sendiri dan tidak ada di daftar pilihan. Menyimpan formulir ini akan
          menggantinya dengan pilihan di kotak “Dari mana pelamarnya datang”.
        </p>
      )}

      {/**
       * Akibat mengubah email pada orang yang SUDAH punya sesi tes — dikatakan
       * sebelum tombolnya ditekan, bukan sesudahnya.
       *
       * Undangan yang sudah berangkat tidak bisa ditarik kembali; yang berubah
       * cuma alamat tujuan surat BERIKUTNYA. Tanpa kalimat ini, HRD membetulkan
       * alamatnya lalu mengira kandidat akan menerima ulang undangannya.
       */}
      {lamaran.testSessionId && email.trim().toLowerCase() !== lamaran.applicantEmail && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          Orang ini sudah punya sesi tes. Alamat barunya akan dipakai untuk surat{' '}
          <strong>berikutnya</strong>; undangan yang terlanjur berangkat ke alamat lama tidak bisa
          ditarik kembali. Kalau linknya perlu dikirim ulang, pakai tombol{' '}
          <strong>Lihat link tes</strong> di tab Psikotes — bukan menerbitkan link baru.
        </p>
      )}

      {masalah.length > 0 && (
        <ul className="list-disc space-y-1 rounded-lg border border-amber-300 bg-amber-50 p-3 pl-7 text-xs text-amber-900">
          {masalah.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </p>
      )}

      <p className="text-xs text-slate-400">
        Perubahannya dicatat di riwayat beserta nilai lamanya dan nama Anda.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={simpan}
          disabled={busy || masalah.length > 0}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
        >
          {busy ? 'Menyimpan…' : 'Simpan perubahan'}
        </button>
        <button
          onClick={batal}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
        >
          Batal
        </button>
      </div>
    </div>
  );
}

const KELAS_ISIAN =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300';

function Kotak({
  label,
  wajib,
  children,
}: {
  label: string;
  wajib?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
        {wajib && <span className="text-red-500"> *</span>}
      </span>
      {children}
    </label>
  );
}
